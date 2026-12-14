import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import {
  DETERMINATION_TASK_ID as determination,
  EXPLORE_SPROUT_TOWER_TASK_ID as explore,
  LOSS_OF_AN_ONIX_TASK_ID as loss,
  SAGE_NEALS_TRIAL_TASK_ID as neal,
  SAGE_TROYS_TRIAL_TASK_ID as trial,
  SPROUT_TOWER_2F_BATTLE_ID as floorBattle,
  SPROUT_TOWER_ENTRY_TASK_ID as tower,
  TRAINING_WITH_SIX_SAGES_TASK_ID as training,
  VIOLET_CITY_GYM_TASK_ID as gym,
  VIOLET_MYSTERIOUS_GIRL_TASK_ID as girl,
  VIOLET_SWAYING_SAGE_TASK_ID as sage,
} from '@/data/johto-sprout-tower'
import { subCategories } from '@/data/sub-region-map'
import { OLIGARCH_RON_ID } from '@/data/named-pokemon'
import { sproutTowerStoryTasks } from '@/data/tasks/entries/sprout-tower'
import { EXPLORE_VIOLET_CITY_TASK_ID } from '@/data/violet-mart'
import type { Pokemon, User } from '@/payload-types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const user = { id: 'sprout-tower-test', currency: { pokedollars: 1000 } } as User
let completed: Record<string, { count: number; completedAt: string }> = {}
let currencyWrites = 0
let pokemon: Array<Partial<Pokemon>> = []
const deleted: string[] = []
let battleResults: Array<{ battleId: string; wins: number; losses: number }> = []
const stamp = (id: string) => { completed[id] = { completedAt: new Date().toISOString(), count: 1 } }
const getData = () => ({
  user, pokemon, inventory: [], battleResults,
  completedTasks: Object.entries(completed).map(([taskId, data]) => ({ taskId, ...data })),
} as unknown as RequirementData)
const payload = {
  findByID: async () => user,
  find: async () => ({ docs: [] }),
  delete: async ({ collection, id }: { collection: string; id: string }) => {
    assert.equal(collection, 'pokemon')
    deleted.push(id)
    pokemon = pokemon.filter((entry) => entry.id !== id)
  },
  update: async ({ data }: { data: Partial<User> }) => {
    if (data.currency) { currencyWrites++; user.currency = data.currency }
    return user
  },
}
mock.module('server-only', () => ({}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/data/tasks', () => ({ tasks: sproutTowerStoryTasks }))
mock.module('@/utilities/rewards/reward-logic', () => ({ grantRewards: async () => ({ summary: {} }) }))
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
  getUserInventoryMap: async () => ({}),
  setUserInventoryMap: async () => {},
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
const attempt = (id: string, selected: string[] = []) => completeTask(id, selected, crypto.randomUUID())
const mapUnlocked = () => subCategories['Sprout Tower'].unlockRequirements!.every((req) => checkRequirement(getData(), req))
assert.equal((await attempt(gym)).success, false)
stamp(EXPLORE_VIOLET_CITY_TASK_ID)
assert.equal((await attempt(girl)).success, false)
assert.equal((await attempt(gym)).success, true)
assert.equal((await attempt(sage)).success, false)
assert.equal((await attempt(girl)).success, true)
assert.equal(mapUnlocked(), false)
assert.equal((await attempt(tower)).success, false)
assert.equal((await attempt(sage)).success, true)
assert.equal(mapUnlocked(), true)
assert.equal(currencyWrites, 0)
user.currency = { pokedollars: 499 }
assert.equal((await attempt(tower)).success, false)
assert.equal(user.currency.pokedollars, 499)
user.currency.pokedollars = 500
assert.equal((await attempt(tower)).success, true)
assert.equal(user.currency.pokedollars, 0)
assert.equal(completed[tower]?.count, 1)
user.currency.pokedollars = 600
assert.equal((await attempt(tower)).success, false)
assert.equal(currencyWrites, 1)
assert.equal(user.currency.pokedollars, 600)
user.currency.pokedollars = 5_000
assert.equal((await attempt(trial)).success, false)
assert.equal((await attempt(training)).success, false)
assert.equal((await attempt(explore)).success, true)
assert.equal(currencyWrites, 1)
assert.equal(user.currency.pokedollars, 5_000)
user.currency.pokedollars = 4_999
assert.equal((await attempt(training)).success, false)
assert.equal(user.currency.pokedollars, 4_999)
user.currency.pokedollars = 5_000
assert.equal((await attempt(training)).success, true)
assert.equal(user.currency.pokedollars, 0)
assert.equal(completed[training]?.count, 1)
user.currency.pokedollars = 9_999
assert.equal((await attempt(training)).success, false)
assert.equal(currencyWrites, 2)

assert.equal((await attempt(neal)).success, false)

pokemon = [
  { id: 'ron', speciesId: 95, formId: '95', namedPokemonId: OLIGARCH_RON_ID, releaseLocked: true },
  { id: 'starter', speciesId: 95, formId: '95', obtainedMethod: 'starter' },
  { id: 'rattata', speciesId: 19, formId: '19' },
]
assert.equal((await attempt(loss, ['ron'])).success, false)
assert.equal((await attempt(trial)).success, true)
assert.equal((await attempt(loss, ['ron'])).success, false)
pokemon.push({ id: 'wild-onix', speciesId: 95, formId: '95' }, { id: 'second-onix', speciesId: 95, formId: '95' })
assert.equal((await attempt(loss)).success, false)
for (const id of ['ron', 'starter', 'rattata']) assert.equal((await attempt(loss, [id])).success, false)
assert.deepEqual(deleted, [])
assert.equal((await attempt(loss, ['wild-onix'])).success, true)
assert.equal(completed[loss]?.count, 1)
assert.equal((await attempt(loss, ['second-onix'])).success, false)
assert.deepEqual(deleted, ['wild-onix'])
assert.deepEqual(pokemon.map(({ id }) => id), ['ron', 'starter', 'rattata', 'second-onix'])
assert.equal(currencyWrites, 2)

const hasSecondFloor = () => checkRequirement(getData(), { type: 'task_completed', targetId: neal })
assert.equal(hasSecondFloor(), false)
assert.equal((await attempt(determination)).success, false)
assert.equal((await attempt(neal)).success, true)
assert.equal(hasSecondFloor(), true)
battleResults = [{ battleId: floorBattle, wins: 24, losses: 100 }, { battleId: 'route-31-battle', wins: 100, losses: 0 }]
assert.equal((await attempt(determination)).success, false)
battleResults[0].wins++
assert.equal((await attempt(determination)).success, true)
assert.equal((await attempt(determination)).success, false)
assert.equal(user.currency.pokedollars, 9_999)
