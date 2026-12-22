import { describe, expect, test } from 'bun:test'
import { buildPublicTrainerSummaries } from '@/utilities/trainers/public-summary'
import {
  createPublicCountCache,
  getPublicCountCache,
  PUBLIC_TRAINER_COUNTS_TTL,
  type PublicCountRedisTransport,
} from '@/utilities/trainers/public-count-cache'

const one = '010101010101010101010101'
const two = '020202020202020202020202'
const viewerA = '030303030303030303030303'
const viewerB = '040404040404040404040404'

function storage() {
  let now = 0
  const values = new Map<string, { value: string; expires: number }>()
  const calls = { read: 0, write: 0, keys: [] as string[] }
  const transport: PublicCountRedisTransport = {
    async mget(keys) {
      calls.read++
      calls.keys = keys
      return keys.map((k) => {
        const row = values.get(k)
        return row && row.expires > now ? row.value : null
      })
    },
    async setExpiring(entries) {
      calls.write++
      for (const { key, value, ttlSeconds } of entries)
        values.set(key, { value, expires: now + ttlSeconds })
    },
  }
  return {
    transport,
    calls,
    values,
    advance(seconds: number) {
      now += seconds
    },
  }
}

function world() {
  const calls: { title: string; ids: string[] }[] = []
  let count = 1
  let level = 5
  const payload = {
    async find(args: any) {
      const ids: string[] =
        args.collection === 'pokemon'
          ? args.where.and[0].user.in
          : args.where.user.in
      calls.push({ title: args.collection, ids })
      const docs = ids.flatMap<Record<string, unknown>>((user) => {
        if (args.collection === 'user-tcg-cards')
          return Array.from({ length: count }, (_, i) => ({
            user,
            cardId: 'base1-' + i,
          }))
        if (args.collection === 'user-pokedex-entries')
          return [{ user, seen: false, caught: true }]
        return [
          {
            user,
            speciesId: 1,
            formId: '1',
            level,
            assignedMoves: ['not-public'],
          },
        ]
      })
      return { docs }
    },
  }
  const read = (
    requested = [one],
    cache?: ReturnType<typeof createPublicCountCache>,
    id = viewerA,
  ) =>
    buildPublicTrainerSummaries({
      payload,
      trainers: requested.map((id) => ({ id, trainerName: 'A' })) as any,
      viewer: {
        id,
        friends: id === viewerA ? [one] : [],
        friendRequests:
          id === viewerB ? [{ from: one, to: viewerB, status: 'pending' }] : [],
      } as any,
      countsCache: cache,
    })

  return {
    read,
    calls,
    update() {
      count++
      level++
    },
  }
}

describe('optional public trainer count cache', () => {
  test('defaults off even when Redis is configured', () => {
    const saved = process.env.POKEORI_PUBLIC_TRAINER_COUNTS_CACHE
    delete process.env.POKEORI_PUBLIC_TRAINER_COUNTS_CACHE
    try {
      expect(getPublicCountCache()).toBeUndefined()
    } finally {
      if (saved === undefined)
        delete process.env.POKEORI_PUBLIC_TRAINER_COUNTS_CACHE
      else process.env.POKEORI_PUBLIC_TRAINER_COUNTS_CACHE = saved
    }
  })

  test('cold reads batch, warm reads avoid two Mongo queries, and live viewer/party stay separate', async () => {
    const redis = storage()
    const cache = createPublicCountCache(redis.transport)
    const app = world()
    const cold = await app.read([one, two], cache)
    expect(app.calls.map((c) => c.ids)).toEqual([
      [one, two],
      [one, two],
      [one, two],
    ])
    expect(app.calls).toHaveLength(3)
    expect(redis.calls.read).toBe(1)
    expect(redis.calls.write).toBe(1)
    for (const value of redis.values.values()) {
      expect(JSON.parse(value.value)).toEqual({
        uniqueCards: 1,
        pokedexSeen: 1,
        pokedexCaught: 1,
      })
      expect(value.expires).toBe(PUBLIC_TRAINER_COUNTS_TTL)
    }
    expect(cold[0].isFriend).toBe(true)
    expect(cold[0].hasPendingRequest).toBe(false)
    expect(cold[0].battleTeam[0].level).toBe(5)
    app.update()
    app.calls.length = 0
    const warm = await app.read([one], cache, viewerB)
    expect(app.calls).toEqual([{ title: 'pokemon', ids: [one] }])
    expect(warm[0].stats.uniqueCards).toBe(1)
    expect(warm[0].battleTeam[0].level).toBe(6)
    expect(warm[0].battleTeam[0]).not.toHaveProperty('assignedMoves')
    expect(warm[0].isFriend).toBe(false)
    expect(warm[0].hasPendingRequest).toBe(true)
    expect(await app.read([], cache, viewerB)).toEqual([])
    expect(redis.calls.read).toBe(2)
  })

  test('misses query only missing subjects and expire back to canonical values', async () => {
    const redis = storage()
    const cache = createPublicCountCache(redis.transport)
    const app = world()
    await app.read([one], cache)
    app.update()
    app.calls.length = 0
    const partial = await app.read([one, two], cache)
    expect(
      app.calls.filter((c) => c.title !== 'pokemon').map((c) => c.ids),
    ).toEqual([[two], [two]])
    expect(partial.map((r) => r.stats.uniqueCards)).toEqual([1, 2])
    redis.advance(PUBLIC_TRAINER_COUNTS_TTL)
    const refreshed = await app.read([one, two], cache)
    expect(refreshed.map((r) => r.stats.uniqueCards)).toEqual([2, 2])
  })

  test('outages, hangs, malformed entries and write failures never replace canonical reads', async () => {
    for (const mget of [
      async () => {
        throw Error('offline')
      },
      () => new Promise<never>(() => {}),
      async () => ['{"pokedexSeen":0,"pokedexCaught":1,"uniqueCards":4}'],
    ]) {
      const cache = createPublicCountCache(
        {
          mget,
          async setExpiring() {
            throw Error('offline')
          },
        },
        5,
      )
      const app = world()
      const result = await app.read([one], cache)
      expect(result[0].stats).toEqual({
        uniqueCards: 1,
        pokedexSeen: 1,
        pokedexCaught: 1,
      })
      expect(app.calls).toHaveLength(3)
    }
  })
})
