import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import type { Payload } from 'payload'

mock.module('server-only', () => ({}))
const { loadPokemonBoxInitialStateForUser } = await import('@/utilities/pokemon/box-read')

const owner = 'test-trainer'
const visibleEgg = { id: 'egg-1', rarity: 'normal', foundAt: '2026-12-20', hatchAt: '2026-12-21' }
const calls: { method: string; collection: string; where: Record<string, unknown>; limit?: number }[] = []
const row = (id: string) => ({ id, user: owner, originalTrainer: { id: owner, trainerName: 'Trainer', email: 'omit@example.test' } })
const payload = {
  find: async (query: (typeof calls)[number]) => {
    calls.push({ ...query, method: 'find' })
    if (query.collection === 'user-eggs') return { docs: [visibleEgg] }
    if (query.limit === 6) return { docs: [row('team-1')] }
    if (query.limit === 1) return { docs: [row('companion-1')] }
    return { docs: [row('box-1')], hasNextPage: true, nextPage: 2 }
  },
  count: async (query: (typeof calls)[number]) => {
    calls.push({ ...query, method: 'count' })
    return { totalDocs: query.collection === 'pokemon' ? 160 : 2 }
  },
} as unknown as Payload

const result = await loadPokemonBoxInitialStateForUser(payload, owner)
assert.equal(result.totalPokemonCount, 162, 'active held eggs count towards capacity without appearing in the box')
assert.equal(result.eggs.length, 1)
assert.equal(result.docs[0].id, 'box-1')
assert.equal(result.nextPage, 2)
assert.deepEqual(result.docs[0].originalTrainer, { id: owner, trainerName: 'Trainer' })
assert.equal(result.battleTeam[0].id, 'team-1')
assert.equal(result.companion?.id, 'companion-1')
assert.equal(calls.length, 6)
for (const call of calls) {
  assert.ok((call.where.and as unknown[]).some((entry) => JSON.stringify(entry) === JSON.stringify({ user: { equals: owner } })))
  if (call.collection === 'pokemon') assert.match(JSON.stringify(call.where), /fusedIntoPokemonId/)
}
assert.deepEqual(calls.find((entry) => entry.limit === 18)?.where.boxId, { exists: false })
