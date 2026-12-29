import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { getGameRequestContext } from '@/utilities/game-request-context'
import {
  GAME_DATA_SCOPE_KEYS,
  getPokemonPayloadForScope,
  type GameDataScope,
} from '@/utilities/game-data-scopes'
import type { RequirementData } from '@/utilities/requirements'
import { toSlimUser } from '@/utilities/user-state'

export const GAME_ROUTE_USER_SELECT = {
  id: true,
  email: true,
  createdAt: true,
  updatedAt: true,
  isAdmin: true,
  trainerName: true,
  banner: true,
  trainerGender: true,
  icon: true,
  title: true,
  unlockedBanners: true,
  unlockedIcons: true,
  unlockedTitles: true,
  skills: true,
  guilds: true,
  currency: true,
  stampRally: true,
  maxPokemon: true,
  maxBoxes: true,
  boxes: true,
  kidMode: true,
  powerUsage: true,
  stats: true,
  lastDailyRefresh: true,
  activeDailyTasks: true,
  rivalTrainerId: true,
  activeVoyages: true,
  voyageStats: true,
  lastRoll: true,
  weatherSlot: true,
  weatherUpdatedAt: true,
} as const

const gameRouteUserFields = Object.keys(GAME_ROUTE_USER_SELECT) as Array<keyof typeof GAME_ROUTE_USER_SELECT>

function projectGameRouteUser(user: User): User {
  return Object.fromEntries(
    gameRouteUserFields.filter((key) => Object.hasOwn(user, key)).map((key) => [key, user[key]]),
  ) as unknown as User
}

/**
 * Builds the `core` scope snapshot directly from an already-authenticated user
 * and takeover flag, letting GameLayout seed GameShell with zero extra queries.
 */
export function buildCoreGameDataForUser(
  user: User,
  saffronTakeover: boolean,
  readStartedAt: string,
): RequirementData {
  const routeUser = projectGameRouteUser(user)
  const slimUser = toSlimUser(routeUser)
  return {
    snapshotAt: new Date().toISOString(),
    readStartedAt,
    user: slimUser,
    currency: slimUser.currency,
    lastRoll: (slimUser as { lastRoll?: number }).lastRoll,
    storyState: { saffronTakeover },
  } as unknown as RequirementData
}

export async function getGameRouteData(
  scope: GameDataScope,
  requestHeaders?: Headers,
) {
  const { payload, user, readStartedAt } = await getGameRequestContext(requestHeaders)

  if (!user) return null

  return getGameRouteDataForUser(scope, payload, user, readStartedAt)
}

/** Server-only helper for callers that have already authenticated this request. */
export async function getGameRouteDataForUser(
  scope: GameDataScope,
  payload: Payload,
  user: User,
  readStartedAt: string,
) {
  const scopeKeys = GAME_DATA_SCOPE_KEYS[scope]
  const requestedKeys =
    scopeKeys.includes('storyState') || scopeKeys.includes('completedTasks')
      ? scopeKeys
      : [...scopeKeys, 'storyState' as const]
  return getGameDomainsDataForUser(
    requestedKeys,
    payload,
    user,
    readStartedAt,
    getPokemonPayloadForScope(scope),
  )
}

/** Server-only delta helper fetching only the requested normalized domains. */
export async function getGameDomainsDataForUser(
  domains: readonly import('@/utilities/requirements/analysis').GameDataKeys[],
  payload: Payload,
  user: User,
  readStartedAt: string,
  pokemonPayload: 'full' | 'explore' | 'channeling' = 'explore',
  options?: { skipExploreReadModel?: boolean },
) {
  // Payload's local auth strategy loads the user from the database to check
  // the session. Reuse that read, but keep the same explicit projection so
  // auth internals and any other non-route fields never reach the client.
  const routeUser = projectGameRouteUser(user)

  const snapshot = await getGameUserData(
    { ...routeUser, collection: 'users' },
    [...domains],
    {
      payload,
      pokemonPayload,
      skipExploreReadModel: options?.skipExploreReadModel,
    },
  )
  return { ...snapshot, readStartedAt }
}
