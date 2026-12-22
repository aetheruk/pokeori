import type { FieldObservationPokemonPoolEntry } from '@/data/games/field-observation/types'
import type { FieldObservationPublicCollectibleDrop } from './field-observation'

export const INVESTIGATION_WIDTH = 360
export const INVESTIGATION_HEIGHT = 460
export const INVESTIGATION_EVENT_LIMIT = 1_900
export const INVESTIGATION_TIMING_GRACE_MS = 1_500
const INVESTIGATION_MAX_LINE_LENGTH = 740
const LOOP_CONTACT_TOLERANCE = 9

export type InvestigationSettings = {
  loops: number
  timeLimit: number
  lives: number
  targetSize: number
  movementSpeed: number
  hazards: number
}

type Specimen = { speciesId: number; formId: string; shiny?: boolean }
type Point = { x: number; y: number }
export type InvestigationEvent =
  | { type: 'down' | 'move'; t: number; x: number; y: number }
  | { type: 'up'; t: number }

export interface InvestigationRound {
  gameType: 'field-investigation'
  seed: number
  settings: InvestigationSettings
  specimens: Specimen[]
  collectibleDrops: FieldObservationPublicCollectibleDrop[]
  /** Absent for rounds started before the line limit was introduced. */
  maxLineLength?: number
  /** Older in-flight rounds keep the rules under which their strokes were drawn. */
  penalizeNonTargetLoops?: true
  /** Older in-flight rounds still reveal bubbles by elapsed time. */
  dropsOnLoops?: true
}

export function getInvestigationSettings(
  difficulty = 2,
  overrides?: Partial<InvestigationSettings>,
): InvestigationSettings {
  const range = (value: number | undefined, fallback: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(min, Math.min(max, Math.round(value)))
      : fallback
  return {
    loops: range(overrides?.loops, difficulty <= 1 ? 4 : difficulty >= 3 ? 8 : 5, 1, 15),
    timeLimit: range(overrides?.timeLimit, 20, 8, 45),
    lives: range(overrides?.lives, 3, 1, 5),
    targetSize: range(overrides?.targetSize, 94, 52, 112),
    movementSpeed: range(overrides?.movementSpeed, difficulty <= 1 ? 65 : difficulty >= 3 ? 120 : 100, 35, 160),
    hazards: range(overrides?.hazards, difficulty <= 1 ? 1 : 2, 0, 3),
  }
}

export function createInvestigationRound(
  target: Specimen,
  pool: readonly FieldObservationPokemonPoolEntry[],
  settings: InvestigationSettings,
  seed: number,
  collectibleDrops: FieldObservationPublicCollectibleDrop[] = [],
): InvestigationRound {
  const seen = new Set([target.speciesId])
  const options = []
  for (const { speciesId, formId, weight } of pool) {
    if (weight <= 0 || seen.has(speciesId)) continue
    seen.add(speciesId)
    options.push({ speciesId, formId: formId ?? String(speciesId) })
  }
  const offset = seed % Math.max(1, options.length)
  return {
    gameType: 'field-investigation',
    seed,
    settings,
    specimens: [target, ...options.slice(offset).concat(options.slice(0, offset)).slice(0, settings.hazards)],
    collectibleDrops: settings.loops > 1 ? collectibleDrops : [],
    maxLineLength: INVESTIGATION_MAX_LINE_LENGTH,
    penalizeNonTargetLoops: true,
    dropsOnLoops: true,
  }
}

export function getInvestigationDropStart(
  round: InvestigationRound,
  index: number,
  loopTimes: readonly number[],
): number | undefined {
  if (index < 0 || index >= round.collectibleDrops.length) return undefined
  if (!round.dropsOnLoops) return round.collectibleDrops[index].startMs
  const waves = Math.min(round.settings.loops - 1, round.collectibleDrops.length)
  if (waves <= 0) return undefined
  // Spread every rolled drop across non-final loops. Small hauls start on loop one.
  return loopTimes[Math.floor(index * waves / round.collectibleDrops.length)]
}

export function investigationBody(round: InvestigationRound, index: number, t: number) {
  const phase = (round.seed % 997) / 997 * Math.PI * 2
  const time = t * round.settings.movementSpeed / 100_000
  if (!index) {
    // Each pace cycle has a visible pause before the target picks up speed.
    const fullPace = (time + phase) / 2.8
    const pace = fullPace % 1
    const motion = fullPace - pace + Math.max(0, (pace - 0.24) / 0.76)
    const sweep = motion * 2.8
    return {
      x: 180 + 68 * Math.sin(sweep * 0.79),
      y: 235 + 68 * Math.cos(sweep * 0.61 + phase),
      size: round.settings.targetSize,
      radius: round.settings.targetSize * 0.24,
      windingUp: pace < 0.24,
    }
  }
  const shifted = time + phase + index * 2.2
  return {
    x: 180 + 110 * Math.sin(shifted * (index === 1 ? 1.09 : 0.6)),
    y: (index === 1 ? 163 : index === 2 ? 335 : 245) + 37 * Math.cos(shifted * 1.32),
    size: 62,
    radius: 15,
    windingUp: false,
  }
}

type InvestigationState = {
  time: number
  startedAt: number
  loops: number
  loopTimes: number[]
  lives: number
  path: Point[]
  lineLength: number
  lineTooLongAt: number
  brokenPath: Point[]
  hitAt: number
  hitBy: number
  won: boolean
}

export function createInvestigationState(round: InvestigationRound): InvestigationState {
  return { time: 0, startedAt: 0, loops: 0, loopTimes: [], lives: round.settings.lives, path: [], lineLength: 0, lineTooLongAt: -Infinity, brokenPath: [], hitAt: -Infinity, hitBy: -1, won: false }
}

function segmentProjection(p: Point, a: Point, dx: number, dy: number): number {
  const lengthSquared = dx * dx + dy * dy
  return lengthSquared
    ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared))
    : 0
}

function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const u = segmentProjection(p, a, dx, dy)
  return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u)
}

function hitTest(round: InvestigationRound, path: Point[], t: number) {
  return round.specimens.findIndex((_, index) => {
    const body = investigationBody(round, index, t)
    return path.some((p, i) => segmentDistance(body, path[i - 1] ?? p, p) <= body.radius + 2)
  })
}

function breakInvestigationLine(state: InvestigationState, by: number, t: number) {
  state.brokenPath = state.path
  state.path = []
  state.lineLength = 0
  state.hitAt = t
  state.hitBy = by
  state.lives--
}

export function advanceInvestigation(round: InvestigationRound, state: InvestigationState, t: number) {
  const limit = Math.min(t, round.settings.timeLimit * 1000)
  // Fixed simulation ticks mean a stationary finger can be hit too. Browser and
  // settlement replay check the same swept trail regardless of screen refresh rate.
  for (let tick = (Math.floor(state.time / 25) + 1) * 25; tick <= limit && state.path.length && state.lives && !state.won; tick += 25) {
    const hit = hitTest(round, state.path, tick)
    if (hit >= 0) breakInvestigationLine(state, hit, tick)
  }
  state.time = Math.max(state.time, limit)
}

function surroundsPoint(path: Point[], target: Point) {
  let winding = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i]
    const b = path[(i + 1) % path.length]
    const ax = a.x - target.x
    const ay = a.y - target.y
    const bx = b.x - target.x
    const by = b.y - target.y
    winding += Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
  }
  return Math.abs(winding) >= Math.PI * 1.9
}

function segmentCrossing(a: Point, b: Point, c: Point, d: Point): Point | undefined {
  const rx = b.x - a.x
  const ry = b.y - a.y
  const sx = d.x - c.x
  const sy = d.y - c.y
  const cross = rx * sy - ry * sx
  if (!cross) return undefined
  const dx = c.x - a.x
  const dy = c.y - a.y
  const t = (dx * sy - dy * sx) / cross
  const u = (dx * ry - dy * rx) / cross
  return t >= 0 && t <= 1 && u >= 0 && u <= 1
    ? { x: a.x + rx * t, y: a.y + ry * t }
    : undefined
}

function getEnclosedSpecimen(round: InvestigationRound, path: Point[], t: number) {
  const tip = path[path.length - 1]
  const previous = path[path.length - 2]
  const target = investigationBody(round, 0, t)
  // Only trace back through the part that actually forms the loop. The lead-in
  // can be anywhere, including outside the Pokémon's eventual outline.
  for (let i = path.length - 4; i >= 0; i--) {
    const a = path[i]
    const b = path[i + 1]
    const crossing = segmentCrossing(previous, tip, a, b)
    const dx = b.x - a.x
    const dy = b.y - a.y
    const u = segmentProjection(tip, a, dx, dy)
    const contact = crossing ?? { x: a.x + dx * u, y: a.y + dy * u }
    const end = crossing ?? tip
    if (!crossing && Math.hypot(tip.x - contact.x, tip.y - contact.y) > LOOP_CONTACT_TOLERANCE) continue
    const loop = [contact, ...path.slice(i + 1, -1), end]
    if (round.penalizeNonTargetLoops) {
      for (let index = 1; index < round.specimens.length; index++) {
        if (surroundsPoint(loop, investigationBody(round, index, t))) return index
      }
    }
    // The physical stroke already passed collision checks. Also check the
    // short closing seam when we forgive a small touch-input gap.
    if (segmentDistance(target, end, contact) <= target.radius + 2) continue
    if (surroundsPoint(loop, target)) return 0
  }
  return -1
}

export function applyInvestigationEvent(
  round: InvestigationRound,
  state: InvestigationState,
  event: InvestigationEvent,
) {
  advanceInvestigation(round, state, event.t)
  if (event.type === 'up') {
    state.path = []
    state.lineLength = 0
    state.brokenPath = []
    return
  }
  if (state.won || !state.lives || event.t >= round.settings.timeLimit * 1000) return
  const point = { x: event.x, y: event.y }
  if (event.type === 'down') {
    state.path = [point]
    state.lineLength = 0
    state.lineTooLongAt = -Infinity
    state.brokenPath = []
    state.startedAt = event.t
  } else if (!state.path.length) {
    return
  } else {
    const previous = state.path[state.path.length - 1]
    const segmentLength = Math.hypot(point.x - previous.x, point.y - previous.y)
    if (segmentLength < 3) return
    if (state.path.length >= 220 || state.lineLength + segmentLength > (round.maxLineLength ?? Infinity)) {
      state.path = []
      state.lineLength = 0
      state.lineTooLongAt = event.t
      return
    }
    state.lineLength += segmentLength
    state.path.push(point)
  }
  const hit = hitTest(round, state.path, event.t)
  if (hit >= 0) {
    breakInvestigationLine(state, hit, event.t)
    return
  }
  if (state.path.length >= 9 && event.t - state.startedAt >= 300) {
    const enclosed = getEnclosedSpecimen(round, state.path, event.t)
    if (enclosed > 0) {
      breakInvestigationLine(state, enclosed, event.t)
    } else if (enclosed === 0) {
      state.loops++
      state.loopTimes.push(event.t)
      state.won = state.loops >= round.settings.loops
      state.path = state.won ? [] : [point]
      state.lineLength = 0
      state.startedAt = event.t
    }
  }
}

export function verifyInvestigationProof(round: InvestigationRound, proof: unknown, elapsedMs: number) {
  if (!Array.isArray(proof) || proof.length > INVESTIGATION_EVENT_LIMIT) return null
  const state = createInvestigationState(round)
  let pressed = false
  let t = -1
  for (const event of proof) {
    if (state.won || !event || !Number.isSafeInteger(event.t) || event.t < t ||
      event.t < 0 || event.t > Math.min(round.settings.timeLimit * 1000, elapsedMs + 250)) return null
    t = event.t
    if (event.type === 'up') {
      if (!pressed) return null
      pressed = false
    } else if (event.type === 'down' || event.type === 'move') {
      if ((event.type === 'down') === pressed ||
        !Number.isInteger(event.x) || !Number.isInteger(event.y) ||
        event.x < 0 || event.x > INVESTIGATION_WIDTH || event.y < 0 || event.y > INVESTIGATION_HEIGHT) return null
      pressed = true
    } else return null
    applyInvestigationEvent(round, state, event)
  }
  return state
}
