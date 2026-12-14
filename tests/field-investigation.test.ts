import { describe, expect, test } from 'bun:test'
import {
  advanceInvestigation,
  applyInvestigationEvent,
  createInvestigationRound,
  createInvestigationState,
  getInvestigationDropStart,
  getInvestigationSettings,
  investigationBody,
  INVESTIGATION_EVENT_LIMIT,
  type InvestigationEvent,
  type InvestigationRound,
  verifyInvestigationProof,
} from '../src/utilities/research/field-investigation'

const target = { speciesId: 75, formId: '75' }
function round(overrides = {}, seed = 0) {
  return createInvestigationRound(target, [], getInvestigationSettings(2, { hazards: 0, ...overrides }), seed)
}

function circle(r: InvestigationRound, start: number, duration: number, radius = 56, offsetX = 0, direction = 1): InvestigationEvent[] {
  const center = investigationBody(r, 0, start + duration / 2)
  return Array.from({ length: 21 }, (_, index) => ({
    type: index === 0 ? 'down' : 'move',
    x: Math.round(center.x + offsetX + radius * Math.cos(direction * index * Math.PI / 10)),
    y: Math.round(center.y + radius * Math.sin(direction * index * Math.PI / 10)),
    t: Math.round(start + index * duration / 20),
  }))
}

function sideClosure(r: InvestigationRound, endY: number, offsetY = 0): InvestigationEvent[] {
  const { x, y } = investigationBody(r, 0, 0)
  return [
    [105, 0], [58, 0], [46, 36], [10, 56], [-30, 48],
    [-55, 15], [-50, -28], [-15, -55], [25, -53],
    [58, -26], [66, endY],
  ].map(([dx, dy], index) => ({
    type: index === 0 ? 'down' : 'move',
    t: index * 42,
    x: Math.round(x + dx),
    y: Math.round(y + dy + offsetY),
  }))
}

function ellipse(x: number, y: number, radiusX: number, radiusY: number): InvestigationEvent[] {
  return Array.from({ length: 21 }, (_, index) => ({
    type: index === 0 ? 'down' : 'move',
    x: Math.round(x + radiusX * Math.cos(index * Math.PI / 10)),
    y: Math.round(y + radiusY * Math.sin(index * Math.PI / 10)),
    t: index * 24,
  }))
}

function hazardRound(lives = 3) {
  return createInvestigationRound(target, [{ speciesId: 41, weight: 1 }],
    getInvestigationSettings(2, { loops: 1, lives, movementSpeed: 35 }), 0)
}

describe('360 Investigation loop and session rules', () => {
  test('bubbles unlock off replayed banked loops, not the clock or the final loop', () => {
    const drops = Array.from({ length: 6 }, (_, index) => ({
      id: String(index), kind: 'item' as const, itemId: 'escape-rope', label: 'Escape Rope',
      x: 14, y: 20, startMs: 5_000, durationMs: 2_000,
    }))
    const r = createInvestigationRound(target, [], getInvestigationSettings(2, { hazards: 0 }), 0, drops)
    expect(getInvestigationDropStart(r, 0, [])).toBeUndefined()
    expect(getInvestigationDropStart(r, 0, verifyInvestigationProof(r, [], 9_000)!.loopTimes)).toBeUndefined()

    const replay = verifyInvestigationProof(r, circle(r, 0, 480), 480)!
    expect(replay.loops).toBe(1)
    expect(getInvestigationDropStart(r, 0, replay.loopTimes)).toBe(replay.loopTimes[0])
    expect(getInvestigationDropStart(r, 2, replay.loopTimes)).toBeUndefined()
    expect(drops.map((_, i) => getInvestigationDropStart(r, i, [480, 990, 1_700, 2_200, 2_800])))
      .toEqual([480, 480, 990, 1_700, 1_700, 2_200])
    expect(getInvestigationDropStart({ ...r, dropsOnLoops: undefined }, 0, [])).toBe(5_000)
    expect(createInvestigationRound(target, [], { ...r.settings, loops: 1 }, 0, drops).collectibleDrops).toEqual([])
  })

  test('standard defaults and lower-difficulty override', () => {
    expect(getInvestigationSettings()).toEqual({
      loops: 5, lives: 3, timeLimit: 20, targetSize: 94, movementSpeed: 100, hazards: 2,
    })
    expect(getInvestigationSettings(1).loops).toBe(4)
    expect(getInvestigationSettings(3).loops).toBe(8)
    expect(getInvestigationSettings(2, { loops: 6 }).loops).toBe(6)
    expect(getInvestigationSettings(2, { loops: 200, hazards: -1 }).hazards).toBe(0)
    expect(getInvestigationSettings(2, { loops: 200 }).loops).toBe(15)
  })

  test('local hazards exclude the subject, duplicates and unavailable appearances', () => {
    const r = createInvestigationRound({ ...target, shiny: true }, [
      { speciesId: 75, weight: 10 },
      { speciesId: 41, formId: '41', weight: 1 },
      { speciesId: 41, formId: 'other', weight: 2 },
      { speciesId: 74, weight: 0 },
    ], getInvestigationSettings(), 42)
    expect(r.specimens).toEqual([{ ...target, shiny: true }, { speciesId: 41, formId: '41' }])
  })

  test('lifting clears the stroke immediately and never spends a heart or banked loop', () => {
    const r = round()
    const state = createInvestigationState(r)
    for (const event of circle(r, 0, 480)) applyInvestigationEvent(r, state, event)
    expect(state.loops).toBe(1)
    expect(state.path.length).toBeGreaterThan(0)
    applyInvestigationEvent(r, state, { type: 'up', t: 481 })
    expect(state.path).toEqual([])
    expect(state.lives).toBe(3)
    expect(state.loops).toBe(1)
  })

  test('release on an unfinished line grants nothing; reverse loops count', () => {
    const r = round({ loops: 1 })
    const unfinished = [...circle(r, 0, 500).slice(0, 8), { type: 'up', t: 205 }]
    expect(verifyInvestigationProof(r, unfinished, 400)?.loops).toBe(0)
    expect(verifyInvestigationProof(r, circle(r, 0, 480, 72, 0, -1), 500)?.won).toBe(true)
  })

  test('a closed loop away from the subject does not count', () => {
    const r = round({ loops: 1 })
    expect(verifyInvestigationProof(r, circle(r, 0, 480, 28, -84), 500))
      .toMatchObject({ lives: 3, loops: 0, won: false })
  })

  test('enclosing only a non-target costs one heart at closure without touching the line', () => {
    const r = hazardRound()
    const hazard = investigationBody(r, 1, 240)
    const trace = ellipse(hazard.x, hazard.y, 48, 42)
    expect(verifyInvestigationProof(r, trace.slice(0, -2), 500)).toMatchObject({ lives: 3, loops: 0 })
    expect(verifyInvestigationProof(r, trace, 500)).toMatchObject({ lives: 2, loops: 0, hitBy: 1, won: false })
    expect(verifyInvestigationProof({ ...r, penalizeNonTargetLoops: undefined }, trace, 500))
      .toMatchObject({ lives: 3, loops: 0, won: false })
  })

  test('including the target does not save a loop that also encloses a hazard', () => {
    const r = hazardRound(1)
    const trace = [
      [282, 96], [282, 155], [282, 214], [282, 273], [282, 332],
      [238, 332], [195, 332], [151, 332], [151, 273], [151, 214],
      [151, 155], [151, 96], [195, 96], [238, 96], [282, 96],
    ].map(([x, y], i): InvestigationEvent => ({
      type: i === 0 ? 'down' : 'move', x, y, t: i * 34,
    }))
    expect(verifyInvestigationProof({ ...r, penalizeNonTargetLoops: undefined }, trace, 500))
      .toMatchObject({ lives: 1, loops: 1, won: true })
    expect(verifyInvestigationProof(r, trace, 500))
      .toMatchObject({ lives: 0, loops: 0, hitBy: 1, won: false })
    expect(verifyInvestigationProof(r, circle(r, 0, 480), 500))
      .toMatchObject({ lives: 1, loops: 1, won: true })
  })

  test('a sampled segment crossing the middle of the lead-in banks the enclosing loop', () => {
    const r = round({ loops: 1 })
    const trace = sideClosure(r, 12)
    expect(verifyInvestigationProof(r, trace.slice(0, -1), 500)?.loops).toBe(0)
    expect(verifyInvestigationProof(r, trace, 500)?.won).toBe(true)
  })

  test('near contact with an earlier segment counts only when it closes around the subject', () => {
    const r = round({ loops: 1 })
    expect(verifyInvestigationProof(r, sideClosure(r, -6), 500)?.won).toBe(true)
    expect(verifyInvestigationProof(r, sideClosure(r, -12), 500)?.won).toBe(false)
    expect(verifyInvestigationProof(r, sideClosure(r, 12, -105), 500)?.won).toBe(false)
  })

  test('a generous circle counts but a screen-wide stroke clears without losing progress or hearts', () => {
    const r = round({ loops: 2 })
    const frame = [
      [20, 20], [130, 20], [240, 20], [340, 20], [340, 160],
      [340, 300], [340, 440], [230, 440], [120, 440], [20, 440],
      [20, 300], [20, 160], [20, 20],
    ].map(([x, y], i): InvestigationEvent => ({
      type: i === 0 ? 'down' : 'move', t: 550 + i * 45, x, y,
    }))
    const trace = [...circle(r, 0, 480, 95), { type: 'up' as const, t: 500 }, ...frame]
    const state = verifyInvestigationProof(r, trace, 1100)
    expect(state).toMatchObject({ loops: 1, lives: 3, path: [], won: false })
    expect(state?.lineTooLongAt).toBeGreaterThan(550)
    const resumed = verifyInvestigationProof(
      r, [...trace, { type: 'up', t: 1150 }, ...circle(r, 1200, 480)], 1700,
    )
    expect(resumed).toMatchObject({ loops: 2, lives: 3, won: true })
    expect(verifyInvestigationProof({ ...r, maxLineLength: undefined }, trace, 1100)?.won).toBe(true)
  })

  test('the target can break a stroke and charges only one life before release', () => {
    const r = round()
    const state = createInvestigationState(r)
    const body = investigationBody(r, 0, 0)
    applyInvestigationEvent(r, state, { type: 'down', t: 0, x: body.x, y: body.y })
    expect(state.lives).toBe(2)
    expect(state.hitBy).toBe(0)
    applyInvestigationEvent(r, state, { type: 'move', t: 10, x: body.x, y: body.y })
    expect(state.lives).toBe(2)
    applyInvestigationEvent(r, state, { type: 'up', t: 11 })
    expect(state.brokenPath).toEqual([])
  })

  test('a moving hazard can break a paused stroke exactly as it does in replay', () => {
    const r = createInvestigationRound(target, [{ speciesId: 41, weight: 1 }], getInvestigationSettings(), 0)
    const body = investigationBody(r, 1, 540)
    const down = { type: 'down' as const, t: 0, x: Math.round(body.x), y: Math.round(body.y) }
    const state = createInvestigationState(r)
    applyInvestigationEvent(r, state, down)
    expect(state.lives).toBe(3)
    advanceInvestigation(r, state, 540)
    expect(state.hitBy).toBe(1)
    expect(state.lives).toBe(2)
    expect(verifyInvestigationProof(r, [down, { type: 'up', t: 540 }], 540)?.lives).toBe(2)
  })

  test('rejects fabricated scores, input out of order, future data, and over-budget traces', () => {
    const r = round({ loops: 1 })
    const closed = circle(r, 0, 480)
    expect(verifyInvestigationProof(r, { won: true, loops: 7 }, 500)).toBeNull()
    expect(verifyInvestigationProof(r, closed, 50)).toBeNull()
    expect(verifyInvestigationProof(r, [...closed].reverse(), 500)).toBeNull()
    expect(verifyInvestigationProof(r, Array(INVESTIGATION_EVENT_LIMIT + 1).fill(closed[0]), 500)).toBeNull()
    expect(verifyInvestigationProof(r, circle(r, 19_900, 480), 21_000)).toBeNull()
    expect(verifyInvestigationProof(r, closed.slice(0, 5), 500)?.won).toBe(false)
  })
})
