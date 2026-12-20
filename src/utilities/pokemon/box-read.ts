import 'server-only'

import type { Payload, Where } from 'payload'
import { serializePokemon } from '@/utilities/pokemon/serialize'
import { POKEMON_BOX_POPULATE } from '@/utilities/pokemon/box-query'
import { getActiveEggCount, resolveEggRarity } from '@/utilities/day-care/eggs'

function rosterWhere(userId: string, constraints: Where[] = []): Where {
  return {
    and: [
      { user: { equals: userId } },
      {
        or: [
          { fusedIntoPokemonId: { exists: false } },
          { fusedIntoPokemonId: { equals: null } },
          { fusedIntoPokemonId: { equals: '' } },
        ],
      },
      ...constraints,
    ],
  }
}

export async function loadPokemonBoxPageForUser(
  payload: Payload,
  userId: string,
  query: { page: number; limit: number; boxId?: string | null },
) {
  const { boxId } = query
  const where = rosterWhere(userId)

  if (boxId !== undefined) {
    if (boxId === null) {
      where.boxId = { exists: false }
    } else if (boxId === 'battle-team') {
      where.onBattleTeam = { equals: true }
    } else {
      where.boxId = { equals: boxId }
    }

    if (boxId !== 'battle-team') {
      where.and?.push(
        {
          or: [
            { onBattleTeam: { equals: false } },
            { onBattleTeam: { exists: false } },
          ],
        },
        {
          or: [
            { isCompanion: { equals: false } },
            { isCompanion: { exists: false } },
          ],
        },
      )
    }
  }

  const { docs, hasNextPage, nextPage } = await payload.find({
    collection: 'pokemon',
    where,
    depth: 1,
    populate: POKEMON_BOX_POPULATE,
    page: query.page,
    limit: query.limit,
    sort: boxId === 'battle-team' ? 'battleTeamPosition' : '-createdAt',
  })

  return {
    docs: docs.map(serializePokemon),
    hasNextPage,
    nextPage,
  }
}

export async function loadPokemonTeamLayoutForUser(payload: Payload, userId: string) {
  const [team, companions] = await Promise.all([
    payload.find({
      collection: 'pokemon', where: rosterWhere(userId, [{ onBattleTeam: { equals: true } }]),
      depth: 1, populate: POKEMON_BOX_POPULATE, limit: 6, sort: 'battleTeamPosition',
    }),
    payload.find({
      collection: 'pokemon', where: rosterWhere(userId, [{ isCompanion: { equals: true } }]),
      depth: 1, populate: POKEMON_BOX_POPULATE, limit: 1,
    }),
  ])
  return {
    battleTeam: team.docs.map(serializePokemon),
    companion: companions.docs[0] ? serializePokemon(companions.docs[0]) : null,
  }
}

export async function loadPokemonBoxEggsForUser(payload: Payload, userId: string) {
  const { docs } = await payload.find({
    collection: 'user-eggs',
    where: { and: [{ user: { equals: userId } }, { status: { equals: 'incubating' } }] },
    sort: '-createdAt', pagination: false, depth: 0,
    select: { id: true, foundAt: true, hatchAt: true, rarity: true, sourceLocation: true, sourceBackground: true },
  })
  return docs.map((egg) => ({
    id: egg.id, foundAt: egg.foundAt, hatchAt: egg.hatchAt,
    rarity: resolveEggRarity(egg.rarity), sourceLocation: egg.sourceLocation, sourceBackground: egg.sourceBackground,
  }))
}

export async function countPokemonBoxCapacityUsedForUser(payload: Payload, userId: string) {
  const [pokemon, eggs] = await Promise.all([
    payload.count({ collection: 'pokemon', where: rosterWhere(userId) }),
    getActiveEggCount(payload, userId),
  ])
  return pokemon.totalDocs + eggs
}

/** Pass a trusted request identity once. These reads are deliberately not shared across sessions. */
export async function loadPokemonBoxInitialStateForUser(payload: Payload, userId: string) {
  const [box, eggs, teamLayout, totalPokemonCount] = await Promise.all([
    loadPokemonBoxPageForUser(payload, userId, { page: 1, limit: 18, boxId: null }),
    loadPokemonBoxEggsForUser(payload, userId),
    loadPokemonTeamLayoutForUser(payload, userId),
    countPokemonBoxCapacityUsedForUser(payload, userId),
  ])
  return { ...box, eggs, totalPokemonCount, ...teamLayout }
}
