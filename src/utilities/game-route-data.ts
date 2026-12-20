import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { getGameRequestContext } from '@/utilities/game-request-context'
import {
  GAME_DATA_SCOPE_KEYS,
  getPokemonPayloadForScope,
  type GameDataScope,
} from '@/utilities/game-data-scopes'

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
  // Payload's local auth strategy loads the user from the database to check
  // the session. Reuse that read, but keep the same explicit projection so
  // auth internals and any other non-route fields never reach the client.
  const routeUser = Object.fromEntries(
    gameRouteUserFields.filter((key) => Object.hasOwn(user, key)).map((key) => [key, user[key]]),
  ) as unknown as User

  const snapshot = await getGameUserData({ ...routeUser, collection: 'users' }, GAME_DATA_SCOPE_KEYS[scope], {
    payload,
    pokemonPayload: getPokemonPayloadForScope(scope),
  })
  return { ...snapshot, readStartedAt }
}
