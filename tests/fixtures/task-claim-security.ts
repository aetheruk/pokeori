import { mock } from 'bun:test'
import { ilexForestTasks } from '@/data/tasks/entries/ilex-forest'
import { ILEX_FAR_AND_FETCHD_TASK_ID, ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID } from '@/data/ilex-forest'
import { AZALEA_MYSTERIOUS_GIRL_TASK_ID } from '@/data/route-33'
import { AZALEA_HARVEST_CARD_ID } from '@/data/azalea-harvest'
import { strict as assert } from 'node:assert'
import { AZALEA_FOREST_FIRES_TASK_ID, AZALEA_CHARCOAL_EXCHANGE_TASK_ID, azaleaTownTasks } from '@/data/tasks/entries/azalea-town'
import { AZALEA_SLOW_SUCCESS_TASK_ID } from '@/data/slowpoke-well'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import { JOHTO_PROFESSORS_IMPULSE_TASK_ID, JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID, JOHTO_IT_HATCHED_TASK_ID } from '@/data/johto-crystal-investigation'

const daily: any = {
  id: 'daily-1', repeatable: false, daily: true, requirements: [], criteria: [],
  rewards: [{ type: 'currency', targetId: 'crystals', quantity: 10 }],
}
const passwordTask = { ...daily, id: 'pewter-school-glitch-teacher', daily: false }
const user: any = {
  id: 'audit-user', currency: {}, activeDailyTasks: [daily],
  lastDailyRefresh: new Date().toISOString(),
}
const proofs = new Map<string, unknown>()
const completedTasks: Record<string, any> = {}
let inventory: Record<string, number> = {}
let grants = 0
let pokemon: any[] = []
let explorerXp = 0
const payload: any = {
  findByID: async ({ collection }: any) => collection === 'users' ? structuredClone(user) : null,
  find: async () => ({ docs: [] }),
  delete: async ({ collection, id }: any) => { assert.equal(collection, 'pokemon'); assert(pokemon.some(p => p.id === id)); pokemon = pokemon.filter(p => p.id !== id) },
  update: async ({ data }: any) => Object.assign(user, structuredClone(data)),
}
mock.module('server-only', () => ({}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/data/tasks', () => ({ tasks: [passwordTask, ...newBarkTownTasks, ...azaleaTownTasks, ...ilexForestTasks] }))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_user: any, rewards: any[]) => {
    grants++;
    for (const reward of rewards ?? []) {
      if (reward.type === 'item' && ['unstable-charcoal', AZALEA_HARVEST_CARD_ID].includes(reward.targetId)) {
        inventory[reward.targetId] = (inventory[reward.targetId] || 0) + reward.quantity
      }
      if (reward.type === 'xp' && reward.skill === 'catching') explorerXp += reward.quantity
    }
    return { summary: {} }
  },
}))
mock.module('@/utilities/rewards/conditional-rewards', () => ({ filterEligibleRewards: (rewards: any) => rewards }))
mock.module('@/utilities/game-data', () => ({ getGameUserData: async () => ({
  user, completedTasks: Object.entries(completedTasks).map(([taskId, completion]) => ({ taskId, ...completion })),
  pokemon: [...pokemon], inventory: Object.entries(inventory).map(([itemId, quantity]) => ({ itemId, quantity })),
}) }))
mock.module('@/utilities/requirements/analysis', () => ({ analyzeRequirements: () => [] }))
mock.module('@/utilities/expeditions/server', () => ({
  grantExpeditionLivesForTask: async () => 0,
  grantExpeditionSafariBallsForTask: async () => 0,
  getExpeditionTaskStepStatusForUser: async () => 'not-in-expedition',
  isCurrentExpeditionTask: async () => true,
  recordExpeditionActivityResult: async () => ({}),
}))
mock.module('@/utilities/pokemon/origin', () => ({ resolveTaskPokemonOrigin: () => undefined }))
mock.module('@/utilities/user-state', () => ({
  getUserCompletedTasksMap: async () => completedTasks,
  setUserCompletedTasksMap: async (_p: any, _u: any, map: any) => Object.assign(completedTasks, map),
  getUserInventoryMap: async () => ({ ...inventory }),
  setUserInventoryMap: async (_p: any, _u: any, map: any) => { inventory = { ...map } },
}))
mock.module('@/utilities/redis', () => ({ redis: {
  get: async (key: string) => proofs.get(key),
  set: async (key: string, value: unknown) => { proofs.set(key, value); return 'OK' },
} }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }), releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (_options: any, operation: any) => operation({ payload, req: {} }),
  getEconomyActionErrorMessage: () => 'failed',
}))

const { completeTask, validateEnterModalPassword } = await import('@/utilities/tasks/actions')
assert.equal((await completeTask('daily-1', [], 'first-request')).success, true)
assert.equal(grants, 1)
assert.equal((await completeTask('daily-1', [], 'different-request')).success, false)
assert.equal(grants, 1)

user.activeDailyTasks = [{ ...daily, completed: false }]
user.lastDailyRefresh = '2020-01-01T00:00:00.000Z'
assert.equal((await completeTask('daily-1', [], 'stale-day')).success, false)
assert.equal(grants, 1)
user.lastDailyRefresh = new Date().toISOString()
assert.equal((await completeTask('daily-1', [], 'new-day')).success, true)
assert.equal(grants, 2)

assert.equal((await completeTask(passwordTask.id, [], 'skip-dialogue')).success, false)
assert.equal((await validateEnterModalPassword(passwordTask.id, 'incorrect')).correct, false)
assert.equal((await completeTask(passwordTask.id, [], 'wrong-proof')).success, false)
assert.equal((await validateEnterModalPassword(passwordTask.id, 'missingno')).correct, true)
assert.equal((await completeTask(passwordTask.id, [], 'verified')).success, true)
assert.equal(grants, 3)

// The actual cutscene settlement must consume the recovered crystal once.
inventory = { 'shadow-crystal': 1, potion: 3 }
assert.equal((await completeTask(JOHTO_PROFESSORS_IMPULSE_TASK_ID, [], 'before-lab')).success, false)
assert.equal(inventory['shadow-crystal'], 1)
completedTasks[JOHTO_RETURNING_WITH_CRYSTAL_TASK_ID] = { count: 1 }
inventory['shadow-crystal'] = 0
assert.equal((await completeTask(JOHTO_PROFESSORS_IMPULSE_TASK_ID, [], 'missing-crystal')).success, false)
assert.equal(Object.hasOwn(completedTasks, JOHTO_PROFESSORS_IMPULSE_TASK_ID), false)
inventory['shadow-crystal'] = 1
assert.equal((await completeTask(JOHTO_PROFESSORS_IMPULSE_TASK_ID, [], 'hatch-crystal')).success, true)
assert.equal(inventory['shadow-crystal'], 0)
assert.equal(inventory.potion, 3)
assert.equal(completedTasks[JOHTO_PROFESSORS_IMPULSE_TASK_ID]?.count, 1)
assert.equal((await completeTask(JOHTO_IT_HATCHED_TASK_ID, [], 'after-hatch')).success, true)
inventory['shadow-crystal'] = 1
assert.equal((await completeTask(JOHTO_PROFESSORS_IMPULSE_TASK_ID, [], 'replay-hatch')).success, false)
assert.equal(inventory['shadow-crystal'], 1)
assert.equal(completedTasks[JOHTO_PROFESSORS_IMPULSE_TASK_ID]?.count, 1)


// The charcoal exchange uses the same server-side task settlement on every purchase.
inventory = { 'wood-scraps-t1': 60, 'wood-scraps-t2': 30, 'unstable-charcoal': 0 }
assert.equal((await completeTask(AZALEA_FOREST_FIRES_TASK_ID, [], 'before-slow-success')).success, false)
completedTasks[AZALEA_SLOW_SUCCESS_TASK_ID] = { count: 1 }
assert.equal((await completeTask(AZALEA_CHARCOAL_EXCHANGE_TASK_ID, [], 'skip-intro')).success, false)
assert.equal((await completeTask(AZALEA_FOREST_FIRES_TASK_ID, [], 'charcoal-intro')).success, true)
assert.equal((await completeTask(AZALEA_FOREST_FIRES_TASK_ID, [], 'repeat-intro')).success, false)
const charcoalGrants = grants
assert.equal((await completeTask(AZALEA_CHARCOAL_EXCHANGE_TASK_ID, [], 'exchange-first')).success, true)
assert.equal(inventory['wood-scraps-t1'], 30)
assert.equal(inventory['wood-scraps-t2'], 30)
assert.equal((await completeTask(AZALEA_CHARCOAL_EXCHANGE_TASK_ID, [], 'exchange-second')).success, true)
assert.equal(inventory['wood-scraps-t1'], 0)
assert.equal(inventory['wood-scraps-t2'], 30)
assert.equal((await completeTask(AZALEA_CHARCOAL_EXCHANGE_TASK_ID, [], 'exchange-insufficient')).success, false)
assert.equal(grants, charcoalGrants + 2)
assert.equal(inventory['unstable-charcoal'], 2)
assert.equal(completedTasks[AZALEA_CHARCOAL_EXCHANGE_TASK_ID]?.count, 2)

// The real task action must accept only the two exact named identities,
// preserve ordinary Farfetch'd and prevent duplicate settlement with fresh IDs.
const named = (id: string, namedPokemonId: string) => ({ id, speciesId: 83, formId: '83', name: namedPokemonId, namedPokemonId, releaseLocked: true, level: 35 })
pokemon = [named('far-1', 'far'), named('fetchd-1', 'fetchd'), { id: 'ordinary', speciesId: 83, formId: '83', name: 'Far', level: 40 }]
assert.equal((await completeTask(ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID, [], 'not-in-forest')).success, false)
completedTasks[AZALEA_MYSTERIOUS_GIRL_TASK_ID] = { count: 1 }
assert.equal((await completeTask(ILEX_FAR_AND_FETCHD_TASK_ID, ['far-1', 'fetchd-1'], 'skip-search')).success, false)
assert.equal((await completeTask(ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID, [], 'start-search')).success, true)
assert.equal((await completeTask(ILEX_FAR_AND_FETCHD_TASK_ID, ['ordinary', 'fetchd-1'], 'wrong-bird')).success, false)
assert.equal((await completeTask(ILEX_FAR_AND_FETCHD_TASK_ID, ['far-1'], 'missing-bird')).success, false)
assert.equal(pokemon.length, 3)
const previousXp = explorerXp
assert.equal((await completeTask(ILEX_FAR_AND_FETCHD_TASK_ID, ['far-1', 'fetchd-1'], 'return-birds')).success, true)
assert.deepEqual(pokemon.map(p => p.id), ['ordinary'])
assert.equal(inventory[AZALEA_HARVEST_CARD_ID], 25)
assert.equal(explorerXp - previousXp, 2500)
assert.equal(completedTasks[ILEX_FAR_AND_FETCHD_TASK_ID]?.count, 1)
assert.equal((await completeTask(ILEX_FAR_AND_FETCHD_TASK_ID, ['far-1', 'fetchd-1'], 'replay-return')).success, false)
assert.equal(inventory[AZALEA_HARVEST_CARD_ID], 25)
