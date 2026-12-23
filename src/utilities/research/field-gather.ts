import type { FieldObservationPokemonPoolEntry } from '@/data/games/field-observation/types'
import type { FieldObservationPublicCollectibleDrop } from './field-observation'

// Normalized board coordinates are shared by the renderer and the server replay.
export const GATHER_BOARD = 1000
export const GATHER_BASKET_WIDTH = 220
export const GATHER_BASKET_TOP = 820
export const GATHER_BASKET_HEIGHT = 80
export const GATHER_ITEM_WIDTH = 100
export const GATHER_ITEM_HEIGHT = 52
export const GATHER_POKEMON_WIDTH = 140
export const GATHER_POKEMON_HEIGHT = 68
export const GATHER_READY_MS = 30_000
export const GATHER_PLAY_MS = 15_000
export const GATHER_EVENT_LIMIT = 1600
const FALL_MS = 2800
const LANES = [140, 380, 620, 860]

export type GatherObject = {
  id: string
  x: number
  arrivalMs: number
} & (
  { kind: 'item'; drop: FieldObservationPublicCollectibleDrop } |
  { kind: 'pokemon'; formId: string }
)
export type GatherRound = {
  gameType: 'field-gather'
  objects: GatherObject[]
}
export type GatherEvent =
  | { type: 'down' | 'move'; t: number; x: number }
  | { type: 'up'; t: number }
export type GatherState = {
  time: number
  heldAt: number | null
  x: number
  offset: number
  collected: string[]
  ended: 'released' | 'collision' | 'time' | 'not-started' | null
}

export function createGatherRound(
  drops: readonly FieldObservationPublicCollectibleDrop[],
  pool: readonly FieldObservationPokemonPoolEntry[],
  random: () => number = Math.random,
): GatherRound {
  const formIds = [...new Set(pool.filter(({ weight }) => weight > 0).map(({ speciesId, formId }) => formId ?? String(speciesId)))]
  const entries: ({ kind: 'item'; drop: FieldObservationPublicCollectibleDrop } | { kind: 'pokemon'; formId: string })[] = []
  // Exactly the already-rolled bubble drops, interspersed with hazards. The
  // first arrival is always an item; no additional reward RNG or item cap.
  drops.forEach((drop, index) => {
    entries.push({ kind: 'item', drop })
    if (formIds.length && index % 2 === 0 && (index < drops.length - 1 || drops.length === 1)) {
      entries.push({ kind: 'pokemon', formId: formIds[Math.floor(random() * formIds.length)] })
    }
  })
  const positions = entries.map(() => LANES[Math.floor(random() * LANES.length)])
  // A hazard cannot sit in the same lane as either adjacent item. Dense
  // schedules stay dodgeable even when arrival windows briefly overlap.
  entries.forEach((entry, index) => {
    if (entry.kind !== 'pokemon') return
    const lanes = LANES.filter((lane) => lane !== positions[index - 1] && lane !== positions[index + 1])
    positions[index] = lanes[Math.floor(random() * lanes.length)]
  })
  return {
    gameType: 'field-gather',
    objects: entries.map((entry, index) => ({
      ...entry,
      id: entry.kind === 'item' ? entry.drop.id : `hazard:${index}`,
      x: positions[index],
      arrivalMs: Math.round(3000 + index * 10_700 / Math.max(1, entries.length - 1)),
    })),
  }
}

export function createGatherState(): GatherState {
  return { time: 0, heldAt: null, x: 500, offset: 0, collected: [], ended: null }
}

export function gatherObjectY(object: GatherObject, elapsed: number) {
  return GATHER_BASKET_TOP + (elapsed - object.arrivalMs) * (GATHER_BASKET_TOP + 60) / FALL_MS
}

const clampX = (x: number) => Math.max(GATHER_BASKET_WIDTH / 2, Math.min(GATHER_BOARD - GATHER_BASKET_WIDTH / 2, x))

function contactWindow(object: GatherObject) {
  const radius = (object.kind === 'pokemon' ? GATHER_POKEMON_HEIGHT : GATHER_ITEM_HEIGHT) / 2
  const speed = (GATHER_BASKET_TOP + 60) / FALL_MS
  return {
    start: Math.ceil(object.arrivalMs - radius / speed),
    end: Math.floor(object.arrivalMs + ((object.kind === 'pokemon' ? GATHER_BASKET_HEIGHT : 0) + radius) / speed),
    // Items must enter the open mouth; a Pokémon touching the outside also ends the run.
    radiusX: object.kind === 'pokemon' ? GATHER_BASKET_WIDTH / 2 + GATHER_POKEMON_WIDTH / 2 : GATHER_BASKET_WIDTH * 0.4,
  }
}

function contact(
  round: GatherRound,
  state: GatherState,
  from: number,
  to: number,
  minX: number,
  maxX: number,
) {
  if (state.heldAt === null || state.ended) return
  const start = from - state.heldAt
  const end = to - state.heldAt
  const hits = round.objects.flatMap((object) => {
    if (object.kind === 'item' && state.collected.includes(object.id)) return []
    const window = contactWindow(object)
    if (window.start > end || window.end < start ||
        object.x < minX - window.radiusX || object.x > maxX + window.radiusX) return []
    return [{ object, t: Math.max(start, window.start) }]
  }).sort((a, b) => a.t - b.t || Number(b.object.kind === 'pokemon') - Number(a.object.kind === 'pokemon'))
  for (const { object, t } of hits) {
    if (object.kind === 'pokemon') {
      state.ended = 'collision'
      state.time = state.heldAt + t
      return
    }
    state.collected.push(object.id)
  }
}

export function advanceGather(round: GatherRound, state: GatherState, now: number) {
  if (state.ended) return
  const deadline = state.heldAt === null ? GATHER_READY_MS : state.heldAt + GATHER_PLAY_MS
  const t = Math.min(deadline, Math.max(state.time, now))
  contact(round, state, state.time, t, state.x, state.x)
  if (state.ended) return
  state.time = t
  if (t >= deadline) state.ended = state.heldAt === null ? 'not-started' : 'time'
}

/** One press, horizontal moves and one release. A terminal state never accepts more rewards. */
export function applyGatherEvent(round: GatherRound, state: GatherState, event: GatherEvent) {
  if (state.ended || event.t < state.time) return false
  if (event.type === 'down') {
    if (state.heldAt !== null || Math.abs(event.x - state.x) > GATHER_BASKET_WIDTH / 2) return false
  } else if (state.heldAt === null) return false
  advanceGather(round, state, event.t)
  if (state.ended) return true
  if (event.type === 'down') {
    state.heldAt = event.t
    state.offset = state.x - event.x
  } else if (event.type === 'up') {
    state.ended = 'released'
  } else {
    const nextX = clampX(event.x + state.offset)
    // Check the full swipe at the current time, not just its destination.
    contact(round, state, event.t, event.t, Math.min(state.x, nextX), Math.max(state.x, nextX))
    state.x = nextX
  }
  return true
}

export function verifyGatherProof(round: GatherRound, events: unknown, elapsedMs: number): GatherState | null {
  if (!Array.isArray(events) || events.length > GATHER_EVENT_LIMIT || !Number.isFinite(elapsedMs) || elapsedMs < 0) return null
  const state = createGatherState()
  for (const value of events) {
    if (!value || typeof value !== 'object') return null
    const { type, t, x } = value as Partial<{ type: string; t: number; x: number }>
    if (type !== 'down' && type !== 'move' && type !== 'up') return null
    if (!Number.isSafeInteger(t) || t! < 0 || t! > elapsedMs + 250 || t! > GATHER_READY_MS + GATHER_PLAY_MS) return null
    if (type !== 'up' && (!Number.isSafeInteger(x) || x! < 0 || x! > GATHER_BOARD)) return null
    if (!applyGatherEvent(round, state, value as GatherEvent)) return null
  }
  advanceGather(round, state, elapsedMs)
  return state.ended ? state : null
}

/** The only reward authority for Gather: replay input against the session's
 * public schedule and original server-only reward IDs, never submitted claims.
 */
export function verifyGatherSettlement({
  round, proof, startTime, now, rewardIds, previous, submittedClaims,
}: {
  round: GatherRound
  proof: unknown
  startTime: number
  now: number
  rewardIds: readonly string[]
  previous?: readonly string[]
  submittedClaims?: unknown
}): { collected: string[]; won: boolean } | null {
  if (!proof || typeof proof !== 'object') return null
  const { startedAt, events } = proof as { startedAt?: unknown; events?: unknown }
  if (startedAt !== startTime ||
      (submittedClaims !== undefined && (!Array.isArray(submittedClaims) || submittedClaims.length !== 0))) return null
  const replay = verifyGatherProof(round, events, now - startTime)
  const available = new Set(rewardIds)
  if (!replay || replay.collected.some((id) => !available.has(id))) return null
  if (previous !== undefined && (previous.length !== replay.collected.length ||
    previous.some((id) => !replay.collected.includes(id)))) return null
  return { collected: replay.collected, won: replay.collected.length > 0 }
}
