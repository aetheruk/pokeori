import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import { PRIMO_TV_BACKGROUND, PRIMO_TV_BANNER_ID, PRIMO_TV_FINALE_ID, PRIMO_TV_HANDOVER_IDS, PRIMO_TV_HELD_STATUS, PRIMO_TV_INTRO_ID, PRIMO_TV_NAME } from '@/data/primo-tv'
import { EXPLORE_VIOLET_CITY_TASK_ID } from '@/data/violet-mart'
import { primoTvTasks } from '@/data/tasks/entries/primo-tv'
import type { Reward } from '@/data/types'
import type { User, UserEgg } from '@/payload-types'

const user = { id: 'trainer', maxPokemon: 50, skills: {}, currency: { crystals: 1000 } } as User
const completed: Record<string, { count: number; completedAt: string }> = {}
const time = '2025-12-01T00:00:00.000Z'
let eggs = [...Array.from({ length: 5 }, (_, i) => ({
  id: `ordinary-${i + 1}`, user: user.id, foundAt: `2025-12-0${i + 1}T00:00:00.000Z`,
  hatchAt: time, sourceBackground: '/backgrounds/cave.avif', rarity: 'normal', status: 'incubating',
})), { id: 'rare', user: user.id, foundAt: time, hatchAt: time, rarity: 'shiny', status: 'incubating' },
{ id: 'other-user', user: 'other', foundAt: time, hatchAt: time, rarity: 'normal', status: 'incubating' }] as UserEgg[]
let mons = 0
let suppressBonus = false
let banners: string[] = []
const captured: NonNullable<Reward['pokemonData']>[] = []
const req = { transactionID: 'primo-test' }
function matches(egg: UserEgg, where: any): boolean {
  if (!where) return true
  if (where.and) return where.and.every((child: any) => matches(egg, child))
  return Object.entries(where).every(([key, op]: [string, any]) =>
    op.in ? op.in.includes(egg[key as keyof UserEgg]) : op.equals === egg[key as keyof UserEgg])
}
const payload = {
  findByID: async ({ collection, id }: any) => collection === 'user-eggs' ? eggs.find((v) => v.id === id) : user,
  find: async ({ where, limit }: any) => ({
    docs: eggs.filter((v) => matches(v, where)).sort((a, b) => a.foundAt.localeCompare(b.foundAt)).slice(0, limit ?? eggs.length),
  }),
  count: async ({ collection, where, req: transaction }: any) => {
    assert.equal(transaction, req)
    return { totalDocs: collection === 'pokemon' ? mons : eggs.filter((v) => matches(v, where)).length }
  },
  update: async ({ collection, id, data, req: transaction }: any) => {
    assert.equal(transaction, req)
    const row = collection === 'users' ? user : eggs.find((v) => v.id === id)!
    return Object.assign(row, data)
  },
  create: async ({ collection, data, req: transaction }: any) => {
    assert.equal(collection, 'user-eggs')
    assert.equal(transaction, req)
    const row = { ...data, id: 'crew-egg' }
    eggs.push(row)
    return row
  },
}
mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => new Map() }))
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('@/utilities/auth/server-auth', () => ({ checkUserAuth: async () => ({ user }) }))
mock.module('@/app/(frontend)/game/pokemon/actions/utils', () => ({ getUser: async () => user }))
mock.module('@/data/tasks', () => ({ tasks: primoTvTasks }))
mock.module('@/utilities/game-data', () => ({
  getGameUserData: async () => ({
    user, inventory: [], pokemon: [],
    ordinaryEggCount: eggs.filter((v) => v.user === user.id && v.rarity === 'normal' && v.status === 'incubating').length,
    completedTasks: Object.entries(completed).map(([taskId, value]) => ({ taskId, ...value })),
  }),
}))
mock.module('@/utilities/events/server', () => ({ getEffectiveContent: async (_type: string, id: string) => primoTvTasks.find((t) => t.id === id) }))
mock.module('@/utilities/events/participation', () => ({ resolveEventTaskClaim: async () => null }))
mock.module('@/utilities/expeditions/server', () => ({
  grantExpeditionLivesForTask: async () => 0,
  grantExpeditionSafariBallsForTask: async () => 0,
  getExpeditionTaskStepStatusForUser: async () => 'not-in-expedition',
  recordExpeditionActivityResult: async () => ({}),
}))
mock.module('@/utilities/user-state', () => ({
  getUserCompletedTasksMap: async () => ({ ...completed }),
  setUserCompletedTasksMap: async (_p: unknown, _u: unknown, map: typeof completed) => { Object.assign(completed, map) },
  getUserInventoryMap: async () => ({}),
  setUserInventoryMap: async () => {},
  getUserPokedexMap: async () => ({}),
}))
mock.module('@/utilities/redis', () => ({ redis: {} }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }), releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (_options: unknown, run: (context: { payload: typeof payload; req: object }) => unknown) => {
    const before = structuredClone({ eggs, banners, completed })
    try { return await run({ payload, req }) } catch (error) {
      eggs = before.eggs; banners = before.banners
      for (const key of Object.keys(completed)) delete completed[key]
      Object.assign(completed, before.completed)
      throw error
    }
  },
  getEconomyActionErrorMessage: () => 'Could not complete transaction',
}))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (id: string, rewards: Reward[], context: any) => {
    assert.equal(context.req, req)
    const summary = { eggs: [] as Pick<UserEgg, 'id' | 'hatchAt' | 'rarity'>[], pokemon: [] as { name: string }[] }
    for (const reward of rewards) {
      if (reward.type === 'banner') banners.push(String(reward.targetId))
      if (reward.type === 'egg' && !suppressBonus) {
        const { createUserEgg } = await import('@/utilities/day-care/eggs')
        const egg = await createUserEgg(context.payload, id, reward.eggData, context.req)
        summary.eggs.push(egg)
      }
      if (reward.type === 'pokemon' && reward.pokemonData) {
        captured.push(reward.pokemonData)
        summary.pokemon.push({ name: 'Hatched Pokémon' })
      }
    }
    return { summary }
  },
}))

const { completeTask } = await import('@/utilities/tasks/actions')
const { getEggsForBox, hatchEgg } = await import('@/app/(frontend)/game/pokemon/actions/eggs')
const attempt = (id: string) => completeTask(id, [], crypto.randomUUID())
assert.equal((await attempt(PRIMO_TV_INTRO_ID)).success, false)
completed[EXPLORE_VIOLET_CITY_TASK_ID] = { count: 1, completedAt: time }
assert.equal((await attempt(PRIMO_TV_INTRO_ID)).success, true)
assert.equal((await attempt(PRIMO_TV_HANDOVER_IDS[1])).success, false)
for (const id of PRIMO_TV_HANDOVER_IDS.slice(0, -1)) {
  assert.equal((await attempt(id)).success, true)
  assert.equal((await attempt(id)).success, false)
}
assert.equal(eggs.filter((v) => v.status === PRIMO_TV_HELD_STATUS).length, 4)
assert.equal((await getEggsForBox()).some(({ id }: any) => id === 'ordinary-1'), false)
assert.equal((await hatchEgg('ordinary-1', 'held')).success, false)
mons = 44
assert.match((await attempt(PRIMO_TV_FINALE_ID)).message!, /Make room/)
assert.equal(eggs.find(({ id }) => id === 'ordinary-5')?.status, 'incubating')
mons = 0
suppressBonus = true
assert.equal((await attempt(PRIMO_TV_FINALE_ID)).success, false)
assert.equal(eggs.filter((v) => v.status === PRIMO_TV_HELD_STATUS).length, 4)
assert.equal(banners.length, 0)
suppressBonus = false
const result = await attempt(PRIMO_TV_FINALE_ID)
assert.equal(result.success, true)
assert.deepEqual(banners, [PRIMO_TV_BANNER_ID])
assert.equal(result.rewards?.eggs?.length, 6)
assert.equal((await attempt(PRIMO_TV_FINALE_ID)).success, false)
const restored = eggs.filter((v) => v.sourceBackground === PRIMO_TV_BACKGROUND)
assert.deepEqual(restored.map(({ id }) => id), ['ordinary-1', 'ordinary-2', 'ordinary-3', 'ordinary-4', 'ordinary-5', 'crew-egg'])
assert.deepEqual(restored.map(({ rarity }) => rarity), ['normal', 'normal', 'normal', 'normal', 'normal', 'shiny'])
assert.equal(eggs.find(({ id }) => id === 'rare')?.sourceBackground, undefined)
for (const egg of restored) {
  if (egg.id !== 'crew-egg') assert.equal(egg.hatchAt, time)
  assert.equal(egg.sourceLocation, PRIMO_TV_NAME)
  egg.hatchAt = time // Advance the newly granted egg to its normal hatch time.
  assert.equal((await hatchEgg(egg.id, `hatch-${egg.id}`)).success, true)
}
assert.equal(captured.length, 6)
assert.ok(captured.every((v) => v.background === PRIMO_TV_BACKGROUND))
assert.equal(captured[5].rarity, 'shiny')
console.log('Primo egg quest settled and hatched all six')
