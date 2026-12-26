import type {
  SurvivalEnemyBehavior,
  SurvivalEnemyGroup,
  SurvivalArenaEvent,
  SurvivalSettings,
} from '@/data/games/survival/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import type { GridPokemonAppearance } from '@/data/games/overworld-appearance'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'
import {
  DEFENCE_ROLES,
  type DefenceType,
  type DefenceSourcePokemon,
  getDefenceDefender,
} from './tower-defence'
import {
  SURVIVAL_EVOLUTIONS,
  type EvolutionPattern,
  type EvolutionPath,
} from './survival-evolution'
import {
  SURVIVAL_BOSSES,
  SURVIVAL_BOSS_IDS,
  planSurvivalBossAttack,
  isInsideSurvivalHazard,
  type SurvivalBossId,
  type BossHazardPlan,
} from './survival-bosses'
import {
  V3_UPGRADES,
  getEligibleV3Upgrades,
  draftSurvivalV3Upgrades,
  getV3UpgradeStats,
} from './survival-upgrades'
import {
  V4_UPGRADES,
  draftSurvivalV4Upgrades,
  getSurvivalAuxiliaryCasts,
  getSurvivalV4Perks,
  getV4SplitHits,
  getV4ChainBurstHits,
} from './survival-v4-builds'
import { getSurvivalSelectedPaths } from './survival-evolution'
import {
  validateSurvivalArena,
  survivalPlayerStart,
  moveSurvivalArenaPoint,
  routeSurvivalArenaTarget,
  survivalArenaLineClear,
  nearestSurvivalArenaPoint,
  createSurvivalObjective,
  survivalEnemyTarget,
  damageSurvivalObjective,
  recordSurvivalObjectiveBossKill,
  stepSurvivalObjective,
  type SurvivalObjectiveState,
} from './survival-arena'

export const SURVIVAL_TICK_MS = 100
export const SURVIVAL_MAX_TICKS = 18000
export const SURVIVAL_MAX_LEVEL = 100
export const SURVIVAL_MOVES = [
  'idle',
  'up',
  'up-right',
  'right',
  'down-right',
  'down',
  'down-left',
  'left',
  'up-left',
] as const
export type SurvivalMove = (typeof SURVIVAL_MOVES)[number]
export type SurvivalPoint = { x: number; y: number }
const vectors: Record<SurvivalMove, SurvivalPoint> = {
  idle: { x: 0, y: 0 },
  up: { x: 0, y: -1000 },
  'up-right': { x: 707, y: -707 },
  right: { x: 1000, y: 0 },
  'down-right': { x: 707, y: 707 },
  down: { x: 0, y: 1000 },
  'down-left': { x: -707, y: 707 },
  left: { x: -1000, y: 0 },
  'up-left': { x: -707, y: -707 },
}
export const SURVIVAL_SKILLS = {
  normal: 'Swift Strike',
  fighting: 'Aura Fist',
  flying: 'Gust',
  poison: 'Toxic Cloud',
  ground: 'Earth Burst',
  rock: 'Rock Slide',
  bug: 'Bug Swarm',
  ghost: 'Shadow Wisp',
  steel: 'Iron Shards',
  fire: 'Flame Burst',
  water: 'Water Pulse',
  grass: 'Vine Snare',
  electric: 'Chain Lightning',
  psychic: 'Mind Pulse',
  ice: 'Frost Shards',
  dragon: 'Dragon Rush',
  dark: 'Night Slash',
  fairy: 'Starlight',
} satisfies Record<DefenceType, string>
export const SURVIVAL_UPGRADES = {
  power: { name: 'Power', description: 'Attack damage +22%', max: 5 },
  haste: { name: 'Haste', description: 'Attack faster', max: 4 },
  reach: { name: 'Reach', description: 'Wider attack radius', max: 4 },
  speed: { name: 'Agility', description: 'Move faster', max: 4 },
  vitality: {
    name: 'Vitality',
    description: 'Maximum HP +16; restore 22 HP',
    max: 4,
  },
  magnet: {
    name: 'Magnet',
    description: 'Attract energy from farther away',
    max: 4,
  },
  echo: { name: 'Echo', description: 'Strike one extra nearby target', max: 2 },
  guard: { name: 'Guard', description: 'Reduce incoming damage', max: 3 },
  'evolve-a': {
    name: 'Evolution',
    description: 'Evolve your primary attack',
    max: 1,
  },
  'evolve-b': {
    name: 'Evolution',
    description: 'Evolve your primary attack',
    max: 1,
  },
  'mastery-focus': {
    name: 'Specialise',
    description: 'Supercharge your evolved attack',
    max: 1,
  },
  'mastery-hybrid': {
    name: 'Combine',
    description: 'Unlock the other evolution as well',
    max: 1,
  },
  affinity: {
    name: 'Affinity',
    description: 'Unlock your second type attack',
    max: 1,
  },
  might: { name: 'Might', description: 'Attack damage +7% of base', max: 99 },
  fortitude: {
    name: 'Fortitude',
    description: 'Maximum HP +8; restore 12 HP',
    max: 99,
  },
  recovery: {
    name: 'Recovery',
    description: 'Restore half your maximum HP',
    max: 99,
  },
  ...V3_UPGRADES,
  ...V4_UPGRADES,
} as const
export type SurvivalUpgrade = keyof typeof SURVIVAL_UPGRADES
type UpgradeRanks = Record<SurvivalUpgrade, number>
export interface SurvivalPlayer extends GridPokemonAppearance {
  name: string
  types: DefenceType[]
  shiny: boolean
  female: boolean
  maxHp: number
  damage: number
  interval: number
  range: number
  speed: number
  armor: number
}
type Spawn = GridPokemonAppearance & {
  at: number
  formId: string
  types: DefenceType[]
  hp: number
  speed: number
  damage: number
  energy: number
  behavior: SurvivalEnemyBehavior
  boss: boolean
  bossPattern?: SurvivalEnemyGroup['bossPattern']
  bossId?: SurvivalBossId
  escapeDuration?: number
  heal: number
}
export interface SurvivalRound {
  kind: 'survival'
  version: 1
  seed: number
  player: SurvivalPlayer
  spawns: Spawn[]
  /** Frozen V3 authored rules for resume after a content update. */
  rules?: SurvivalSettings
}
export interface SurvivalEnemy extends SurvivalPoint, GridPokemonAppearance {
  id: number
  formId: string
  types: DefenceType[]
  hp: number
  maxHp: number
  speed: number
  damage: number
  energy: number
  behavior: SurvivalEnemyBehavior
  boss: boolean
  bossPattern?: SurvivalEnemyGroup['bossPattern']
  bossId?: SurvivalBossId
  bossMove?: string
  phasedUntil?: number
  escapeTick?: number
  escaped?: boolean
  heal: number
  slowUntil: number
  burnUntil: number
  burnDamage: number
  markUntil: number
  windupUntil: number
  nextSpecial: number
  aim: SurvivalPoint
  dashUntil: number
  hitTick: number
  nextBossAttack: number
  bossAttackCount: number
  phase: 1 | 2
  bossShieldHp?: number
  bossWeakUntil?: number
  bossWeakMultiplier?: number
  reinforcement?: true
}
export interface SurvivalDrop extends SurvivalPoint {
  id: number
  energy: number
  heal: number
}
export interface SurvivalShot extends SurvivalPoint {
  id: number
  dx: number
  dy: number
  damage: number
  until: number
  type: DefenceType
}
export interface SurvivalHit {
  from: SurvivalPoint
  target: SurvivalPoint
  type: DefenceType
  damage: number
  intensity?: number
}
export interface SurvivalZone extends SurvivalPoint {
  id: number
  type: DefenceType
  pattern: EvolutionPattern
  radius: number
  until: number
  nextPulse: number
  damage: number
  summonFormId?: string
}
export interface SurvivalPulse extends SurvivalPoint {
  id: number
  type: DefenceType
  pattern: EvolutionPattern
  radius: number
  until: number
  target?: SurvivalPoint
}
export interface SurvivalArenaMarker extends SurvivalPoint {
  id: number
  kind: 'berry' | 'cache' | 'hazard'
  until: number
  energy: number
  heal: number
  guardIds: number[]
  radius: number
  damage: number
  type: DefenceType
  impactTick: number
  impacted: boolean
  shape?: BossHazardPlan['shape']
  innerRadius?: number
  end?: SurvivalPoint
  label?: string
  ownerId?: number
}
export interface SurvivalFeedback extends SurvivalPoint {
  kind:
    | 'defeat'
    | 'energy'
    | 'heal'
    | 'evolve'
    | 'critical'
    | 'synergy'
    | 'hurt'
    | 'boss-warning'
  type: DefenceType
  amount: number
  to?: SurvivalPoint
  boss?: boolean
}
export interface SurvivalState {
  tick: number
  status: 'playing' | 'upgrade' | 'won' | 'lost'
  player: SurvivalPoint
  move: SurvivalMove
  facing: 'up' | 'down' | 'left' | 'right'
  hp: number
  maxHp: number
  invulnerableUntil: number
  nextAttack: number
  nextSecondary: number
  level: number
  energy: number
  nextEnergy: number
  ranks: UpgradeRanks
  choices: SurvivalUpgrade[]
  kills: number
  bossKills: number
  collectedEnergy: number
  bossBonus: number
  score: number
  spawnCursor: number
  nextId: number
  seed: number
  enemies: SurvivalEnemy[]
  drops: SurvivalDrop[]
  shots: SurvivalShot[]
  hits: SurvivalHit[]
  zones: SurvivalZone[]
  pulses: SurvivalPulse[]
  wardUntil: number
  eventCursor: number
  arenaMarkers: SurvivalArenaMarker[]
  feedback: SurvivalFeedback[]
  v3: boolean
  v4?: true
  v4ShieldReadyTick?: number
  objective?: SurvivalObjectiveState
  rerollsRemaining: number
  moving: boolean
  shieldReadyTick: number
  weather: Array<
    Extract<SurvivalArenaEvent, { kind: 'weather' }> & {
      until: number
      nextPulse: number
    }
  >
}
export interface SurvivalInput {
  tick: number
  move?: SurvivalMove
  upgrade?: SurvivalUpgrade
  /** Confirmed rerolls on the same paused draft; no simulated tick spent. */
  rerolls?: number
}
export interface SurvivalProof {
  kind: 'survival'
  version: 1
  startTime: number
  tick: number
  inputs: SurvivalInput[]
}

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v))
const distance = (a: SurvivalPoint, b: SurvivalPoint) =>
  Math.hypot(a.x - b.x, a.y - b.y)
const point = (p: SurvivalPoint) => ({ x: p.x, y: p.y })
const isType = (v: string): v is DefenceType => Object.hasOwn(DEFENCE_ROLES, v)
const validUpgrade = (v: unknown): v is SurvivalUpgrade =>
  typeof v === 'string' && Object.hasOwn(SURVIVAL_UPGRADES, v)
const fourFacing = (move: SurvivalMove, fallback: SurvivalState['facing']) =>
  move.includes('left')
    ? 'left'
    : move.includes('right')
      ? 'right'
      : move === 'up'
        ? 'up'
        : move === 'down'
          ? 'down'
          : fallback
function toward(
  a: SurvivalPoint,
  b: SurvivalPoint,
  amount: number,
): SurvivalPoint {
  const length = distance(a, b)
  const fraction = length ? Math.min(1, amount / length) : 0
  return {
    x: Math.round((b.x - a.x) * fraction),
    y: Math.round((b.y - a.y) * fraction),
  }
}
function nextRandom(s: SurvivalState) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function getSurvivalPlayer(
  pokemon: DefenceSourcePokemon,
): SurvivalPlayer | null {
  const base = getDefenceDefender(pokemon)
  const form =
    base && getPokemonForm(base.formId, base.female ? 'female' : undefined)
  if (!base || !form) return null
  const st = form.stats
  const bulk = (st.defense + st['special-defense']) / 2
  // Capped, gently compressed base-stat differences keep weak species viable.
  return {
    formId: base.formId,
    name: base.name,
    types: base.types,
    shiny: base.shiny,
    female: base.female,
    rarity: resolvePokemonRarity(pokemon),
    isAlpha: pokemon.isAlpha === true,
    maxHp: clamp(Math.round(72 + st.hp * 0.43 + bulk * 0.12), 88, 150),
    damage: clamp(
      Math.round(13 + Math.max(st.attack, st['special-attack']) * 0.085),
      16,
      31,
    ),
    interval: clamp(Math.round(10 - st.speed / 30), 5, 9),
    range: clamp(
      Math.round(255 + Math.max(st.attack, st['special-attack']) * 0.45),
      260,
      335,
    ),
    speed: clamp(Math.round(28 + st.speed * 0.065), 31, 40),
    armor: clamp(Math.round(bulk / 40), 0, 5),
  }
}
export function validateSurvivalSettings(
  s: SurvivalSettings,
  timeLimit: number,
): boolean {
  if (
    !getPokemonForm(s.fallbackFormId) ||
    timeLimit < 10 ||
    timeLimit > (s.endless ? SURVIVAL_MAX_TICKS / 10 : 300) ||
    !Number.isInteger(timeLimit)
  )
    return false
  if (s.v4 && !validateSurvivalArena(s, timeLimit)) return false
  if (
    s.enemyGroups.reduce((n, g) => n + g.count, 0) > 500 ||
    !s.enemyGroups.length
  )
    return false
  if (
    s.evolutionLevels &&
    (s.evolutionLevels.branch >= s.evolutionLevels.mastery ||
      s.evolutionLevels.mastery > s.maxLevel)
  )
    return false
  const scheduleDuration = s.endless?.waveSeconds ?? timeLimit
  if (
    s.maxLevel > SURVIVAL_MAX_LEVEL ||
    (s.endless &&
      (s.requireBossDefeat ||
        scheduleDuration > timeLimit ||
        !s.enemyGroups.some((g) => !g.boss)))
  )
    return false
  const events = s.arenaEvents ?? []
  const pool = s.v3?.bossPool ?? []
  if (
    pool.some(
      (id) =>
        !Object.hasOwn(SURVIVAL_BOSSES, id) ||
        (!s.v4 && !(SURVIVAL_BOSS_IDS as readonly string[]).includes(id)) ||
        !getPokemonForm(SURVIVAL_BOSSES[id].formId),
    ) ||
    new Set(pool).size !== pool.length ||
    (pool.length > 0 && !s.enemyGroups.some((g) => g.boss))
  )
    return false
  if (
    events.length > 24 ||
    events.some(
      (event, i) =>
        event.start >= scheduleDuration ||
        (i > 0 && event.start < events[i - 1].start) ||
        (event.kind === 'hazard' &&
          event.start * 10 + event.warningTicks >= scheduleDuration * 10) ||
        (event.kind === 'cache' &&
          (!getPokemonForm(event.guard.formId) ||
            event.guard.count > s.maxEnemies)) ||
        (event.kind === 'bonus' &&
          (!s.v3 || !getPokemonForm(event.pokemon.formId))) ||
        (event.kind === 'weather' &&
          (!s.v3 ||
            event.warningTicks >= event.durationTicks ||
            event.start * 10 + event.warningTicks >= scheduleDuration * 10)) ||
        (event.kind === 'berry' && (event.count ?? 1) > 1 && !s.v3),
    )
  )
    return false
  if (
    s.enemyGroups.reduce((n, g) => n + g.count, 0) +
      events.reduce(
        (n, e) =>
          n + (e.kind === 'cache' ? e.guard.count : e.kind === 'bonus' ? 1 : 0),
        0,
      ) >
    500
  )
    return false
  if (s.requireBossDefeat && !s.enemyGroups.some((g) => g.boss)) return false
  return s.enemyGroups.every(
    (g) =>
      Boolean(getPokemonForm(g.formId)) &&
      g.start * 10 + (g.count - 1) * g.gapTicks < scheduleDuration * 10 &&
      (!g.boss || g.count === 1) &&
      (!g.bossPattern || g.boss === true) &&
      (!g.bossId ||
        (Boolean(s.v3) &&
          g.boss === true &&
          Object.hasOwn(SURVIVAL_BOSSES, g.bossId) &&
          (s.v4 ||
            (SURVIVAL_BOSS_IDS as readonly string[]).includes(g.bossId)) &&
          !g.bossPattern &&
          g.formId === SURVIVAL_BOSSES[g.bossId].formId)) &&
      (Boolean(s.v3) || ['chase', 'charge', 'ranged'].includes(g.behavior)) &&
      (!g.boss || !['explode', 'flee'].includes(g.behavior)),
  )
}
/** The cost of the next level, not the total cumulative experience. */
export function getSurvivalLevelCost(
  settings: SurvivalSettings,
  level: number,
) {
  const n = level - 1
  return (
    settings.energyPerLevel +
    n * settings.energyLevelGrowth +
    ((settings.energyLevelAcceleration ?? 0) * n * (n - 1)) / 2
  )
}
const lateUpgrades: SurvivalUpgrade[] = ['might', 'fortitude', 'recovery']
/** Independent seeded shuffle; no repeats inside a full catalogue cycle. */
export function selectSurvivalBoss(
  pool: readonly SurvivalBossId[],
  seed: number,
  index: number,
) {
  if (!pool.length) return undefined
  const cycle = Math.floor(index / pool.length),
    order = [...pool]
  let rng = (seed ^ Math.imul(cycle + 1, 0x9e3779b9)) >>> 0
  for (let i = order.length - 1; i > 0; i--) {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    const j = Math.floor((rng / 4294967296) * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order[index % order.length]
}
function withBossProfile(g: Spawn, id: SurvivalBossId): Spawn {
  const boss = SURVIVAL_BOSSES[id]
  const types = getPokemonForm(boss.formId)!
    .types.map((t) => t.toLowerCase())
    .filter(isType)
  return {
    ...g,
    formId: boss.formId,
    types,
    behavior: boss.behavior,
    bossId: id,
    bossPattern: undefined,
  }
}
export function createSurvivalRound(
  settings: SurvivalSettings,
  seed: number,
  companion?: DefenceSourcePokemon | null,
): SurvivalRound {
  const player =
    (settings.useCompanion && companion
      ? getSurvivalPlayer(companion)
      : null) ||
    getSurvivalPlayer({
      formId: settings.fallbackFormId,
      speciesId: Number(settings.fallbackFormId.split('-')[0]),
      ...settings.fallbackAppearance,
      gender: settings.fallbackAppearance?.female ? 'female' : undefined,
    })
  if (!player) throw new Error('Invalid Survival player')
  let spawns: Spawn[] = settings.enemyGroups
    .flatMap((g) => {
      const types = getPokemonForm(g.formId)
        ?.types.map((t) => t.toLowerCase())
        .filter(isType)
      if (!types?.length) throw new Error('Invalid Survival enemy')
      return Array.from({ length: g.count }, (_, i) => ({
        at: g.start * 10 + i * g.gapTicks,
        formId: g.formId,
        rarity: resolvePokemonRarity(g),
        female: g.female,
        isAlpha: g.isAlpha ?? g.boss === true,
        types,
        hp: g.hp,
        speed: g.speed,
        damage: g.damage,
        energy: g.energy,
        behavior: g.behavior,
        boss: g.boss === true,
        bossPattern: g.bossPattern,
        bossId: g.bossId,
        heal: g.heal || 0,
      }))
    })
    .sort((a, b) => a.at - b.at)
  let bossIndex = 0
  spawns = spawns.map((g) => {
    if (!settings.v3 || !g.boss) return g
    const id =
      g.bossId ??
      (!settings.endless && settings.v3.bossPool
        ? selectSurvivalBoss(settings.v3.bossPool, seed, bossIndex++)
        : undefined)
    return id ? withBossProfile(g, id) : g
  })
  return {
    kind: 'survival',
    version: 1,
    seed: seed >>> 0,
    player,
    spawns,
    ...(settings.v3 ? { rules: structuredClone(settings) } : {}),
  }
}
function offer(
  s: SurvivalState,
  round: SurvivalRound,
  settings: SurvivalSettings,
) {
  if (s.level >= settings.maxLevel || s.energy < s.nextEnergy) return
  if (
    settings.evolutionLevels &&
    s.level + 1 === settings.evolutionLevels.branch
  ) {
    s.choices = settings.v4
      ? ['evolve-a', 'evolve-b', 'evolve-c', 'evolve-d']
      : ['evolve-a', 'evolve-b']
    s.status = 'upgrade'
    return
  }
  if (
    settings.evolutionLevels &&
    s.level + 1 === settings.evolutionLevels.mastery &&
    (s.ranks['evolve-a'] ||
      s.ranks['evolve-b'] ||
      s.ranks['evolve-c'] ||
      s.ranks['evolve-d'])
  ) {
    s.choices = ['mastery-focus', 'mastery-hybrid']
    s.status = 'upgrade'
    return
  }
  const available = (
    Object.keys(SURVIVAL_UPGRADES) as SurvivalUpgrade[]
  ).filter(
    (k) =>
      !k.startsWith('evolve-') &&
      !k.startsWith('mastery-') &&
      !lateUpgrades.includes(k) &&
      !Object.hasOwn(V3_UPGRADES, k) &&
      !Object.hasOwn(V4_UPGRADES, k) &&
      s.ranks[k] < SURVIVAL_UPGRADES[k].max &&
      (k !== 'affinity' || round.player.types.length > 1),
  )
  if (settings.v3) {
    const context = {
      type: round.player.types[0],
      patterns: getSurvivalEvolutionPaths(s, round.player.types[0]).map(
        (p) => p.pattern,
      ),
      level: s.level,
      hp: s.hp,
      maxHp: s.maxHp,
    }
    available.push(...getEligibleV3Upgrades(s.ranks, context))
    if (available.length < 3 || s.level >= 25)
      available.push(
        ...lateUpgrades.filter((k) => s.ranks[k] < SURVIVAL_UPGRADES[k].max),
      )
    s.choices = settings.v4
      ? draftSurvivalV4Upgrades(
          available,
          s.ranks,
          context,
          () => nextRandom(s),
          settings.v4.auxiliarySlots ?? 3,
        )
      : draftSurvivalV3Upgrades(available, s.ranks, context, () =>
          nextRandom(s),
        )
    if (s.choices.length) s.status = 'upgrade'
    return
  }
  // Once the specialist perks are almost exhausted, every remaining level
  // still offers a meaningful decision, without unbounded cooldown or speed.
  if (available.length < 3)
    available.push(
      ...lateUpgrades.filter((k) => s.ranks[k] < SURVIVAL_UPGRADES[k].max),
    )
  if (!available.length) return
  s.choices = []
  for (let i = 0; i < 3 && available.length; i++)
    s.choices.push(
      available.splice(Math.floor(nextRandom(s) * available.length), 1)[0],
    )
  s.status = 'upgrade'
}
/** Preview every reroll from the original paused state. The server replays the
 * same RNG steps in the input that finally selects an upgrade. */
export function previewSurvivalRerolls(
  settings: SurvivalSettings,
  round: SurvivalRound,
  previous: SurvivalState,
  count: number,
): SurvivalState | null {
  if (
    !settings.v3 ||
    previous.status !== 'upgrade' ||
    !Number.isInteger(count) ||
    count < 0 ||
    count > previous.rerollsRemaining ||
    previous.choices.some(
      (c) => c.startsWith('evolve-') || c.startsWith('mastery-'),
    )
  )
    return null
  const s = structuredClone(previous)
  for (let i = 0; i < count; i++) {
    const old = [...s.choices].sort().join(',')
    // A different order of the same cards is not a reroll.
    for (let attempt = 0; attempt < 8; attempt++) {
      offer(s, round, settings)
      if ([...s.choices].sort().join(',') !== old) break
    }
    if ([...s.choices].sort().join(',') === old) return null
    s.rerollsRemaining--
  }
  return s
}
export function createSurvivalState(
  settings: SurvivalSettings,
  round: SurvivalRound,
): SurvivalState {
  const state: SurvivalState = {
    tick: 0,
    status: 'playing',
    player: settings.v4
      ? survivalPlayerStart(settings)
      : { x: settings.cols * 50, y: settings.rows * 50 },
    move: 'idle',
    facing: 'down',
    hp: round.player.maxHp,
    maxHp: round.player.maxHp,
    invulnerableUntil: 0,
    nextAttack: 1,
    nextSecondary: 1,
    level: 1,
    energy: settings.startingEnergy,
    nextEnergy: getSurvivalLevelCost(settings, 1),
    ranks: Object.fromEntries(
      Object.keys(SURVIVAL_UPGRADES)
        .filter((k) => settings.v4 || !Object.hasOwn(V4_UPGRADES, k))
        .map((k) => [k, 0]),
    ) as UpgradeRanks,
    choices: [],
    kills: 0,
    bossKills: 0,
    collectedEnergy: 0,
    bossBonus: 0,
    score: 0,
    spawnCursor: 0,
    nextId: 1,
    seed: round.seed,
    enemies: [],
    drops: [],
    shots: [],
    hits: [],
    zones: [],
    pulses: [],
    wardUntil: 0,
    eventCursor: 0,
    arenaMarkers: [],
    feedback: [],
    v3: Boolean(settings.v3),
    ...(settings.v4
      ? {
          v4: true as const,
          v4ShieldReadyTick: 0,
          ...(settings.v4.objective
            ? { objective: createSurvivalObjective(settings) }
            : {}),
        }
      : {}),
    rerollsRemaining: settings.v3 ? (settings.v3.startingRerolls ?? 1) : 0,
    moving: false,
    shieldReadyTick: 0,
    weather: [],
  }
  offer(state, round, settings)
  return state
}
function choose(
  s: SurvivalState,
  round: SurvivalRound,
  settings: SurvivalSettings,
  choice: SurvivalUpgrade,
) {
  s.energy -= s.nextEnergy
  s.level++
  s.nextEnergy = getSurvivalLevelCost(settings, s.level)
  s.ranks[choice]++
  if (settings.v3 && s.level % (settings.v3.rerollEveryLevels ?? 5) === 0)
    s.rerollsRemaining = Math.min(5, s.rerollsRemaining + 1)
  if (choice === 'vitality') {
    s.maxHp += 16
    s.hp = Math.min(s.maxHp, s.hp + 22)
  }
  if (choice === 'fortitude') {
    s.maxHp += 8
    s.hp = Math.min(s.maxHp, s.hp + 12)
  }
  if (choice === 'recovery')
    s.hp = Math.min(s.maxHp, s.hp + Math.ceil(s.maxHp / 2))
  s.choices = []
  s.status = 'playing'
}
/** Scale only authored base stats; no cumulative floating-point drift. */
export function getSurvivalWave(settings: SurvivalSettings, tick: number) {
  return settings.endless
    ? Math.floor(Math.max(0, tick - 1) / (settings.endless.waveSeconds * 10)) +
        1
    : 1
}
export function getSurvivalWaveStyle(settings: SurvivalSettings, wave: number) {
  if (!settings.v3?.waveDirector || !settings.endless || wave === 1)
    return 'balanced' as const
  if (wave % settings.endless.bossEveryWaves === 0) return 'elite' as const
  return Math.floor((wave - 1) / settings.endless.bossEveryWaves) % 2 === 1
    ? ('recovery' as const)
    : ('swarm' as const)
}
function endlessSpawn(
  s: SurvivalState,
  round: SurvivalRound,
  settings: SurvivalSettings,
) {
  const endless = settings.endless!
  const length = round.spawns.length
  if (!length) return
  while (true) {
    const waveIndex = Math.floor(s.spawnCursor / length)
    let g = round.spawns[s.spawnCursor % length]
    const waveStart = waveIndex * endless.waveSeconds * 10
    if (waveStart + Math.max(1, g.at) > s.tick) break
    s.spawnCursor++
    if (g.boss && (waveIndex + 1) % endless.bossEveryWaves !== 0) continue
    if (g.boss && settings.v3 && !g.bossId && settings.v3.bossPool?.length) {
      const bossesPerWave = round.spawns.filter((spawn) => spawn.boss).length
      const slot = round.spawns
        .slice(0, (s.spawnCursor - 1) % length)
        .filter((spawn) => spawn.boss).length
      const id = selectSurvivalBoss(
        settings.v3.bossPool,
        round.seed,
        (Math.floor((waveIndex + 1) / endless.bossEveryWaves) - 1) *
          bossesPerWave +
          slot,
      )
      if (id) g = withBossProfile(g, id)
    }
    const style = getSurvivalWaveStyle(settings, waveIndex + 1)
    const hpFactor = g.boss
      ? 1
      : style === 'elite'
        ? 1.15
        : style === 'swarm'
          ? 0.82
          : style === 'recovery'
            ? 0.85
            : 1
    const dmgFactor = g.boss
      ? 1
      : style === 'elite'
        ? 1.08
        : style === 'recovery'
          ? 0.85
          : 1
    const scaled = {
      ...g,
      hp: Math.max(
        1,
        Math.round(
          g.hp * hpFactor * (1 + (waveIndex * endless.hpGrowthPercent) / 100),
        ),
      ),
      damage: Math.max(
        1,
        Math.round(
          g.damage *
            dmgFactor *
            (1 + (waveIndex * endless.damageGrowthPercent) / 100),
        ),
      ),
      speed: Math.min(60, g.speed + waveIndex * endless.speedGrowth),
      energy: g.energy + waveIndex * endless.energyGrowth,
    }
    const modifier =
      style === 'swarm' && ['chase', 'roll', 'explode'].includes(g.behavior)
        ? 1
        : style === 'elite' &&
            ['phase', 'support', 'ranged'].includes(g.behavior)
          ? 1
          : style === 'recovery'
            ? -1
            : 0
    const batch = g.boss
      ? 1
      : clamp(
          1 + Math.floor(waveIndex / endless.densityEveryWaves) + modifier,
          1,
          endless.maxSpawnBatch,
        )
    if (
      !g.boss &&
      style === 'recovery' &&
      g.at >= endless.waveSeconds * 7 &&
      s.spawnCursor % 2 === 0
    )
      continue
    // Keep one slot available for an Alpha. Missed ordinary spawns cannot
    // accumulate into a huge catch-up burst when a player clears the board.
    const cap = settings.maxEnemies - (g.boss ? 0 : 1)
    // Prioritise the scheduled Alpha over an ordinary opponent at a full
    // cap, but don't remove a cache guard or grant unearned drops.
    if (g.boss && s.enemies.length >= cap) {
      const ordinary = s.enemies.findIndex(
        (e) =>
          !e.boss && !s.arenaMarkers.some((m) => m.guardIds.includes(e.id)),
      )
      if (ordinary >= 0) s.enemies.splice(ordinary, 1)
    }
    for (let i = 0; i < batch && s.enemies.length < cap; i++)
      spawn(s, scaled, settings)
  }
}
function spawn(s: SurvivalState, g: Spawn, settings: SurvivalSettings) {
  const edge = Math.floor(nextRandom(s) * 4)
  const ratio = nextRandom(s)
  const width = settings.cols * 100,
    height = settings.rows * 100
  const x =
    edge === 1
      ? width - 26
      : edge === 3
        ? 26
        : Math.round(26 + ratio * (width - 52))
  const y =
    edge === 0
      ? 26
      : edge === 2
        ? height - 26
        : Math.round(26 + ratio * (height - 52))
  const spawnPoint = settings.v4
    ? nearestSurvivalArenaPoint(settings, { x, y })
    : { x, y }
  s.enemies.push({
    id: s.nextId++,
    ...spawnPoint,
    formId: g.formId,
    rarity: resolvePokemonRarity(g),
    female: g.female,
    isAlpha: g.isAlpha ?? g.boss,
    types: g.types,
    hp: g.hp,
    maxHp: g.hp,
    speed: g.speed,
    damage: g.damage,
    energy: g.energy,
    behavior: g.behavior,
    boss: g.boss,
    bossPattern: g.bossPattern,
    bossId: g.bossId,
    escapeTick:
      g.behavior === 'flee' ? s.tick + (g.escapeDuration ?? 100) : undefined,
    heal: g.heal,
    slowUntil: 0,
    burnUntil: 0,
    burnDamage: 0,
    markUntil: 0,
    windupUntil: 0,
    nextSpecial: s.tick + 12 + Math.floor(nextRandom(s) * 15),
    aim: { x: 0, y: 0 },
    dashUntil: 0,
    hitTick: 0,
    nextBossAttack: s.tick + 17,
    bossAttackCount: 0,
    phase: 1,
  })
}
/** Select a seeded reachable point far enough away to encourage movement. */
function arenaEventPoint(
  s: SurvivalState,
  settings: SurvivalSettings,
): SurvivalPoint {
  let p = { x: settings.cols * 50, y: settings.rows * 50 }
  for (let i = 0; i < 8; i++) {
    p = {
      x: Math.round(135 + nextRandom(s) * (settings.cols * 100 - 270)),
      y: Math.round(135 + nextRandom(s) * (settings.rows * 100 - 270)),
    }
    if (settings.v4) p = nearestSurvivalArenaPoint(settings, p, 30)
    if (
      distance(p, s.player) > 230 &&
      !s.arenaMarkers.some((m) => distance(m, p) < 110)
    )
      break
  }
  return settings.v4 ? nearestSurvivalArenaPoint(settings, p, 30) : p
}
function addHazard(
  s: SurvivalState,
  p: SurvivalPoint,
  type: DefenceType,
  radius: number,
  damage: number,
  warningTicks: number,
  geometry?: Pick<BossHazardPlan, 'shape' | 'innerRadius' | 'end'> & {
    label?: string
    ownerId?: number
  },
) {
  if (s.arenaMarkers.filter((m) => m.kind === 'hazard').length >= 28) return
  s.arenaMarkers.push({
    id: s.nextId++,
    ...point(p),
    kind: 'hazard',
    until: s.tick + warningTicks + 6,
    energy: 0,
    heal: 0,
    guardIds: [],
    radius,
    damage,
    type,
    impactTick: s.tick + warningTicks,
    impacted: false,
    ...geometry,
  })
}
function spawnArenaEvent(
  s: SurvivalState,
  event: SurvivalArenaEvent,
  settings: SurvivalSettings,
) {
  if (event.kind === 'weather') {
    if (s.weather.length < 4)
      s.weather.push({
        ...event,
        until: s.tick + event.durationTicks,
        nextPulse: s.tick,
      })
    return
  }
  if (event.kind === 'bonus') {
    if (
      event.chance !== undefined &&
      event.chance < 100 &&
      nextRandom(s) * 100 >= event.chance
    )
      return
    if (s.enemies.length >= settings.maxEnemies - (settings.endless ? 1 : 0))
      return
    const types = getPokemonForm(event.pokemon.formId)!
      .types.map((t) => t.toLowerCase())
      .filter(isType)
    spawn(
      s,
      {
        ...event.pokemon,
        at: s.tick,
        types,
        damage: 0,
        behavior: 'flee',
        boss: false,
        heal: 0,
        escapeDuration: event.durationTicks,
      },
      settings,
    )
    return
  }
  if (event.kind === 'hazard') {
    addHazard(
      s,
      s.player,
      event.type,
      event.radius,
      event.damage,
      event.warningTicks,
    )
    return
  }
  const p = arenaEventPoint(s, settings)
  const marker: SurvivalArenaMarker = {
    id: s.nextId++,
    ...p,
    kind: event.kind,
    until: s.tick + event.durationTicks,
    energy: event.kind === 'cache' ? event.energy : 0,
    heal: event.kind === 'berry' ? event.heal : 0,
    guardIds: [],
    radius: 48,
    damage: 0,
    type: 'normal',
    impactTick: 0,
    impacted: false,
  }
  if (event.kind === 'cache') {
    const types = getPokemonForm(event.guard.formId)!
      .types.map((t) => t.toLowerCase())
      .filter(isType)
    for (let i = 0; i < event.guard.count; i++) {
      spawn(
        s,
        {
          ...event.guard,
          at: s.tick,
          types,
          energy: 1,
          behavior: 'chase',
          boss: false,
          heal: 0,
        },
        settings,
      )
      const guard = s.enemies[s.enemies.length - 1]
      const angle = (i * 2 * Math.PI) / event.guard.count + Math.PI / 4
      guard.x = clamp(
        p.x + Math.round(Math.cos(angle) * 80),
        24,
        settings.cols * 100 - 24,
      )
      guard.y = clamp(
        p.y + Math.round(Math.sin(angle) * 80),
        24,
        settings.rows * 100 - 24,
      )
      if (settings.v4)
        Object.assign(guard, nearestSurvivalArenaPoint(settings, guard))
      marker.guardIds.push(guard.id)
    }
  }
  s.arenaMarkers.push(marker)
  if (event.kind === 'berry' && (event.count ?? 1) > 1) {
    for (let i = 1; i < event.count!; i++) {
      const offset = arenaEventPoint(s, settings)
      s.arenaMarkers.push({ ...marker, ...offset, id: s.nextId++ })
    }
  }
}
function stepArenaEvents(s: SurvivalState, settings: SurvivalSettings) {
  const events = settings.arenaEvents ?? []
  if (!events.length) return
  const waveTicks = (settings.endless?.waveSeconds ?? 0) * 10
  while (
    (settings.endless || s.eventCursor < events.length) &&
    Math.floor(s.eventCursor / events.length) * waveTicks +
      Math.max(1, events[s.eventCursor % events.length].start * 10) <=
      s.tick
  ) {
    const base = events[s.eventCursor % events.length]
    const wave = Math.floor(s.eventCursor / events.length)
    const event =
      settings.endless && (base.kind === 'hazard' || base.kind === 'weather')
        ? {
            ...base,
            damage: Math.round(
              base.damage *
                (1 + (wave * settings.endless.damageGrowthPercent) / 100),
            ),
          }
        : settings.endless && base.kind === 'cache'
          ? {
              ...base,
              energy: base.energy + wave * settings.endless.energyGrowth,
              guard: {
                ...base.guard,
                hp: Math.round(
                  base.guard.hp *
                    (1 + (wave * settings.endless.hpGrowthPercent) / 100),
                ),
                damage: Math.round(
                  base.guard.damage *
                    (1 + (wave * settings.endless.damageGrowthPercent) / 100),
                ),
                speed: Math.min(
                  60,
                  base.guard.speed + wave * settings.endless.speedGrowth,
                ),
              },
            }
          : settings.endless && base.kind === 'bonus'
            ? {
                ...base,
                pokemon: {
                  ...base.pokemon,
                  hp: Math.round(
                    base.pokemon.hp *
                      (1 + (wave * settings.endless.hpGrowthPercent) / 100),
                  ),
                  energy:
                    base.pokemon.energy + wave * settings.endless.energyGrowth,
                  speed: Math.min(60, base.pokemon.speed + wave),
                },
              }
            : base
    // Skip a cache that cannot fit before the end of its advertised window.
    if (
      event.kind === 'cache' &&
      s.enemies.length + event.guard.count >
        settings.maxEnemies - (settings.endless ? 1 : 0)
    ) {
      if (s.tick > event.start * 10 + event.durationTicks) {
        s.eventCursor++
        continue
      }
      // Don't block timed berries or hazards behind a congested cache:
      // leave the guard group unspawned rather than exceed the bounded cap.
      s.eventCursor++
      continue
    }
    spawnArenaEvent(s, event, settings)
    s.eventCursor++
  }
  s.weather = s.weather.filter((weather) => {
    if (s.tick >= weather.until) return false
    if (s.tick >= weather.nextPulse) {
      addHazard(
        s,
        s.player,
        weather.type,
        weather.radius,
        weather.damage,
        weather.warningTicks,
        { label: weather.label },
      )
      const p = arenaEventPoint(s, settings)
      addHazard(
        s,
        p,
        weather.type,
        Math.round(weather.radius * 0.85),
        weather.damage,
        weather.warningTicks + 3,
        { label: weather.label },
      )
      weather.nextPulse = s.tick + weather.intervalTicks
    }
    return true
  })
}
function resolveArenaMarkers(s: SurvivalState, round: SurvivalRound) {
  s.arenaMarkers = s.arenaMarkers.filter((marker) => {
    if (marker.until <= s.tick) return false
    if (marker.kind === 'hazard') {
      // A Voltorb defeated during its warning never detonates.
      const owner =
        marker.ownerId === undefined
          ? undefined
          : s.enemies.find(
              (e) => e.id === marker.ownerId && e.hp > 0 && !e.escaped,
            )
      if (marker.ownerId !== undefined && !marker.impacted && !owner)
        return false
      if (!marker.impacted && s.tick >= marker.impactTick) {
        marker.impacted = true
        if (!marker.shape || marker.shape === 'circle')
          addPulse(s, marker, marker.type, 'nova', marker.radius)
        if (
          marker.shape
            ? isInsideSurvivalHazard(marker, s.player)
            : distance(marker, s.player) < marker.radius
        )
          playerDamage(s, round, marker.damage, marker.type)
        if (owner) owner.escaped = true
      }
      return true
    }
    if (
      distance(marker, s.player) > marker.radius ||
      marker.guardIds.some((id) =>
        s.enemies.some((e) => e.id === id && e.hp > 0),
      )
    )
      return true
    recordPickup(s, marker, marker.energy, marker.heal)
    addPulse(
      s,
      marker,
      marker.kind === 'berry' ? 'grass' : 'electric',
      'nova',
      72,
    )
    return false
  })
}
function playerDamage(
  s: SurvivalState,
  round: SurvivalRound,
  damage: number,
  type: DefenceType,
) {
  if (s.tick <= s.invulnerableUntil) return
  const ward = s.wardUntil >= s.tick ? 0.55 : 1
  if (ward < 1) {
    s.wardUntil = 0
    const attackType = round.player.types[0]
    const radius = 155 + s.ranks['mastery-focus'] * 35
    addPulse(s, s.player, attackType, 'ward', radius)
    for (const enemy of s.enemies
      .filter((e) => e.hp > 0 && distance(e, s.player) <= radius)
      .slice(0, 6))
      hitEnemy(
        s,
        enemy,
        attackType,
        round.player.damage * 0.7,
        s.player,
        1.3,
        round.rules,
      )
  }
  const mult = clamp(
    getDualTypeEffectiveness(type, round.player.types),
    0.5,
    1.6,
  )
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  let absorb = 0
  if (perks && perks.shieldAbsorb > 0 && s.tick >= s.shieldReadyTick) {
    absorb = perks.shieldAbsorb
    s.shieldReadyTick = s.tick + perks.shieldCooldownTicks
    addPulse(s, s.player, round.player.types[0], 'ward', 90)
  }
  if (s.v4) {
    const v4 = getSurvivalV4Perks(s.ranks)
    if (v4.prismShieldAbsorb > 0 && s.tick >= (s.v4ShieldReadyTick ?? 0)) {
      absorb += v4.prismShieldAbsorb
      s.v4ShieldReadyTick = s.tick + v4.prismShieldCooldown
      addPulse(s, s.player, 'fairy', 'ward', 110)
    }
  }
  const actual = Math.max(
    1,
    Math.round(
      damage *
        mult *
        ward *
        (1 - (s.moving ? (perks?.movingDamageReduction ?? 0) : 0)) -
        round.player.armor -
        s.ranks.guard * 2 -
        absorb,
    ),
  )
  if (s.v3)
    s.feedback.push({ kind: 'hurt', ...point(s.player), amount: actual, type })
  s.hp = Math.max(0, s.hp - actual)
  s.invulnerableUntil = s.tick + 7
}
function reduceEnemyHp(enemy: SurvivalEnemy, damage: number) {
  if (enemy.bossShieldHp && enemy.bossShieldHp > 0) {
    const absorbed = Math.min(enemy.bossShieldHp, damage)
    enemy.bossShieldHp -= absorbed
    damage -= absorbed
  }
  enemy.hp -= damage
}
function nudgeEnemy(
  enemy: SurvivalEnemy,
  delta: SurvivalPoint,
  settings?: SurvivalSettings,
) {
  if (settings?.v4?.obstacles?.length) {
    Object.assign(
      enemy,
      moveSurvivalArenaPoint(settings, enemy, delta.x, delta.y, 24),
    )
  } else {
    enemy.x += delta.x
    enemy.y += delta.y
  }
}
function hitEnemy(
  s: SurvivalState,
  enemy: SurvivalEnemy,
  type: DefenceType,
  damage: number,
  from: SurvivalPoint,
  intensity = 1,
  settings?: SurvivalSettings,
) {
  if (enemy.hp <= 0) return
  const role = DEFENCE_ROLES[type]
  const mult = clamp(getDualTypeEffectiveness(type, enemy.types), 0.4, 2)
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  const critical = Boolean(
    perks?.criticalChance && nextRandom(s) < perks.criticalChance,
  )
  const scale =
    (1 +
      (enemy.boss
        ? (perks?.bossDamageBonus ?? 0) +
          (enemy.phase === 2 ? (perks?.bossPhase2DamageBonus ?? 0) : 0)
        : 0)) *
    (critical ? (perks?.criticalMultiplier ?? 1) : 1) *
    (enemy.phasedUntil && enemy.phasedUntil >= s.tick ? 0.4 : 1) *
    (enemy.bossWeakUntil && enemy.bossWeakUntil >= s.tick
      ? (enemy.bossWeakMultiplier ?? 1)
      : 1)
  const d = Math.max(
    1,
    Math.round(damage * mult * scale * (enemy.markUntil >= s.tick ? 1.22 : 1)),
  )
  reduceEnemyHp(enemy, d)
  enemy.hitTick = s.tick
  s.hits.push({
    from: point(from),
    target: point(enemy),
    type,
    damage: d,
    intensity: critical ? intensity * 1.45 : intensity,
  })
  if (critical)
    s.feedback.push({ kind: 'critical', ...point(enemy), amount: d, type })
  const extraDuration = perks?.statusDuration ?? 0
  if (role === 'slow') enemy.slowUntil = s.tick + 12 + extraDuration
  if (role === 'dot') {
    enemy.burnUntil = s.tick + 10 + extraDuration
    enemy.burnDamage = Math.max(enemy.burnDamage, Math.ceil(d * 0.15))
  }
  if (role === 'mark') enemy.markUntil = s.tick + 17 + extraDuration
  if (role === 'strike' && !enemy.boss) {
    const p = toward(from, enemy, 24)
    nudgeEnemy(enemy, p, settings)
  }
}
export function getSurvivalEvolutionPaths(
  s: SurvivalState,
  type: DefenceType,
): EvolutionPath[] {
  if (s.v4) return getSurvivalSelectedPaths(type, s.ranks, true)
  const selected: 0 | 1 | undefined = s.ranks['evolve-a']
    ? 0
    : s.ranks['evolve-b']
      ? 1
      : undefined
  if (selected === undefined) return []
  const paths = SURVIVAL_EVOLUTIONS[type]
  return s.ranks['mastery-hybrid']
    ? [paths[selected], paths[selected === 0 ? 1 : 0]]
    : [paths[selected]]
}
function evolutionStrength(s: SurvivalState) {
  return s.ranks['mastery-focus'] ? 1.65 : s.ranks['mastery-hybrid'] ? 0.85 : 1
}
function addPulse(
  s: SurvivalState,
  p: SurvivalPoint,
  type: DefenceType,
  pattern: EvolutionPattern,
  radius: number,
  target?: SurvivalPoint,
) {
  s.pulses.push({
    id: s.nextId++,
    ...point(p),
    type,
    pattern,
    radius,
    until: s.tick + 6,
    ...(target ? { target: point(target) } : {}),
  })
  if (s.pulses.length > 42) s.pulses = s.pulses.slice(-42)
}
function addZone(
  s: SurvivalState,
  p: SurvivalPoint,
  type: DefenceType,
  pattern: EvolutionPattern,
  radius: number,
  damage: number,
  duration: number,
  summonFormId?: string,
) {
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  s.zones.push({
    id: s.nextId++,
    ...point(p),
    type,
    pattern,
    radius: radius + (perks?.zoneRadius ?? 0),
    damage,
    until: s.tick + duration + (perks?.zoneDuration ?? 0),
    nextPulse: s.tick + 2,
    ...(summonFormId ? { summonFormId } : {}),
  })
  if (s.zones.length > 14) s.zones = s.zones.slice(-14)
}
function evolvedAttack(
  s: SurvivalState,
  round: SurvivalRound,
  type: DefenceType,
  first: SurvivalEnemy,
  targets: SurvivalEnemy[],
  damage: number,
) {
  const factor = evolutionStrength(s)
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  for (const { pattern } of getSurvivalEvolutionPaths(s, type)) {
    const hit = (
      e: SurvivalEnemy,
      strength = 0.65,
      from: SurvivalPoint = s.player,
    ) =>
      hitEnemy(
        s,
        e,
        type,
        damage * strength * factor,
        from,
        1.25 + factor * 0.2,
        round.rules,
      )
    const living = s.enemies.filter((e) => e.hp > 0)
    switch (pattern) {
      case 'volley': {
        const additional = living
          .filter(
            (e) =>
              !targets.includes(e) &&
              distance(e, first) < 250 * factor + (perks?.chainReach ?? 0),
          )
          .sort(
            (a, b) => distance(a, first) - distance(b, first) || a.id - b.id,
          )
          .slice(
            0,
            (s.ranks['mastery-focus'] ? 5 : 3) + (perks?.chainTargets ?? 0),
          )
        for (const e of additional) hit(e, 0.7, first)
        break
      }
      case 'pierce': {
        const dx = first.x - s.player.x,
          dy = first.y - s.player.y,
          len = Math.hypot(dx, dy) || 1
        const reach = round.player.range + 100 * factor
        const end = {
          x: s.player.x + Math.round((dx / len) * reach),
          y: s.player.y + Math.round((dy / len) * reach),
        }
        addPulse(s, s.player, type, 'pierce', 48 * factor, end)
        for (const e of living
          .filter(
            (e) =>
              !targets.includes(e) &&
              distance(e, s.player) <= reach &&
              ((e.x - s.player.x) * dx + (e.y - s.player.y) * dy) / len > 0 &&
              Math.abs((e.x - s.player.x) * dy - (e.y - s.player.y) * dx) /
                len <
                50 * factor,
          )
          .slice(0, 8))
          hit(e, 0.85)
        break
      }
      case 'field':
        addZone(
          s,
          first,
          type,
          pattern,
          100 * factor,
          damage * 0.3 * factor,
          18,
        )
        break
      case 'nova': {
        const radius = 150 * factor + (perks?.zoneRadius ?? 0)
        addPulse(s, s.player, type, pattern, radius)
        for (const e of living
          .filter(
            (e) => !targets.includes(e) && distance(e, s.player) <= radius,
          )
          .slice(0, 10))
          hit(e, 0.85)
        break
      }
      case 'pull': {
        const radius = 145 * factor + (perks?.zoneRadius ?? 0)
        addPulse(s, first, type, pattern, radius)
        for (const e of living
          .filter((e) => e.id !== first.id && distance(e, first) <= radius)
          .slice(0, 8)) {
          if (!e.boss) {
            const p = toward(e, first, 35 * factor)
            nudgeEnemy(e, p, round.rules)
            e.slowUntil = Math.max(e.slowUntil, s.tick + 6)
          }
          if (!targets.includes(e)) hit(e, 0.6, first)
        }
        break
      }
      case 'ward':
        if (s.wardUntil < s.tick) s.wardUntil = s.tick + Math.round(8 * factor)
        break
      case 'execute':
        if (first.hp > 0 && first.hp / first.maxHp < 0.5) hit(first, 1.05)
        break
      // Continuous attacks run separately, and do not depend on a target.
      case 'orbit':
      case 'trail':
        break
    }
  }
}
export function getSurvivalOrbitPositions(
  s: SurvivalState,
  type: DefenceType,
): SurvivalPoint[] {
  if (!getSurvivalEvolutionPaths(s, type).some((p) => p.pattern === 'orbit'))
    return []
  const count = s.ranks['mastery-focus'] ? 4 : 3,
    radius = 92 * evolutionStrength(s)
  return Array.from({ length: count }, (_, i) => {
    const angle = s.tick * 0.23 + (i * 2 * Math.PI) / count
    return {
      x: s.player.x + Math.round(Math.cos(angle) * radius),
      y: s.player.y + Math.round(Math.sin(angle) * radius),
    }
  })
}
function stepEvolution(s: SurvivalState, round: SurvivalRound) {
  const type = round.player.types[0],
    paths = getSurvivalEvolutionPaths(s, type),
    factor = evolutionStrength(s)
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  const damage =
    round.player.damage *
    (1 +
      s.ranks.power * 0.22 +
      s.ranks.might * 0.07 +
      (s.moving ? (perks?.movingDamageBonus ?? 0) : 0))
  s.pulses = s.pulses.filter((p) => p.until > s.tick)
  if (
    paths.some((p) => p.pattern === 'trail') &&
    s.move !== 'idle' &&
    s.tick % 5 === 0
  )
    addZone(s, s.player, type, 'trail', 70 * factor, damage * 0.26 * factor, 23)
  if (paths.some((p) => p.pattern === 'orbit') && s.tick % 4 === 0) {
    const positions = getSurvivalOrbitPositions(s, type)
    const hit = new Set<number>()
    for (const p of positions) {
      for (const e of s.enemies
        .filter(
          (e) => e.hp > 0 && !hit.has(e.id) && distance(e, p) < 55 * factor,
        )
        .slice(0, 4)) {
        hit.add(e.id)
        hitEnemy(s, e, type, damage * 0.6 * factor, p, 1.35, round.rules)
      }
    }
  }
  s.zones = s.zones.filter((zone) => {
    if (zone.until <= s.tick) return false
    if (zone.nextPulse <= s.tick) {
      zone.nextPulse = s.tick + (perks?.zonePulseInterval ?? 4)
      for (const e of s.enemies
        .filter((e) => e.hp > 0 && distance(e, zone) < zone.radius)
        .slice(0, 8))
        hitEnemy(s, e, zone.type, zone.damage, zone, 1.1, round.rules)
    }
    return true
  })
}
function attack(
  s: SurvivalState,
  round: SurvivalRound,
  type: DefenceType,
  secondary = false,
) {
  const role = DEFENCE_ROLES[type]
  const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
  const reach =
    round.player.range +
    s.ranks.reach * 45 +
    (role === 'chain' ? 30 : role === 'strike' ? -20 : 0)
  const targets = s.enemies
    .filter(
      (e) =>
        e.hp > 0 &&
        distance(e, s.player) <= reach &&
        (!round.rules?.v4?.obstacles?.length ||
          survivalArenaLineClear(round.rules, s.player, e)),
    )
    .sort(
      (a, b) => distance(a, s.player) - distance(b, s.player) || a.id - b.id,
    )
  if (!targets.length) return false
  const strength =
    round.player.damage *
    (1 +
      s.ranks.power * 0.22 +
      s.ranks.might * 0.07 +
      (s.moving ? (perks?.movingDamageBonus ?? 0) : 0)) *
    (secondary ? 0.75 : 1) *
    (role === 'strike'
      ? 1.22
      : role === 'chain'
        ? 0.82
        : role === 'splash'
          ? 0.9
          : 1)
  const first = targets[0]
  const primaryTargets = targets.slice(0, 1 + s.ranks.echo)
  const excludedIds = s.v4 ? primaryTargets.map((e) => e.id) : []
  for (const e of primaryTargets)
    hitEnemy(
      s,
      e,
      type,
      strength,
      s.player,
      !secondary && getSurvivalEvolutionPaths(s, type).length ? 1.22 : 1,
      round.rules,
    )
  if (role === 'splash' || role === 'chain') {
    const nearby = s.enemies
      .filter(
        (e) =>
          e.hp > 0 &&
          !primaryTargets.includes(e) &&
          distance(e, first) <
            (role === 'chain' ? 175 + (perks?.chainReach ?? 0) : 125),
      )
      .sort((a, b) => distance(a, first) - distance(b, first) || a.id - b.id)
      .slice(0, role === 'chain' ? 2 + (perks?.chainTargets ?? 0) : 4)
    for (const e of nearby) {
      if (s.v4) excludedIds.push(e.id)
      hitEnemy(
        s,
        e,
        type,
        strength * (role === 'chain' ? 0.72 : 0.64),
        role === 'chain' ? first : s.player,
        1,
        round.rules,
      )
    }
  }
  if (!secondary) evolvedAttack(s, round, type, first, primaryTargets, strength)
  if (s.v4 && !secondary) {
    for (const h of getV4SplitHits(s.ranks, first, excludedIds, s.enemies)) {
      const enemy = s.enemies.find((e) => e.id === h.id)
      if (enemy)
        hitEnemy(
          s,
          enemy,
          type,
          strength * h.strength,
          h.from,
          1.2,
          round.rules,
        )
    }
  }
  return true
}
function stepAuxiliary(
  s: SurvivalState,
  round: SurvivalRound,
  settings: SurvivalSettings,
) {
  if (!s.v4) return
  const damage =
    round.player.damage * (1 + s.ranks.power * 0.14 + s.ranks.might * 0.045)
  const enemies = settings.v4?.obstacles?.length
    ? s.enemies.filter(
        (e) => e.hp > 0 && survivalArenaLineClear(settings, s.player, e),
      )
    : s.enemies
  for (const cast of getSurvivalAuxiliaryCasts(
    s.ranks,
    s.tick,
    s.player,
    enemies,
    s.maxHp,
    s.hp,
  )) {
    if (cast.heal && s.hp > 0) {
      const n = Math.min(cast.heal, s.maxHp - s.hp)
      s.hp += n
      if (n > 0)
        s.feedback.push({
          kind: 'heal',
          ...point(s.player),
          type: cast.type,
          amount: n,
        })
    }
    if (cast.wardTicks)
      s.wardUntil = Math.max(s.wardUntil, s.tick + cast.wardTicks)
    addPulse(s, cast.origin, cast.type, cast.pattern, cast.radius, cast.target)
    if (cast.zone) {
      const z = cast.zone
      const origin = settings.v4?.obstacles?.length
        ? nearestSurvivalArenaPoint(settings, z.origin, 4)
        : z.origin
      addZone(
        s,
        origin,
        cast.type,
        cast.pattern,
        z.radius,
        z.strength * damage,
        z.duration,
        z.summonFormId,
      )
    }
    for (const h of cast.hits) {
      const enemy = s.enemies.find((e) => e.id === h.id)
      if (!enemy || enemy.hp <= 0) continue
      if (
        settings.v4?.obstacles?.length &&
        !survivalArenaLineClear(settings, h.from, enemy)
      )
        continue
      if (h.pull && !enemy.boss)
        nudgeEnemy(enemy, toward(enemy, h.from, h.pull), settings)
      hitEnemy(
        s,
        enemy,
        cast.type,
        damage * h.strength,
        h.from,
        1.25,
        round.rules,
      )
    }
  }
}
function stepChainBurst(s: SurvivalState, round: SurvivalRound) {
  if (!s.v4 || !s.ranks['chain-burst']) return
  const type = round.player.types[0]
  const damage =
    round.player.damage * (1 + s.ranks.power * 0.14 + s.ranks.might * 0.045)
  let defeated = s.enemies.filter((e) => e.hp <= 0 && !e.escaped)
  const processed = new Set<number>()
  // At most two generations: enough to visibly chain but bounded even on a
  // full 80-enemy board. All drops and kill scoring use the normal path.
  for (let pass = 0; pass < 2 && defeated.length; pass++) {
    const plans = getV4ChainBurstHits(s.ranks, defeated, s.enemies)
    for (const e of defeated) processed.add(e.id)
    for (const blast of plans) {
      addPulse(s, blast.origin, type, 'nova', 115)
      for (const h of blast.hits) {
        const e = s.enemies.find((enemy) => enemy.id === h.id)
        if (e)
          hitEnemy(s, e, type, damage * h.strength, h.from, 1.35, round.rules)
      }
    }
    defeated = s.enemies.filter(
      (e) => e.hp <= 0 && !e.escaped && !processed.has(e.id),
    )
  }
}
function stepBoss(
  s: SurvivalState,
  e: SurvivalEnemy,
  settings: SurvivalSettings,
) {
  if (!e.boss || (!e.bossPattern && !e.bossId)) return
  if (e.phase === 1 && e.hp <= e.maxHp / 2) {
    e.phase = 2
    e.nextBossAttack = Math.min(e.nextBossAttack, s.tick + 6)
    addPulse(s, e, e.types[0], 'nova', 175)
  }
  if (s.tick < e.nextBossAttack) return
  if (e.bossId) {
    const plan = planSurvivalBossAttack(e.bossId, {
      boss: point(e),
      player: point(s.player),
      phase: e.phase,
      attackIndex: e.bossAttackCount++,
      width: settings.cols * 100,
      height: settings.rows * 100,
      damage: e.damage,
      seed: s.seed,
    })
    e.bossMove = plan.name
    s.feedback.push({
      kind: 'boss-warning',
      ...point(e),
      amount: 0,
      type: e.types[0],
      boss: true,
    })
    for (const h of plan.hazards)
      addHazard(s, h, h.type, h.radius, h.damage, h.warningTicks, {
        shape: h.shape,
        innerRadius: h.innerRadius,
        end: h.end,
        label: plan.name,
      })
    if (settings.v4 && plan.special) {
      const special = plan.special
      if (special.kind === 'shield') {
        e.bossShieldHp = Math.max(
          e.bossShieldHp ?? 0,
          Math.round(e.maxHp * special.fraction),
        )
      } else if (special.kind === 'weak-point') {
        e.bossWeakUntil = s.tick + special.durationTicks
        e.bossWeakMultiplier = special.damageMultiplier
      } else if (special.kind === 'reinforce') {
        const form = getPokemonForm(special.formId)
        const types = form?.types.map((t) => t.toLowerCase()).filter(isType)
        if (types?.length) {
          // Reinforcements obey the same live-enemy ceiling and never create
          // recursive boss spawns or extra energy farming.
          const room = Math.min(
            special.count,
            Math.max(0, settings.maxEnemies - s.enemies.length - 1),
          )
          for (let i = 0; i < room; i++) {
            spawn(
              s,
              {
                at: s.tick,
                formId: special.formId,
                types,
                hp: Math.max(12, Math.round(e.maxHp * special.hpScale)),
                speed: special.speed,
                damage: Math.max(1, Math.round(e.damage * special.damageScale)),
                energy: 0,
                behavior: special.behavior,
                boss: false,
                heal: 0,
              },
              settings,
            )
            const add = s.enemies[s.enemies.length - 1]
            add.reinforcement = true
          }
        }
      }
    }
    e.nextBossAttack = s.tick + plan.intervalTicks
    return
  }
  e.bossAttackCount++
  const phase2 = e.phase === 2
  const warning = phase2 ? 9 : 11
  const type = e.bossPattern === 'rockfall' ? 'rock' : e.types[0]
  // Alternate targeted rockfalls with a clearly telegraphed radial stomp.
  if (e.bossPattern === 'shockwave' || e.bossAttackCount % 3 === 0) {
    addHazard(s, e, type, phase2 ? 193 : 153, e.damage + 3, warning)
  } else {
    addHazard(s, s.player, type, phase2 ? 105 : 120, e.damage + 2, warning)
    if (phase2) {
      const angle = nextRandom(s) * 2 * Math.PI
      for (const offset of [0, Math.PI]) {
        const p = {
          x: clamp(
            s.player.x + Math.round(Math.cos(angle + offset) * 175),
            70,
            settings.cols * 100 - 70,
          ),
          y: clamp(
            s.player.y + Math.round(Math.sin(angle + offset) * 175),
            70,
            settings.rows * 100 - 70,
          ),
        }
        addHazard(s, p, type, 85, e.damage, warning + 2)
      }
    }
  }
  e.nextBossAttack = s.tick + (phase2 ? 25 : 32)
}
function moveEnemy(
  s: SurvivalState,
  e: SurvivalEnemy,
  round: SurvivalRound,
  settings: SurvivalSettings,
) {
  stepBoss(s, e, settings)
  const target = s.objective
    ? survivalEnemyTarget(settings, s.objective, e, s.player)
    : s.player
  const d = distance(e, target)
  const blocked = Boolean(
    settings.v4?.obstacles?.length &&
      !survivalArenaLineClear(settings, e, target, 24),
  )
  const waypoint = blocked
    ? routeSurvivalArenaTarget(settings, e, target)
    : target
  const speed =
    e.speed * (e.slowUntil >= s.tick ? 0.55 : 1) * (e.phase === 2 ? 1.12 : 1)
  let move = toward(e, waypoint, speed)
  if (e.behavior === 'flee') {
    if (s.tick >= (e.escapeTick ?? Infinity)) {
      e.escaped = true
      return
    }
    // Flee tangentially when pressed against the arena boundary.
    const away = toward(s.player, e, speed)
    const dirs = [away, { x: -away.y, y: away.x }, { x: away.y, y: -away.x }]
    move = dirs
      .map((v) => ({
        v,
        score:
          distance(s.player, {
            x: clamp(e.x + v.x, 24, settings.cols * 100 - 24),
            y: clamp(e.y + v.y, 24, settings.rows * 100 - 24),
          }) +
          Math.hypot(
            clamp(e.x + v.x, 24, settings.cols * 100 - 24) - e.x,
            clamp(e.y + v.y, 24, settings.rows * 100 - 24) - e.y,
          ) *
            0.6,
      }))
      .sort((a, b) => b.score - a.score)[0].v
  } else if (e.behavior === 'phase') {
    if (e.phasedUntil && e.phasedUntil >= s.tick)
      move = toward(e, waypoint, speed * 1.65)
    else if (s.tick >= e.nextSpecial && d < 360 && d > 100) {
      e.phasedUntil = s.tick + 8
      e.nextSpecial = s.tick + 32
    }
  } else if (e.behavior === 'explode') {
    if (e.windupUntil) move = { x: 0, y: 0 }
    else if (
      d < 145 &&
      s.arenaMarkers.filter((m) => m.kind === 'hazard').length < 28
    ) {
      e.windupUntil = s.tick + 12
      addHazard(s, e, 'electric', 155, e.damage + 6, 12, {
        label: 'Self-Destruct',
        ownerId: e.id,
      })
      move = { x: 0, y: 0 }
    }
  } else if (e.behavior === 'support') {
    if (!blocked && d < 230) move = { x: -move.x, y: -move.y }
    else if (!blocked && d < 360) move = { x: 0, y: 0 }
    if (s.tick >= e.nextSpecial) {
      const allies = s.enemies
        .filter(
          (other) =>
            other.id !== e.id &&
            !other.boss &&
            other.hp > 0 &&
            other.hp < other.maxHp &&
            distance(e, other) < 200,
        )
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id)
        .slice(0, 3)
      if (allies.length) {
        for (const ally of allies)
          ally.hp = Math.min(
            ally.maxHp,
            ally.hp + Math.min(18, Math.ceil(ally.maxHp * 0.16)),
          )
        addPulse(s, e, 'grass', 'ward', 200)
      }
      e.nextSpecial = s.tick + 27
    }
  } else if (e.behavior === 'charge' || e.behavior === 'roll') {
    const rolling = e.behavior === 'roll'
    if (e.windupUntil) {
      move = { x: 0, y: 0 }
      if (s.tick >= e.windupUntil) {
        e.dashUntil = s.tick + (rolling ? 10 : 5)
        e.windupUntil = 0
        e.nextSpecial = s.tick + 30
      }
    }
    if (e.dashUntil >= s.tick) {
      move = {
        x: Math.round((e.aim.x * speed * (rolling ? 2.3 : 2.8)) / 1000),
        y: Math.round((e.aim.y * speed * (rolling ? 2.3 : 2.8)) / 1000),
      }
      if (rolling) {
        if (e.x + move.x < 24 || e.x + move.x > settings.cols * 100 - 24) {
          e.aim.x = -e.aim.x
          move.x = -move.x
        }
        if (e.y + move.y < 24 || e.y + move.y > settings.rows * 100 - 24) {
          e.aim.y = -e.aim.y
          move.y = -move.y
        }
      }
    } else if (
      !blocked &&
      !e.windupUntil &&
      s.tick >= e.nextSpecial &&
      d < 440 &&
      d > 85
    ) {
      e.aim = toward(e, target, 1000)
      // Store a unit vector even when the target is closer than 1000.
      const len = Math.hypot(e.aim.x, e.aim.y) || 1
      e.aim = {
        x: Math.round((e.aim.x * 1000) / len),
        y: Math.round((e.aim.y * 1000) / len),
      }
      e.windupUntil = s.tick + (rolling ? 10 : 7)
      move = { x: 0, y: 0 }
    }
  } else if (e.behavior === 'ranged') {
    if (!blocked && d < 220) move = { x: -move.x, y: -move.y }
    else if (!blocked && d < 330) move = { x: 0, y: 0 }
    if (e.windupUntil) {
      move = { x: 0, y: 0 }
      if (s.tick >= e.windupUntil) {
        const vector = toward(e, e.aim, 46)
        if (s.shots.length < 80)
          s.shots.push({
            id: s.nextId++,
            x: e.x,
            y: e.y,
            dx: vector.x,
            dy: vector.y,
            damage: e.damage,
            until: s.tick + 22,
            type: e.types[0],
          })
        e.windupUntil = 0
        e.nextSpecial = s.tick + 27
      }
    } else if (!blocked && d < 550 && s.tick >= e.nextSpecial) {
      e.windupUntil = s.tick + 8
      e.aim = point(target)
      move = { x: 0, y: 0 }
    }
  }
  // Soft separation prevents the swarm from stacking into a single sprite.
  let sx = 0,
    sy = 0
  for (const other of s.enemies) {
    if (other.id === e.id || other.hp <= 0) continue
    // Cheap bounding-box rejection skips almost all expensive hypot calls in
    // crowded waves. Keep the original distance and accumulation order for
    // neighbours so existing replay transcripts stay exactly deterministic.
    if (Math.abs(e.x - other.x) >= 42 || Math.abs(e.y - other.y) >= 42) continue
    const dd = distance(e, other)
    if (dd > 0 && dd < 42) {
      const p = toward(other, e, Math.min(4, (42 - dd) / 4))
      sx += p.x
      sy += p.y
    }
  }
  if (settings.v4?.obstacles?.length) {
    const next = moveSurvivalArenaPoint(
      settings,
      e,
      move.x + clamp(sx, -8, 8),
      move.y + clamp(sy, -8, 8),
    )
    if (e.dashUntil >= s.tick && next.x === e.x && next.y === e.y) {
      e.dashUntil = 0
      e.nextSpecial = s.tick + 20
    }
    Object.assign(e, next)
  } else {
    e.x = clamp(e.x + move.x + clamp(sx, -8, 8), 24, settings.cols * 100 - 24)
    e.y = clamp(e.y + move.y + clamp(sy, -8, 8), 24, settings.rows * 100 - 24)
  }
  if (
    e.behavior !== 'flee' &&
    e.behavior !== 'explode' &&
    !(e.phasedUntil && e.phasedUntil >= s.tick) &&
    distance(e, s.player) < (e.boss ? 62 : 45)
  )
    playerDamage(s, round, e.damage, e.types[0])
  if (
    s.objective?.kind === 'defend' &&
    target === s.objective &&
    distance(e, s.objective) < 45 &&
    e.hp > 0 &&
    !(e.phasedUntil && e.phasedUntil >= s.tick)
  ) {
    damageSurvivalObjective(s.objective, e.damage, s.tick)
  }
}
function recordPickup(
  s: SurvivalState,
  p: SurvivalPoint,
  energy: number,
  heal: number,
) {
  const oldHp = s.hp
  const previousEnergy = s.collectedEnergy
  s.energy += energy
  s.collectedEnergy += energy
  const step = s.v3 ? getV3UpgradeStats(s.ranks).harvestHealEnergyStep : 0
  const harvest = step
    ? 3 *
      (Math.floor(s.collectedEnergy / step) - Math.floor(previousEnergy / step))
    : 0
  s.hp = Math.min(s.maxHp, s.hp + heal + harvest)
  if (energy > 0)
    s.feedback.push({
      kind: 'energy',
      ...point(p),
      to: point(s.player),
      type: 'electric',
      amount: energy,
    })
  if (s.hp > oldHp)
    s.feedback.push({
      kind: 'heal',
      ...point(p),
      to: point(s.player),
      type: 'grass',
      amount: s.hp - oldHp,
    })
}
function collect(s: SurvivalState, settings: SurvivalSettings) {
  const radius = 115 + s.ranks.magnet * 55
  const kept: SurvivalDrop[] = []
  for (const d of s.drops) {
    const origin = point(d)
    if (distance(d, s.player) <= radius) {
      const p = toward(d, s.player, 32 + s.ranks.magnet * 5)
      if (settings.v4?.obstacles?.length)
        Object.assign(d, moveSurvivalArenaPoint(settings, d, p.x, p.y, 4))
      else {
        d.x += p.x
        d.y += p.y
      }
    }
    if (distance(d, s.player) <= 33) {
      recordPickup(s, origin, d.energy, d.heal)
    } else kept.push(d)
  }
  s.drops = kept
}
/** Pure, deterministic 100ms step; a level-up pauses simulation until a legal choice. */
export function stepSurvival(
  settings: SurvivalSettings,
  timeLimit: number,
  round: SurvivalRound,
  previous: SurvivalState,
  input?: Omit<SurvivalInput, 'tick'>,
): SurvivalState | null {
  if (previous.status === 'won' || previous.status === 'lost') return null
  if (input?.move !== undefined && !SURVIVAL_MOVES.includes(input.move))
    return null
  const rolls = input?.rerolls ?? 0
  if (
    !Number.isInteger(rolls) ||
    rolls < 0 ||
    rolls > 5 ||
    (rolls > 0 && !input?.upgrade)
  )
    return null
  const draft =
    rolls > 0
      ? previewSurvivalRerolls(settings, round, previous, rolls)
      : previous
  if (!draft) return null
  if (
    draft.status === 'upgrade'
      ? !input?.upgrade || !draft.choices.includes(input.upgrade)
      : input?.upgrade !== undefined
  )
    return null
  // Hits and feedback are tick-local output, never read by the next step.
  const s = structuredClone({
    ...draft,
    feedback: [],
    hits: [],
  }) as SurvivalState
  if (s.status === 'upgrade') choose(s, round, settings, input!.upgrade!)
  s.tick++
  if (
    input?.upgrade?.startsWith('evolve-') ||
    input?.upgrade?.startsWith('mastery-')
  )
    s.feedback.push({
      kind: 'evolve',
      ...point(s.player),
      type: round.player.types[0],
      amount: 0,
    })
  else if (
    input?.upgrade &&
    Object.hasOwn(V3_UPGRADES, input.upgrade) &&
    V3_UPGRADES[input.upgrade as keyof typeof V3_UPGRADES].rarity === 'synergy'
  )
    s.feedback.push({
      kind: 'synergy',
      ...point(s.player),
      type: round.player.types[0],
      amount: 0,
    })
  s.hits = []
  if (input?.move !== undefined) s.move = input.move
  s.facing = fourFacing(s.move, s.facing)
  const vector = vectors[s.move],
    speed = round.player.speed + s.ranks.speed * 4
  const oldPosition = point(s.player)
  if (settings.v4?.obstacles?.length) {
    s.player = moveSurvivalArenaPoint(
      settings,
      oldPosition,
      Math.round((vector.x * speed) / 1000),
      Math.round((vector.y * speed) / 1000),
      30,
    )
  } else {
    s.player.x = clamp(
      s.player.x + Math.round((vector.x * speed) / 1000),
      30,
      settings.cols * 100 - 30,
    )
    s.player.y = clamp(
      s.player.y + Math.round((vector.y * speed) / 1000),
      30,
      settings.rows * 100 - 30,
    )
  }
  s.moving = s.player.x !== oldPosition.x || s.player.y !== oldPosition.y
  if (settings.endless) endlessSpawn(s, round, settings)
  else
    while (
      s.spawnCursor < round.spawns.length &&
      round.spawns[s.spawnCursor].at <= s.tick &&
      s.enemies.length < settings.maxEnemies
    )
      spawn(s, round.spawns[s.spawnCursor++], settings)
  stepArenaEvents(s, settings)
  for (const e of s.enemies) {
    if (e.burnUntil >= s.tick && s.tick % 4 === 0) {
      reduceEnemyHp(e, e.burnDamage)
      e.hitTick = s.tick
    }
  }
  stepEvolution(s, round)
  stepAuxiliary(s, round, settings)
  const interval = Math.max(3, round.player.interval - s.ranks.haste)
  if (s.tick >= s.nextAttack && attack(s, round, round.player.types[0]))
    s.nextAttack = s.tick + interval
  if (
    s.ranks.affinity &&
    round.player.types[1] &&
    s.tick >= s.nextSecondary &&
    attack(s, round, round.player.types[1], true)
  )
    s.nextSecondary = s.tick + interval + 2
  for (const e of s.enemies) if (e.hp > 0) moveEnemy(s, e, round, settings)
  s.shots = s.shots.filter((shot) => {
    const old = point(shot)
    shot.x += shot.dx
    shot.y += shot.dy
    if (
      settings.v4?.obstacles?.length &&
      !survivalArenaLineClear(settings, old, shot)
    )
      return false
    if (distance(shot, s.player) < 34) {
      playerDamage(s, round, shot.damage, shot.type)
      return false
    }
    if (s.objective?.kind === 'defend' && distance(shot, s.objective) < 35) {
      damageSurvivalObjective(s.objective, shot.damage, s.tick)
      return false
    }
    return (
      shot.until > s.tick &&
      shot.x >= 0 &&
      shot.y >= 0 &&
      shot.x <= settings.cols * 100 &&
      shot.y <= settings.rows * 100
    )
  })
  stepChainBurst(s, round)
  s.enemies = s.enemies.filter((e) => {
    if (e.escaped) return false
    if (e.hp > 0) return true
    s.kills++
    s.feedback.push({
      kind: 'defeat',
      ...point(e),
      type: e.types[0],
      amount: 0,
      boss: e.boss,
    })
    if (e.boss) {
      s.bossKills++
      if (s.objective && e.bossId)
        recordSurvivalObjectiveBossKill(s.objective, e.bossId)
      s.bossBonus += settings.endless
        ? getSurvivalWave(settings, s.tick) * 25
        : Math.floor((timeLimit * 10 - s.tick) / 5)
    }
    const perks = s.v3 ? getV3UpgradeStats(s.ranks) : undefined
    if (perks?.killHeal && s.kills % 5 === 0) {
      const oldHp = s.hp
      if (s.hp > 0) s.hp = Math.min(s.maxHp, s.hp + perks.killHeal)
      if (s.hp > oldHp)
        s.feedback.push({
          kind: 'heal',
          ...point(s.player),
          type: 'grass',
          amount: s.hp - oldHp,
        })
    }
    const bonus =
      !e.boss &&
      !e.reinforcement &&
      e.behavior !== 'flee' &&
      perks?.energyBonusChance &&
      nextRandom(s) < perks.energyBonusChance
        ? 1
        : 0
    if (e.energy || e.heal || bonus) {
      const drop = {
        id: s.nextId++,
        x: e.x,
        y: e.y,
        energy: e.energy + bonus,
        heal: e.heal,
      }
      if (settings.endless && s.drops.length >= 256) {
        // Bound long-run memory and replay cost without deleting earned energy.
        const nearest = s.drops.reduce((a, b) =>
          distance(a, drop) <= distance(b, drop) ? a : b,
        )
        nearest.energy += drop.energy
        nearest.heal += drop.heal
      } else s.drops.push(drop)
    }
    return false
  })
  resolveArenaMarkers(s, round)
  if (s.v3) s.enemies = s.enemies.filter((e) => !e.escaped)
  collect(s, settings)
  s.score =
    s.kills * 10 +
    s.bossKills * 100 +
    Math.floor(s.tick / 10) +
    s.collectedEnergy * 2 +
    s.bossBonus
  if (s.hp <= 0) s.status = 'lost'
  else if (s.objective) {
    const result = stepSurvivalObjective(
      settings,
      s.objective,
      s.player,
      s.tick,
      timeLimit,
    )
    if (result) s.status = result
    else offer(s, round, settings)
  } else if (s.tick >= timeLimit * 10)
    s.status =
      !settings.endless &&
      (!settings.requireBossDefeat ||
        s.bossKills === round.spawns.filter((g) => g.boss).length)
        ? 'won'
        : 'lost'
  else offer(s, round, settings)
  if (s.status === 'won') s.score += s.hp
  return s
}
export function replaySurvival(
  settings: SurvivalSettings,
  timeLimit: number,
  round: SurvivalRound,
  startTime: number,
  proof: unknown,
): SurvivalState | null {
  if (
    !proof ||
    typeof proof !== 'object' ||
    round?.kind !== 'survival' ||
    round.version !== 1
  )
    return null
  // The trusted server round, not the current authored Test encounter,
  // determines progression and objective rules of an already-started run.
  settings = round.rules ?? settings
  const p = proof as Partial<SurvivalProof>
  if (
    p.kind !== 'survival' ||
    p.version !== 1 ||
    p.startTime !== startTime ||
    !Number.isInteger(p.tick) ||
    p.tick! < 0 ||
    p.tick! > Math.min(SURVIVAL_MAX_TICKS, timeLimit * 10) ||
    !Array.isArray(p.inputs) ||
    p.inputs.length > p.tick!
  )
    return null
  let prev = 0
  for (const i of p.inputs) {
    if (
      !i ||
      !Number.isInteger(i.tick) ||
      i.tick <= prev ||
      i.tick > p.tick! ||
      (i.move === undefined && i.upgrade === undefined) ||
      (i.move !== undefined && !SURVIVAL_MOVES.includes(i.move)) ||
      (i.upgrade !== undefined && !validUpgrade(i.upgrade)) ||
      (i.rerolls !== undefined &&
        (!Number.isInteger(i.rerolls) ||
          i.rerolls < 0 ||
          i.rerolls > 5 ||
          i.upgrade === undefined))
    )
      return null
    prev = i.tick
  }
  let s = createSurvivalState(settings, round),
    index = 0
  while (s.tick < p.tick!) {
    const next = stepSurvival(
      settings,
      timeLimit,
      round,
      s,
      p.inputs[index]?.tick === s.tick + 1 ? p.inputs[index++] : undefined,
    )
    if (!next) return null
    s = next
  }
  return s
}
export function getVerifiedSurvivalResult(
  settings: SurvivalSettings,
  timeLimit: number,
  round: SurvivalRound | undefined,
  startTime: number,
  now: number,
  proof: unknown,
  success: boolean,
): SurvivalState | null {
  if (!round) return null
  // Reject impossible elapsed times before running a potentially long replay.
  if (
    !proof ||
    typeof proof !== 'object' ||
    !Number.isInteger((proof as Partial<SurvivalProof>).tick) ||
    (proof as SurvivalProof).tick * SURVIVAL_TICK_MS >
      now - startTime + SURVIVAL_TICK_MS
  )
    return null
  const result = replaySurvival(settings, timeLimit, round, startTime, proof)
  return result &&
    result.tick * SURVIVAL_TICK_MS <= now - startTime + SURVIVAL_TICK_MS &&
    result.status === (success ? 'won' : 'lost')
    ? result
    : null
}
