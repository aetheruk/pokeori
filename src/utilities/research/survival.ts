import type {
  SurvivalEnemyBehavior,
  SurvivalSettings,
} from '@/data/games/survival/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'
import {
  DEFENCE_ROLES,
  type DefenceType,
  type DefenceSourcePokemon,
  getDefenceDefender,
} from './tower-defence'

export const SURVIVAL_TICK_MS = 100
export const SURVIVAL_MAX_TICKS = 3000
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
  affinity: {
    name: 'Affinity',
    description: 'Unlock your second type attack',
    max: 1,
  },
} as const
export type SurvivalUpgrade = keyof typeof SURVIVAL_UPGRADES
type UpgradeRanks = Record<SurvivalUpgrade, number>
export interface SurvivalPlayer {
  formId: string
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
type Spawn = {
  at: number
  formId: string
  types: DefenceType[]
  hp: number
  speed: number
  damage: number
  energy: number
  behavior: SurvivalEnemyBehavior
  boss: boolean
  heal: number
}
export interface SurvivalRound {
  kind: 'survival'
  version: 1
  seed: number
  player: SurvivalPlayer
  spawns: Spawn[]
}
export interface SurvivalEnemy extends SurvivalPoint {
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
    maxHp: clamp(Math.round(72 + st.hp * 0.43 + bulk * 0.12), 80, 150),
    damage: clamp(
      Math.round(13 + Math.max(st.attack, st['special-attack']) * 0.085),
      14,
      31,
    ),
    interval: clamp(Math.round(10 - st.speed / 30), 5, 10),
    range: clamp(
      Math.round(255 + Math.max(st.attack, st['special-attack']) * 0.45),
      260,
      335,
    ),
    speed: clamp(Math.round(28 + st.speed * 0.065), 29, 40),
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
    timeLimit > 300 ||
    !Number.isInteger(timeLimit)
  )
    return false
  if (
    s.enemyGroups.reduce((n, g) => n + g.count, 0) > 500 ||
    !s.enemyGroups.length
  )
    return false
  if (s.requireBossDefeat && !s.enemyGroups.some((g) => g.boss)) return false
  return s.enemyGroups.every(
    (g) =>
      Boolean(getPokemonForm(g.formId)) &&
      g.start * 10 + (g.count - 1) * g.gapTicks < timeLimit * 10 &&
      (!g.boss || g.count === 1),
  )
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
        types,
        hp: g.hp,
        speed: g.speed,
        damage: g.damage,
        energy: g.energy,
        behavior: g.behavior,
        boss: g.boss === true,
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
  const available = (
    Object.keys(SURVIVAL_UPGRADES) as SurvivalUpgrade[]
  ).filter(
    (k) =>
      s.ranks[k] < SURVIVAL_UPGRADES[k].max &&
      (k !== 'affinity' || round.player.types.length > 1),
  )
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
    nextEnergy: settings.energyPerLevel,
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
  s.nextEnergy =
    settings.energyPerLevel + (s.level - 1) * settings.energyLevelGrowth
  s.ranks[choice]++
  if (choice === 'vitality') {
    s.maxHp += 16
    s.hp = Math.min(s.maxHp, s.hp + 22)
  }
  s.choices = []
  s.status = 'playing'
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
    types: g.types,
    hp: g.hp,
    maxHp: g.hp,
    speed: g.speed,
    damage: g.damage,
    energy: g.energy,
    behavior: g.behavior,
    boss: g.boss,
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
  })
}
function playerDamage(
  s: SurvivalState,
  round: SurvivalRound,
  damage: number,
  type: DefenceType,
) {
  if (s.tick <= s.invulnerableUntil) return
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
        Math.round(damage * mult - round.player.armor - s.ranks.guard * 2),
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
  s.hits.push({ from: point(from), target: point(enemy), type, damage: d })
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
    (1 + s.ranks.power * 0.22) *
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
  for (const e of primaryTargets) hitEnemy(s, e, type, strength, s.player)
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
  return true
}
function moveEnemy(
  s: SurvivalState,
  e: SurvivalEnemy,
  round: SurvivalRound,
  settings: SurvivalSettings,
) {
  const d = distance(e, s.player)
  const speed = e.speed * (e.slowUntil >= s.tick ? 0.55 : 1)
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
function collect(s: SurvivalState) {
  const radius = 115 + s.ranks.magnet * 55
  const kept: SurvivalDrop[] = []
  for (const d of s.drops) {
    if (distance(d, s.player) <= radius) {
      const p = toward(d, s.player, 32 + s.ranks.magnet * 5)
      d.x += p.x
      d.y += p.y
    }
    if (distance(d, s.player) <= 33) {
      s.energy += d.energy
      s.collectedEnergy += d.energy
      s.hp = Math.min(s.maxHp, s.hp + d.heal)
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
  if (s.status === 'upgrade') choose(s, round, settings, input!.upgrade!)
  s.tick++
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
  while (
    s.spawnCursor < round.spawns.length &&
    round.spawns[s.spawnCursor].at <= s.tick &&
    s.enemies.length < settings.maxEnemies
  )
    spawn(s, round.spawns[s.spawnCursor++], settings)
  for (const e of s.enemies) {
    if (e.burnUntil >= s.tick && s.tick % 4 === 0) {
      e.hp -= e.burnDamage
      e.hitTick = s.tick
    }
  }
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
    if (e.boss) {
      s.bossKills++
      s.bossBonus += Math.floor((timeLimit * 10 - s.tick) / 5)
    }
    if (e.energy || e.heal)
      s.drops.push({
        id: s.nextId++,
        x: e.x,
        y: e.y,
        energy: e.energy,
        heal: e.heal,
      })
    return false
  })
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
      !settings.requireBossDefeat ||
      s.bossKills === round.spawns.filter((g) => g.boss).length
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
  const result = replaySurvival(settings, timeLimit, round, startTime, proof)
  return result &&
    result.tick * SURVIVAL_TICK_MS <= now - startTime + SURVIVAL_TICK_MS &&
    result.status === (success ? 'won' : 'lost')
    ? result
    : null
}
