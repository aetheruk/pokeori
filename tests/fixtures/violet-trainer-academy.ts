import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { items } from '@/data/items'
import { RAPID_JIM_ID } from '@/data/named-pokemon'
import type { Pokemon, User } from '@/payload-types'
import { violetCityTasks } from '@/data/tasks/entries/violet-city'
import type { RequirementData } from '@/utilities/requirements'
import { getTaskProgress } from '@/utilities/tasks/task-logic'

const user = { id: 'academy-test' } as User
const academy = violetCityTasks.find(({ id }) => id === 'violet-trainer-academy')!
const returns = violetCityTasks.find(({ id }) => id === 'violet-rapid-jim-returns')!
const lamp = items.find(({ id }) => id === 'magical-lamp')!
const lampBattleId = lamp.effects!.startBattle!.id
let inventory: Record<string, number> = {}
let completed: Record<string, { count: number; completedAt: string }> = {}
let battleResults: RequirementData['battleResults'] = []
const jim = { id: 'jim', speciesId: 69, namedPokemonId: RAPID_JIM_ID, isCompanion: false } as Pokemon
const lookalike = { id: 'other', speciesId: 69, name: 'Rapid Jim', isCompanion: true } as Pokemon
const pokemon = [jim, lookalike]
const stamp = (id: string) => {
  completed[id] = { completedAt: new Date().toISOString(), count: 1 }
}
const getData = () => ({
  user, battleResults, pokemon,
  inventory: Object.entries(inventory).filter(([, qty]) => qty > 0).map(([itemId, quantity]) => ({ itemId, quantity })),
  completedTasks: Object.entries(completed).map(([taskId, data]) => ({ taskId, ...data })),
} as RequirementData)
const payload = {
  findByID: async () => user,
  find: async () => ({ docs: [] }),
  update: async () => user,
  delete: async () => { throw new Error('Rapid Jim must not be consumed') },
}
mock.module('server-only', () => ({}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/data/tasks', () => ({ tasks: violetCityTasks }))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_id: string, rewards: { targetId: string; quantity: number }[]) => {
    for (const { targetId, quantity } of rewards) inventory[targetId] = (inventory[targetId] ?? 0) + quantity
    return { summary: {} }
  },
}))
mock.module('@/utilities/game-data', () => ({ getGameUserData: async () => getData() }))
mock.module('@/utilities/expeditions/server', () => ({
  grantExpeditionLivesForTask: async () => 0,
  grantExpeditionSafariBallsForTask: async () => 0,
  getExpeditionTaskStepStatusForUser: async () => 'not-in-expedition',
  isCurrentExpeditionTask: async () => true,
  recordExpeditionActivityResult: async () => ({}),
}))
mock.module('@/utilities/user-state', () => ({
  getUserCompletedTasksMap: async () => structuredClone(completed),
  setUserCompletedTasksMap: async (_p: unknown, _u: unknown, map: typeof completed) => { completed = map },
  getUserInventoryMap: async () => structuredClone(inventory),
  setUserInventoryMap: async (_p: unknown, _u: unknown, map: typeof inventory) => { inventory = map },
}))
mock.module('@/utilities/redis', () => ({ redis: {} }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }), releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (_options: unknown, operation: (context: { payload: typeof payload; req: object }) => unknown) =>
    operation({ payload, req: {} }),
  getEconomyActionErrorMessage: () => 'failed',
}))

const { completeTask } = await import('@/utilities/tasks/actions')
const attempt = (id: string) => completeTask(id, [], crypto.randomUUID())
battleResults = [{ battleId: lampBattleId, wins: 0, losses: 1 }]
inventory[lamp.id] = 1
assert.equal((await attempt(academy.id)).success, false, 'must explore Violet')
stamp('explore-violet-city')
inventory = {}
assert.equal((await attempt(academy.id)).success, false, 'must still own lamp')
inventory[lamp.id] = 1
battleResults = [
  { battleId: lampBattleId, wins: 1, losses: 0 },
  { battleId: 'route-31-bug-catcher-wade', wins: 0, losses: 1 },
]
assert.equal((await attempt(academy.id)).success, false, 'a win or unrelated loss is not sufficient')
battleResults[0].losses = 1
assert.equal((await attempt(academy.id)).success, true)
assert.equal(inventory[lamp.id], 1, 'first conversation does not take the lamp')
assert.equal((await attempt(returns.id)).success, false, 'ordinary named Bellsprout and inactive Jim are not sufficient')
assert.deepEqual(getTaskProgress(getData(), returns).criteriaProgress.map(({ secret, completed }) => [!!secret, completed]), [[false, true], [false, false]])
lookalike.isCompanion = false
jim.isCompanion = true
assert.equal(getTaskProgress(getData(), returns).criteriaMet, true)
inventory[lamp.id] = 0
assert.equal((await attempt(returns.id)).success, false, 'the lamp is still required at turn-in')
inventory[lamp.id] = 2
assert.equal((await attempt(returns.id)).success, true)
assert.equal(inventory[lamp.id], 1, 'takes exactly one lamp')
assert.equal(inventory['ev-scanner'], 1)
assert.equal(jim.isCompanion, true)
assert.equal((await attempt(returns.id)).success, false, 'cannot claim again')
assert.equal(inventory[lamp.id], 1)
