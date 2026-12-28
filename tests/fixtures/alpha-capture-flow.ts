import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import * as crypto from 'node:crypto'

let forceRoamingRoll = false
const realRandomInt = crypto.randomInt
mock.module('node:crypto', () => ({
  ...crypto,
  randomInt: (min: number, max?: number) =>
    min === 1 && max === 1_000_001
      ? (forceRoamingRoll ? 1 : 1_000_000)
      : max === undefined ? realRandomInt(min) : realRandomInt(min, max),
}))

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidatePath() {} }))
mock.module('@payload-config', () => ({ default: {} }))
const user = { id: 'owner', skills: {}, maxPokemon: 50 }
const store = new Map<string, any>()
const receipts = new Map<string, any>()
const idempotentResults = new Map<string, any>()
let ownedPokemon: any
let checkingInnateLoadout = false
let creates = 0
let abilityRolls = 0
const grantedRewards: any[][] = []
let emperorWins = 0
let dailyBattleProgress = 0
let inventory: Record<string, number> = { 'master-ball': 2 }
const payload = {
  auth: async () => ({ user }),
  find: async ({ collection, where }: any) => {
    const docs = collection === 'user-inventory-items'
      ? (where?.itemId?.in ?? []).filter((id: string) => inventory[id] > 0)
        .map((itemId: string) => ({ itemId, quantity: inventory[itemId] }))
      : []
    return { docs, totalDocs: docs.length }
  },
  findByID: async ({ collection, id }: any = {}) =>
    checkingInnateLoadout && collection === 'pokemon' && id === 'caught-alpha'
      ? { ...ownedPokemon, id }
      : user,
  update: async ({ collection, id, data }: any) => {
    assert.equal(checkingInnateLoadout, true)
    assert.equal(collection, 'pokemon')
    assert.equal(id, 'caught-alpha')
    ownedPokemon = { ...ownedPokemon, ...data }
    return { ...ownedPokemon, id }
  },
  create: async ({ collection, data }: any) => {
    assert.equal(collection, 'pokemon')
    creates++
    ownedPokemon = structuredClone(data)
    return { id: 'caught-alpha', ...data }
  },
}
const redis = {
  get: async (key: string) => structuredClone(store.get(key) ?? null),
  set: async (key: string, value: any) => {
    store.set(key, structuredClone(value))
    return 'OK'
  },
  del: async (key: string) => {
    store.delete(key)
    return 1
  },
  expire: async () => 1,
  setManyIfValue: async (key: string, expected: any, writes: any[]) => {
    if (JSON.stringify(store.get(key)) !== JSON.stringify(expected))
      return false
    for (const write of writes) {
      if (write.value === null) store.delete(write.key)
      else store.set(write.key, structuredClone(write.value))
    }
    return true
  },
}
mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/utilities/redis', () => ({ redis }))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
  getIdempotentResult: async (key: string) =>
    structuredClone(idempotentResults.get(key) ?? null),
  setIdempotentResult: async (key: string, value: any) => {
    idempotentResults.set(key, structuredClone(value))
  },
  reserveIdempotentResult: async () => true,
}))
mock.module('@/app/(frontend)/game/battles/helpers/user', () => ({
  getUser: async () => user,
}))
mock.module('@/app/(frontend)/game/battles/helpers/action-guard', () => ({
  runBattleActionWithGuard: async (
    _user: string,
    _actionId: unknown,
    action: any,
  ) => action(),
}))
mock.module('@/app/(frontend)/game/locations/encounter/actions/utils', () => ({
  getUser: async () => user,
  rollAbility: () => {
    abilityRolls++
    return 'run_away'
  },
}))
mock.module('@/utilities/economy/transactions', () => ({
  createEconomyRequestId: (value: string) => value,
  getEconomyActionResult: async ({ requestId }: any) =>
    receipts.get(requestId) ?? null,
  runEconomyAction: async ({ requestId }: any, operation: any) => {
    if (receipts.has(requestId)) return structuredClone(receipts.get(requestId))
    const result = await operation({ payload, req: {} })
    receipts.set(requestId, structuredClone(result))
    return result
  },
}))
const actualUserState = await import('@/utilities/user-state')
mock.module('@/utilities/user-state', () => ({
  ...actualUserState,
  getUserInventoryMap: async () => ({ ...inventory }),
  setUserInventoryMap: async (_payload: any, _userId: string, value: any) => {
    inventory = value
  },
  // Research level 4 would normally reroll IVs. It must not change an Alpha.
  getUserPokedexMap: async () => ({
    '19': { '19': { researchLevel: 4 } },
    ...(checkingInnateLoadout ? { '69': { '69': { researchLevel: 1 } }, '71': { '71': { researchLevel: 1 } } } : {}),
  }),
  getUserSketchedMoveIds: async () => [],
  setUserPokedexMap: async () => {},
  incrementUserActivityResult: async (_payload: any, _id: string, domain: string, activityId: string, result: any, options: any) => {
    if (domain !== 'battleResults' || activityId !== 'new-bark-the-emperor') return
    assert.ok(options?.req)
    emperorWins += result.wins || 0
    return { wins: emperorWins }
  },
  getUserCompletedTasksMap: async () => ({}),
  getUserActivityStatsMap: async () => ({}),
}))
mock.module('@/utilities/expeditions/server', () => ({
  recordExpeditionActivityResult: async () => ({}),
  setSafariBallsRemaining: async () => {},
  getActiveExpeditionForUser: async () => null,
  getExpeditionActivityStepStatusForUser: async () => 'not-in-expedition',
}))
mock.module('@/utilities/tasks/daily-progress', () => ({
  recordDailyActivityProgress: async () => {},
  incrementDailyTaskProgress: async () => { dailyBattleProgress++ },
}))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_userId: string, rewards: any[]) => {
    grantedRewards.push(structuredClone(rewards))
    return { summary: { items: [] } }
  },
}))
mock.module('@/utilities/day-care/eggs', () => ({
  getActiveEggCount: async () => 0,
}))
mock.module('@/utilities/pokemon/catch-streak-server', () => ({
  registerCatchStreakEncounter: async () => 0,
  settleCatchStreak: async () => undefined,
  interruptCatchStreak: async () => {},
}))
const actualAbilityDex = await import('@/utilities/pokemon/abilitydex')
mock.module('@/utilities/pokemon/abilitydex', () => ({
  ...actualAbilityDex,
  registerAbilityDexEntry: async () => ({ isNew: false }),
}))

const { generateAlphaStats } = await import('@/utilities/pokemon/alpha')
const { makeBattlePokemon, makePveBattleState } = await import(
  '../helpers/battle-fixtures'
)
const config: any = {
  id: 'alpha-route',
  name: 'Route',
  category: 'Kanto',
  subCategory: 'Route 1',
  background: '/backgrounds/grassy-route.avif',
  maxPokemon: 1,
  requirements: [],
  isWildBattle: true,
  rewards: [],
  enemyTeam: [],
}
mock.module('@/app/(frontend)/game/battles/helpers/state-management', () => ({
  BATTLE_TTL: 3600,
  getBattleConfigForState: () => config,
}))
const alpha = {
  ...generateAlphaStats(3, 35, () => 0.5),
  speciesId: 19,
  formId: '19',
  name: 'Rattata',
  level: 11,
  gender: 'female',
  rarity: 'shiny',
  shiny: true,
  isAlpha: true,
  ability: 'run_away',
  background: config.background,
}
store.set(
  'battle:owner',
  makePveBattleState({
    status: 'won',
    isWildBattle: true,
    economyActionId: 'alpha-session',
    alphaCapturePokemon: alpha as any,
    enemyTeam: [makeBattlePokemon({ ...alpha, currentHp: 0 } as any)],
  }),
)
const { attemptBattleCapture } = await import(
  '@/app/(frontend)/game/battles/actions/alpha-capture'
)
const { attemptCapture } = await import(
  '@/app/(frontend)/game/locations/encounter/actions/capture'
)

assert.equal((await attemptBattleCapture()).success, true)
const encounter = store.get('encounter:owner')
assert.equal(encounter.currentCatchRate, 0)
assert.equal(encounter.expiry - encounter.startTime, 50_000)
assert.equal((await attemptBattleCapture()).success, true)
assert.equal(store.get('encounter:owner').startTime, encounter.startTime)
const result = await attemptCapture('master-ball', undefined, 'alpha-catch')
assert.equal(result.caught, true)
assert.equal(creates, 1)
assert.equal(abilityRolls, 0)
const { calculatePokemonContentSkillXp } = await import('@/data/skills/xp')
const { getPokemonForm } = await import('@/utilities/pokemon/pokedex')
function assertExplorerXp(level: number, multiplier: number) {
  const reward = grantedRewards
    .at(-1)!
    .find((reward) => reward.type === 'xp' && reward.skill === 'catching')
  assert.equal(
    reward.quantity,
    calculatePokemonContentSkillXp(
      'catching',
      level,
      getPokemonForm('19')?.base_experience,
    ) * multiplier,
  )
}
function assertFishingExplorerXpBonus(level: number, pokemonCount: number) {
  const rewards = grantedRewards.at(-1)!
  const bonus = rewards
    .filter((reward) => reward.type === 'xp' && reward.skill === 'catching')
    .at(-1)
  assert.equal(bonus?.quantity, Math.floor(level + 1.1 * pokemonCount))
}
assertExplorerXp(alpha.level, 5)
assert.equal(ownedPokemon.nameLocked, false)
for (const field of [
  'level',
  'gender',
  'rarity',
  'shiny',
  'isAlpha',
  'ability',
  'ivs',
  'evs',
  'nature',
  'height',
  'weight',
  'size',
  'background',
]) {
  assert.deepEqual(
    ownedPokemon[field],
    (alpha as any)[field],
    `Capture must preserve ${field}`,
  )
}
assert.equal(inventory['master-ball'], 1)
assert.equal(
  (await attemptCapture('master-ball', undefined, 'alpha-catch')).caught,
  true,
)
assert.equal(creates, 1)
assert.equal(grantedRewards.length, 1)
assert.equal(inventory['master-ball'], 1)
assert.equal((await attemptBattleCapture()).success, false)

const variant = { ...alpha, isAlpha: false, ability: 'run_away' }
config.allowVariantCatches = true
inventory['master-ball'] = 2
store.delete('encounter:owner')
store.set(
  'battle:owner',
  makePveBattleState({
    status: 'won',
    isWildBattle: true,
    economyActionId: 'variant-session',
    battleCapturePokemon: variant as any,
    enemyTeam: [makeBattlePokemon({ ...variant, currentHp: 0 } as any)],
  }),
)
assert.equal((await attemptBattleCapture()).success, true)
const variantEncounter = store.get('encounter:owner')
assert.equal(variantEncounter.expiry - variantEncounter.startTime, 30_000)
assert.equal(variantEncounter.currentCatchRate, 127)
assert.equal(variantEncounter.alphaPokemon, undefined)
assert.equal(
  (await attemptCapture('master-ball', undefined, 'variant-catch')).caught,
  true,
)
assert.equal(creates, 2)
assert.equal(ownedPokemon.isAlpha, false)
assert.equal(ownedPokemon.rarity, 'shiny')
assert.equal(ownedPokemon.level, variant.level)
assert.equal(ownedPokemon.background, variant.background)
assert.equal(abilityRolls, 1)
assertExplorerXp(variant.level, 1)

// Ordinary location captures roll and freeze an Alpha before the quiz begins.
mock.module('next/headers', () => ({ headers: async () => new Headers() }))
mock.module('@/utilities/chronicles', () => ({
  getActiveChronicleContext: async () => null,
}))
const location: any = {
  ...config,
  id: 'direct-alpha-route',
  timer: 60,
  catchRateModifier: 255,
  levelRange: { min: 4, max: 8 },
  encounters: [{ speciesId: 19, formId: '19', chance: 100, rarity: 'shiny' }],
}
mock.module('@/utilities/events/server', () => ({
  getEffectiveContent: async () => location,
}))
const actualWeather = await import('@/utilities/weather')
mock.module('@/utilities/weather', () => ({
  ...actualWeather,
  ensureUserWeatherSlot: async () => ({
    slot: 0,
    updatedAt: 1000,
    expiresAt: Date.now() + 60_000,
  }),
  resolveSubRegionWeather: () => ({ weather: 'clear' }),
}))
const { startEncounter } = await import(
  '@/app/(frontend)/game/locations/encounter/actions/init'
)
const originalRandom = Math.random
try {
  Math.random = () => 0.005
  const started = await startEncounter(location.id)
  assert.equal(started.isAlpha, true)
  const directEncounter = store.get('encounter:owner')
  assert.equal(directEncounter.expiry - directEncounter.startTime, 50_000)
  assert.equal(directEncounter.baseCatchRate, 0)
  assert.equal(directEncounter.currentCatchRate, 0)
  assert.equal(directEncounter.alphaPokemon.level, 9)
  assert.equal(directEncounter.alphaPokemon.rarity, 'shiny')
  assert.equal(directEncounter.alphaPokemon.evs.hp, 252)
  assert.equal(
    Object.values(directEncounter.alphaPokemon.ivs).filter((iv) => iv === 31)
      .length,
    1,
  )
  assert.equal(directEncounter.alphaPokemon.background, location.background)
  assert.equal(abilityRolls, 2)
  await startEncounter(location.id)
  assert.deepEqual(store.get('encounter:owner'), directEncounter)
  assert.equal(abilityRolls, 2)
  assert.equal(
    (await attemptCapture('master-ball', undefined, 'direct-alpha-catch'))
      .caught,
    true,
  )
  assert.equal(creates, 3)
  assert.equal(abilityRolls, 2)
  assertExplorerXp(9, 5)
  for (const field of [
    'level',
    'ivs',
    'evs',
    'nature',
    'size',
    'height',
    'weight',
    'background',
    'ability',
    'rarity',
    'isAlpha',
  ]) {
    assert.deepEqual(
      ownedPokemon[field],
      directEncounter.alphaPokemon[field],
      `Direct capture must preserve ${field}`,
    )
  }
  assert.equal(ownedPokemon.obtainedSourceId, location.id)

  // Event encounters remain normal even when the random roll would be Alpha.
  location.isRandomEvent = true
  location.levelRange = { min: 60, max: 60 }
  const eventStarted = await startEncounter(location.id)
  assert.equal(eventStarted.isAlpha, false)
  assert.equal(eventStarted.duration, 60)
  const ordinaryRouteCatch = store.get('encounter:owner')
  assert.equal(ordinaryRouteCatch.level, 60)
  assert.equal(ordinaryRouteCatch.baseCatchRate, Math.floor(getPokemonForm('19')!.capture_rate / 2) / 2)
  assert.equal(abilityRolls, 2)
  inventory = { 'master-ball': 1 }
  const ordinaryCatch = await attemptCapture('master-ball', undefined, 'ordinary-catch')
  assert.equal(ordinaryCatch.caught, true)
  assert.ok('confirmedResources' in ordinaryCatch)
  assert.equal(ordinaryCatch.confirmedResources?.inventory?.['master-ball'], 0)
  assert.deepEqual(
    (await attemptCapture('master-ball', undefined, 'ordinary-catch')),
    ordinaryCatch,
  )
  assert.equal(creates, 4)
  assert.equal(ownedPokemon.isAlpha, false)
  assert.equal(abilityRolls, 3)
  assert.equal(ownedPokemon.level, 60)
  assertExplorerXp(60, 1)

  // Play Again carries only the chosen entry item and consumes at most one.
  const { startEncounterReplay } = await import('@/utilities/games/encounter-replay')
  const originalSkills = user.skills
  user.skills = { catching: { level: 75, exp: 0 } }
  location.isRandomEvent = false
  location.allowAlpha = false
  location.levelRange = { min: 20, max: 25 }
  inventory = { 'max-repel': 2, 'fire-lure': 1 }
  const noRock = async () => { throw new Error('Not a Rock Smash replay') }
  await startEncounter(location.id, undefined, { encounterItemId: 'max-repel' })
  const first = store.get('encounter:owner')
  assert.equal(first.encounterItemId, 'max-repel')
  assert.equal(first.level, 35)
  assert.equal(inventory['max-repel'], 1)
  first.itemsUsed.push('fire-lure') // an item used later is not part of the replay
  store.delete('encounter:owner')
  assert.equal(await startEncounterReplay(first, startEncounter, noRock), 'location')
  assert.equal(inventory['max-repel'], 0)
  assert.equal(inventory['fire-lure'], 1)
  const second = store.get('encounter:owner')
  assert.equal(second.level, 35)
  assert.deepEqual(second.itemsUsed, ['max-repel'])
  await startEncounterReplay(first, startEncounter, noRock)
  assert.equal(store.get('encounter:owner').startTime, second.startTime)
  assert.equal(inventory['max-repel'], 0)
  store.delete('encounter:owner')
  assert.equal(await startEncounterReplay(second, startEncounter, noRock), 'location')
  const third = store.get('encounter:owner')
  assert.equal(third.encounterItemId, undefined)
  assert.deepEqual(third.itemsUsed, [])
  assert.equal(third.level, 20)
  store.delete('encounter:owner')
  await assert.rejects(
    () => startEncounter(location.id, undefined, { encounterItemId: 'max-repel' }),
    /Not enough items: max-repel/,
  )
  assert.equal(store.has('encounter:owner'), false)

  // The last copy is reserved for the mandatory entry cost, not used twice.
  inventory = { 'max-repel': 1 }
  location.criteria = [{ type: 'item_owned', targetId: 'max-repel', count: 1, consume: true }]
  assert.equal(await startEncounterReplay(second, startEncounter, noRock), 'location')
  assert.equal(store.get('encounter:owner').encounterItemId, undefined)
  assert.equal(inventory['max-repel'], 0)
  store.delete('encounter:owner')
  delete location.criteria

  inventory = {}
  user.skills = originalSkills
} finally {
  Math.random = originalRandom
}

// All ordinary rods use the same Alpha capture rules and settlement.
const fishingEntry = {
  speciesId: 19,
  formId: '19',
  rarity: 'shiny',
  weight: 100,
  symbol: '!',
  reactionTime: 1000,
  appearTime: { min: 0, max: 0 },
}
const rod = {
  timer: 60,
  catchRateModifier: 255,
  levelRange: { min: 4, max: 8 },
  encounters: { entries: [fishingEntry] },
}
const fishingConfig: any = {
  ...config,
  // Use an authored Kanto ID so the prebuilt origin index can resolve the catch.
  id: 'pallet-town-seafront',
  gameType: 'fishing',
  settings: { rods: { old: rod, good: rod, super: rod } },
}
// Production now resolves activities through the prebuilt ID index. Both
// lookups must return the same mutable fixture, including local pool overrides.
mock.module('@/data/games', () => ({
  allGames: [fishingConfig],
  getGameById: (id: string) => id === fishingConfig.id ? fishingConfig : undefined,
}))
const actualFishingData = await import('@/data/games/fishing')
mock.module('@/data/games/fishing', () => ({
  ...actualFishingData,
  fishingGames: [fishingConfig],
}))
let roamingGameStarts = 0
mock.module('@/app/(frontend)/game/_shared/activity-actions', () => ({
  getUser: async () => user,
  getGameActivityStateForUser: async () => store.get('game:owner'),
  applyGridAdventureRollSnapshot: (data: unknown) => data,
  getGridAdventureActivityTargetForUser: async () => undefined,
  startGameActivity: async (domain: string, id: string, _reset: boolean, _items: unknown, _grid: unknown, context: unknown) => {
    assert.equal(domain, 'game')
    assert.deepEqual(context, { userId: 'owner', category: 'Johto' })
    assert.match(id, /^(entei|raikou|suicune)-shadow-snap$/)
    roamingGameStarts++
    const startTime = Date.now()
    store.set('game:owner', { encounterId: id, startTime, expiry: startTime + 180_000 })
    return { success: true, startTime }
  },
}))
let namedRequirementsData: any = { completedTasks: [] }
mock.module('@/utilities/game-data', () => ({
  getGameUserData: async () => namedRequirementsData,
}))
const {
  attemptHook,
  castFishingLine,
  keepFishingCatch,
  releaseFish,
  startFishingCatch,
} = await import(
  '@/app/(frontend)/game/research/games/fishing'
)
store.set('game:owner', { encounterId: fishingConfig.id })
let castTime = Date.now()
try {
  // Global material catches keep their fixed quantity through the cast/hook/net path.
  inventory['old-rod'] = 1
  let materialRolls = [0.9, 0.5, 0, 0.99, 0.5]
  Math.random = () => materialRolls.shift() ?? 0.5
  assert.equal((await castFishingLine('old')).success, true)
  const materialHook = store.get('fishing:owner')
  assert.equal(materialHook.hookedResult.entry.itemId, 'soft-fluff-t1')
  assert.equal(materialHook.hookedResult.entry.quantity, 1)
  materialHook.phase = 'nibble'
  materialHook.appearTime = Date.now() - 1
  store.set('fishing:owner', materialHook)
  assert.equal((await attemptHook()).quantity, 1)
  Math.random = () => { throw new Error('A hooked item must not reroll its quantity') }
  assert.equal((await attemptHook()).quantity, 1)
  assert.equal((await keepFishingCatch()).success, true)
  assert.equal(store.get('fishing:keep-net:owner').entries[0].quantity, 1)
  store.delete('fishing:owner')
  store.delete('fishing:keep-net:owner')

  const rareRolls = [0.9, 0.005, 0, 0.5]
  Math.random = () => rareRolls.shift() ?? 0.5
  assert.equal((await castFishingLine('old')).success, true)
  assert.equal(store.get('fishing:owner').hookedResult.entry.itemId, 'golden-scale-1')
  store.delete('fishing:owner')
  store.delete('fishing:keep-net:owner')

  // Special local pools still override the globals, with fallback once exhausted.
  const oldRod = fishingConfig.settings.rods.old
  oldRod.items = { entries: [{ itemId: 'unknown-tm', weight: 1, symbol: '!!!', reactionTime: 900, appearTime: { min: 2000, max: 5000 } }] }
  Math.random = () => 0.9
  assert.equal((await castFishingLine('old')).success, true)
  assert.equal(store.get('fishing:owner').hookedResult.entry.itemId, 'unknown-tm')
  store.delete('fishing:owner')
  inventory['unknown-tm'] = 1
  materialRolls = [0.9, 0.5, 0, 0.99, 0.5]
  Math.random = () => materialRolls.shift() ?? 0.5
  assert.equal((await castFishingLine('old')).success, true)
  assert.equal(store.get('fishing:owner').hookedResult.entry.quantity, 1)
  delete oldRod.items
  delete inventory['unknown-tm']
  store.delete('fishing:owner')
  store.delete('fishing:keep-net:owner')
  idempotentResults.clear()

  for (const rodType of ['old', 'good', 'super'] as const) {
    // Starting a catch ends its Mini Game session, so each rod test starts a fresh one.
    store.set('game:owner', { encounterId: fishingConfig.id })
    inventory[`${rodType}-rod`] = 1
    inventory['master-ball'] = 1
    if (rodType === 'good') {
      store.set(`fishing:keep-net:owner`, {
        encounterId: fishingConfig.id,
        entries: [
          ...Array.from({ length: 8 }, (_, index) => ({
            id: `magikarp-${index}`,
            type: 'pokemon',
            speciesId: 19,
            formId: '19',
            isShiny: false,
            isAlpha: false,
          })),
          {
            id: 'held-water-gem',
            type: 'item',
            itemId: 'water-gem',
            quantity: 1,
          },
          {
            id: 'held-pokedollars',
            type: 'item',
            currencyId: 'pokedollars',
            quantity: 250,
          },
        ],
      })
    }
    // Avoid the separate secret replacement rolls while casting.
    let castRandomCalls = 0
    // The cast includes a gender roll before the Alpha roll; keep other rolls ordinary.
    Math.random = () => {
      const call = castRandomCalls++
      return call === 0 ? 0.2 : call === 4 ? 0.005 : 0.5
    }
    const castResult = await castFishingLine(rodType)
    assert.equal(castResult.success, true)
    const hooked = store.get('fishing:owner')
    assert.equal(hooked.hookedResult.isSecret, false)
    assert.equal(hooked.hookedResult.isAlpha, true)
    assert.equal(castResult.symbol, 'alpha')
    hooked.phase = 'nibble'
    hooked.appearTime = Date.now() - 1
    hooked.castTime = ++castTime
    store.set('fishing:owner', hooked)
    Math.random = () => 0.005
    const hookResult = await attemptHook()
    assert.equal(hookResult.isAlpha, true)
    assert.equal(store.get('fishing:owner').hookedResult.isAlpha, true)

    // The catch start must preserve the status already shown on the hook result.
    let catchRandomCalls = 0
    Math.random = () => (catchRandomCalls++ === 0 ? 0.5 : 0.005)
    const start = await startFishingCatch()
    assert.equal(start.success, true)
    assert.equal(start.isAlpha, true)
    assert.equal(start.duration, 50)
    assert.equal(start.level, 11)
    const fishingCapture = store.get('encounter:owner')
    assert.equal(
      fishingCapture.fishingCatchCrystalMultiplier,
      rodType === 'good' ? 4.2 : 1,
    )
    assert.equal(fishingCapture.baseCatchRate, 0)
    assert.equal(fishingCapture.currentCatchRate, 0)
    assert.equal(fishingCapture.alphaPokemon.evs.hp, 252)
    assert.equal(fishingCapture.alphaPokemon.rarity, 'shiny')
    const rollsBeforeRetry: number = abilityRolls
    Math.random = () => {
      throw new Error('Retry must not reroll a fishing Alpha')
    }
    assert.deepEqual(await startFishingCatch(), start)
    assert.deepEqual(store.get('encounter:owner'), fishingCapture)
    assert.equal(abilityRolls, rollsBeforeRetry)
    Math.random = () => 0.5
    const requestId = `fishing-alpha-${rodType}`
    const createsBeforeCatch: number = creates
    const grantsBeforeCatch: number = grantedRewards.length
    const captureResult = await attemptCapture('master-ball', undefined, requestId)
    assert.equal(captureResult.caught, true)
    assert.equal(
      captureResult.resultMessage,
      'You take the items from your keep net and admire the Pokémon you caught before releasing them.',
    )
    for (const field of [
      'level',
      'ivs',
      'evs',
      'nature',
      'size',
      'height',
      'weight',
      'background',
      'ability',
      'rarity',
      'gender',
      'isAlpha',
    ]) {
      assert.deepEqual(
        ownedPokemon[field],
        fishingCapture.alphaPokemon[field],
        `Fishing capture must preserve ${field}`,
      )
    }
    assert.equal(ownedPokemon.obtainedRegion, 'Kanto')
    assert.equal(ownedPokemon.obtainedSourceId, fishingConfig.id)
    assertExplorerXp(11, 5)
    assertFishingExplorerXpBonus(11, rodType === 'good' ? 8 : 0)
    if (rodType === 'good') {
      const captureRewards = grantedRewards.at(-1)!
      assert.equal(
        captureRewards.filter(
          (reward) =>
            reward.type === 'pokemon_research_xp' &&
            reward.targetId === '19' &&
            reward.quantity === 1,
        ).length,
        8,
      )
      assert.equal(
        captureRewards.find(
          (reward) =>
            reward.type === 'currency' &&
            reward.targetId === 'pokedollars',
        )?.quantity,
        250,
      )
      assert.equal(store.has('fishing:keep-net:owner'), false)
    }
    assert.equal(
      (await attemptCapture('master-ball', undefined, requestId)).caught,
      true,
    )
    assert.equal(creates, createsBeforeCatch + 1)
    assert.equal(grantedRewards.length, grantsBeforeCatch + 1)
    assert.equal(inventory['master-ball'], 0)
  }

  // A previously netted Pokemon can begin its catch attempt from the net bar.
  inventory['old-rod'] = 1
  store.set('game:owner', { encounterId: fishingConfig.id })
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: [
      {
        id: 'stored-alpha',
        type: 'pokemon',
        speciesId: 19,
        formId: '19',
        isShiny: true,
        isAlpha: true,
        rarity: 'shiny',
      },
      {
        id: 'stored-magikarp',
        type: 'pokemon',
        speciesId: 129,
        formId: '129',
        isShiny: false,
        isAlpha: false,
      },
      {
        id: 'held-water-gem',
        type: 'item',
        itemId: 'water-gem',
        quantity: 1,
      },
    ],
  })
  Math.random = () => 0.5
  const netCatch = await startFishingCatch({
    keepNetEntryId: 'stored-alpha',
    selectedRod: 'old',
  })
  assert.equal(netCatch.success, true)
  assert.equal(netCatch.isAlpha, true)
  assert.equal(netCatch.duration, 50)
  const netCatchEncounter = store.get('encounter:owner')
  assert.equal(netCatchEncounter.formId, '19')
  assert.equal(netCatchEncounter.isShiny, true)
  assert.equal(netCatchEncounter.rarity, 'shiny')
  assert.equal(netCatchEncounter.fishingKeepNet.length, 2)
  assert.equal(
    netCatchEncounter.fishingKeepNet.some(
      (entry: any) => entry.id === 'stored-alpha',
    ),
    false,
  )
  assert.equal(netCatchEncounter.fishingCatchCrystalMultiplier, 1)
  store.delete('encounter:owner')

  // Missing a bite loses one slot, even when recorded by recast cleanup.
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: [
      {
        id: 'held-pokedollars',
        type: 'item',
        currencyId: 'pokedollars',
        quantity: 250,
      },
    ],
  })
  Math.random = () => 0.5
  store.set('game:owner', { encounterId: fishingConfig.id })
  assert.equal((await castFishingLine('old')).success, true)
  const missedCast = store.get('fishing:owner')
  missedCast.phase = 'nibble'
  missedCast.appearTime = Date.now() + 1000
  store.set('fishing:owner', missedCast)
  assert.equal((await attemptHook()).hooked, false)
  assert.equal(store.get('fishing:keep-net:owner').entries.length, 0)
  await releaseFish()

  // Keep manually authored cast identities separate from real Date.now() casts.
  castTime += 100000
  const penaltyEntries = [
    { id: 'first', type: 'item', itemId: 'golden-scale', quantity: 1 },
    { id: 'middle', type: 'pokemon', speciesId: 129, formId: '129', isShiny: false, isAlpha: false },
    { id: 'last', type: 'item', itemId: 'small-stone-t1', quantity: 2 },
  ]
  for (const timing of ['early', 'late', 'release', 'recast'] as const) {
    store.set('fishing:keep-net:owner', {
      encounterId: fishingConfig.id,
      entries: structuredClone(penaltyEntries),
    })
    store.set('fishing:owner', {
      userId: user.id, encounterId: fishingConfig.id, selectedRod: 'old',
      castTime: ++castTime, phase: 'waiting',
      appearTime: Date.now() + (timing === 'early' || timing === 'release' ? 10000 : -10000),
      hookedResult: { type: 'pokemon', entry: fishingEntry },
    })
    const penaltyRoll = timing === 'early' ? 0 : timing === 'release' ? 0.9999 : 0.5
    Math.random = () => penaltyRoll
    if (timing === 'early' || timing === 'late') {
      assert.equal((await attemptHook()).hooked, false)
      assert.equal((await attemptHook()).hooked, false)
    } else if (timing === 'release') {
      assert.equal((await releaseFish()).success, true)
    } else {
      assert.equal((await castFishingLine('old')).success, true)
      // Release a successfully hooked result without another failure penalty.
      const state = store.get('fishing:owner')
      state.phase = 'hooked'
      store.set('fishing:owner', state)
    }
    await releaseFish()
    await releaseFish()
    assert.deepEqual(store.get('fishing:keep-net:owner').entries,
      penaltyEntries.filter((_, index) => index !== Math.floor(penaltyRoll * penaltyEntries.length)))
  }
  store.set('fishing:keep-net:owner', { encounterId: fishingConfig.id, entries: [] })
  store.set('fishing:owner', {
    userId: user.id, encounterId: fishingConfig.id, selectedRod: 'old',
    castTime: ++castTime, phase: 'waiting', appearTime: Date.now() - 10000,
    hookedResult: { type: 'pokemon', entry: fishingEntry },
  })
  assert.equal((await attemptHook()).keepNetLost, false)
  await releaseFish()

  const fullNet = Array.from({ length: 10 }, (_, index) => ({
    id: `slot-${index}`,
    type: 'item',
    itemId: 'water-gem',
    quantity: 1,
  }))
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: fullNet,
  })
  store.set('fishing:owner', {
    userId: 'owner',
    encounterId: fishingConfig.id,
    selectedRod: 'old',
    castId: 'swap-catch',
    castTime: ++castTime,
    appearTime: Date.now(),
    phase: 'hooked',
    hookedResult: {
      type: 'item',
      entry: {
        currencyId: 'crystals',
        quantity: 15,
        weight: 1,
        symbol: '✧✧',
        reactionTime: 900,
        appearTime: { min: 1, max: 1 },
      },
    },
  })
  const swapped = await keepFishingCatch(3)
  assert.equal(swapped.success, true)
  assert.equal(swapped.replaced, true)
  assert.equal(swapped.keepNet.length, 10)
  assert.deepEqual(swapped.keepNet[3], {
    id: 'swap-catch',
    type: 'item',
    itemId: undefined,
    currencyId: 'crystals',
    guildId: undefined,
    quantity: 15,
  })
  assert.equal(store.has('fishing:owner'), false)
  store.delete('fishing:keep-net:owner')

  // Secret replacements are explicitly marked by the cast and cannot roll Alpha.
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: [
      {
        id: 'held-drake-scale',
        type: 'item',
        itemId: 'drake-scale-t1',
        quantity: 1,
      },
    ],
  })
  Math.random = () => 0.005
  store.set('game:owner', { encounterId: fishingConfig.id })
  assert.equal((await castFishingLine('old')).success, true)
  const secretCast = store.get('fishing:owner')
  assert.equal(secretCast.hookedResult.entry.speciesId, 349)
  assert.equal(secretCast.hookedResult.isSecret, true)
  secretCast.phase = 'hooked'
  secretCast.castTime = ++castTime
  store.set('fishing:owner', secretCast)
  assert.equal((await startFishingCatch()).isAlpha, false)
  store.delete('encounter:owner')

  for (const override of [
    { isRandomEvent: true },
    { category: 'Special' },
    { category: 'Secret' },
    { expeditionOnly: true },
    { allowAlpha: false },
    { settings: { ...fishingConfig.settings, safariCapture: { balls: 10 } } },
  ]) {
    const originalConfig = structuredClone(fishingConfig)
    Object.assign(fishingConfig, override)
    store.set('fishing:owner', {
      encounterId: fishingConfig.id,
      selectedRod: 'old',
      phase: 'hooked',
      castTime: ++castTime,
      hookedResult: { type: 'pokemon', entry: fishingEntry, rarity: 'shiny' },
    })
    assert.equal((await startFishingCatch()).isAlpha, false)
    assert.equal(store.get('encounter:owner').alphaPokemon, undefined)
    store.delete('encounter:owner')
    for (const key of Object.keys(fishingConfig)) delete fishingConfig[key]
    Object.assign(fishingConfig, originalConfig)
  }
  // The exclusive 1-in-55 boundary preserves ordinary rod settings.
  Math.random = () => 1 / 55
  store.set('fishing:owner', {
    encounterId: fishingConfig.id,
    selectedRod: 'old',
    phase: 'hooked',
    castTime: ++castTime,
    hookedResult: { type: 'pokemon', entry: fishingEntry, rarity: 'shiny' },
  })
  const ordinaryFish = await startFishingCatch()
  assert.equal(ordinaryFish.isAlpha, false)
  assert.equal(ordinaryFish.duration, 60)
  assert.equal(ordinaryFish.level, 4)
  assert.equal(store.get('encounter:owner').baseCatchRate, Math.floor(getPokemonForm('19')!.capture_rate / 2))

  const fishingKeepNet = [
    {
      id: 'held-water-gem',
      type: 'item',
      itemId: 'water-gem',
      quantity: 1,
    },
  ]
  inventory = { 'poke-ball': 2 }
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: fishingKeepNet,
  })
  store.set('encounter:owner', {
    userId: 'owner',
    locationId: `fishing:${fishingConfig.id}`,
    pokemonId: 19,
    formId: '19',
    level: 5,
    startTime: Date.now(),
    expiry: Date.now() + 60_000,
    baseCatchRate: 0,
    currentCatchRate: 0,
    questionsAnswered: [],
    itemsUsed: [],
    fishingKeepNet,
    fishingCatchCrystalMultiplier: 1,
    captureAttempts: 0,
  })
  let failedThrowRoll = 0
  Math.random = () => (failedThrowRoll++ === 0 ? 0.99 : 0)
  const nearbyFailure = await attemptCapture(
    'poke-ball',
    undefined,
    'fishing-nearby-failure',
  )
  assert.equal(nearbyFailure.secondChance, true)
  assert.equal(nearbyFailure.keepNetLost, false)
  assert.equal(store.has('fishing:keep-net:owner'), true)
  assert.deepEqual(
    store.get('encounter:owner').fishingKeepNet,
    fishingKeepNet,
  )

  const retryState = store.get('encounter:owner')
  retryState.secondChanceUsed = true
  store.set('encounter:owner', retryState)
  Math.random = () => 0.99
  const finalFailure = await attemptCapture(
    'poke-ball',
    undefined,
    'fishing-final-failure',
  )
  assert.equal(finalFailure.caught, false)
  assert.equal(finalFailure.keepNetLost, true)
  assert.equal(store.has('fishing:keep-net:owner'), false)

  // An expired fishing session must recover out of the fishing screen on the next cast.
  store.delete('game:owner')
  store.delete('fishing:owner')
  store.set('fishing:keep-net:owner', {
    encounterId: fishingConfig.id,
    entries: [{ id: 'expired-item', type: 'item', itemId: 'water-gem', quantity: 1 }],
  })
  const expiredSessionCast = await castFishingLine('old')
  assert.equal(expiredSessionCast.success, false)
  assert.equal(expiredSessionCast.recoverToExplore, true)
  assert.equal(store.has('fishing:owner'), false)
  assert.equal(store.has('fishing:keep-net:owner'), false)
} finally {
  Math.random = originalRandom
}

const { handleWin } = await import('@/app/(frontend)/game/battles/helpers/win-handler')
const { battles } = await import('@/data/battles')
const emperor = battles.find((battle) => battle.id === 'new-bark-the-emperor')!
const emperorPokemon = {
  ...alpha, speciesId: 164, formId: '164', name: 'The Emperor', level: 60,
  gender: 'female', rarity: 'shiny', isAlpha: true,
  nameLocked: emperor.enemyTeam[0].nameLocked,
} as const
const emperorBattle = (id: string) => makePveBattleState({
  battleId: emperor.id,
  status: 'won',
  isWildBattle: true,
  economyActionId: id,
  playerTeam: [],
  alphaCapturePokemon: emperorPokemon,
  enemyTeam: [makeBattlePokemon({ ...emperorPokemon, currentHp: 0 })],
})
const initialGrants = grantedRewards.length
const initialDaily = dailyBattleProgress
const firstWin = emperorBattle('emperor-first-win')
await handleWin(firstWin, user as any, emperor)
assert.equal(grantedRewards.length, initialGrants + 1)
assert.ok(grantedRewards.at(-1)?.some((reward) => reward.type === 'xp'))
await handleWin(emperorBattle('emperor-first-win'), user as any, emperor)
assert.equal(emperorWins, 1)
const repeatWin = emperorBattle('emperor-repeat-win')
await handleWin(repeatWin, user as any, emperor)
assert.equal(emperorWins, 2)
assert.equal(grantedRewards.length, initialGrants + 1)
assert.equal(dailyBattleProgress, initialDaily + 1)
assert.equal(repeatWin.rewards, undefined)
const { buildBattleCaptureEncounter } = await import('@/app/(frontend)/game/battles/helpers/alpha-capture')
const emperorEncounter = buildBattleCaptureEncounter(repeatWin, emperor, user.id, Date.now())!
assert.deepEqual(emperorEncounter.locationSnapshot?.rewards, emperor.captureRewards)
inventory['master-ball'] = 1
store.set('encounter:owner', emperorEncounter)
assert.equal((await attemptCapture('master-ball', undefined, 'emperor-name-lock')).caught, true)
assert.equal(ownedPokemon.name, 'The Emperor')
assert.equal(ownedPokemon.nameLocked, true)

// Named encounters use the same start and capture actions as a regular wild catch.
const { JOHTO_IT_HATCHED_TASK_ID } = await import('@/data/johto-crystal-investigation')
Object.assign(location, {
  id: 'route-31-catch', isRandomEvent: false, category: 'Johto', subCategory: 'Violet City',
  timer: 20, levelRange: { min: 32, max: 32 },
  encounters: [{ speciesId: 69, formId: '69', chance: 100, rarity: 'normal' }],
})
try {
  Math.random = () => 0.01
  store.delete('encounter:owner')
  await startEncounter(location.id)
  assert.equal(store.get('encounter:owner').namedPokemon, undefined)
  store.delete('encounter:owner')
  namedRequirementsData = {
    completedTasks: [{ taskId: JOHTO_IT_HATCHED_TASK_ID, count: 1, completedAt: '2026-12-12T00:00:00Z' }],
  }
  await startEncounter(location.id)
  const jimEncounter = store.get('encounter:owner')
  assert.equal(jimEncounter.namedPokemon.name, 'Rapid Jim')
  assert.equal(jimEncounter.alphaPokemon, undefined)
  assert.equal(jimEncounter.rarity, 'normal')
  inventory = { 'master-ball': 1 }
  const namedCatch = await attemptCapture('master-ball', undefined, 'named-direct-catch')
  assert.equal(namedCatch.caught, true)
  assert.equal(namedCatch.pokemonName, 'Rapid Jim')
  assert.equal(ownedPokemon.name, 'Rapid Jim')
  assert.equal(ownedPokemon.namedPokemonId, 'rapid-jim')
  assert.equal(ownedPokemon.ivs.speed, 31)
  assert.equal(ownedPokemon.evs.speed, 252)
  assert.equal(ownedPokemon.nature, 'hasty')
  assert.equal(ownedPokemon.nameLocked, true)
  assert.equal(ownedPokemon.releaseLocked, true)
  assert.equal(grantedRewards.at(-1)?.find((r) => r.type === 'pokemon_research_xp' && r.targetId === '69')?.quantity, 3)

  const jim = makeBattlePokemon({
    ...ownedPokemon, ivs: { ...ownedPokemon.ivs, attack: 17 }, namedPokemonId: 'rapid-jim', currentHp: 0,
  })
  const routeBattle = battles.find(({ id }) => id === 'route-31-battle')!
  const won = makePveBattleState({
    battleId: routeBattle.id, status: 'won', isWildBattle: true,
    battleCapturePokemon: { ...ownedPokemon, ivs: jim.ivs, namedPokemonId: jim.namedPokemonId },
    enemyTeam: [jim],
  })
  const followUp = buildBattleCaptureEncounter(won, routeBattle, user.id, Date.now())!
  store.set('encounter:owner', followUp)
  inventory = { 'master-ball': 1 }
  assert.equal((await attemptCapture('master-ball', undefined, 'named-after-battle')).caught, true)
  assert.equal(ownedPokemon.ivs.attack, 17)
  assert.equal(ownedPokemon.nameLocked && ownedPokemon.releaseLocked, true)
  // Exercise the actual saved loadout action with the captured ID, no TM,
  // and a normal Bellsprout (even one renamed Rapid Jim) as a negative control.
  checkingInnateLoadout = true
  const originalSkills = user.skills
  const capturedJim = structuredClone(ownedPokemon)
  const { setAssignedMoves } = await import('@/app/(frontend)/game/pokemon/actions/moves')
  try {
    user.skills = { researching: { level: 10 } }
    inventory = {}
    const assigned = await setAssignedMoves('caught-alpha', ['extreme-speed'])
    assert.equal(assigned.success, true)
    assert.deepEqual(ownedPokemon.assignedMoves, [{ moveId: 'extreme-speed' }])
    assert.deepEqual(inventory, {})
    // Existing named identity survives normal evolution; no item needs granting.
    ownedPokemon = { ...ownedPokemon, speciesId: 71, formId: '71' }
    assert.equal((await setAssignedMoves('caught-alpha', ['extreme-speed'])).success, true)
    ownedPokemon = { ...capturedJim, namedPokemonId: undefined, name: 'Rapid Jim' }
    assert.equal((await setAssignedMoves('caught-alpha', ['extreme-speed'])).success, false)
    ownedPokemon = { ...capturedJim, user: 'another-trainer' }
    assert.equal((await setAssignedMoves('caught-alpha', ['extreme-speed'])).success, false)
  } finally {
    user.skills = originalSkills
    ownedPokemon = capturedJim
    checkingInnateLoadout = false
  }

  // Force a normal Slowpoke encounter and test Coco's complete capture path.
  // The independent chance and normal/Alpha exclusion are checked by named-pokemon.test.
  Object.assign(location, {
    id: 'slowpoke-well-b1f-catch', category: 'Johto', subCategory: 'Slowpoke Well',
    levelRange: { min: 32, max: 32 }, allowAlpha: false,
    encounters: [{ speciesId: 79, formId: '79', chance: 100, rarity: 'normal' }],
  })
  Math.random = () => 0.001
  await startEncounter(location.id)
  assert.equal(store.get('encounter:owner').namedPokemon?.name, 'Coco')
  inventory = { 'master-ball': 1 }
  assert.equal((await attemptCapture('master-ball', undefined, 'named-coco-catch')).caught, true)
  assert.equal(ownedPokemon.namedPokemonId, 'coco')
  assert.equal(ownedPokemon.nature, 'rash')
  assert.deepEqual(ownedPokemon.ivs, { hp: 25, attack: 20, defense: 24, specialAttack: 31, specialDefense: 22, speed: 18 })
  assert.deepEqual(ownedPokemon.evs, { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 })
  const { getAvailableMoveOptions } = await import('@/utilities/pokemon/pokemon-moves')
  assert.ok(getAvailableMoveOptions({
    pokemonFormId: ownedPokemon.formId, pokemonTypes: ['water', 'psychic'],
    namedPokemonId: ownedPokemon.namedPokemonId, inventory: {},
  }).some((move) => move.id === 'fire-blast' && move.innate))

  // A battle-capture must preserve Coco's identity, IVs and untrained EVs.
  const coco = makeBattlePokemon({ ...ownedPokemon, currentHp: 0 })
  const wellBattle = battles.find(({ id }) => id === 'slowpoke-well-b1f-battle')!
  const cocoWin = makePveBattleState({
    battleId: wellBattle.id, status: 'won', isWildBattle: true,
    battleCapturePokemon: { ...ownedPokemon }, enemyTeam: [coco],
  })
  const cocoFollowUp = buildBattleCaptureEncounter(cocoWin, wellBattle, user.id, Date.now())!
  store.set('encounter:owner', cocoFollowUp)
  inventory = { 'master-ball': 1 }
  assert.equal((await attemptCapture('master-ball', undefined, 'named-coco-after-battle')).caught, true)
  assert.equal(ownedPokemon.namedPokemonId, 'coco')
  assert.deepEqual(ownedPokemon.evs, { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 })
  Math.random = () => 0.01
  delete (location as any).allowAlpha

  Object.assign(location, {
    id: 'exp-rock-tunnel-1f-ne', category: 'Kanto', subCategory: 'Rock Tunnel',
    levelRange: { min: 17, max: 17 },
    encounters: [{ speciesId: 95, formId: '95', chance: 100, rarity: 'normal' }],
  })
  await startEncounter(location.id)
  const ron = store.get('encounter:owner').alphaPokemon
  assert.equal(ron.name, 'Oligarch Ron')
  assert.equal(ron.size, 'XXXL')
  assert.equal(ron.level, 22)
  assert.equal(ron.isAlpha, true)
  assert.equal(ron.nature, 'relaxed')
  inventory = { 'master-ball': 1 }
  assert.equal((await attemptCapture('master-ball', undefined, 'named-ron-catch')).caught, true)
  assert.equal(ownedPokemon.namedPokemonId, 'oligarch-ron')
  assert.equal(ownedPokemon.isAlpha, true)
  assert.equal(ownedPokemon.nameLocked && ownedPokemon.releaseLocked, true)
  assert.equal(ownedPokemon.evs.defense, 252)
} finally {
  Math.random = originalRandom
}

/* Force the fresh rarity roll through the normal Catch action, never a direct Snap start. */
forceRoamingRoll = true
Object.assign(location, {
  id: 'route-31-catch', category: 'Johto', subCategory: 'Violet City',
  encounters: [{ speciesId: 69, formId: '69', chance: 100 }],
})
store.delete('encounter:owner')
inventory = {}
assert.equal((await startEncounter(location.id)).roamingSnap, undefined, 'Clear Bell still gates the replacement')
store.delete('encounter:owner')
idempotentResults.clear()
inventory = { 'clear-bell': 1, 'max-repel': 1 }
user.skills = { catching: { level: 75, exp: 0 } }
const roamStart = await startEncounter(location.id, undefined, { encounterItemId: 'max-repel' })
assert.match(roamStart.roamingSnap, /^(entei|raikou|suicune)-shadow-snap$/)
assert.equal(inventory['max-repel'], 1, 'a Snap never spends a catch item')
assert.equal(store.has('encounter:owner'), false)
assert.deepEqual(await startEncounter(location.id, undefined, { encounterItemId: 'max-repel' }), roamStart)
assert.equal(roamingGameStarts, 1, 'a duplicate launch resumes the same Snap')

const ordinaryBattle = {
  ...battles.find(({ id }) => id === 'route-31-battle')!,
  requirements: [],
  enemyTeam: [{ speciesId: 69, level: 30 }],
}
const partyPokemon = { ...ownedPokemon, id: 'party-1', battleTeamPosition: 1 }
payload.find = async () => ({ docs: [partyPokemon], totalDocs: 1 })
mock.module('@/utilities/events/server', () => ({
  getEffectiveContent: async (domain: string, id: string) =>
    domain === 'battle' ? (id === ordinaryBattle.id ? ordinaryBattle : battles.find(x => x.id === id)) : location,
}))
const { startBattle } = await import('@/app/(frontend)/game/battles/pve/start-battle')
assert.equal((await startBattle('legendary-beast-entei')).success, false, 'direct roaming battle starts are blocked')
store.delete('battle:owner')
inventory = { 'clear-bell': 1 }
namedRequirementsData = {
  user,
  inventory: [{ itemId: 'clear-bell', quantity: 1 }],
  battleResults: [
    { battleId: 'legendary-beast-raikou', wins: 1, losses: 0 },
    { battleId: 'legendary-beast-suicune', wins: 1, losses: 0 },
  ],
}
const roamingBattle = await startBattle(ordinaryBattle.id)
assert.equal(roamingBattle.success, true, roamingBattle.error || 'Roaming battle did not start')
assert.equal(roamingBattle.state?.battleId, 'legendary-beast-entei')
assert.equal(roamingBattle.state?.enemyTeam[0].speciesId, 244)
assert.equal(store.get('battle:owner')?.battleId, 'legendary-beast-entei')

// Catch Herbs use the real entry-item inventory path and freeze the nature.
payload.find = async () => ({ docs: [], totalDocs: 0 })
forceRoamingRoll = false
Object.assign(location, {
  id: 'nature-herb-test-route', allowAlpha: false,
  encounters: [{ speciesId: 19, formId: '19', chance: 100 }],
})
store.delete('encounter:owner')
inventory = { 'adamant-herb': 2, 'master-ball': 1 }
try {
  Math.random = () => 0.1
  await startEncounter(location.id, undefined, { encounterItemId: 'adamant-herb' })
  const herbEncounter = store.get('encounter:owner')
  assert.equal(herbEncounter.herbNature, 'adamant')
  assert.equal(herbEncounter.encounterItemId, 'adamant-herb')
  assert.equal(inventory['adamant-herb'], 1)
  Math.random = () => 0.99
  await startEncounter(location.id, undefined, { encounterItemId: 'adamant-herb' })
  assert.equal(store.get('encounter:owner').herbNature, 'adamant')
  assert.equal(inventory['adamant-herb'], 1)
  assert.equal((await attemptCapture('master-ball', undefined, 'herb-catch')).caught, true)
  assert.equal(ownedPokemon.nature, 'adamant')

  await startEncounter(location.id, undefined, { replayEncounterItemId: 'adamant-herb' })
  assert.equal(store.get('encounter:owner').herbNature, 'serious')
  assert.equal(inventory['adamant-herb'], 0)
  store.delete('encounter:owner')
  await startEncounter(location.id, undefined, { replayEncounterItemId: 'adamant-herb' })
  assert.equal(store.get('encounter:owner').herbNature, undefined)
  assert.equal(store.get('encounter:owner').encounterItemId, undefined)
} finally {
  Math.random = originalRandom
}
