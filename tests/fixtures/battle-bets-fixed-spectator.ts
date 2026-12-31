import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
mock.module('server-only', () => ({}))
mock.module('@payload-config', () => ({ default: {} }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/headers', () => ({ headers: async () => new Headers() }))

const user = {
  id: 'spectator',
  currency: { 'fun-tokens': 1000 },
  activeDailyTasks: [],
}
const inventory = [
  'boulder',
  'cascade',
  'thunder',
  'rainbow',
  'soul',
  'marsh',
  'volcano',
].map((badge) => ({ itemId: `badge-kanto-${badge}`, quantity: 1 }))
const dbWrites: string[] = []
const payload = {
  auth: async () => ({ user }),
  findByID: async (args: any) => {
    assert.equal(
      args.collection,
      'users',
      'Spectator battle must not read owned Pokémon or Pokédex records',
    )
    assert.equal(
      args.id,
      user.id,
      'Spectator must not query synthetic grunts as actual players',
    )
    return structuredClone(user)
  },
  update: async (args: any) => {
    assert.equal(
      args.collection,
      'users',
      'Spectator battle must not update Pokémon or Pokédex records',
    )
    assert.deepEqual(Object.keys(args.data), ['currency'])
    dbWrites.push(args.collection)
    Object.assign(user, structuredClone(args.data))
    return structuredClone(user)
  },
}
const state = new Map<string, any>()
const receipts = new Map<string, any>()
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/utilities/game-data', () => ({
  getGameUserData: async (_user: unknown, domains: string[]) => {
    assert(
      !domains.includes('pokedex'),
      'Shared roster must be independent of seen Pokémon',
    )
    return {
      user,
      inventory,
      completedTasks: [{ taskId: 'battle-bets', count: 1 }],
      pokedex: [],
    }
  },
}))
mock.module('@/utilities/redis', () => ({
  redis: {
    get: async (key: string) => structuredClone(state.get(key) ?? null),
    set: async (key: string, value: any) =>
      state.set(key, structuredClone(value)),
    del: async (key: string) => state.delete(key),
  },
}))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
  getIdempotentResult: async (key: string) =>
    structuredClone(receipts.get(key) ?? null),
  setIdempotentResult: async (key: string, value: any) =>
    receipts.set(key, structuredClone(value)),
}))
mock.module('@/utilities/economy/transactions', () => ({
  runEconomyAction: async (options: any, callback: any) => {
    const key = `${options.action}:${options.requestId}`
    if (receipts.has(key)) return structuredClone(receipts.get(key))
    const result = await callback({
      payload,
      req: { transactionID: 'spectator-fixture' },
    })
    receipts.set(key, structuredClone(result))
    return result
  },
}))
const actualUserState = await import('@/utilities/user-state')
let recorded = 0,
  daily = 0
mock.module('@/utilities/user-state', () => ({
  ...actualUserState,
  incrementUserActivityResult: async () => {
    recorded++
  },
}))
mock.module('@/utilities/tasks/daily-progress', () => ({
  recordDailyActivityProgress: async () => {
    daily++
  },
}))
let rng = 3 * 7919
Math.random = () => {
  rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
  return rng / 4294967296
}
const { startBattleBets, placeBattleBet, advanceBattleBetsBattle } =
  await import('@/app/(frontend)/game/games/battle-bets-actions')
const { getBattleBetsRoster } = await import(
  '@/utilities/battle-bets-matchmaking'
)
const { getPersistentPokemonId } = await import(
  '@/utilities/battle/pokemon-metrics'
)
const roster = new Set(getBattleBetsRoster().map((p) => p.formId))
let opened = await startBattleBets()
if (!opened.success) opened = await startBattleBets(true)
assert(opened.success, 'A player with no seen Pokémon can get a match')
assert.equal(opened.state.femaleOdds, 1.85)
assert.equal(opened.state.maleOdds, 1.85)
const legacy = process.argv.includes('--legacy-odds')
const expectedOdds = legacy ? 1.5 : 1.85
if (legacy) {
  // Simulate a quoted fixture carried over from the previous release.
  state.get('battle-bets:spectator').fixedOdds = expectedOdds
  opened = await startBattleBets()
  assert(opened.success)
  assert.equal(opened.state.femaleOdds, expectedOdds)
  assert.equal(opened.state.maleOdds, expectedOdds)
}
assert.equal(opened.state.pricingPending, false)
assert.equal(user.currency['fun-tokens'], 1000)
assert.deepEqual(dbWrites, [])
const teams = [opened.state.femaleTeam, opened.state.maleTeam]
for (const team of teams) {
  assert.equal(team.pokemon.length, 3)
  assert.equal(new Set(team.pokemon.map((p) => p.formId)).size, 3)
  assert(team.pokemon.every((p) => roster.has(p.formId) && !p.isShadow))
}
const fixture = state.get('battle-bets:spectator').fixture
assert(
  [...fixture.battleState.playerTeam, ...fixture.battleState.enemyTeam].every(
    (p) => getPersistentPokemonId(p) === null,
  ),
)
const stake = 101
const expectedPayout = legacy ? 151 : 186
let placed = await placeBattleBet('male', stake, 'fixed-wager-0001')
assert(placed.success)
assert.equal(placed.state.potentialPayout, expectedPayout)
assert.equal(user.currency['fun-tokens'], 899)
const resumed = await startBattleBets()
assert(resumed.success)
assert.equal(resumed.state.phase, 'battle')
assert.equal(resumed.state.potentialPayout, expectedPayout)
for (let i = 0; placed.state.phase !== 'result' && i < 105; i++) {
  placed = await advanceBattleBetsBattle(
    `fixed-turn-${String(i).padStart(3, '0')}`,
  )
  assert(placed.success)
}
assert.equal(placed.state.phase, 'result')
assert.equal(placed.state.payout, placed.state.won ? expectedPayout : 0)
assert.equal(user.currency['fun-tokens'], placed.state.won ? 899 + expectedPayout : 899)
assert.equal(recorded, 1)
assert.equal(daily, placed.state.won ? 1 : 0)
assert.equal(dbWrites.length, placed.state.won ? 2 : 1)
assert.equal((await advanceBattleBetsBattle('fixed-retry-0001')).success, true)
assert.equal(recorded, 1)
assert.equal(user.currency['fun-tokens'], placed.state.won ? 899 + expectedPayout : 899)
console.log('Fixed return spectator battle preserved Pokédex and owned Pokémon')
