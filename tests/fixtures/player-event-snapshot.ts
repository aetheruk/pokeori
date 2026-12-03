import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import type { GameEventDefinition } from '@/utilities/events/model'

mock.module('server-only', () => ({}))
mock.module('@payload-config', () => ({ default: {} }))

const user = { id: 'trainer', skills: {} }
let authenticated = true
let allowed = true
let scheduleReads = 0
let schedule: GameEventDefinition[] = []
const calls: string[] = []
const payload = {
  findByID: async ({ collection }: { collection: string }) => {
    calls.push(collection)
    return user
  },
  find: async ({ collection }: { collection: string }) => {
    calls.push(collection)
    return { docs: [] }
  },
}

const requestContext = await import('@/utilities/game-request-context')
mock.module('@/utilities/game-request-context', () => ({
  ...requestContext,
  getGameRequestContext: async () => ({ payload, user: authenticated ? user : null }),
}))
const integrity = await import('@/utilities/game-integrity')
mock.module('@/utilities/game-integrity', () => ({
  ...integrity,
  checkActionRateLimit: async () => ({ allowed }),
}))
const eventServer = await import('@/utilities/events/server')
mock.module('@/utilities/events/server', () => ({
  ...eventServer,
  loadGameEvents: async () => {
    scheduleReads++
    return schedule
  },
  eligibleGameEvents: async (candidate: typeof user, definitions: GameEventDefinition[]) => {
    assert.equal(candidate, user)
    assert.equal(definitions, schedule)
    return definitions
  },
}))

const { getPlayerEvents } = await import('@/utilities/events/actions')
assert.deepEqual(await getPlayerEvents(), {
  announcements: [],
  content: [],
  participation: [],
})
assert.equal(scheduleReads, 1)
assert.deepEqual(calls, [])

const now = Date.now()
schedule = [{
  id: 'outbreak',
  name: 'Outbreak',
  status: 'published',
  revision: 1,
  visibleAt: new Date(now - 1000).toISOString(),
  startAt: new Date(now - 1000).toISOString(),
  endAt: new Date(now + 60_000).toISOString(),
  title: 'Outbreak',
  description: 'Discover Pokémon',
  icon: { type: 'item', id: 'poke-ball' },
  notify: false,
  notificationBody: '',
  requirements: [],
  content: [],
  modifiers: [],
}]
const snapshot = await getPlayerEvents()
assert.equal(snapshot.announcements[0]?.id, 'outbreak')
assert.equal(snapshot.announcements[0]?.phase, 'active')
assert.deepEqual(calls.sort(), ['event-participation', 'users'])
assert.equal(scheduleReads, 2)

allowed = false
await assert.rejects(getPlayerEvents, /wait before trying again/)
authenticated = false
await assert.rejects(getPlayerEvents, /sign in/)
assert.equal(scheduleReads, 2)
console.log('Player event snapshot checks passed')
