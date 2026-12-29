import type {
  PublicTrainerSummary,
  PublicTrainerTeamMember,
} from '@/components/game/trainer/types'
import pokemonData from '@/data/pokemon-data'
import type { User } from '@/payload-types'
import {
  getPublicCountCache,
  type PublicCountCache,
  type PublicTrainerCounts,
} from './public-count-cache'

type PayloadLike = {
  find: (args: any) => Promise<{ docs?: any[] }>
}

type FriendRequestLike = {
  from?: string
  to?: string
  status?: string
}

type PublicTrainerSource = Pick<
  User,
  'id' | 'trainerName' | 'icon' | 'banner' | 'title' | 'skills' | 'rankings'
>

function relationId(value: unknown): string {
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: unknown }).id)
  }
  return String(value || '')
}

function displayPokemonName(
  speciesId: number,
  formId: string,
  nickname?: unknown,
) {
  if (typeof nickname === 'string' && nickname.trim()) return nickname.trim()
  const species = pokemonData.find((entry) => entry.id === speciesId)
  const form =
    species?.forms.find((entry) => String(entry.id) === formId) ||
    species?.forms[0]
  const rawName = form?.name || `Pokemon ${speciesId}`
  return rawName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

const EMPTY_COUNTS: PublicTrainerCounts = {
  uniqueCards: 0,
  pokedexSeen: 0,
  pokedexCaught: 0,
}

async function aggregatePublicCountsWithMongo(
  payload: PayloadLike,
  missing: string[],
): Promise<Map<string, PublicTrainerCounts> | null> {
  const collections = (payload as any)?.db?.collections
  const tcgModel = collections?.['user-tcg-cards']
  const pokedexModel = collections?.['user-pokedex-entries']
  if (
    typeof tcgModel?.aggregate !== 'function' ||
    typeof pokedexModel?.aggregate !== 'function'
  ) {
    return null
  }
  const ObjectId = tcgModel?.db?.base?.Types?.ObjectId
  const userMatchers = missing.flatMap((id) => {
    if (ObjectId && typeof ObjectId.isValid === 'function' && ObjectId.isValid(id)) {
      return [id, new ObjectId(id)]
    }
    return [id]
  })
  const [tcgAgg, pokedexAgg] = await Promise.all([
    tcgModel.aggregate([
      { $match: { user: { $in: userMatchers } } },
      { $group: { _id: { user: '$user', cardId: '$cardId' } } },
      { $group: { _id: '$_id.user', uniqueCards: { $sum: 1 } } },
    ]),
    pokedexModel.aggregate([
      { $match: { user: { $in: userMatchers } } },
      {
        $group: {
          _id: '$user',
          pokedexSeen: {
            $sum: {
              $cond: [{ $or: [{ $eq: ['$seen', true] }, { $eq: ['$caught', true] }] }, 1, 0],
            },
          },
          pokedexCaught: {
            $sum: { $cond: [{ $eq: ['$caught', true] }, 1, 0] },
          },
        },
      },
    ]),
  ])
  const tcgByUser = new Map<string, number>()
  for (const row of tcgAgg || []) {
    tcgByUser.set(String(row._id), Number(row.uniqueCards || 0))
  }
  const pokedexByUser = new Map<string, { seen: number; caught: number }>()
  for (const row of pokedexAgg || []) {
    pokedexByUser.set(String(row._id), {
      seen: Number(row.pokedexSeen || 0),
      caught: Number(row.pokedexCaught || 0),
    })
  }
  const result = new Map<string, PublicTrainerCounts>()
  for (const id of missing) {
    const pokedex = pokedexByUser.get(id)
    result.set(id, {
      uniqueCards: tcgByUser.get(id) || 0,
      pokedexSeen: pokedex?.seen || 0,
      pokedexCaught: pokedex?.caught || 0,
    })
  }
  return result
}

function hasMongoPublicCountAggregators(payload: PayloadLike): boolean {
  const collections = (payload as any)?.db?.collections
  return (
    typeof collections?.['user-tcg-cards']?.aggregate === 'function' &&
    typeof collections?.['user-pokedex-entries']?.aggregate === 'function'
  )
}

async function loadPublicCounts(
  payload: PayloadLike,
  ids: string[],
  cache?: PublicCountCache,
) {
  const stats = cache
    ? await cache.read(ids)
    : new Map<string, PublicTrainerCounts>()
  const missing = ids.filter((id) => !stats.has(id))
  if (!missing.length) return stats

  if (hasMongoPublicCountAggregators(payload)) {
    const aggregated = await aggregatePublicCountsWithMongo(payload, missing)
    if (aggregated) {
      for (const [id, value] of aggregated) {
        stats.set(id, value)
      }
      cache?.write(aggregated)
      return stats
    }
  }

  const [tcgResult, pokedexResult] = await Promise.all([
    payload.find({
      collection: 'user-tcg-cards',
      where: { user: { in: missing } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { user: true, cardId: true },
    }),
    payload.find({
      collection: 'user-pokedex-entries',
      where: { user: { in: missing } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { user: true, seen: true, caught: true },
    }),
  ])

  const cardIdsByTrainer = new Map<string, Set<string>>()
  for (const row of tcgResult.docs || []) {
    const userId = relationId(row.user)
    const cardIds = cardIdsByTrainer.get(userId) || new Set<string>()
    if (row.cardId) cardIds.add(String(row.cardId))
    cardIdsByTrainer.set(userId, cardIds)
  }

  const pokedexCounts = new Map<string, { seen: number; caught: number }>()
  for (const row of pokedexResult.docs || []) {
    const userId = relationId(row.user)
    const counts = pokedexCounts.get(userId) || { seen: 0, caught: 0 }
    if (row.seen || row.caught) counts.seen += 1
    if (row.caught) counts.caught += 1
    pokedexCounts.set(userId, counts)
  }

  const fills = new Map<string, PublicTrainerCounts>()
  for (const id of missing) {
    const counts = pokedexCounts.get(id)
    const value = {
      uniqueCards: cardIdsByTrainer.get(id)?.size || 0,
      pokedexSeen: counts?.seen || 0,
      pokedexCaught: counts?.caught || 0,
    }
    fills.set(id, value)
    stats.set(id, value)
  }
  cache?.write(fills)
  return stats
}

export async function buildPublicTrainerSummaries({
  payload,
  trainers,
  viewer,
  countsCache = getPublicCountCache(),
}: {
  payload: PayloadLike
  trainers: PublicTrainerSource[]
  viewer: User
  countsCache?: PublicCountCache
}): Promise<PublicTrainerSummary[]> {
  if (trainers.length === 0) return []

  // The caller supplies the current permission-filtered public subjects. Cache
  // entries can never add someone to that list or affect relationship checks.
  const trainerIds = [...new Set(trainers.map((trainer) => String(trainer.id)))]
  const [stats, teamResult] = await Promise.all([
    loadPublicCounts(payload, trainerIds, countsCache),
    payload.find({
      collection: 'pokemon',
      where: {
        and: [{ user: { in: trainerIds } }, { onBattleTeam: { equals: true } }],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      sort: 'battleTeamPosition',
      select: {
        user: true,
        speciesId: true,
        formId: true,
        name: true,
        level: true,
        rarity: true,
        battleTeamPosition: true,
      },
    }),
  ])

  const teamByTrainer = new Map<string, PublicTrainerTeamMember[]>()
  for (const row of teamResult.docs || []) {
    const userId = relationId(row.user)
    const speciesId = Number(row.speciesId)
    const formId = String(row.formId || speciesId)
    const team = teamByTrainer.get(userId) || []
    team.push({
      speciesId,
      formId,
      name: displayPokemonName(speciesId, formId, row.name),
      level: Math.max(1, Number(row.level) || 1),
      rarity: typeof row.rarity === 'string' ? row.rarity : null,
      position: Math.max(1, Number(row.battleTeamPosition) || team.length + 1),
    })
    teamByTrainer.set(userId, team)
  }

  const viewerFriends = new Set(((viewer as any).friends || []).map(String))
  const viewerRequests = ((viewer as any).friendRequests ||
    []) as FriendRequestLike[]

  return trainers.map((trainer) => {
    const id = String(trainer.id)
    return {
      id,
      trainerName: trainer.trainerName || 'Trainer',
      icon: (trainer as any).icon || 'ditto',
      banner: (trainer as any).banner || 'lab',
      title: (trainer as any).title || 'new-beginnings',
      skills: trainer.skills,
      rankings: trainer.rankings,
      battleTeam: (teamByTrainer.get(id) || []).sort(
        (a, b) => a.position - b.position,
      ),
      stats: stats.get(id) || EMPTY_COUNTS,
      isFriend: viewerFriends.has(id),
      hasPendingRequest: viewerRequests.some(
        (request) =>
          request.status === 'pending' &&
          ((request.from === viewer.id && request.to === id) ||
            (request.from === id && request.to === viewer.id)),
      ),
    }
  })
}
