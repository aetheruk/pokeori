import { describe, expect, test } from 'bun:test'
import { pinballGames, viridianPinball } from '@/data/games/pinball'
import { validateGameItem } from '@/data/games/schemas'
import {
  createPinballRound,
  createPinballState,
  flipperTip,
  getVerifiedPinballResult,
  getPinballBubbleRewards,
  PINBALL_HZ,
  PINBALL_RADIUS,
  replayPinball,
  stepPinball,
  type PinballBall,
  type PinballInput,
  type PinballState,
} from '@/utilities/research/pinball'

const round = () => createPinballRound(viridianPinball, 180, 42)
function fly(state: PinballState, x: number, y: number, vx: number, vy: number): PinballBall {
  const b: PinballBall = {
    id: state.nextId++,
    x,
    y,
    vx,
    vy,
    mode: 'free',
    travel: 0,
    speed: 0,
    cooldown: 0,
    launchPower: 0,
    stall: 0,
  }
  state.balls = [b]
  return b
}
function advance(r: ReturnType<typeof round>, s: PinballState, n: number, mask = 0) {
  for (let i = 0; i < n; i++) stepPinball(r, s, mask)
}
describe('Pinball table and collision engine', () => {
  test('authorable rewardless test encounter and bounded geometry', () => {
    expect(validateGameItem(pinballGames[0]).success).toBe(true)
    const invalid = structuredClone(pinballGames[0]!)
    invalid.settings.pinball.rails[0]!.a.x = -1
    expect(validateGameItem(invalid).success).toBe(false)
    const duplicate = structuredClone(pinballGames[0]!)
    duplicate.settings.pinball.targets[1]!.id = duplicate.settings.pinball.targets[0]!.id
    expect(validateGameItem(duplicate).success).toBe(false)
    const badPokemon = structuredClone(pinballGames[0]!)
    badPokemon.settings.pinball.capturePool = ['not-a-pokemon']
    expect(validateGameItem(badPokemon).success).toBe(false)
    expect(pinballGames[0]!.rewards).toEqual([])
  })
  test('charge is bounded and release sends ball through the shooter lane into the real board', () => {
    const r = round(),
      s = createPinballState(r)
    advance(r, s, 500, 4)
    expect(s.charge).toBe(PINBALL_HZ)
    expect(s.balls[0]!.mode).toBe('ready')
    stepPinball(r, s, 0)
    expect(s.balls[0]!.mode).toBe('shooter')
    expect(s.balls[0]!.launchPower).toBe(1)
    advance(r, s, 100)
    expect(s.balls[0]!.mode).toBe('free')
    expect(s.score).toBeGreaterThan(0)
  })
  test('flipper upstroke transfers speed, held flipper does not create a repeated powered hit', () => {
    const r = round(),
      s = createPinballState(r),
      f = r.rules.flippers.left
    const at = flipperTip(f, s.angles[0])
    const ball = fly(s, (f.x + at.x) / 2, (f.y + at.y) / 2 - 13, 0, 70)
    advance(r, s, 8, 1)
    expect(s.angles[0]).toBeLessThan(-0.5)
    expect(ball.vy).toBeLessThan(-180)
    const other = s.angles[1]
    advance(r, s, 10, 1)
    expect(s.angles[1]).toBe(other)
    advance(r, s, 15, 0)
    expect(s.angles[0]).toBeCloseTo(0.44, 3)
  })
  test('maximum-speed ball bounces instead of tunnelling through the wall', () => {
    const r = round(),
      s = createPinballState(r),
      b = fly(s, 26, 320, -1120, 0)
    advance(r, s, 6)
    expect(b.vx).toBeGreaterThan(0)
    expect(b.x).toBeGreaterThan(12 + 7)
  })
  test('bumper recoil, combo, target bank, ramp capture and evolution, multiball and jackpot', () => {
    const r = round(),
      s = createPinballState(r)
    const bumper = r.rules.bumpers[0]!
    const b = fly(s, bumper.x, bumper.y + bumper.radius + 8, 0, -500)
    advance(r, s, 2)
    expect(b.vy).toBeGreaterThan(300)
    expect(s.hits).toBe(1)
    expect(s.score).toBeGreaterThanOrEqual(bumper.points)
    const shootBank = () => {
      for (const t of r.rules.targets) {
        fly(s, t.x, t.y + t.radius + 8, 0, -500)
        advance(r, s, 2)
      }
    }
    const shootRamp = (index = 0) => {
      const p = r.rules.ramps[index]!.path[0]!
      const b = fly(s, p.x, p.y + 5, 0, -500)
      advance(r, s, 2)
      expect(b.mode).toBe('ramp')
      for (let i = 0; i < 400 && b.mode === 'ramp'; i++) stepPinball(r, s, 0)
      expect(b.mode).toBe('free')
    }
    shootBank()
    expect(s.catchReady).toBe(true)
    const caught = s.encounter
    shootRamp()
    expect(s.captured).toEqual([caught])
    expect(s.lock).toBe(1)
    expect(s.catchReady).toBe(false)
    shootBank()
    shootRamp(1)
    expect(s.evolved.length).toBe(1)
    expect(s.multiball).toBe(true)
    expect(s.balls).toHaveLength(3)
    const score = s.score
    shootRamp()
    expect(s.jackpots).toBe(1)
    expect(s.score - score).toBeGreaterThanOrEqual(r.rules.jackpot)
  })
  test('single launch skill shot and ball save cannot be farmed indefinitely', () => {
    const r = round(),
      s = createPinballState(r)
    advance(r, s, 60, 4)
    stepPinball(r, s, 0)
    s.saveUntil = s.tick + 100
    fly(s, 163, 646, 0, 400)
    stepPinball(r, s, 0)
    expect(s.ballsLeft).toBe(3)
    expect(s.saveUsed).toBe(true)
    advance(r, s, 55)
    expect(s.balls[0]!.mode).toBe('ready')
    advance(r, s, 50, 4)
    stepPinball(r, s, 0)
    expect(s.saveUntil).toBe(0)
    expect(s.saveUsed).toBe(true)
    fly(s, 163, 646, 0, 400)
    stepPinball(r, s, 0)
    expect(s.ballsLeft).toBe(2)
    expect(s.saveUsed).toBe(false)
    const lane = r.rules.lanes[0]!
    s.skillLane = 0
    s.skillShot = true
    s.lanes = []
    fly(s, lane.x, lane.y, 0, 20)
    stepPinball(r, s, 0)
    expect(s.skillShot).toBe(false)
    s.lanes = []
    fly(s, lane.x, lane.y, 0, 20)
    stepPinball(r, s, 0)
    expect(s.pulses.filter((p) => p.id === 'skill-shot')).toHaveLength(1)
  })
  test('idle and adaptive flipper play both terminate; skilled inputs improve a real run', () => {
    const r = round()
    const play = (smart: boolean) => {
      const s = createPinballState(r)
      let charge = 0
      while (s.status === 'playing') {
        let mask = 0
        if (s.balls.some((b) => b.mode === 'ready')) {
          if (charge++ < 60) mask = 4
          else charge = 0
        } else charge = 0
        if (smart)
          for (const b of s.balls) {
            if (b.mode !== 'free' || b.vy < 0 || b.y < 510 || b.y > 575) continue
            const x = b.x + b.vx * Math.max(0, Math.min(0.14, (553 - b.y) / Math.max(70, b.vy)))
            if (x > 72 && x < 255) mask |= x < 163 ? 1 : 2
          }
        stepPinball(r, s, mask)
        expect(s.balls.length).toBeLessThanOrEqual(3)
        expect(s.balls.every((b) => Number.isFinite(b.x + b.y + b.vx + b.vy))).toBe(true)
      }
      return s
    }
    const idle = play(false),
      smart = play(true)
    expect(idle.tick).toBeLessThanOrEqual(180 * PINBALL_HZ)
    expect(smart.tick).toBeLessThanOrEqual(180 * PINBALL_HZ)
    expect(smart.score).toBeGreaterThan(idle.score)
  })
  test('replay reconstructs exact terminal result and refuses impossible time or client score', () => {
    const r = createPinballRound(viridianPinball, 12, 42),
      s = createPinballState(r),
      inputs: PinballInput[] = []
    let mask = 0
    while (s.status === 'playing') {
      const next = s.tick < 60 ? 4 : s.tick > 600 && s.tick < 640 ? 3 : 0
      if (next !== mask) {
        mask = next
        inputs.push({ tick: s.tick + 1, mask })
      }
      stepPinball(r, s, mask)
    }
    const proof = {
      kind: 'pinball',
      version: 1,
      startTime: 1000,
      tick: s.tick,
      inputs,
    }
    const now = 1000 + r.timeLimit * 1000
    expect(replayPinball(r, 1000, proof)).toEqual(s)
    expect(getVerifiedPinballResult(r, 1000, now, proof, s.status === 'won')?.score).toBe(s.score)
    expect(getVerifiedPinballResult(r, 1000, 1000, proof, s.status === 'won')).toBeNull()
    expect(
      getVerifiedPinballResult(r, 1000, now, { ...proof, tick: proof.tick + 1 }, true),
    ).toBeNull()
    expect(getVerifiedPinballResult(r, 1000, now, { ...proof, startTime: 2000 }, true)).toBeNull()
    expect(
      getVerifiedPinballResult(r, 1000, now, { ...proof, inputs: [{ tick: 1, mask: 8 }] }, true),
    ).toBeNull()
    expect(
      getVerifiedPinballResult(r, 1000, now, { ...proof, score: 99999999 }, s.status === 'won')
        ?.score,
    ).toBe(s.score)
    expect(getVerifiedPinballResult(r, 1000, now, { ...proof, inputs: [] }, true)).toBeNull()
  })
})

describe('Pinball reward bubbles', () => {
  const baseRule = {
    id: 'berry',
    score: 1000,
    dropRule: 'every' as const,
    dropChance: 100,
    timeLimit: 5,
    iconItemId: 'oran-berry',
    reward: { type: 'item' as const, targetId: 'oran-berry', quantity: 1 },
  }
  const bubbleRound = (overrides: Partial<typeof baseRule> | { dropRule: 'target' } = {}) =>
    createPinballRound(
      {
        ...viridianPinball,
        bubbles: {
          slots: viridianPinball.bubbles!.slots,
          rewards: [{ ...baseRule, ...overrides }],
        },
      },
      180,
      42,
    )
  const hit = (r: ReturnType<typeof round>, s: PinballState) => {
    const b = r.rules.bumpers[1]!
    fly(s, b.x, b.y + b.radius + 7 + 1, 0, -500)
    stepPinball(r, s)
  }
  test('crossing a score threshold spawns once, sudden jackpots roll every crossed multiple', () => {
    const r = bubbleRound(),
      s = createPinballState(r)
    s.score = 990
    s.multiplier = 5
    s.combo = 4
    s.comboUntil = 100
    hit(r, s)
    expect(s.score).toBe(4740)
    expect(s.bubbles.map((b) => b.id)).toEqual(['0-1', '0-2', '0-3', '0-4'])
    expect(new Set(s.bubbles.map((b) => b.slotIndex)).size).toBe(4)
    expect(s.bubbles.every((b) => b.until === s.tick + 5 * PINBALL_HZ)).toBe(true)
    // Remaining at the same score creates no additional bubbles.
    s.balls[0]!.mode = 'ready'
    stepPinball(r, s)
    expect(s.bubbles).toHaveLength(4)
  })
  test('target rolls once; missed, expired and zero-chance rewards are not granted', () => {
    const r = bubbleRound({ dropRule: 'target' }),
      s = createPinballState(r)
    s.score = 990
    hit(r, s)
    expect(s.bubbles).toHaveLength(1)
    s.balls[0]!.mode = 'ready'
    advance(r, s, 5 * PINBALL_HZ - 1)
    expect(s.bubbles).toHaveLength(1)
    advance(r, s, 1)
    expect(s.bubbles).toHaveLength(0)
    s.score = 1990
    hit(r, s)
    expect(s.bubbles).toHaveLength(0)
    expect(getPinballBubbleRewards(r, s)).toEqual([])
    const zero = bubbleRound({ dropChance: 0 }),
      z = createPinballState(zero)
    z.score = 990
    hit(zero, z)
    expect(z.bubbles).toEqual([])
  })
  test('only a live lower-playfield ball pops a bubble, once even with multiball', () => {
    const r = bubbleRound(),
      s = createPinballState(r)
    s.score = 990
    hit(r, s)
    const bubble = s.bubbles[0]!
    const a = fly(s, bubble.x, bubble.y, 0, 0)
    a.mode = 'ready'
    stepPinball(r, s)
    expect(s.bubbles).toHaveLength(1)
    a.mode = 'free'
    s.balls.push({ ...a, id: s.nextId++ })
    s.multiball = true
    stepPinball(r, s)
    expect(s.bubbles).toHaveLength(0)
    expect(getPinballBubbleRewards(r, s)).toEqual([
      { ...baseRule.reward, dropChance: 100, guaranteed: true },
    ])
    expect(s.pulses.some((p) => p.id === 'bubble-' + bubble.id)).toBe(true)
  })
  test('1 percent rolls are seeded and independent, no second chance at unchanged score', () => {
    let successes = 0
    for (let seed = 0; seed < 2000; seed++) {
      const r = { ...bubbleRound({ dropChance: 1 }), seed },
        s = createPinballState(r)
      s.score = 990
      hit(r, s)
      successes += s.bubbles.length
      s.balls[0]!.mode = 'ready'
      const before = s.bubbles.length
      advance(r, s, 10)
      expect(s.bubbles).toHaveLength(before)
    }
    expect(successes).toBeGreaterThan(5)
    expect(successes).toBeLessThan(40)
  })
  test('real control replay reconstructs collected items on loss and ignores forged collections', () => {
    const r = createPinballRound({ ...viridianPinball, targetScore: 100000000 }, 12, 2)
    const s = createPinballState(r),
      inputs: PinballInput[] = []
    let mask = 0
    while (s.status === 'playing') {
      const next = s.tick < 60 ? 4 : s.tick > 600 && s.tick < 640 ? 3 : 0
      if (next !== mask) {
        mask = next
        inputs.push({ tick: s.tick + 1, mask })
      }
      stepPinball(r, s, mask)
    }
    const proof = {
      kind: 'pinball',
      version: 1,
      startTime: 1000,
      tick: s.tick,
      inputs,
      bubbleCollections: { '0': 99999 },
    }
    const verified = getVerifiedPinballResult(r, 1000, 13000, proof, false)!
    expect(verified).not.toBeNull()
    expect(verified.bubblesCollected).toBeGreaterThan(0)
    expect(verified.bubbleRewards).toEqual(getPinballBubbleRewards(r, s))
    expect(verified.bubbleRewards.length).toBeLessThan(99999)
  })
  test('missing bubble config is supported and invalid chance, time and overlapping spawn locations fail', () => {
    const cfg = structuredClone(pinballGames[0]!)
    delete cfg.settings.pinball.bubbles
    expect(validateGameItem(cfg).success).toBe(true)
    cfg.settings.pinball.bubbles = structuredClone(viridianPinball.bubbles!)
    cfg.settings.pinball.bubbles.rewards[0]!.dropChance = 101
    expect(validateGameItem(cfg).success).toBe(false)
    cfg.settings.pinball.bubbles.rewards[0]!.dropChance = 100
    cfg.settings.pinball.bubbles.rewards[0]!.timeLimit = 0
    expect(validateGameItem(cfg).success).toBe(false)
    cfg.settings.pinball.bubbles.rewards[0]!.timeLimit = 5
    cfg.settings.pinball.bubbles.slots[0] = { x: 163, y: 128 }
    expect(validateGameItem(cfg).success).toBe(false)
  })
})

describe('Viridian Garden lower playfield regression', () => {
  test('the resting flipper opening is at least two ball diameters wide', () => {
    const r = round(),
      s = createPinballState(r)
    const { left, right } = r.rules.flippers
    const gap =
      flipperTip(right, s.angles[1]).x -
      flipperTip(left, s.angles[0]).x -
      left.radius -
      right.radius
    expect(gap).toBeGreaterThanOrEqual(PINBALL_RADIUS * 4)
  })

  test('both marked sling/return pockets clear naturally and three balls cannot wedge across the centre', () => {
    const r = round()
    for (const [x, y, vx, vy] of [
      [31, 470, 0, 0],
      [46, 505, 0, 0],
      [70, 505, 0, 0],
      [25, 453, 0, 150],
      [295, 470, 0, 0],
      [280, 490, 0, 0],
      [256, 505, 0, 0],
      [301, 453, 0, 150],
    ] as const) {
      const s = createPinballState(r)
      s.ballsLeft = 1
      const b = fly(s, x, y, vx, vy)
      let elapsed = 0
      while (
        s.balls.some((ball) => ball.id === b.id && ball.y >= 390) &&
        elapsed < 4 * PINBALL_HZ
      ) {
        stepPinball(r, s, 0)
        elapsed++
      }
      expect(elapsed).toBeLessThan(4 * PINBALL_HZ)
    }
    const s = createPinballState(r)
    const b = fly(s, 163, 548, 0, 0)
    s.balls.push({ ...b, id: s.nextId++, x: 148, y: 540 }, { ...b, id: s.nextId++, x: 178, y: 540 })
    s.multiball = true
    s.ballsLeft = 1
    advance(r, s, 2 * PINBALL_HZ)
    expect(s.status).not.toBe('playing')
    expect(s.ballsLeft).toBe(0)
  })

  test('thousands of valid lower-playfield releases cannot become permanent pockets', () => {
    const r = round(),
      cfg = r.rules
    const distance = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
      const dx = bx - ax,
        dy = by - ay,
        d = dx * dx + dy * dy
      const t = d ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / d)) : 0
      return Math.hypot(x - ax - t * dx, y - ay - t * dy)
    }
    const s0 = createPinballState(r)
    let trials = 0,
      ticks = 0,
      worst = 0
    for (let x = 25; x < 310; x += 7)
      for (let y = 425; y <= 590; y += 7) {
        if (
          cfg.rails.some(
            (rail) =>
              distance(x, y, rail.a.x, rail.a.y, rail.b.x, rail.b.y) <
              rail.radius + PINBALL_RADIUS + 0.5,
          )
        )
          continue
        if (
          [cfg.flippers.left, cfg.flippers.right].some((f, i) => {
            const tip = flipperTip(f, s0.angles[i]!)
            return distance(x, y, f.x, f.y, tip.x, tip.y) < f.radius + PINBALL_RADIUS + 0.5
          })
        )
          continue
        for (const [vx, vy] of [
          [0, 0],
          [-120, 30],
          [120, 30],
          [0, 150],
        ] as const) {
          const s = createPinballState(r)
          s.ballsLeft = 1
          const b = fly(s, x, y, vx, vy)
          let elapsed = 0
          // A normal drain or a return to the upper playfield both count as
          // escape; staying in the highlighted lower region doesn't.
          while (
            s.balls.some((ball) => ball.id === b.id && ball.y >= 390) &&
            elapsed < 8 * PINBALL_HZ
          ) {
            stepPinball(r, s, 0)
            elapsed++
          }
          trials++
          ticks += elapsed
          worst = Math.max(worst, elapsed)
        }
      }
    expect(trials).toBeGreaterThan(2500)
    expect(worst).toBeLessThan(8 * PINBALL_HZ)
    expect(ticks / trials / PINBALL_HZ).toBeLessThan(2.2)
  })
})

describe('Calmer pinball rebounds', () => {
  test('new practice rounds reduce passive rebound and bumper recoil without weakening powered flippers', () => {
    const { bounceScale, ...legacySettings } = viridianPinball
    const legacy = createPinballRound(legacySettings, 180, 42)
    const tuned = round()
    expect(bounceScale).toBe(0.88)
    const impact = (r: ReturnType<typeof round>, bumper = false) => {
      const s = createPinballState(r)
      const b = bumper
        ? fly(
            s,
            r.rules.bumpers[0]!.x,
            r.rules.bumpers[0]!.y + r.rules.bumpers[0]!.radius + 8,
            0,
            -500,
          )
        : fly(s, 24, 320, -500, 0)
      advance(r, s, 2)
      return bumper ? b.vy : b.vx
    }
    for (const bumper of [false, true]) {
      const before = impact(legacy, bumper)
      const after = impact(tuned, bumper)
      expect(after).toBeGreaterThan(0)
      expect(after / before).toBeLessThan(0.92)
      expect(after / before).toBeGreaterThan(0.84)
    }
    const upstroke = (r: ReturnType<typeof round>) => {
      const s = createPinballState(r),
        f = r.rules.flippers.left,
        tip = flipperTip(f, s.angles[0])
      const b = fly(s, (f.x + tip.x) / 2, (f.y + tip.y) / 2 - 13, 0, 70)
      advance(r, s, 8, 1)
      return b.vy
    }
    expect(upstroke(tuned)).toBe(upstroke(legacy))
    const invalid = structuredClone(pinballGames[0]!)
    invalid.settings.pinball.bounceScale = 1.2
    expect(validateGameItem(invalid).success).toBe(false)
  })
  test('pre-adjustment session snapshots retain identical historical outcomes', () => {
    const { bounceScale: _omitted, ...legacySettings } = viridianPinball
    const r = createPinballRound(
      { ...legacySettings, targetScore: 100000000 },
      12,
      0,
    )
    const s = createPinballState(r)
    while (s.status === 'playing')
      stepPinball(r, s, s.tick < 60 ? 4 : s.tick > 600 && s.tick < 640 ? 3 : 0)
    // Captured from the unchanged production engine, then compared at every tick.
    expect(s.tick).toBe(1440)
    expect(s.score).toBe(3100)
    expect(s.bubbleCollections).toEqual({ '1': 1 })
    expect(s.ballsLeft).toBe(3)
    expect(s.status).toBe('lost')
  })
})
