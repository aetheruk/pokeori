import { mock } from 'bun:test'
import assert from 'node:assert/strict'
mock.module('server-only', () => ({}))
const { readOwnedCollection } = await import('@/utilities/pokemon/explore-read-model')
const owner = '0123456789abcdef01234567'
const rows = Array.from({ length: 250 }, (_, i) => ({
  _id: String(i), updatedAt: new Date(1000), syncRevision: 'old', level: 1,
}))
const reads: number[] = []
const model = {
  find(query: any) {
    assert.equal(query.user, owner)
    assert.equal(query.$or.length, 3)
    const matching = rows.filter(row => !query._id || query._id.$in.includes(row._id))
    return {
      select(fields: any) {
        reads.push(fields.level ? matching.length : 0)
        return {
          sort() { return this },
          lean() { return this },
          exec: async () => matching.map(({ _id, updatedAt, syncRevision, level }) =>
            ({ _id, updatedAt, syncRevision, ...(fields.level && { level }) })),
        }
      },
    }
  },
}
const payload: any = {
  collections: { pokemon: { config: { fields: [] } } },
  db: { collections: { pokemon: model } },
}
const first = await readOwnedCollection(payload, owner, 'initial')
assert(!JSON.stringify(first).includes('syncRevision'))
rows[2]!.level = 5
rows[2]!.syncRevision = 'new'
rows.pop()
const next = await readOwnedCollection(payload, owner, first!.pokemonRevision!)
assert.deepEqual(next?.pokemonDelta?.rows[2], { id: '2', level: 5 })
assert.equal(next?.pokemonDelta?.rows.length, 249)
assert.deepEqual(reads, [250, 0, 1])
