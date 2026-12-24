import type {
  DefencePoint,
  TowerDefenceSettings,
} from '@/data/games/tower-defence/types'
import type { Pokemon } from '@/payload-types'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'
import { isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'
import { isPokemonNameLocked } from '@/utilities/pokemon/name-lock'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { isPokemonReleaseLocked } from '@/utilities/pokemon/release-lock'

export const DEFENCE_TICK_MS = 100
export const DEFENCE_MAX_CHECKPOINT_TICKS = 150
export const DEFENCE_MAX_WAVE_TICKS = 600
export const DEFENCE_MAX_ACTIONS = 32
export const DEFENCE_ROLES = {
  normal: 'strike',
  fighting: 'strike',
  dragon: 'strike',
  rock: 'splash',
  ground: 'splash',
  water: 'splash',
  grass: 'slow',
  ice: 'slow',
  steel: 'slow',
  electric: 'chain',
  flying: 'chain',
  bug: 'chain',
  fire: 'dot',
  poison: 'dot',
  ghost: 'dot',
  psychic: 'mark',
  dark: 'mark',
  fairy: 'mark',
} as const
export type DefenceType = keyof typeof DEFENCE_ROLES
export type DefenceRole = (typeof DEFENCE_ROLES)[DefenceType]
export const DEFENCE_ROLE_LABELS: Record<DefenceRole, string> = {
  strike: 'Power',
  splash: 'Splash',
  slow: 'Slow',
  chain: 'Chain',
  dot: 'Damage over time',
  mark: 'Expose',
}
export interface DefenceDefender {
  formId: string
  name: string
  types: DefenceType[]
  bst: number
  cost: number
  damage: number
  interval: number
  range: number
  effect: number
  female: boolean
  shiny: boolean
}
export type DefenceSourcePokemon = Partial<Pokemon> &
  Pick<Pokemon, 'speciesId' | 'formId'>
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v))
const isType = (v: string): v is DefenceType => Object.hasOwn(DEFENCE_ROLES, v)
export function getDefenceDefender(
  pokemon: DefenceSourcePokemon,
): DefenceDefender | null {
  const gender = getOwnedPokemonGender(pokemon)
  const form =
    getPokemonForm(pokemon.formId, gender) ||
    getPokemonSpecies(pokemon.speciesId, undefined, gender)
  if (!form) return null
  const types = [
    ...new Set(form.types.map((t) => t.toLowerCase()).filter(isType)),
  ]
  if (!types.length) return null
  const s = form.stats
  const bst = Object.values(s).reduce((a, b) => a + b, 0)
  const bulk = (s.hp + s.defense + s['special-defense']) / 3
  return {
    formId: form.id,
    name: pokemon.name || form.name,
    types,
    bst,
    cost: clamp(Math.round((15 + bst / 10) / 5) * 5, 25, 100),
    damage: clamp(
      Math.round(5 + Math.max(s.attack, s['special-attack']) / 9),
      6,
      30,
    ),
    interval: clamp(Math.round(13 - s.speed / 18), 4, 13),
    range: clamp(1.65 + bulk / 165, 1.8, 3.1),
    effect: clamp(Math.round(10 + bulk / 8), 12, 31),
    female: gender === 'female',
    shiny: pokemon.shiny === true,
  }
}
export function isDefencePokemonEligible(p: DefenceSourcePokemon): boolean {
  return (
    !(
      p.locked ||
      p.partner ||
      p.isCompanion ||
      p.onBattleTeam ||
      p.fusedWithPokemonId ||
      p.fusedIntoPokemonId ||
      p.heldItemId ||
      isPokemonNameLocked(p) ||
      p.namedPokemonId ||
      isFirstPartnerPokemon(p) ||
      isPokemonReleaseLocked(p)
    ) && getDefenceDefender(p) !== null
  )
}
export function createDefenceLoanedRoster(ids: string[]): DefenceDefender[] {
  return ids.map((id) => {
    const form = getPokemonForm(id)
    const defender =
      form && getDefenceDefender({ formId: id, speciesId: Number(id) })
    if (!defender) throw new Error('Unknown loaned defender ' + id)
    return defender
  })
}
export interface DefenceEnemy {
  id: number
  formId: string
  hp: number
  maxHp: number
  speed: number
  progress: number
  energy: number
  types: DefenceType[]
  boss: boolean
  slowUntil: number
  slowPercent: number
  poisonUntil: number
  poisonDamage: number
  markUntil: number
  markPercent: number
}
export interface DefencePlacement extends DefencePoint {
  slot: number
  type: DefenceType
  level: number
  nextAttack: number
}
export interface DefenceHit {
  from: DefencePoint
  target: DefencePoint
  type: DefenceType
  damage: number
}
export interface DefenceSimulation {
  tick: number
  wave: number
  waveTick: number
  spawnIndex: number
  enemyId: number
  status: 'planning' | 'playing' | 'won' | 'lost'
  energy: number
  lives: number
  kills: number
  placements: DefencePlacement[]
  enemies: DefenceEnemy[]
  hits: DefenceHit[]
}
type Spawn = {
  at: number
  formId: string
  hp: number
  speed: number
  energy: number
  types: DefenceType[]
  boss: boolean
}
export interface DefenceRound {
  kind: 'tower-defence'
  version: 1
  sessionId: string
  revision: number
  settings: TowerDefenceSettings
  roster: DefenceDefender[]
  waves: Spawn[][]
  simulation: DefenceSimulation
  savedAt: number
}
export type DefenceAction =
  | {
      kind: 'place'
      tick: number
      slot: number
      x: number
      y: number
      type: DefenceType
    }
  | { kind: 'upgrade'; tick: number; slot: number }
  | { kind: 'wave'; tick: number }
  | { kind: 'abandon'; tick: number }
export interface DefenceProof {
  kind: 'tower-defence'
  sessionId: string
  revision: number
  targetTick: number
  actions: DefenceAction[]
}
const key = (p: DefencePoint) => p.x + ':' + p.y
export function validateDefenceSettings(s: TowerDefenceSettings): boolean {
  if (
    s.path.length < 2 ||
    s.rosterSize < 1 ||
    s.rosterSize > 6 ||
    !s.waves.length
  )
    return false
  const points = [...s.path, ...s.blockers]
  const inside = points.every(
    (p) =>
      Number.isInteger(p.x) &&
      Number.isInteger(p.y) &&
      p.x >= 0 &&
      p.y >= 0 &&
      p.x < s.gridSize &&
      p.y < s.gridSize,
  )
  return (
    inside &&
    new Set(points.map(key)).size === points.length &&
    s.path.every(
      (p, i) =>
        !i ||
        Math.abs(p.x - s.path[i - 1]!.x) + Math.abs(p.y - s.path[i - 1]!.y) ===
          1,
    ) &&
    s.waves.every(
      (w) =>
        w.groups.length > 0 &&
        w.groups.reduce((n, g) => n + g.count, 0) <= 70 &&
        w.groups.reduce((n, g) => n + g.count * g.gapTicks, 0) <
          DEFENCE_MAX_WAVE_TICKS - 50 &&
        w.groups.every((g) => getPokemonForm(g.formId) !== null),
    ) &&
    (!s.loanedFormIds ||
      (s.loanedFormIds.length === s.rosterSize &&
        s.loanedFormIds.every((id) => getPokemonForm(id) !== null)))
  )
}
export function createDefenceRound(
  settings: TowerDefenceSettings,
  roster: DefenceDefender[],
  startTime: number,
  sessionId: string,
): DefenceRound {
  if (
    !validateDefenceSettings(settings) ||
    roster.length !== settings.rosterSize
  )
    throw new Error('Invalid defence configuration')
  const waves = settings.waves.map((w) => {
    let at = 0
    const result: Spawn[] = []
    for (const g of w.groups) {
      const form = getPokemonForm(g.formId)!
      for (let i = 0; i < g.count; i++) {
        result.push({
          at,
          formId: g.formId,
          hp: g.hp,
          speed: g.speed,
          energy: g.energy,
          types: form.types.map((t) => t.toLowerCase()).filter(isType),
          boss: !!g.boss,
        })
        at += g.gapTicks
      }
    }
    return result
  })
  return {
    kind: 'tower-defence',
    version: 1,
    sessionId,
    revision: 0,
    settings: structuredClone(settings),
    roster: structuredClone(roster),
    waves,
    savedAt: startTime,
    simulation: {
      tick: 0,
      wave: 0,
      waveTick: 0,
      spawnIndex: 0,
      enemyId: 0,
      status: 'planning',
      energy: settings.startingEnergy,
      lives: settings.lives,
      kills: 0,
      placements: [],
      enemies: [],
      hits: [],
    },
  }
}
export function canPlaceDefender(
  round: DefenceRound,
  p: DefencePoint,
): boolean {
  return (
    Number.isSafeInteger(p.x) &&
    Number.isSafeInteger(p.y) &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x < round.settings.gridSize &&
    p.y < round.settings.gridSize &&
    ![
      ...round.settings.path,
      ...round.settings.blockers,
      ...round.simulation.placements,
    ].some((q) => key(q) === key(p))
  )
}
export function getDefenceUpgradeCost(
  defender: DefenceDefender,
  level: number,
): number {
  return Math.round((defender.cost * level * 0.65) / 5) * 5
}
export function getDefenceRange(
  defender: DefenceDefender,
  level: number,
  type: DefenceType,
): number {
  return defender.range + (level - 1) * 0.2 + (type === 'flying' ? 0.45 : 0)
}
/** All changes use this pure reducer, both when predicting in the browser and when replaying a checkpoint. */
export function applyDefenceAction(
  round: DefenceRound,
  action: DefenceAction,
): DefenceRound | null {
  const sim = round.simulation
  if (action.tick !== sim.tick || sim.status === 'won' || sim.status === 'lost')
    return null
  const next = structuredClone(round)
  const s = next.simulation
  if (action.kind === 'abandon') {
    s.status = 'lost'
    return next
  }
  if (action.kind === 'wave') {
    if (s.status !== 'planning' || !s.placements.length) return null
    s.status = 'playing'
    s.waveTick = 0
    s.spawnIndex = 0
    s.hits = []
    return next
  }
  if (action.kind === 'place') {
    const d = next.roster[action.slot]
    if (
      !Number.isSafeInteger(action.slot) ||
      !d ||
      !d.types.includes(action.type) ||
      s.energy < d.cost ||
      s.placements.some((p) => p.slot === action.slot) ||
      !canPlaceDefender(next, action)
    )
      return null
    s.energy -= d.cost
    s.placements.push({
      slot: action.slot,
      type: action.type,
      x: action.x,
      y: action.y,
      level: 1,
      nextAttack: s.tick,
    })
    return next
  }
  if (action.kind === 'upgrade') {
    const p = s.placements.find((p) => p.slot === action.slot)
    if (
      !Number.isSafeInteger(action.slot) ||
      !p ||
      p.level >= round.settings.maxUpgradeLevel
    )
      return null
    const cost = getDefenceUpgradeCost(next.roster[p.slot]!, p.level)
    if (s.energy < cost) return null
    s.energy -= cost
    p.level++
    return next
  }
  return null
}
export function getDefenceEnemyPosition(
  path: DefencePoint[],
  progress: number,
): DefencePoint {
  const index = clamp(Math.floor(progress / 100), 0, path.length - 1)
  const a = path[index]!,
    b = path[Math.min(path.length - 1, index + 1)]!,
    f = (progress % 100) / 100
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
}
const distance = (a: DefencePoint, b: DefencePoint) =>
  Math.hypot(a.x - b.x, a.y - b.y)
export function stepDefenceRound(round: DefenceRound): DefenceRound {
  if (round.simulation.status !== 'playing') return round
  const next = structuredClone(round),
    s = next.simulation,
    path = next.settings.path,
    wave = next.waves[s.wave]!
  s.tick++
  s.waveTick++
  s.hits = []
  while (s.spawnIndex < wave.length && wave[s.spawnIndex]!.at <= s.waveTick) {
    const e = wave[s.spawnIndex++]!
    s.enemies.push({
      ...e,
      id: s.enemyId++,
      maxHp: e.hp,
      progress: 0,
      slowUntil: 0,
      slowPercent: 0,
      poisonUntil: 0,
      poisonDamage: 0,
      markUntil: 0,
      markPercent: 0,
    })
  }
  for (const e of s.enemies) {
    if (e.poisonUntil >= s.tick && s.tick % 5 === 0) e.hp -= e.poisonDamage
  }
  const eliminate = () => {
    s.enemies = s.enemies.filter((e) => {
      if (e.hp > 0) return true
      s.energy += e.energy
      s.kills++
      return false
    })
  }
  eliminate()
  for (const p of s.placements) {
    if (p.nextAttack > s.tick) continue
    const d = next.roster[p.slot]!,
      role = DEFENCE_ROLES[p.type],
      range = getDefenceRange(d, p.level, p.type)
    const targets = s.enemies
      .filter(
        (e) => distance(p, getDefenceEnemyPosition(path, e.progress)) <= range,
      )
      .sort((a, b) => b.progress - a.progress || a.id - b.id)
    const target = targets[0]
    if (!target) continue
    const centre = getDefenceEnemyPosition(path, target.progress)
    const hits =
      role === 'splash'
        ? s.enemies
            .filter(
              (e) =>
                distance(centre, getDefenceEnemyPosition(path, e.progress)) <=
                0.9,
            )
            .slice(0, 4)
        : role === 'chain'
          ? [
              target,
              ...s.enemies
                .filter(
                  (e) =>
                    e.id !== target.id &&
                    distance(
                      centre,
                      getDefenceEnemyPosition(path, e.progress),
                    ) <= 1.35,
                )
                .sort((a, b) => b.progress - a.progress || a.id - b.id)
                .slice(0, 2),
            ]
          : [target]
    p.nextAttack = s.tick + Math.max(3, d.interval - (p.level - 1))
    for (const e of hits) {
      const multiplier = clamp(
        getDualTypeEffectiveness(p.type, e.types),
        0.35,
        2,
      )
      const power =
        (role === 'strike'
          ? 1.3
          : role === 'slow' || role === 'mark'
            ? 0.78
            : 1) * (e.id === target.id ? 1 : 0.55)
      const damage = Math.max(
        1,
        Math.round(
          d.damage *
            (1 + 0.5 * (p.level - 1)) *
            multiplier *
            power *
            (1 + (e.markUntil > s.tick ? e.markPercent / 100 : 0)),
        ),
      )
      e.hp -= damage
      const effect = d.effect + 5 * (p.level - 1)
      if (role === 'slow' && e.hp > 0) {
        e.slowPercent = Math.max(
          e.slowUntil > s.tick ? e.slowPercent : 0,
          Math.min(e.boss ? 23 : 60, effect + 15),
        )
        e.slowUntil = s.tick + 18
      }
      if (role === 'dot' && e.hp > 0) {
        e.poisonDamage = Math.max(
          e.poisonUntil > s.tick ? e.poisonDamage : 0,
          Math.max(1, Math.round(damage * 0.24)),
        )
        e.poisonUntil = s.tick + Math.min(30, 12 + effect)
      }
      if (role === 'mark' && e.hp > 0) {
        e.markPercent = Math.max(
          e.markUntil > s.tick ? e.markPercent : 0,
          Math.min(50, effect),
        )
        e.markUntil = s.tick + 20
      }
      s.hits.push({
        from: { x: p.x, y: p.y },
        target: getDefenceEnemyPosition(path, e.progress),
        type: p.type,
        damage,
      })
    }
    eliminate()
  }
  for (const e of s.enemies)
    e.progress += Math.max(
      1,
      Math.round(
        e.speed * (e.slowUntil > s.tick ? 1 - e.slowPercent / 100 : 1),
      ),
    )
  s.enemies = s.enemies.filter((e) => {
    if (e.progress < (path.length - 1) * 100) return true
    s.lives = Math.max(0, s.lives - 1)
    return false
  })
  if (s.lives <= 0 || s.waveTick >= DEFENCE_MAX_WAVE_TICKS) {
    s.status = 'lost'
    return next
  }
  if (s.spawnIndex === wave.length && !s.enemies.length) {
    s.energy += next.settings.waves[s.wave]!.clearEnergy
    if (s.wave === next.waves.length - 1) s.status = 'won'
    else {
      s.wave++
      s.status = 'planning'
      s.waveTick = 0
      s.spawnIndex = 0
    }
  }
  return next
}
export function verifyDefenceCheckpoint(
  round: DefenceRound,
  proof: unknown,
  now: number,
): DefenceRound | null {
  if (
    !round ||
    round.kind !== 'tower-defence' ||
    round.version !== 1 ||
    !proof ||
    typeof proof !== 'object'
  )
    return null
  const p = proof as DefenceProof
  if (
    p.kind !== 'tower-defence' ||
    p.sessionId !== round.sessionId ||
    p.revision !== round.revision ||
    !Number.isSafeInteger(p.targetTick) ||
    p.targetTick < round.simulation.tick ||
    p.targetTick - round.simulation.tick > DEFENCE_MAX_CHECKPOINT_TICKS ||
    // Max 2x simulated speed, plus a small network/timer tolerance. savedAt only advances
    // when the server acknowledges verified simulation.
    (p.targetTick - round.simulation.tick) * DEFENCE_TICK_MS >
      Math.max(0, now - round.savedAt) * 2 + 600 ||
    !Array.isArray(p.actions) ||
    p.actions.length > DEFENCE_MAX_ACTIONS
  )
    return null
  let next = structuredClone(round)
  let i = 0
  for (let tick = next.simulation.tick; tick <= p.targetTick; tick++) {
    while (i < p.actions.length && p.actions[i]?.tick === tick) {
      const action = p.actions[i++]!
      if (!action || typeof action !== 'object') return null
      const result = applyDefenceAction(next, action)
      if (!result) return null
      next = result
    }
    if (tick === p.targetTick) break
    const stepped = stepDefenceRound(next)
    if (stepped.simulation.tick !== tick + 1) return null
    next = stepped
  }
  if (i !== p.actions.length || next.simulation.tick !== p.targetTick)
    return null
  next.revision++
  next.savedAt = now
  return next
}
