import { encodeCollection } from '@/utilities/pokemon/collection-revisions'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import {
  GAME_DATA_SCOPES,
  SYNCABLE_GAME_DATA_KEYS,
  type GameDataScope,
  type PokemonPayloadTier,
  type SyncableGameDataKey,
} from '@/utilities/game-data-scopes'
import {
  getGameDomainsDataForUser,
  getGameRouteDataForUser,
} from '@/utilities/game-route-data'
import { getClientIp, rateLimit } from '@/utilities/rate-limiter'
import { validateQuery } from '@/utilities/validators'
import { z } from 'zod'
import { createRequestId, errorResponse } from '@/utilities/api-response'

const SYNCABLE_KEY_SET = new Set<string>(SYNCABLE_GAME_DATA_KEYS)

const SyncQuerySchema = z.object({
  scope: z.enum(GAME_DATA_SCOPES).optional(),
  domains: z
    .string()
    .trim()
    .max(400)
    .optional(),
  pokemonBase: z.union([z.literal('initial'), z.uuid()]).optional(),
  pokemonPayload: z.enum(['full', 'explore', 'channeling']).optional(),
})

function parseSyncDomains(raw?: string): SyncableGameDataKey[] | null {
  if (raw === undefined) return null
  if (!raw.trim()) return []
  const parts = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  if (parts.length > SYNCABLE_GAME_DATA_KEYS.length) {
    throw new Error('Too many requested domains')
  }
  const unique = new Set<SyncableGameDataKey>()
  for (const part of parts) {
    if (!SYNCABLE_KEY_SET.has(part)) {
      throw new Error(`Invalid sync domain: ${part}`)
    }
    unique.add(part as SyncableGameDataKey)
  }
  return Array.from(unique)
}

async function readCollection(
  payload: Awaited<ReturnType<typeof getPayload>>,
  user: import('@/payload-types').User, readStartedAt: string, base: string,
): Promise<import('@/utilities/pokemon/collection-wire').CollectionWire> {
  const { readOwnedCollection } = await import('@/utilities/pokemon/explore-read-model')
  const result = await readOwnedCollection(payload, user.id, base)
  if (result) return result
  const snapshot = await getGameDomainsDataForUser(
    ['pokemon'],
    payload,
    user,
    readStartedAt,
    'explore',
    { skipExploreReadModel: true },
  )
  return encodeCollection(user.id, snapshot.pokemon, base)
}

export async function GET(request: Request) {
  const requestId = createRequestId()
  const requestStartedAt = performance.now()
  const { searchParams } = new URL(request.url)
  let scope: GameDataScope
  let domains: SyncableGameDataKey[] | null
  let pokemonBase: string | undefined
  let pokemonPayload: PokemonPayloadTier | undefined
  try {
    const parsed = validateQuery(searchParams, SyncQuerySchema)
    scope = parsed.scope ?? 'core'
    domains = parseSyncDomains(parsed.domains)
    pokemonPayload = parsed.pokemonPayload
    pokemonBase = parsed.pokemonBase
  } catch {
    return errorResponse('Invalid query parameters', 400, requestId)
  }
  try {
    const requestHeaders = await headers()
    const ip = getClientIp(requestHeaders)
    const ipLimit = await rateLimit('game-sync-ip', ip, 120, 60)
    if (!ipLimit.allowed) {
      return errorResponse('Rate limit exceeded', 429, requestId)
    }

    const authStartedAt = performance.now()
    const payload = await getPayload({ config: configPromise })
    const readStartedAt = new Date().toISOString()
    const { user } = await payload.auth({ headers: requestHeaders })
    const authenticationMs = performance.now() - authStartedAt

    if (!user) {
      return errorResponse('Unauthorized', 401, requestId)
    }

    const userLimit = await rateLimit('game-sync-user', String(user.id), 30, 60)
    if (!userLimit.allowed) {
      return errorResponse('Rate limit exceeded', 429, requestId)
    }

    const startedAt = performance.now()
    const negotiate = pokemonBase && domains?.includes('pokemon') && pokemonPayload === 'explore'
    const keys = negotiate ? domains!.filter(key => key !== 'pokemon') : domains
    const [gameData, collection] = await Promise.all([
      keys !== null
        ? getGameDomainsDataForUser(keys, payload, user, readStartedAt, pokemonPayload ?? 'explore')
        : getGameRouteDataForUser(scope, payload, user, readStartedAt),
      negotiate ? readCollection(payload, user, readStartedAt, pokemonBase!) : null,
    ])
    if (!gameData) return errorResponse('Unauthorized', 401, requestId)
    const gameDataMs = performance.now() - startedAt
    const serializationStartedAt = performance.now()
    const wire = collection ? { ...gameData, ...collection } : gameData
    const body = JSON.stringify(wire)
    const serializationMs = performance.now() - serializationStartedAt
    const totalMs = performance.now() - requestStartedAt
    if (process.env.GAME_PERFORMANCE_LOGS === 'true') {
      console.info(
        JSON.stringify({
          event: 'game-sync',
          requestId,
          scope: domains !== null ? `domains:${domains.join(',')}` : scope,
          authenticationMs,
          gameDataMs,
          serializationMs,
          totalMs,
          responseBytes: Buffer.byteLength(body),
          pokemonRows: collection?.pokemonDelta?.rows.length ?? wire.pokemon?.length,
          pokemonDelta: 'pokemonDelta' in wire,
        }),
      )
    }
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
        'x-request-id': requestId,
        'Server-Timing': [
          `game-data;dur=${gameDataMs.toFixed(1)}`,
          `auth;dur=${authenticationMs.toFixed(1)}`,
          `serialize;dur=${serializationMs.toFixed(1)}`,
          `total;dur=${totalMs.toFixed(1)}`,
        ].join(', '),
      },
    })
  } catch (error) {
    console.error(`[${requestId}] Error syncing game data:`, error)
    return errorResponse('Internal Server Error', 500, requestId)
  }
}
