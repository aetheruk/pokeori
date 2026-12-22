import { expect, test } from 'bun:test'
import { encodeCollection } from '@/utilities/pokemon/collection-revisions'
import { collectionRevision, decodeCollection } from '@/utilities/pokemon/collection-wire'
import type { Pokemon } from '@/payload-types'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'

const roster = Array.from({ length: 500 }, (_, i) =>
  ({ id: String(i), level: 7, formId: '1', identified: false }) as Pokemon)

test('incremental collection handles catches, edits, release and reordering', () => {
  const first = encodeCollection('A', roster, 'initial')
  expect(decodeCollection(first)).toBe(true)
  const base = collectionRevision(roster)!
  const next = [{ ...roster[0]!, id: 'caught' }, ...roster.slice(2).reverse(),
    { ...roster[0]!, level: 10 }]
  const delta = encodeCollection('A', next, base)
  expect(delta.pokemonDelta?.rows.filter(row => typeof row !== 'number')).toHaveLength(2)
  expect(decodeCollection(delta, [...roster])).toBe(false)
  expect(decodeCollection(delta, roster)).toBe(true)
  expect(delta.pokemon).toEqual(next)
  expect(delta.pokemon![1]).toBe(roster.at(-1)!)
  const unchanged = encodeCollection('A', next, collectionRevision(delta.pokemon)!)
  expect(decodeCollection(unchanged, delta.pokemon)).toBe(true)
  expect(unchanged.pokemon).toBe(delta.pokemon!)
})

test('expired, foreign, stale and small collections get full responses', () => {
  const start = encodeCollection('B', roster, 'initial', 0)
  expect(encodeCollection('C', roster, start.pokemonRevision!, 1).pokemon).toBe(roster)
  expect(encodeCollection('B', roster, start.pokemonRevision!, 700000).pokemon).toBe(roster)
  expect(encodeCollection('B', roster, start.pokemonRevision!, 700001).pokemon).toBe(roster)
  expect(encodeCollection('B', [], start.pokemonRevision!).pokemon).toEqual([])
})

test('store negotiates deltas and recovers a mismatched base with a full read', async () => {
  const original = globalThis.fetch
  const store = useGameAccountStore.getState()
  store.resetForAccount('D')
  const requests: Array<string | null> = []
  globalThis.fetch = (async (path: string) => {
    const base = new URL(path, 'https://example.test').searchParams.get('pokemonBase')
    requests.push(base)
    const wire = base ? encodeCollection('D', roster, base) : { pokemon: roster }
    if (requests.length === 3 && wire.pokemonDelta) wire.pokemonDelta.base = 'invalid'
    return Response.json({ user: { id: 'D' }, ...wire })
  }) as unknown as typeof fetch
  try {
    await store.ensureDomains(['pokemon'])
    await store.ensureDomains(['pokemon'], { force: true })
    const result = await store.ensureDomains(['pokemon'], { force: true })
    expect(requests).toEqual(['initial', expect.any(String), expect.any(String), null])
    expect(result?.pokemon).toEqual(roster)
  } finally {
    globalThis.fetch = original
    store.resetForAccount(null)
  }
})
