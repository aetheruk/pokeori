import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { CARELESS_TRAINER_TASK_ID } from '@/data/first-partner-recovery'
import { palletTownTasks } from '@/data/tasks/entries/pallet-town'
import type { Reward } from '@/data/types'

const id = CARELESS_TRAINER_TASK_ID
const user = { id: 'test-player', maxPokemon: 1, currency: {} }
const completions: Record<string, { count: number; completedAt: string }> = {
  'starter-cyndaquil': { count: 1, completedAt: '2026-01-01T00:00:00.000Z' },
}
let roster: any[] = []
let eggs = 1
let savedReward: Reward | undefined
let grants = 0
const payload = {
  findByID: async () => user,
  find: async () => ({ docs: roster }),
  count: async () => ({ totalDocs: eggs }),
  update: async () => user,
}
mock.module('server-only', () => ({}))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('@payload-config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/utilities/events/server', () => ({
  getEffectiveContent: async (_type: string, taskId: string) => palletTownTasks.find((task) => task.id === taskId),
}))
mock.module('@/utilities/events/participation', () => ({ resolveEventTaskClaim: async () => undefined }))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_user: string, rewards: Reward[]) => {
    grants++
    assert.equal(rewards.length, 1)
    savedReward = rewards[0]
    return { summary: { pokemon: [{ speciesId: Number(savedReward.targetId) }] } }
  },
}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => eggs }))
mock.module('@/utilities/game-data', () => ({ getGameUserData: async () => ({
  completedTasks: Object.entries(completions).map(([taskId, row]) => ({ taskId, ...row })),
  pokemon: [], inventory: [],
}) }))
mock.module('@/utilities/expeditions/server', () => ({
  grantExpeditionLivesForTask: async () => 0,
  grantExpeditionSafariBallsForTask: async () => 0,
  getExpeditionTaskStepStatusForUser: async () => 'not-in-expedition',
  recordExpeditionActivityResult: async () => ({}),
}))
const actualUserState = await import('@/utilities/user-state')
mock.module('@/utilities/user-state', () => ({
  ...actualUserState,
  getUserCompletedTasksMap: async () => structuredClone(completions),
  setUserCompletedTasksMap: async (_p: any, _u: any, map: any) => Object.assign(completions, map),
}))
mock.module('@/utilities/redis', () => ({ redis: {} }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (_options: any, operation: any) => operation({ payload, req: {} }),
  getEconomyActionErrorMessage: (e: any) => e.message,
}))

const { completeTask } = await import('@/utilities/tasks/actions')
const claim = (request: string) => completeTask(id, [], request)
assert.match((await claim('full')).message || '', /Make room/)
assert.equal(Object.hasOwn(completions, id), false)
eggs = 0
roster = [{ obtainedMethod: 'starter', fusedIntoPokemonId: 'other' }]
assert.match((await claim('fused')).message || '', /still have your first partner/)
assert.equal(grants, 0)
roster = []
assert.equal((await claim('eligible')).success, true)
assert.equal(savedReward?.targetId, '155')
assert.equal(savedReward?.pokemonData?.level, 5)
assert.equal(savedReward?.pokemonData?.obtainedSourceId, 'starter-cyndaquil')
assert.equal(savedReward?.pokemonData?.obtainedMethod, 'starter')
assert.equal(completions[id]?.count, 1)
assert.equal((await claim('repeat')).success, false)
assert.equal(grants, 1)
