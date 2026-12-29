import { getPayload, type Payload, type PayloadRequest } from 'payload'
import configPromise from '@payload-config'
import type { User, Pokemon } from '@/payload-types'
import type { RequirementData } from '@/utilities/requirements'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  CHANNELING_POKEMON_SELECT,
  EXPLORE_POKEMON_SELECT,
} from '@/utilities/game-data-scopes'
import {
  getUserStateData,
  toSlimUser,
} from '@/utilities/user-state'
import { deriveStoryStateFromTasks } from '@/utilities/story-state'
import { ensureUserWeatherSlot, ensureUserWeatherSlotForRead } from '@/utilities/weather'
import { normalizeKidModeExpeditionSteps } from '@/utilities/expeditions/path-builder'
import { loadExplorePokemonReadModel } from '@/utilities/pokemon/explore-read-model'
import { compactExplorePokemonForWire } from '@/utilities/pokemon/explore-wire-compact'
import { getStoryTaskRowsForUser } from '@/utilities/game-request-context'
import { ordinaryPrimoEggWhere } from '@/utilities/day-care/primo-eggs'

interface ActiveExpeditionData {
  id: string
  expeditionId: string
  expeditionName: string
  status: 'active' | 'ready_to_claim'
  mapItemId?: string
  maxLosses: number
  losses: number
  safariBallsRemaining?: number
  currentStepIndex: number
  totalSteps: number
  steps: any[]
}

interface RivalTrainerDisplayData {
  id: string
  trainerName?: string | null
  icon?: string | null
  banner?: string | null
}

type GameUserDataOptions = {
  pokemonPayload?: 'full' | 'explore' | 'channeling'
  skipExploreReadModel?: boolean
  payload?: Payload
  req?: PayloadRequest
}

export async function getGameUserData(
  user: User,
  requiredData?: GameDataKeys[],
  options: GameUserDataOptions = {},
): Promise<RequirementData> {
  const payload =
    options.payload || (await getPayload({ config: configPromise }))
  const requestOptions = options.req ? { req: options.req } : {}
  const fetchAll = requiredData === undefined
  const keys = new Set(requiredData || [])

  // Helper to check if we should fetch a key
  const shouldFetch = (key: GameDataKeys) => fetchAll || keys.has(key)

  const readPokemon = async () => {
    let pokemonData: Pokemon[] = []

    if (shouldFetch('pokemon')) {
      if (
        options.pokemonPayload === 'explore' &&
        !options.req &&
        !options.skipExploreReadModel
      ) {
        const readModel = await loadExplorePokemonReadModel(payload, user.id)
        if (readModel) return readModel.map(compactExplorePokemonForWire)
      }
      // Always manual fetch to avoid pagination limits on the join field.
      // The explore payload keeps only fields needed for requirements and selection UI.
      const manualFetch = await payload.find({
        collection: 'pokemon',
        where: {
          and: [
            { user: { equals: user.id } },
            {
              or: [
                { fusedIntoPokemonId: { exists: false } },
                { fusedIntoPokemonId: { equals: null } },
                { fusedIntoPokemonId: { equals: '' } },
              ],
            },
          ],
        },
        pagination: false,
        depth: 0,
        ...requestOptions,
        ...(options.pokemonPayload === 'explore' ||
        options.pokemonPayload === 'channeling'
          ? {
              depth: 0,
              select:
                options.pokemonPayload === 'channeling'
                  ? CHANNELING_POKEMON_SELECT
                  : EXPLORE_POKEMON_SELECT,
            }
          : {}),
      } as any)
      const docs = manualFetch.docs as Pokemon[]
      pokemonData =
        options.pokemonPayload === 'explore'
          ? docs.map(compactExplorePokemonForWire)
          : docs
    }

    return pokemonData
  }

  const loadPokemon = async () => {
    if (process.env.GAME_PERFORMANCE_LOGS !== 'true' || options.req ||
        options.pokemonPayload !== 'explore' || !shouldFetch('pokemon')) return readPokemon()
    const start = performance.now()
    const rows = await readPokemon()
    console.info(JSON.stringify({
      event: 'explore-pokemon-read',
      rows: rows.length,
      readAndCompactMs: performance.now() - start,
    }))
    return rows
  }

  const loadStoryTasks = async () => {
    if (!shouldFetch('storyState') || shouldFetch('completedTasks')) return []
    return getStoryTaskRowsForUser(payload, user.id, options.req ? requestOptions : undefined)
  }

  const loadWeather = async () => {
    if (!shouldFetch('weather')) return null
    return options.req
      ? ensureUserWeatherSlot(payload, user, new Date(), Math.random, options.req)
      : ensureUserWeatherSlotForRead(payload, user)
  }

  const loadExpedition = async () => {
    let activeExpedition: ActiveExpeditionData | null = null

    if (shouldFetch('activeExpedition')) {
      const runs = await (payload as any).find({
        collection: 'expedition-runs',
        where: {
          and: [
            { user: { equals: user.id } },
            {
              status: {
                in: ['active', 'ready_to_claim'],
              },
            },
          ],
        },
        ...requestOptions,
        sort: '-createdAt',
        limit: 1,
        pagination: false,
        depth: 0,
        select: {
          expeditionId: true,
          expeditionName: true,
          status: true,
          mapItemId: true,
          maxLosses: true,
          losses: true,
          safariBallsRemaining: true,
          currentStepIndex: true,
          totalSteps: true,
          steps: true,
        },
      })

      const runDoc = runs.docs?.[0]

      if (runDoc) {
        const normalized = normalizeKidModeExpeditionSteps({
          expeditionId: runDoc.expeditionId,
          steps: runDoc.steps || [],
          currentStepIndex: runDoc.currentStepIndex || 0,
          kidMode: user.kidMode === true,
        })
        if (normalized.changed) {
          await (payload as any).update({
            collection: 'expedition-runs',
            id: runDoc.id,
            data: {
              steps: normalized.steps,
              currentStepIndex: normalized.currentStepIndex,
              totalSteps: normalized.steps.length,
            },
            ...requestOptions,
          })
        }

        activeExpedition = {
          id: runDoc.id,
          expeditionId: runDoc.expeditionId,
          expeditionName: runDoc.expeditionName,
          status: runDoc.status,
          mapItemId: runDoc.mapItemId,
          maxLosses: runDoc.maxLosses || 0,
          losses: runDoc.losses || 0,
          safariBallsRemaining: runDoc.safariBallsRemaining,
          currentStepIndex: normalized.currentStepIndex,
          totalSteps: normalized.steps.length,
          steps: normalized.steps,
        }
      }
    }

    return activeExpedition
  }

  const loadRival = async () => {
    let rivalTrainer: RivalTrainerDisplayData | null = null

    if (
      shouldFetch('rivalTrainer') &&
      user.kidMode !== true &&
      typeof user.rivalTrainerId === 'string' &&
      user.rivalTrainerId
    ) {
      const rivalUser =
        user.rivalTrainerId === user.id
          ? user
          : await payload
              .findByID({
                collection: 'users',
                id: user.rivalTrainerId,
                depth: 0,
                select: {
                  trainerName: true,
                  icon: true,
                  banner: true,
                  kidMode: true,
                },
                ...requestOptions,
              })
              .catch(() => null)

      if (rivalUser && rivalUser.kidMode !== true) {
        rivalTrainer = {
          id: rivalUser.id,
          trainerName: rivalUser.trainerName,
          icon: rivalUser.icon,
          banner: rivalUser.banner,
        }
      }
    }

    return rivalTrainer
  }

  // Independent route reads run concurrently. A transaction request must stay
  // sequential: MongoDB does not support parallel operations on one session.
  const loadUserState = () =>
    getUserStateData(payload as any, user, requiredData, requestOptions)
  const loadOrdinaryEggCount = async () =>
    keys.has('ordinaryEggCount')
      ? (await payload.count({
          collection: 'user-eggs',
          where: ordinaryPrimoEggWhere(user.id),
          ...requestOptions,
        })).totalDocs
      : undefined
  const [
    pokemonData,
    userState,
    storyTaskRows,
    weatherState,
    activeExpedition,
    rivalTrainer,
    ordinaryEggCount,
  ] = options.req
    ? [
        await loadPokemon(),
        await loadUserState(),
        await loadStoryTasks(),
        await loadWeather(),
        await loadExpedition(),
        await loadRival(),
        await loadOrdinaryEggCount(),
      ]
    : await Promise.all([
        loadPokemon(),
        loadUserState(),
        loadStoryTasks(),
        loadWeather(),
        loadExpedition(),
        loadRival(),
        loadOrdinaryEggCount(),
      ])
  const storyState =
    shouldFetch('storyState') || shouldFetch('completedTasks')
      ? deriveStoryStateFromTasks(
          (userState.completedTasks ?? storyTaskRows).map((row) => ({
            taskId: String(row.taskId),
          })),
        )
      : undefined

  const slimUser = toSlimUser(user)
  if (weatherState) {
    ;(slimUser as any).weatherSlot = weatherState.slot
    ;(slimUser as any).weatherUpdatedAt = weatherState.updatedAt
  }

  const result: Record<string, unknown> = {
    snapshotAt: new Date().toISOString(),
    user: slimUser,
    currency: user.currency,
    lastRoll: (user as any).lastRoll,
  }
  if (shouldFetch('pokemon')) result.pokemon = pokemonData
  if (ordinaryEggCount !== undefined) result.ordinaryEggCount = ordinaryEggCount
  if (storyState) result.storyState = storyState
  for (const [key, value] of Object.entries(userState)) {
    result[key] = value
  }
  if (shouldFetch('rivalTrainer')) result.rivalTrainer = rivalTrainer
  if (shouldFetch('activeExpedition'))
    result.activeExpedition = activeExpedition
  if (weatherState) {
    result.weatherSlot = weatherState.slot
    result.weatherUpdatedAt = weatherState.updatedAt
  }

  return result as unknown as RequirementData
}
