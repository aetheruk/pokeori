import type {
  RingBattleSettings,
  RingPokemon,
  RingPoint,
  RumbleArena,
} from '@/data/games/ring-battle/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'

export const RING_HZ = 120
export const RING_CENTER = 180
const MAX_TICKS = 600
/** Six equidistant outer points, alternating with a broad inner hexagon. */
export function ringArenaVertices(
  shape: RumbleArena = 'circle',
  radius: number,
): RingPoint[] {
  if (shape === 'square')
    return [
      { x: 180 - radius, y: 180 - radius },
      { x: 180 + radius, y: 180 - radius },
      { x: 180 + radius, y: 180 + radius },
      { x: 180 - radius, y: 180 + radius },
    ]
  if (shape !== 'star') return []
  return Array.from({ length: 12 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 6,
      r = radius * (i % 2 === 0 ? 1 : 0.64)
    return { x: 180 + Math.cos(angle) * r, y: 180 + Math.sin(angle) * r }
  })
}
export function ringArenaRatio(
  shape: RumbleArena = 'circle',
  x: number,
  y: number,
  radius: number,
) {
  const dx = x - 180,
    dy = y - 180
  if (shape === 'circle') return Math.hypot(dx, dy) / radius
  if (shape === 'square') return Math.max(Math.abs(dx), Math.abs(dy)) / radius
  // Ray/edge intersection in the current angular sector.
  const angle =
    (((Math.atan2(dy, dx) + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) %
    (2 * Math.PI)
  const sector = Math.floor(angle / (Math.PI / 6)),
    delta = angle - (sector * Math.PI) / 6
  const a = sector % 2 === 0 ? 1 : 0.64,
    b = sector % 2 === 0 ? 0.64 : 1
  const edgeRadius =
    (a * b * Math.sin(Math.PI / 6)) /
    (b * Math.sin(Math.PI / 6 - delta) + a * Math.sin(delta))
  return Math.hypot(dx, dy) / (radius * edgeRadius)
}
function spawnClearance(
  shape: RumbleArena | undefined,
  b: RingBody,
  r: number,
) {
  if (ringArenaRatio(shape, b.x, b.y, r) >= 1) return false
  if (!shape || shape === 'circle')
    return Math.hypot(b.x - 180, b.y - 180) + b.radius < r
  const points = ringArenaVertices(shape, r)
  return points.every((p, i) => {
    const q = points[(i + 1) % points.length]!,
      dx = q.x - p.x,
      dy = q.y - p.y
    const t = Math.max(
      0,
      Math.min(1, ((b.x - p.x) * dx + (b.y - p.y) * dy) / (dx * dx + dy * dy)),
    )
    return Math.hypot(b.x - p.x - t * dx, b.y - p.y - t * dy) > b.radius
  })
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const quant = (v: number) => Math.round(v * 10000) / 10000
export interface RingBody extends RingPokemon {
  id: string
  side: 0 | 1
  name: string
  types: string[]
  mass: number
  radius: number
  x: number
  y: number
  vx: number
  vy: number
  out: boolean
}
export interface RingShot {
  id: string
  angle: number
  power: number
  type: string
}
export interface RingImpact {
  x: number
  y: number
  type?: string
  effectiveness: number
  ringOut?: boolean
  bodyId?: string
}
export interface RingState {
  bodies: RingBody[]
  turn: number
  radius: number
  status: 'playing' | 'won' | 'lost' | 'draw'
  ticks: number
}
export interface RingRound {
  kind: 'ring-battle'
  version: 1
  seed: number
  rules: RingBattleSettings
  initial: RingBody[]
  /** Only for free replay; paid entries never retain consumed IDs publicly. */
  selectedPokemonIds?: string[]
}
export interface RingProof {
  kind: 'ring-battle'
  version: 1
  startTime: number
  shots: RingShot[]
  abandoned?: true
}
export interface RingFrame {
  bodies: RingBody[]
  impacts: RingImpact[]
  tick: number
}
function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
function spawn(
  p: RingPokemon,
  i: number,
  n: number,
  side: 0 | 1,
  radius: number,
  shape?: RumbleArena,
): RingBody {
  const f = getPokemonForm(p.formId)
  if (!f) throw new Error('Unknown ring Pokémon')
  // Logarithmic, tightly bounded mass: extremes are readable rather than auto-wins.
  const baseMass = clamp(
    0.82 + Math.log10(Math.max(1, f.weight)) * 0.16,
    0.85,
    1.45,
  )
  const mass = baseMass * (1 + 0.025 * ((p.stars ?? 1) - 1))
  const t =
    (i - (n - 1) / 2) * Math.min(64, (radius * 1.35) / Math.max(n - 1, 1))
  const x = RING_CENTER + t,
    y =
      RING_CENTER + (side === 0 ? 1 : -1) * (radius * 0.61 - Math.abs(t) * 0.25)
  const angle = -Math.PI / 2 + ((2 * i + side) * Math.PI) / 3
  const starTip = shape === 'star' && n === 3
  const bodyRadius = quant(13 + (3 * (baseMass - 0.85)) / 0.6)
  // Smaller authored stars inset heavy figures enough to clear the tip edges.
  const tipFraction = Math.min(.74, 1 - (bodyRadius + 2) / (radius * .58))
  return {
    ...p,
    id: `${side}:${i}`,
    side,
    name: f.name,
    types: f.types.map((t) => t.toLowerCase()),
    mass: quant(mass),
    radius: bodyRadius,
    x: p.spawn?.x ?? (starTip ? 180 + Math.cos(angle) * radius * tipFraction : x),
    y: p.spawn?.y ?? (starTip ? 180 + Math.sin(angle) * radius * tipFraction : y),
    vx: 0,
    vy: 0,
    out: false,
  }
}
export function validateRingSettings(s: RingBattleSettings): boolean {
  try {
    if (
      !s ||
      !Array.isArray(s.player) ||
      !Array.isArray(s.opponent) ||
      s.player.length < 1 ||
      s.player.length > 4 ||
      (s.rosterSelection !== undefined &&
        (!Number.isInteger(s.rosterSelection.count) ||
          s.rosterSelection.count !== s.player.length ||
          typeof s.rosterSelection.consume !== 'boolean' ||
          (s.rosterSelection.figures === true && s.rosterSelection.consume))) ||
      s.opponent.length < 1 ||
      s.opponent.length > 4 ||
      !Number.isFinite(s.arenaRadius) ||
      s.arenaRadius < 100 ||
      s.arenaRadius > 152 ||
      !Number.isFinite(s.friction) ||
      s.friction < 100 ||
      s.friction > 250 ||
      !Number.isFinite(s.launchSpeed) ||
      s.launchSpeed < 180 ||
      s.launchSpeed > 300 ||
      !Number.isFinite(s.typeInfluence) ||
      s.typeInfluence < 0 ||
      s.typeInfluence > 0.5 ||
      ![1, 2, 3].includes(s.cpuDifficulty) ||
      !Number.isInteger(s.maxTurns) ||
      s.maxTurns < 5 ||
      s.maxTurns > 40 ||
      !Number.isInteger(s.shrinkAfter) ||
      s.shrinkAfter < 1 ||
      s.shrinkAfter >= s.maxTurns ||
      !Number.isFinite(s.shrinkPerTurn) ||
      s.shrinkPerTurn < 0 ||
      s.shrinkPerTurn > 15 ||
      !Number.isFinite(s.minimumRadius) ||
      s.minimumRadius < 45 ||
      s.minimumRadius > s.arenaRadius ||
      !['stone', 'grass', 'wood'].includes(s.surface) ||
      (s.arenaShape !== undefined &&
        !['circle', 'square', 'star'].includes(s.arenaShape)) ||
      (s.arenaShape === 'star' &&
        (s.player.length !== 3 || s.opponent.length !== 3)) ||
      [...s.player, ...s.opponent].some(
        (p) =>
          p.stars !== undefined &&
          (!Number.isInteger(p.stars) || p.stars < 1 || p.stars > 5),
      )
    )
      return false
    const bodies = [
      ...s.player.map((p, i) =>
        spawn(p, i, s.player.length, 0, s.arenaRadius, s.arenaShape),
      ),
      ...s.opponent.map((p, i) =>
        spawn(p, i, s.opponent.length, 1, s.arenaRadius, s.arenaShape),
      ),
    ]
    return bodies.every(
      (b, i) =>
        Number.isFinite(b.x) &&
        Number.isFinite(b.y) &&
        spawnClearance(s.arenaShape, b, s.arenaRadius) &&
        bodies
          .slice(i + 1)
          .every(
            (c) => Math.hypot(b.x - c.x, b.y - c.y) >= b.radius + c.radius + 2,
          ),
    )
  } catch {
    return false
  }
}
export function createRingRound(
  rules: RingBattleSettings,
  seed: number,
): RingRound {
  if (!validateRingSettings(rules)) throw new Error('Invalid ring rules')
  return {
    kind: 'ring-battle',
    version: 1,
    seed: seed >>> 0,
    rules: structuredClone(rules),
    initial: [
      ...rules.player.map((p, i) =>
        spawn(
          p,
          i,
          rules.player.length,
          0,
          rules.arenaRadius,
          rules.arenaShape,
        ),
      ),
      ...rules.opponent.map((p, i) =>
        spawn(
          p,
          i,
          rules.opponent.length,
          1,
          rules.arenaRadius,
          rules.arenaShape,
        ),
      ),
    ],
  }
}
export function createRingState(r: RingRound): RingState {
  return {
    bodies: structuredClone(r.initial),
    turn: 1,
    radius: r.rules.arenaRadius,
    status: 'playing',
    ticks: 0,
  }
}
export function ringTypeMultiplier(
  type: string,
  defender: string[],
  influence: number,
) {
  const chart = getDualTypeEffectiveness(type, defender)
  // Even immunities retain physical momentum. 4×/¼× are deliberately softened.
  return 1 + influence * clamp(chart === 0 ? -1 : Math.log2(chart), -1, 1)
}
export function validRingShot(s: RingState, shot: RingShot, side: 0 | 1) {
  return (
    !!shot &&
    typeof shot === 'object' &&
    Number.isInteger(shot.angle) &&
    shot.angle >= 0 &&
    shot.angle < 360 &&
    Number.isInteger(shot.power) &&
    shot.power >= 10 &&
    shot.power <= 100 &&
    s.bodies.some(
      (b) =>
        b.id === shot.id &&
        !b.out &&
        b.side === side &&
        b.types.includes(shot.type),
    )
  )
}
export function shotFromDrag(
  id: string,
  type: string,
  dx: number,
  dy: number,
): RingShot {
  return {
    id,
    type,
    angle: (Math.round((Math.atan2(-dy, -dx) * 180) / Math.PI) + 360) % 360,
    power: clamp(Math.round((Math.hypot(dx, dy) / 72) * 100), 10, 100),
  }
}
export function shotVelocity(
  r: RingBattleSettings,
  b: RingBody,
  shot: RingShot,
) {
  const speed = (r.launchSpeed * shot.power) / 100 / Math.sqrt(b.mass)
  return {
    vx: Math.cos((shot.angle * Math.PI) / 180) * speed,
    vy: Math.sin((shot.angle * Math.PI) / 180) * speed,
  }
}
export function aimDistance(
  r: RingBattleSettings,
  b: RingBody,
  shot: RingShot,
) {
  const v = shotVelocity(r, b, shot)
  return (v.vx * v.vx + v.vy * v.vy) / (2 * r.friction)
}
function outcome(s: RingState, r: RingBattleSettings, limit: boolean) {
  const a = s.bodies.filter((b) => !b.out && b.side === 0).length,
    b = s.bodies.filter((b) => !b.out && b.side === 1).length
  if (!a && !b) return 'draw'
  if (!b) return 'won'
  if (!a) return 'lost'
  if (limit) return a > b ? 'won' : a < b ? 'lost' : 'draw'
  return 'playing'
}
/** Both launches are installed before the first shared fixed-tick simulation. */
export function simulateRingTurn(
  round: RingRound,
  state: RingState,
  player: RingShot | null,
  cpu: RingShot | null,
  frames = false,
) {
  const r = round.rules,
    s: RingState = { ...state, bodies: state.bodies.map((b) => ({ ...b })) }
  const shots = new Map(
    [player, cpu]
      .filter((x): x is RingShot => x !== null)
      .map((x) => [x.id, x]),
  )
  const active = s.bodies.filter((b) => !b.out)
  // Each body has a single direct launch. Repeated contacts cannot farm elemental energy.
  const used = new Set<string>()
  const animation: RingFrame[] = []
  for (const b of active) {
    b.vx = 0
    b.vy = 0
    const shot = shots.get(b.id)
    if (shot) Object.assign(b, shotVelocity(r, b, shot))
  }
  let tick = 0
  const record = (impacts: RingImpact[]) => {
    if (frames)
      animation.push({ tick, bodies: s.bodies.map((b) => ({ ...b })), impacts })
  }
  const markOut = (impacts: RingImpact[]) => {
    for (const b of active)
      if (!b.out && ringArenaRatio(r.arenaShape, b.x, b.y, s.radius) > 1) {
        b.out = true
        b.vx = 0
        b.vy = 0
        impacts.push({
          x: b.x,
          y: b.y,
          effectiveness: 1,
          ringOut: true,
          bodyId: b.id,
        })
      }
  }
  record([])
  for (tick = 1; tick <= MAX_TICKS; tick++) {
    const impacts: RingImpact[] = []
    for (const b of active)
      if (!b.out) {
        b.x = quant(b.x + b.vx / RING_HZ)
        b.y = quant(b.y + b.vy / RING_HZ)
        const speed = Math.hypot(b.vx, b.vy),
          scale = speed > 0 ? Math.max(0, 1 - r.friction / RING_HZ / speed) : 0
        b.vx = quant(b.vx * scale)
        b.vy = quant(b.vy * scale)
      }
    // Resolve in stable order with two passes, using only pre-contact velocities for each impulse.
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < active.length; i++)
        for (let j = i + 1; j < active.length; j++) {
          const a = active[i]!,
            b = active[j]!
          if (a.out || b.out) continue
          const dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy),
            min = a.radius + b.radius
          if (d >= min) continue
          const nx = d > 0.0001 ? dx / d : 1,
            ny = d > 0.0001 ? dy / d : 0
          const ia = 1 / a.mass,
            ib = 1 / b.mass,
            correction = (min - d + 0.01) / (ia + ib)
          a.x = quant(a.x - nx * correction * ia)
          a.y = quant(a.y - ny * correction * ia)
          b.x = quant(b.x + nx * correction * ib)
          b.y = quant(b.y + ny * correction * ib)
          const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
          if (approach <= 0) continue
          const impulse = (1.83 * approach) / (ia + ib)
          const boost = (attacker: RingBody, defender: RingBody) => {
            const sh = shots.get(attacker.id),
              key = attacker.id + '>' + defender.id
            if (
              !sh ||
              attacker.side === defender.side ||
              used.has(key) ||
              (attacker === a ? 1 : -1) *
                (attacker.vx * nx + attacker.vy * ny) <
                8
            )
              return { mult: 1, type: undefined }
            used.add(key)
            return {
              mult:
                (1 + 0.025 * ((attacker.stars ?? 1) - 1)) *
                ringTypeMultiplier(sh.type, defender.types, r.typeInfluence),
              type: sh.type,
            }
          }
          const toA = boost(b, a),
            toB = boost(a, b)
          a.vx = quant(a.vx - impulse * ia * nx * toA.mult)
          a.vy = quant(a.vy - impulse * ia * ny * toA.mult)
          b.vx = quant(b.vx + impulse * ib * nx * toB.mult)
          b.vy = quant(b.vy + impulse * ib * ny * toB.mult)
          for (const body of [a, b]) {
            const speed = Math.hypot(body.vx, body.vy)
            if (speed > r.launchSpeed * 1.45) {
              body.vx = quant((body.vx / speed) * r.launchSpeed * 1.45)
              body.vy = quant((body.vy / speed) * r.launchSpeed * 1.45)
            }
          }
          if (approach > 12) {
            const effect =
              Math.abs(toA.mult - 1) > Math.abs(toB.mult - 1) ? toA : toB
            impacts.push({
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
              type: effect.type,
              effectiveness: effect.mult,
            })
          }
        }
    markOut(impacts)
    if (tick % 2 === 0 || impacts.length) record(impacts)
    if (active.every((b) => b.out || Math.hypot(b.vx, b.vy) < 1)) break
  }
  s.ticks += Math.min(tick, MAX_TICKS)
  for (const b of s.bodies) {
    b.vx = 0
    b.vy = 0
  }
  s.status = outcome(s, r, s.turn >= r.maxTurns)
  if (s.status === 'playing') {
    s.turn++
    s.radius = Math.max(
      r.minimumRadius,
      r.arenaRadius - Math.max(0, s.turn - r.shrinkAfter) * r.shrinkPerTurn,
    )
    const impacts: RingImpact[] = []
    markOut(impacts)
    s.status = outcome(s, r, false)
    record(impacts)
  } else record([])
  return { state: s, frames: animation }
}
function heuristic(state: RingState, shape?: RumbleArena) {
  return state.bodies.reduce((score, b) => {
    const sign = b.side === 1 ? 1 : -1
    return (
      score +
      sign *
        (b.out ? -100 : 20 - 20 * ringArenaRatio(shape, b.x, b.y, state.radius))
    )
  }, 0)
}
/** Depends solely on the previous settled board and seed. Never accepts the player's shot. */
export function chooseRingCpu(round: RingRound, s: RingState): RingShot {
  const rng = random(round.seed ^ Math.imul(s.turn, 0x9e3779b9)),
    difficulty = round.rules.cpuDifficulty
  const candidates: RingShot[] = []
  for (const a of s.bodies.filter((b) => b.side === 1 && !b.out)) {
    for (const b of s.bodies.filter((b) => b.side === 0 && !b.out)) {
      const angle =
        (Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) + 360) %
        360
      const type = a.types.reduce(
        (best, t) =>
          ringTypeMultiplier(t, b.types, round.rules.typeInfluence) >
          ringTypeMultiplier(best, b.types, round.rules.typeInfluence)
            ? t
            : best,
        a.types[0]!,
      )
      for (const power of [45, 63, 80, 100])
        candidates.push({ id: a.id, angle, power, type })
    }
    const center =
      (Math.round((Math.atan2(180 - a.y, 180 - a.x) * 180) / Math.PI) + 360) %
      360
    candidates.push({ id: a.id, angle: center, power: 42, type: a.types[0]! })
  }
  const ranked = candidates
    .map((shot) => ({
      shot,
      value:
        heuristic(
          simulateRingTurn(round, s, null, shot).state,
          round.rules.arenaShape,
        ) +
        rng() * (difficulty === 1 ? 32 : difficulty === 2 ? 12 : 3),
    }))
    .sort((a, b) => b.value - a.value)
  const selected = { ...ranked[0]!.shot }
  const spread = difficulty === 1 ? 17 : difficulty === 2 ? 8 : 3
  selected.angle =
    (selected.angle + Math.round((rng() * 2 - 1) * spread) + 360) % 360
  selected.power = clamp(
    selected.power + Math.round(((rng() * 2 - 1) * spread) / 2),
    10,
    100,
  )
  return selected
}
export function replayRing(
  round: RingRound,
  startTime: number,
  proof: unknown,
): RingState | null {
  if (
    round?.kind !== 'ring-battle' ||
    round.version !== 1 ||
    !proof ||
    typeof proof !== 'object'
  )
    return null
  const p = proof as RingProof
  if (
    p.kind !== 'ring-battle' ||
    p.version !== 1 ||
    p.startTime !== startTime ||
    !Array.isArray(p.shots) ||
    (p.abandoned !== undefined && p.abandoned !== true) ||
    p.shots.length > round.rules.maxTurns
  )
    return null
  let s = createRingState(round)
  for (const shot of p.shots) {
    if (s.status !== 'playing' || !validRingShot(s, shot, 0)) return null
    s = simulateRingTurn(round, s, shot, chooseRingCpu(round, s)).state
  }
  if (p.abandoned) {
    if (s.status !== 'playing') return null
    s.status = 'lost'
  }
  return s
}
export function getVerifiedRingResult(
  round: RingRound,
  startTime: number,
  now: number,
  proof: unknown,
  success: boolean,
) {
  const s = replayRing(round, startTime, proof)
  if (
    !s ||
    s.status === 'playing' ||
    (s.status === 'won') !== success ||
    now - startTime < (s.ticks * 1000) / RING_HZ - 500
  )
    return null
  return s
}
