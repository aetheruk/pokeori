import { describe, expect, test } from 'bun:test'
import { ringBattleGames, ringBattlePractice } from '@/data/games/ring-battle'
import { validateGameItem } from '@/data/games/schemas'
import {
  aimDistance,
  chooseRingCpu,
  createRingRound,
  createRingState,
  getVerifiedRingResult,
  replayRing,
  ringTypeMultiplier,
  simulateRingTurn,
  validRingShot,
  validateRingSettings,
  type RingProof,
  type RingShot,
} from '@/utilities/research/ring-battle'
const round = createRingRound(ringBattlePractice, 42)
const initial = () => createRingState(round)
const shot = (
  id: string,
  angle: number,
  power: number,
  type: string,
): RingShot => ({ id, angle, power, type })
describe('simultaneous ring battle', () => {
  test('valid authored config, reusable team size, no reward on practice', () => {
    expect(validateGameItem(ringBattleGames[0]).success).toBe(true)
    expect(ringBattleGames[0]!.rewards).toEqual([])
    expect(
      validateRingSettings({
        ...ringBattlePractice,
        player: [{ formId: '143' }],
        opponent: [{ formId: '25' }],
      }),
    ).toBe(true)
    expect(
      validateRingSettings({
        ...ringBattlePractice,
        player: [{ formId: 'xxx' }],
      }),
    ).toBe(false)
    expect(
      validateRingSettings({
        ...ringBattlePractice,
        player: [{ formId: '4', spawn: { x: 0, y: 0 } }],
      }),
    ).toBe(false)
    expect(
      validateRingSettings({
        ...ringBattlePractice,
        player: [
          { formId: '4', spawn: { x: 180, y: 180 } },
          { formId: '1', spawn: { x: 180, y: 180 } },
        ],
      }),
    ).toBe(false)
  })
  test('both Pokémon launch in the same first physics tick', () => {
    const s = initial(),
      a = shot('0:0', 270, 80, 'fire'),
      b = shot('1:0', 90, 80, 'grass')
    const after = simulateRingTurn(round, s, a, b, true)
    const f = after.frames[0]!
    expect(f.bodies[0]!.vy).toBeLessThan(0)
    expect(f.bodies[3]!.vy).toBeGreaterThan(0)
    expect(s.bodies[0]!.vy).toBe(0)
  })
  test('type advantage increases knockback, resistances and immunities retain physical collision', () => {
    expect(ringTypeMultiplier('fire', ['grass', 'steel'], 0.35)).toBe(1.35)
    expect(ringTypeMultiplier('fire', ['water'], 0.35)).toBe(0.65)
    expect(ringTypeMultiplier('electric', ['ground'], 0.35)).toBe(0.65)
    expect(ringTypeMultiplier('fire', ['normal'], 0.35)).toBe(1)
    const s = initial()
    s.bodies[0]!.x = 180
    s.bodies[0]!.y = 225
    s.bodies[3]!.x = 180
    s.bodies[3]!.y = 170
    for (const b of s.bodies) if (b.id !== '0:0' && b.id !== '1:0') b.out = true
    const a = shot('0:0', 270, 65, 'fire')
    const weak = simulateRingTurn(round, s, a, null).state.bodies[3]!
    const neutral = simulateRingTurn(
      { ...round, rules: { ...round.rules, typeInfluence: 0 } },
      s,
      a,
      null,
    ).state.bodies[3]!
    expect(weak.y).toBeLessThan(neutral.y)
  })
  test('miss at full power can self-ring-out; small power moves stay safe', () => {
    const s = initial()
    expect(
      simulateRingTurn(round, s, shot('0:0', 90, 100, 'fire'), null).state
        .bodies[0]!.out,
    ).toBe(true)
    expect(
      simulateRingTurn(round, s, shot('0:0', 90, 20, 'fire'), null).state
        .bodies[0]!.out,
    ).toBe(false)
  })
  test('heavy bodies have shorter launch travel without overwhelming mass differences', () => {
    const r = createRingRound(
      {
        ...ringBattlePractice,
        player: [{ formId: '143' }],
        opponent: [{ formId: '25' }],
      },
      9,
    )
    expect(r.initial[0]!.mass).toBeGreaterThan(r.initial[1]!.mass)
    expect(
      aimDistance(r.rules, r.initial[0]!, shot('0:0', 270, 100, 'normal')),
    ).toBeLessThan(
      aimDistance(r.rules, r.initial[1]!, shot('1:0', 90, 100, 'electric')),
    )
    expect(r.initial[0]!.mass / r.initial[1]!.mass).toBeLessThan(1.75)
  })
  test('friendly fire transfers momentum; both last bodies out is a draw', () => {
    const s = initial(),
      friendly = s.bodies[1]!
    s.bodies[0]!.x = friendly.x
    s.bodies[0]!.y = 220
    const after = simulateRingTurn(round, s, shot('0:0', 90, 80, 'fire'), null)
    expect(after.state.bodies[1]!.y).toBeGreaterThan(friendly.y)
    const duel = createRingRound(
      {
        ...ringBattlePractice,
        player: [{ formId: '4' }],
        opponent: [{ formId: '1' }],
      },
      5,
    )
    expect(
      simulateRingTurn(
        duel,
        createRingState(duel),
        shot('0:0', 90, 100, 'fire'),
        shot('1:0', 270, 100, 'grass'),
      ).state.status,
    ).toBe('draw')
  })
  test('CPU selects deterministic legal shots independently of player input', () => {
    const a = initial()
    const cpu = chooseRingCpu(round, a)
    expect(validRingShot(a, cpu, 1)).toBe(true)
    simulateRingTurn(round, a, shot('0:0', 270, 95, 'fire'), cpu)
    expect(chooseRingCpu(round, a)).toEqual(cpu)
  })
  test('replay rejects invalid shots, wrong start, unfinished and wrong result', () => {
    let s = initial(),
      shots: RingShot[] = []
    while (s.status === 'playing') {
      const b = s.bodies.find((b) => b.side === 0 && !b.out)!
      const a = shot(b.id, 90, 100, b.types[0]!)
      shots.push(a)
      s = simulateRingTurn(round, s, a, chooseRingCpu(round, s)).state
    }
    const proof: RingProof = {
      kind: 'ring-battle',
      version: 1,
      startTime: 1000,
      shots,
    }
    expect(replayRing(round, 1000, proof)).toEqual(s)
    expect(
      getVerifiedRingResult(round, 1000, 100000, proof, s.status === 'won'),
    ).toEqual(s)
    expect(
      getVerifiedRingResult(round, 1000, 100000, proof, s.status !== 'won'),
    ).toBeNull()
    expect(
      getVerifiedRingResult(round, 1000, 1001, proof, s.status === 'won'),
    ).toBeNull()
    expect(replayRing(round, 1001, proof)).toBeNull()
    expect(
      replayRing(round, 1000, {
        ...proof,
        shots: [shot('1:0', 90, 100, 'grass')],
      }),
    ).toBeNull()
    expect(
      replayRing(round, 1000, {
        ...proof,
        shots: [shot('0:0', 90, 101, 'fire')],
      }),
    ).toBeNull()
    expect(
      replayRing(round, 1000, {
        ...proof,
        shots: [shot('0:0', 90, 100, 'water')],
      }),
    ).toBeNull()
    expect(
      getVerifiedRingResult(
        round,
        1000,
        100000,
        { ...proof, shots: [] },
        false,
      ),
    ).toBeNull()
    expect(
      replayRing(round, 1000, { ...proof, shots: [...shots, shots[0]] }),
    ).toBeNull()
  })
  test('bounded matches end and every active body is inside the settled arena', () => {
    for (let seed = 0; seed < 16; seed++) {
      const r = createRingRound(ringBattlePractice, seed)
      let s = createRingState(r)
      for (let i = 0; i < r.rules.maxTurns && s.status === 'playing'; i++) {
        const a = s.bodies.filter((b) => !b.out && b.side === 0)[0]!,
          b = s.bodies.find((b) => !b.out && b.side === 1)!
        const direction =
          (Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) +
            360) %
          360
        s = simulateRingTurn(
          r,
          s,
          shot(a.id, direction, 75, a.types[0]!),
          chooseRingCpu(r, s),
        ).state
        expect(
          s.bodies
            .filter((b) => !b.out)
            .every((b) => Math.hypot(b.x - 180, b.y - 180) <= s.radius),
        ).toBe(true)
      }
      expect(s.status).not.toBe('playing')
    }
  })
})
