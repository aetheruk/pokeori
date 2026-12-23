import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'

import { violetArtistTasks, VIOLET_ARTIST_TASK_ID } from '@/data/tasks/entries/violet-artist'
import { alphArtistCaught } from '@/data/ruins-of-alph'

const user: any = { id: 'artist-test', currency: {} }
let sketchedMoves = Array.from({ length: 24 }, (_, i) => `move-${i}`)
const collected: string[] = []
const proofs = new Map<string, unknown>()
const completedTasks: Record<string, any> = {}
const payload: any = {
  findByID: async ({ collection }: any) => collection === 'users' ? structuredClone(user) : null,
  find: async () => ({ docs: [] }),
  update: async ({ data }: any) => Object.assign(user, structuredClone(data)),
}
mock.module('server-only', () => ({}))
mock.module('@/utilities/day-care/eggs', () => ({ getActiveEggCount: async () => 0 }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/data/tasks', () => ({ tasks: violetArtistTasks }))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_userId: string, rewards: any[]) => {
    collected.push(...rewards.map(r => r.targetId)); return { summary: {} }
  },
}))
mock.module('@/utilities/rewards/conditional-rewards', () => ({ filterEligibleRewards: (rewards: any) => rewards }))
mock.module('@/utilities/game-data', () => ({ getGameUserData: async (_user: any, keys: string[]) => ({
  user, pokemon: [], inventory: [],
  completedTasks: Object.entries(completedTasks).map(([taskId, record]) => ({ taskId, ...record })),
  ...(keys.includes('sketchedMoves') ? { sketchedMoves: [...sketchedMoves] } : {}),
  ...(keys.includes('locationEncounterResults') ? {
    locationEncounterResults: [{ locationId: alphArtistCaught.targetId, wins: 1, losses: 0 }],
  } : {}),
}) }))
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
  getUserInventoryMap: async () => ({}), setUserInventoryMap: async () => {},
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

const { completeTask } = await import('@/utilities/tasks/actions')
assert.equal((await completeTask(VIOLET_ARTIST_TASK_ID, [], 'intro')).success, true)
const first = violetArtistTasks[1]
assert.equal((await completeTask(first.id, [], '24-moves')).success, false)
sketchedMoves.push(sketchedMoves[0])
assert.equal((await completeTask(first.id, [], 'duplicate-move')).success, false)
sketchedMoves.push('move-24')
assert.equal((await completeTask(first.id, [], '25-moves')).success, true)
assert.equal((await completeTask(first.id, [], 'repeat-claim')).success, false)
assert.deepEqual(collected, ['normal-paintbrush', 'bug-paintbrush'])

// Returning collectors can claim all earned brushes in order, without
// resetting their Sketchbook or awarding any duplicate rewards.
sketchedMoves = Array.from({ length: 425 }, (_, i) => `move-${i}`)
assert.equal((await completeTask(violetArtistTasks.at(-1)!.id, [], 'skip-ahead')).success, false)
for (const task of violetArtistTasks.slice(2)) {
  assert.equal((await completeTask(task.id, [], `claim-${task.id}`)).success, true)
  assert.equal((await completeTask(task.id, [], `replay-${task.id}`)).success, false)
}
assert.deepEqual(collected, violetArtistTasks.flatMap(task => task.rewards.map(reward => reward.targetId)))
assert.equal(sketchedMoves.length, 425)
