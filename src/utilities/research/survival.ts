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
  fortitude: { name: 'Fortitude', description: 'Maximum HP +8; restore 12 HP', max: 99 },
  recovery: { name: 'Recovery', description: 'Restore half your maximum HP', max: 99 },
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
  heal: number
}
export interface SurvivalRound {
  kind: 'survival'
  version: 1
  seed: number
  player: SurvivalPlayer
  spawns: Spawn[]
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
}
export interface SurvivalFeedback extends SurvivalPoint {
  kind: 'defeat' | 'energy' | 'heal' | 'evolve'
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
}
export interface SurvivalInput {
  tick: number
  move?: SurvivalMove
  upgrade?: SurvivalUpgrade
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
  ) return false
  const events = s.arenaEvents ?? []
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
            event.guard.count > s.maxEnemies)),
    )
  )
    return false
  if (
    s.enemyGroups.reduce((n, g) => n + g.count, 0) +
      events.reduce((n, e) => n + (e.kind === 'cache' ? e.guard.count : 0), 0) >
    500
  )
    return false
  if (s.requireBossDefeat && !s.enemyGroups.some((g) => g.boss)) return false
  return s.enemyGroups.every(
    (g) =>
      Boolean(getPokemonForm(g.formId)) &&
      g.start * 10 + (g.count - 1) * g.gapTicks < scheduleDuration * 10 &&
      (!g.boss || g.count === 1) &&
      (!g.bossPattern || g.boss === true),
  )
}
/** The cost of the next level, not the total cumulative experience. */
export function getSurvivalLevelCost(settings: SurvivalSettings, level: number) {
  const n = level - 1
  return settings.energyPerLevel + n * settings.energyLevelGrowth +
    (settings.energyLevelAcceleration ?? 0) * n * (n - 1) / 2
}
const lateUpgrades: SurvivalUpgrade[] = ['might', 'fortitude', 'recovery']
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
  const spawns = settings.enemyGroups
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
        heal: g.heal || 0,
      }))
    })
    .sort((a, b) => a.at - b.at)
  return { kind: 'survival', version: 1, seed: seed >>> 0, player, spawns }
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
    s.choices = ['evolve-a', 'evolve-b']
    s.status = 'upgrade'
    return
  }
  if (
    settings.evolutionLevels &&
    s.level + 1 === settings.evolutionLevels.mastery &&
    (s.ranks['evolve-a'] || s.ranks['evolve-b'])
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
      s.ranks[k] < SURVIVAL_UPGRADES[k].max &&
      (k !== 'affinity' || round.player.types.length > 1),
  )
  // Once the specialist perks are almost exhausted, every remaining level
  // still offers a meaningful decision, without unbounded cooldown or speed.
  if (available.length < 3)
    available.push(...lateUpgrades.filter((k) => s.ranks[k] < SURVIVAL_UPGRADES[k].max))
  if (!available.length) return
  s.choices = []
  for (let i = 0; i < 3 && available.length; i++)
    s.choices.push(
      available.splice(Math.floor(nextRandom(s) * available.length), 1)[0],
    )
  s.status = 'upgrade'
}
export function createSurvivalState(
  settings: SurvivalSettings,
  round: SurvivalRound,
): SurvivalState {
  const state: SurvivalState = {
    tick: 0,
    status: 'playing',
    player: { x: settings.cols * 50, y: settings.rows * 50 },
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
    ranks: {
      power: 0,
      haste: 0,
      reach: 0,
      speed: 0,
      vitality: 0,
      magnet: 0,
      echo: 0,
      guard: 0,
      affinity: 0,
      might: 0,
      fortitude: 0,
      recovery: 0,
      'evolve-a': 0,
      'evolve-b': 0,
      'mastery-focus': 0,
      'mastery-hybrid': 0,
    },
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
  return settings.endless ? Math.floor(Math.max(0, tick - 1) / (settings.endless.waveSeconds * 10)) + 1 : 1
}
function endlessSpawn(s: SurvivalState, round: SurvivalRound, settings: SurvivalSettings) {
  const endless = settings.endless!
  const length = round.spawns.length
  if (!length) return
  while (true) {
    const waveIndex = Math.floor(s.spawnCursor / length)
    const g = round.spawns[s.spawnCursor % length]
    const waveStart = waveIndex * endless.waveSeconds * 10
    if (waveStart + Math.max(1, g.at) > s.tick) break
    s.spawnCursor++
    if (g.boss && (waveIndex + 1) % endless.bossEveryWaves !== 0) continue
    const scaled = {
      ...g,
      hp: Math.round(g.hp * (1 + waveIndex * endless.hpGrowthPercent / 100)),
      damage: Math.round(g.damage * (1 + waveIndex * endless.damageGrowthPercent / 100)),
      speed: Math.min(60, g.speed + waveIndex * endless.speedGrowth),
      energy: g.energy + waveIndex * endless.energyGrowth,
    }
    const batch = g.boss ? 1 : Math.min(endless.maxSpawnBatch, 1 + Math.floor(waveIndex / endless.densityEveryWaves))
    // Keep one slot available for an Alpha. Missed ordinary spawns cannot
    // accumulate into a huge catch-up burst when a player clears the board.
    const cap = settings.maxEnemies - (g.boss ? 0 : 1)
    // Prioritise the scheduled Alpha over an ordinary opponent at a full
    // cap, but don't remove a cache guard or grant unearned drops.
    if (g.boss && s.enemies.length >= cap) {
      const ordinary = s.enemies.findIndex((e) => !e.boss &&
        !s.arenaMarkers.some((m) => m.guardIds.includes(e.id)))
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
  s.enemies.push({
    id: s.nextId++,
    x,
    y,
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
    if (
      distance(p, s.player) > 230 &&
      !s.arenaMarkers.some((m) => distance(m, p) < 110)
    )
      break
  }
  return p
}
function addHazard(
  s: SurvivalState,
  p: SurvivalPoint,
  type: DefenceType,
  radius: number,
  damage: number,
  warningTicks: number,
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
  })
}
function spawnArenaEvent(
  s: SurvivalState,
  event: SurvivalArenaEvent,
  settings: SurvivalSettings,
) {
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
      marker.guardIds.push(guard.id)
    }
  }
  s.arenaMarkers.push(marker)
}
function stepArenaEvents(s: SurvivalState, settings: SurvivalSettings) {
  const events = settings.arenaEvents ?? []
  if (!events.length) return
  const waveTicks = (settings.endless?.waveSeconds ?? 0) * 10
  while (
    (settings.endless || s.eventCursor < events.length) &&
    Math.floor(s.eventCursor / events.length) * waveTicks +
      Math.max(1, events[s.eventCursor % events.length].start * 10) <= s.tick
  ) {
    const base = events[s.eventCursor % events.length]
    const wave = Math.floor(s.eventCursor / events.length)
    const event = settings.endless && base.kind === 'hazard'
      ? { ...base, damage: Math.round(base.damage * (1 + wave * settings.endless.damageGrowthPercent / 100)) }
      : settings.endless && base.kind === 'cache'
        ? { ...base, energy: base.energy + wave * settings.endless.energyGrowth, guard: {
            ...base.guard,
            hp: Math.round(base.guard.hp * (1 + wave * settings.endless.hpGrowthPercent / 100)),
            damage: Math.round(base.guard.damage * (1 + wave * settings.endless.damageGrowthPercent / 100)),
            speed: Math.min(60, base.guard.speed + wave * settings.endless.speedGrowth),
          } }
        : base
    // Skip a cache that cannot fit before the end of its advertised window.
    if (
      event.kind === 'cache' &&
      s.enemies.length + event.guard.count > settings.maxEnemies - (settings.endless ? 1 : 0)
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
}
function resolveArenaMarkers(s: SurvivalState, round: SurvivalRound) {
  s.arenaMarkers = s.arenaMarkers.filter((marker) => {
    if (marker.until <= s.tick) return false
    if (marker.kind === 'hazard') {
      if (!marker.impacted && s.tick >= marker.impactTick) {
        marker.impacted = true
        addPulse(s, marker, marker.type, 'nova', marker.radius)
        if (distance(marker, s.player) < marker.radius)
          playerDamage(s, round, marker.damage, marker.type)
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
      hitEnemy(s, enemy, attackType, round.player.damage * 0.7, s.player, 1.3)
  }
  const mult = clamp(
    getDualTypeEffectiveness(type, round.player.types),
    0.5,
    1.6,
  )
  s.hp = Math.max(
    0,
    s.hp -
      Math.max(
        1,
        Math.round(
          damage * mult * ward - round.player.armor - s.ranks.guard * 2,
        ),
      ),
  )
  s.invulnerableUntil = s.tick + 7
}
function hitEnemy(
  s: SurvivalState,
  enemy: SurvivalEnemy,
  type: DefenceType,
  damage: number,
  from: SurvivalPoint,
  intensity = 1,
) {
  if (enemy.hp <= 0) return
  const role = DEFENCE_ROLES[type]
  const mult = clamp(getDualTypeEffectiveness(type, enemy.types), 0.4, 2)
  const d = Math.max(
    1,
    Math.round(damage * mult * (enemy.markUntil >= s.tick ? 1.22 : 1)),
  )
  enemy.hp -= d
  enemy.hitTick = s.tick
  s.hits.push({
    from: point(from),
    target: point(enemy),
    type,
    damage: d,
    intensity,
  })
  if (role === 'slow') enemy.slowUntil = s.tick + 12
  if (role === 'dot') {
    enemy.burnUntil = s.tick + 10
    enemy.burnDamage = Math.max(enemy.burnDamage, Math.ceil(d * 0.15))
  }
  if (role === 'mark') enemy.markUntil = s.tick + 17
  if (role === 'strike' && !enemy.boss) {
    const p = toward(from, enemy, 24)
    enemy.x += p.x
    enemy.y += p.y
  }
}
export function getSurvivalEvolutionPaths(
  s: SurvivalState,
  type: DefenceType,
): EvolutionPath[] {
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
) {
  s.zones.push({
    id: s.nextId++,
    ...point(p),
    type,
    pattern,
    radius,
    damage,
    until: s.tick + duration,
    nextPulse: s.tick + 2,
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
      )
    const living = s.enemies.filter((e) => e.hp > 0)
    switch (pattern) {
      case 'volley': {
        const additional = living
          .filter(
            (e) => !targets.includes(e) && distance(e, first) < 250 * factor,
          )
          .sort(
            (a, b) => distance(a, first) - distance(b, first) || a.id - b.id,
          )
          .slice(0, s.ranks['mastery-focus'] ? 5 : 3)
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
        const radius = 150 * factor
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
        const radius = 145 * factor
        addPulse(s, first, type, pattern, radius)
        for (const e of living
          .filter((e) => e.id !== first.id && distance(e, first) <= radius)
          .slice(0, 8)) {
          if (!e.boss) {
            const p = toward(e, first, 35 * factor)
            e.x += p.x
            e.y += p.y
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
  const damage = round.player.damage * (1 + s.ranks.power * 0.22 + s.ranks.might * 0.07)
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
        hitEnemy(s, e, type, damage * 0.6 * factor, p, 1.35)
      }
    }
  }
  s.zones = s.zones.filter((zone) => {
    if (zone.until <= s.tick) return false
    if (zone.nextPulse <= s.tick) {
      zone.nextPulse = s.tick + 4
      for (const e of s.enemies
        .filter((e) => e.hp > 0 && distance(e, zone) < zone.radius)
        .slice(0, 8))
        hitEnemy(s, e, zone.type, zone.damage, zone, 1.1)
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
  const reach =
    round.player.range +
    s.ranks.reach * 45 +
    (role === 'chain' ? 30 : role === 'strike' ? -20 : 0)
  const targets = s.enemies
    .filter((e) => e.hp > 0 && distance(e, s.player) <= reach)
    .sort(
      (a, b) => distance(a, s.player) - distance(b, s.player) || a.id - b.id,
    )
  if (!targets.length) return false
  const strength =
    round.player.damage *
    (1 + s.ranks.power * 0.22 + s.ranks.might * 0.07) *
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
  for (const e of primaryTargets)
    hitEnemy(
      s,
      e,
      type,
      strength,
      s.player,
      !secondary && getSurvivalEvolutionPaths(s, type).length ? 1.22 : 1,
    )
  if (role === 'splash' || role === 'chain') {
    const nearby = s.enemies
      .filter(
        (e) =>
          e.hp > 0 &&
          !primaryTargets.includes(e) &&
          distance(e, first) < (role === 'chain' ? 175 : 125),
      )
      .sort((a, b) => distance(a, first) - distance(b, first) || a.id - b.id)
      .slice(0, role === 'chain' ? 2 : 4)
    for (const e of nearby)
      hitEnemy(
        s,
        e,
        type,
        strength * (role === 'chain' ? 0.72 : 0.64),
        role === 'chain' ? first : s.player,
      )
  }
  if (!secondary) evolvedAttack(s, round, type, first, primaryTargets, strength)
  return true
}
function stepBoss(
  s: SurvivalState,
  e: SurvivalEnemy,
  settings: SurvivalSettings,
) {
  if (!e.boss || !e.bossPattern) return
  if (e.phase === 1 && e.hp <= e.maxHp / 2) {
    e.phase = 2
    e.nextBossAttack = Math.min(e.nextBossAttack, s.tick + 6)
    addPulse(s, e, e.types[0], 'nova', 175)
  }
  if (s.tick < e.nextBossAttack) return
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
  const d = distance(e, s.player)
  const speed =
    e.speed * (e.slowUntil >= s.tick ? 0.55 : 1) * (e.phase === 2 ? 1.12 : 1)
  let move = toward(e, s.player, speed)
  if (e.behavior === 'charge') {
    if (e.windupUntil) {
      move = { x: 0, y: 0 }
      if (s.tick >= e.windupUntil) {
        e.dashUntil = s.tick + 5
        e.windupUntil = 0
        e.nextSpecial = s.tick + 30
      }
    }
    if (e.dashUntil >= s.tick) {
      move = {
        x: Math.round((e.aim.x * speed * 2.8) / 1000),
        y: Math.round((e.aim.y * speed * 2.8) / 1000),
      }
    } else if (!e.windupUntil && s.tick >= e.nextSpecial && d < 440 && d > 85) {
      e.aim = toward(e, s.player, 1000)
      // Store a unit vector even when the target is closer than 1000.
      const len = Math.hypot(e.aim.x, e.aim.y) || 1
      e.aim = {
        x: Math.round((e.aim.x * 1000) / len),
        y: Math.round((e.aim.y * 1000) / len),
      }
      e.windupUntil = s.tick + 7
      move = { x: 0, y: 0 }
    }
  } else if (e.behavior === 'ranged') {
    if (d < 220) move = { x: -move.x, y: -move.y }
    else if (d < 330) move = { x: 0, y: 0 }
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
    } else if (d < 550 && s.tick >= e.nextSpecial) {
      e.windupUntil = s.tick + 8
      e.aim = point(s.player)
      move = { x: 0, y: 0 }
    }
  }
  // Soft separation prevents the swarm from stacking into a single sprite.
  let sx = 0,
    sy = 0
  for (const other of s.enemies) {
    if (other.id === e.id || other.hp <= 0) continue
    const dd = distance(e, other)
    if (dd > 0 && dd < 42) {
      const p = toward(other, e, Math.min(4, (42 - dd) / 4))
      sx += p.x
      sy += p.y
    }
  }
  e.x = clamp(e.x + move.x + clamp(sx, -8, 8), 24, settings.cols * 100 - 24)
  e.y = clamp(e.y + move.y + clamp(sy, -8, 8), 24, settings.rows * 100 - 24)
  if (distance(e, s.player) < (e.boss ? 62 : 45))
    playerDamage(s, round, e.damage, e.types[0])
}
function recordPickup(
  s: SurvivalState,
  p: SurvivalPoint,
  energy: number,
  heal: number,
) {
  const oldHp = s.hp
  s.energy += energy
  s.collectedEnergy += energy
  s.hp = Math.min(s.maxHp, s.hp + heal)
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
function collect(s: SurvivalState) {
  const radius = 115 + s.ranks.magnet * 55
  const kept: SurvivalDrop[] = []
  for (const d of s.drops) {
    const origin = point(d)
    if (distance(d, s.player) <= radius) {
      const p = toward(d, s.player, 32 + s.ranks.magnet * 5)
      d.x += p.x
      d.y += p.y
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
  if (
    previous.status === 'upgrade'
      ? !input?.upgrade || !previous.choices.includes(input.upgrade)
      : input?.upgrade !== undefined
  )
    return null
  const s = structuredClone(previous)
  s.feedback = []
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
  s.hits = []
  if (input?.move !== undefined) s.move = input.move
  s.facing = fourFacing(s.move, s.facing)
  const vector = vectors[s.move],
    speed = round.player.speed + s.ranks.speed * 4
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
  if (settings.endless) endlessSpawn(s, round, settings)
  else while (
    s.spawnCursor < round.spawns.length &&
    round.spawns[s.spawnCursor].at <= s.tick &&
    s.enemies.length < settings.maxEnemies
  )
    spawn(s, round.spawns[s.spawnCursor++], settings)
  stepArenaEvents(s, settings)
  for (const e of s.enemies) {
    if (e.burnUntil >= s.tick && s.tick % 4 === 0) {
      e.hp -= e.burnDamage
      e.hitTick = s.tick
    }
  }
  stepEvolution(s, round)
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
    shot.x += shot.dx
    shot.y += shot.dy
    if (distance(shot, s.player) < 34) {
      playerDamage(s, round, shot.damage, shot.type)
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
  s.enemies = s.enemies.filter((e) => {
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
      s.bossBonus += settings.endless ? getSurvivalWave(settings, s.tick) * 25 : Math.floor((timeLimit * 10 - s.tick) / 5)
    }
    if (e.energy || e.heal) {
      const drop = {
        id: s.nextId++,
        x: e.x,
        y: e.y,
        energy: e.energy,
        heal: e.heal,
      }
      if (settings.endless && s.drops.length >= 256) {
        // Bound long-run memory and replay cost without deleting earned energy.
        const nearest = s.drops.reduce((a,b) => distance(a,drop) <= distance(b,drop) ? a : b)
        nearest.energy += drop.energy
        nearest.heal += drop.heal
      } else s.drops.push(drop)
    }
    return false
  })
  resolveArenaMarkers(s, round)
  collect(s)
  s.score =
    s.kills * 10 +
    s.bossKills * 100 +
    Math.floor(s.tick / 10) +
    s.collectedEnergy * 2 +
    s.bossBonus
  if (s.hp <= 0) s.status = 'lost'
  else if (s.tick >= timeLimit * 10)
    s.status =
      !settings.endless && (!settings.requireBossDefeat ||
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
      (i.upgrade !== undefined && !validUpgrade(i.upgrade))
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
  if (!proof || typeof proof !== 'object' ||
      !Number.isInteger((proof as Partial<SurvivalProof>).tick) ||
      (proof as SurvivalProof).tick * SURVIVAL_TICK_MS > now - startTime + SURVIVAL_TICK_MS)
    return null
  const result = replaySurvival(settings, timeLimit, round, startTime, proof)
  return result &&
    result.tick * SURVIVAL_TICK_MS <= now - startTime + SURVIVAL_TICK_MS &&
    result.status === (success ? 'won' : 'lost')
    ? result
    : null
}
