import { describe, expect, test } from 'bun:test'
import { pinballGames, viridianPinball } from '@/data/games/pinball'
import { validateGameItem } from '@/data/games/schemas'
import {
  createPinballRound,
  createPinballState,
  flipperTip,
  getVerifiedPinballResult,
  PINBALL_HZ,
  replayPinball,
  stepPinball,
  type PinballBall,
  type PinballInput,
  type PinballState,
} from '@/utilities/research/pinball'

const round = () => createPinballRound(viridianPinball, 180, 42)
function fly(
  state: PinballState,
  x: number,
  y: number,
  vx: number,
  vy: number,
): PinballBall {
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
function advance(
  r: ReturnType<typeof round>,
  s: PinballState,
  n: number,
  mask = 0,
) {
  for (let i = 0; i < n; i++) stepPinball(r, s, mask)
}
describe('Pinball table and collision engine', () => {
  test('authorable rewardless test encounter and bounded geometry', () => {
    expect(validateGameItem(pinballGames[0]).success).toBe(true)
    const invalid = structuredClone(pinballGames[0]!)
    invalid.settings.pinball.rails[0]!.a.x = -1
    expect(validateGameItem(invalid).success).toBe(false)
    const duplicate = structuredClone(pinballGames[0]!)
    duplicate.settings.pinball.targets[1]!.id =
      duplicate.settings.pinball.targets[0]!.id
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
            if (b.mode !== 'free' || b.vy < 0 || b.y < 520 || b.y > 575)
              continue
            const x =
              b.x +
              b.vx *
                Math.max(0, Math.min(0.14, (553 - b.y) / Math.max(70, b.vy)))
            if (x > 72 && x < 255) mask |= x < 163 ? 1 : 2
          }
        stepPinball(r, s, mask)
        expect(s.balls.length).toBeLessThanOrEqual(3)
        expect(
          s.balls.every((b) => Number.isFinite(b.x + b.y + b.vx + b.vy)),
        ).toBe(true)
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
    expect(
      getVerifiedPinballResult(r, 1000, now, proof, s.status === 'won')?.score,
    ).toBe(s.score)
    expect(
      getVerifiedPinballResult(r, 1000, 1000, proof, s.status === 'won'),
    ).toBeNull()
    expect(
      getVerifiedPinballResult(
        r,
        1000,
        now,
        { ...proof, tick: proof.tick + 1 },
        true,
      ),
    ).toBeNull()
    expect(
      getVerifiedPinballResult(
        r,
        1000,
        now,
        { ...proof, startTime: 2000 },
        true,
      ),
    ).toBeNull()
    expect(
      getVerifiedPinballResult(
        r,
        1000,
        now,
        { ...proof, inputs: [{ tick: 1, mask: 8 }] },
        true,
      ),
    ).toBeNull()
    expect(
      getVerifiedPinballResult(
        r,
        1000,
        now,
        { ...proof, score: 99999999 },
        s.status === 'won',
      )?.score,
    ).toBe(s.score)
    expect(
      getVerifiedPinballResult(r, 1000, now, { ...proof, inputs: [] }, true),
    ).toBeNull()
  })
})
