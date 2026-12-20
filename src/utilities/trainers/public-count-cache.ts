import 'server-only'

import Redis from 'ioredis'

export type PublicTrainerCounts = {
  uniqueCards: number
  pokedexSeen: number
  pokedexCaught: number
}

export interface PublicCountCache {
  read(subjects: string[]): Promise<Map<string, PublicTrainerCounts>>
  write(values: Map<string, PublicTrainerCounts>): void
}

export type PublicCountRedisTransport = {
  mget(keys: string[]): Promise<(string | null)[]>
  setExpiring(
    entries: { key: string; value: string; ttlSeconds: number }[],
  ): Promise<unknown>
}

const PREFIX = 'cache:public-trainer-counts:v1:'
export const PUBLIC_TRAINER_COUNTS_TTL = 24
const CACHE_BATCH_SIZE = 32
const CACHE_DEADLINE_MS = 25
const OBJECT_ID = /^[0-9a-f]{24}$/i
const MAX_COUNT = 1_000_000

function decodeCounts(
  raw: string | null | undefined,
): PublicTrainerCounts | null {
  if (!raw || raw.length > 160) return null
  try {
    const { uniqueCards, pokedexSeen, pokedexCaught } = JSON.parse(raw)
    if (
      ![uniqueCards, pokedexSeen, pokedexCaught].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_COUNT,
      )
    )
      return null
    if (pokedexCaught > pokedexSeen) return null
    return { uniqueCards, pokedexSeen, pokedexCaught }
  } catch {
    return null
  }
}

async function bounded<T>(
  work: () => Promise<T>,
  timeoutMs: number,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs)
      }),
    ])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** Best-effort public display counts only. Not a cache for eligibility or writes. */
export function createPublicCountCache(
  transport: PublicCountRedisTransport,
  deadlineMs = CACHE_DEADLINE_MS,
): PublicCountCache {
  return {
    async read(subjects) {
      const ids = [
        ...new Set(subjects.filter((id) => OBJECT_ID.test(id))),
      ].slice(0, CACHE_BATCH_SIZE)
      if (!ids.length) return new Map()
      const raw = await bounded(
        () => transport.mget(ids.map((id) => PREFIX + id)),
        deadlineMs,
      )
      if (!raw || raw.length !== ids.length) return new Map()
      const counts = new Map<string, PublicTrainerCounts>()
      ids.forEach((id, index) => {
        const found = decodeCounts(raw[index])
        if (found) counts.set(id, found)
      })
      return counts
    },
    write(values) {
      const entries = [...values]
        .filter(([id]) => OBJECT_ID.test(id))
        .slice(0, CACHE_BATCH_SIZE)
        .map(([id, { uniqueCards, pokedexSeen, pokedexCaught }]) => ({
          key: PREFIX + id,
          value: JSON.stringify({ uniqueCards, pokedexSeen, pokedexCaught }),
          ttlSeconds: PUBLIC_TRAINER_COUNTS_TTL,
        }))
      if (!entries.length) return
      // Populate only after the canonical reads succeed; a cache failure cannot
      // hold the response. TTL permits small display lag, not action-state lag.
      void bounded(() => transport.setExpiring(entries), deadlineMs)
    },
  }
}

let productionCache: PublicCountCache | undefined

export function getPublicCountCache() {
  if (
    process.env.POKEORI_PUBLIC_TRAINER_COUNTS_CACHE !== 'true' ||
    !process.env.REDIS_URL
  )
    return undefined
  productionCache ??= createPublicCountCache(
    createTransport(process.env.REDIS_URL),
  )
  return productionCache
}

function createTransport(url: string): PublicCountRedisTransport {
  // A separate, lazy optional connection fails fast. The normal Redis client
  // uses longer retries for battle sessions, locks and idempotency receipts.
  let client: Redis | undefined
  let retryAt = 0
  const getClient = () => {
    if (!client && Date.now() >= retryAt) {
      const connected = new Redis(url, {
        connectTimeout: 250,
        commandTimeout: CACHE_DEADLINE_MS,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 0,
        retryStrategy: () => null,
      })
      connected.on('error', () => {
        /* cache unavailable; use Mongo */
      })
      connected.on('end', () => {
        if (client === connected) {
          client = undefined
          retryAt = Date.now() + 10_000
        }
      })
      client = connected
    }
    return client?.status === 'ready' ? client : undefined
  }
  return {
    async mget(keys) {
      const ready = getClient()
      return ready ? ready.mget(...keys) : keys.map(() => null)
    },
    async setExpiring(entries) {
      const ready = getClient()
      if (!ready) return
      const batch = ready.pipeline()
      for (const { key, value, ttlSeconds } of entries)
        batch.set(key, value, 'EX', ttlSeconds)
      await batch.exec()
    },
  }
}
