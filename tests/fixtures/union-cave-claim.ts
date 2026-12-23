import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { EXPLORE_UNION_CAVE_TASK_ID } from '@/data/route-32'
import { unionCaveTasks } from '@/data/tasks/entries/union-cave'
import type { User } from '@/payload-types'
import type { RequirementData } from '@/utilities/requirements'

const [seller, first, second] = unionCaveTasks
const user = { id: 'union-cave-test', currency: {}, skills: {} } as User
let inventory: Record<string, number> = { 'old-rod': 1 }
let completed: Record<string, { count: number; completedAt: string }> = {}
let pokedex: RequirementData['pokedex'] = []
const writes: number[] = []
const stamp = (id: string) => { completed[id] = { count: 1, completedAt: new Date().toISOString() } }
const getData = () => ({
  user, pokedex, pokemon: [], tcg: [], battleResults: [], locationEncounterResults: [], gameResults: [], fieldResearchResults: [],
  inventory: Object.entries(inventory).filter(([, qty]) => qty > 0).map(([itemId, quantity]) => ({ itemId, quantity })),
  completedTasks: Object.entries(completed).map(([taskId, record]) => ({ taskId, ...record })),
} as RequirementData)
const payload = {
  findByID: async () => structuredClone(user),
  find: async () => ({ docs: [] }),
  update: async () => user,
}

mock.module('server-only', () => ({}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/utilities/game-data', () => ({ getGameUserData: async () => getData() }))
mock.module('@/utilities/weather', () => ({
  ensureUserWeatherSlot: async () => ({ slot: 1, updatedAt: new Date().toISOString() }),
  ensureUserWeatherSlotForRead: async () => ({ slot: 1, updatedAt: new Date().toISOString() }),
  resolveRequirementWeather: () => 'clear',
}))
mock.module('@/utilities/expeditions/server', () => ({
  grantExpeditionLivesForTask: async () => 0,
  grantExpeditionSafariBallsForTask: async () => 0,
  getExpeditionTaskStepStatusForUser: async () => 'not-in-expedition',
  isCurrentExpeditionTask: async () => true,
  recordExpeditionActivityResult: async () => ({}),
}))
const actual = await import('@/utilities/user-state')
mock.module('@/utilities/user-state', () => ({
  ...actual,
  getUserCompletedTasksMap: async () => structuredClone(completed),
  setUserCompletedTasksMap: async (_p: unknown, _u: unknown, map: typeof completed) => { completed = map },
  getUserInventoryMap: async () => structuredClone(inventory),
  setUserInventoryMap: async (_p: unknown, _u: unknown, map: typeof inventory) => {
    inventory = map
    writes.push(inventory['old-rod'] || 0)
  },
}))
mock.module('@/utilities/redis', () => ({ redis: {} }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (_options: unknown, operation: (context: { payload: typeof payload; req: object }) => unknown) =>
    operation({ payload, req: {} }),
  getEconomyActionErrorMessage: () => 'failed',
}))

const { completeTask } = await import('@/utilities/tasks/actions')
const attempt = (id: string) => completeTask(id, [], crypto.randomUUID())
assert.equal((await attempt(seller.id)).success, false)
assert.equal((await attempt(first.id)).success, false)
stamp(EXPLORE_UNION_CAVE_TASK_ID)
assert.equal((await attempt(seller.id)).success, true)
assert.equal((await attempt(first.id)).success, false)
pokedex = [{ speciesId: 129, formId: '129', seen: true, caught: true }, { speciesId: 130, formId: '130', seen: true, caught: true }]
assert.equal((await attempt(second.id)).success, false, 'cannot skip the first conversation')
assert.equal((await attempt(first.id)).success, true)
assert.equal(inventory['old-rod'], 1)
inventory['old-rod'] = 0
assert.equal((await attempt(second.id)).success, false, 'must hand over a rod')
inventory['old-rod'] = 1
const result = await attempt(second.id)
assert.equal(result.success, true)
assert.deepEqual(writes, [0, 1], 'consume then restore using the real unique-item reward grant')
assert.equal(inventory['old-rod'], 1)
assert.deepEqual(result.rewards?.items, [{ id: 'old-rod', name: 'Old Rod', quantity: 1 }])
assert.equal((await attempt(second.id)).success, false, 'no repeat exchange')
assert.deepEqual(writes, [0, 1])
