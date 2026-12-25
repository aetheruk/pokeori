import { describe, expect, test } from 'bun:test'
import { gemChaseSettings, mazeChaseGames } from '@/data/games/maze-chase'
import { validateGameItem } from '@/data/games/schemas'
import type { MazeChaseSettings, MazeDirection } from '@/data/games/maze-chase/types'
import {
  createMazeState,
  mazePosition,
  replayMaze,
  stepMaze,
  validateMazeSettings,
  verifyMazeResult,
  type MazeProof,
  type MazeRound,
} from '@/utilities/research/maze-chase'
import { getGameById } from '@/data/games'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'

const round: MazeRound = { kind: 'maze-chase', version: 1, seed: 42 }
const startTime = 1000
export const gemChaseRoute: [MazeDirection, number][] = [
  ['right', 3],
  ['up', 2],
  ['left', 1],
  ['up', 2],
  ['right', 3],
  ['up', 2],
  ['right', 2],
  ['up', 2],
  ['left', 7],
  ['down', 2],
  ['right', 3],
  ['down', 2],
  ['right', 2],
  ['down', 1],
  ['right', 3],
  ['down', 3],
]
function run(s: MazeChaseSettings, groups: [MazeDirection, number][], time = 45) {
  let state = createMazeState(s, round.seed)
  const proof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: 0, inputs: [] }
  for (const [direction, n] of groups) {
    proof.inputs.push({ tick: state.tick + 1, direction })
    for (let i = 0; i < n * s.playerMoveTicks; i++) {
      state = stepMaze(s, time, state, i === 0 ? direction : undefined)
    }
  }
  proof.tick = state.tick
  return { state, proof }
}
const simple: MazeChaseSettings = {
  map: ['#####', '#...#', '#...#', '#...#', '#####'],
  tilePaletteId: 'basic-cave',
  playerSpawn: { x: 1, y: 1 },
  initialDirection: 'right',
  playerMoveTicks: 4,
  lives: 2,
  collision: 'life',
  collectibles: [{ x: 3, y: 3, sprite: '/gem.png' }],
  powerUps: [],
  enemies: [],
  objective: 'collect',
  requiredCollectibles: 1,
  hudSprite: '/gem.png',
}
describe('maze chase', () => {
  test('authored test entry is valid and needs one verified completion', () => {
    expect(validateGameItem(mazeChaseGames[0]).success).toBe(true)
    expect(validateMazeSettings(gemChaseSettings)).toBe(true)
    expect(getRequiredResearchWins(getGameById('gem-chase-test')!)).toBe(1)
  })
  test('the authored chase is winnable with a near miss, repel and both lives intact', () => {
    const { state, proof } = run(gemChaseSettings, gemChaseRoute)
    expect(state.status).toBe('won')
    expect(state.lives).toBe(2)
    expect(state.collected).toHaveLength(14)
    expect(state.usedPowerUps).toEqual([0])
    expect(state.tick).toBe(160)
    expect(replayMaze(gemChaseSettings, 45, round, startTime, proof)).toEqual(state)
    expect(
      verifyMazeResult(gemChaseSettings, 45, round, startTime, startTime + 16000, proof, true),
    ).toBe(true)
    expect(
      verifyMazeResult(gemChaseSettings, 45, round, startTime, startTime + 1000, proof, true),
    ).toBe(false)
    expect(
      verifyMazeResult(gemChaseSettings, 45, round, startTime, startTime + 16000, proof, false),
    ).toBe(false)
    expect(
      verifyMazeResult(gemChaseSettings, 45, round, startTime + 1, startTime + 16000, proof, true),
    ).toBe(false)
    expect(replayMaze(gemChaseSettings, 45, round, startTime, { ...proof, tick: 161 })).toBeNull()
    expect(
      replayMaze(gemChaseSettings, 45, round, startTime, {
        ...proof,
        inputs: [{ tick: 1, direction: 'teleport' }],
      }),
    ).toBeNull()
    expect(
      replayMaze(gemChaseSettings, 45, round, startTime, {
        ...proof,
        inputs: [
          { tick: 2, direction: 'right' },
          { tick: 2, direction: 'up' },
        ],
      }),
    ).toBeNull()
  })
  test('blocked direction keeps forward movement, then buffered turn at the junction', () => {
    let state = createMazeState(simple, 1)
    state = stepMaze(simple, 10, state, 'up')
    expect(mazePosition(state.player)).toEqual({ x: 1.25, y: 1 })
    state = stepMaze(simple, 10, state, 'down')
    for (let i = 0; i < 6; i++) state = stepMaze(simple, 10, state)
    expect(mazePosition(state.player)).toEqual({ x: 2, y: 2 })
    expect(state.player.direction).toBe('down')
  })
  test('collect-only, exit and survival objectives settle with distinct conditions', () => {
    expect(
      run(simple, [
        ['right', 2],
        ['down', 2],
      ]).state.status,
    ).toBe('won')
    const exit = { ...simple, objective: 'exit' as const, exit: { x: 1, y: 3 } }
    expect(
      run(exit, [
        ['right', 2],
        ['down', 2],
      ]).state.status,
    ).toBe('playing')
    expect(
      run(exit, [
        ['right', 2],
        ['down', 2],
        ['left', 2],
      ]).state.status,
    ).toBe('won')
    const survive = { ...simple, objective: 'survive' as const, requiredCollectibles: 0 }
    let s = createMazeState(survive, 1)
    for (let i = 0; i < 50; i++) s = stepMaze(survive, 5, s)
    expect(s.status).toBe('won')
    expect(stepMaze(survive, 5, s)).toBe(s)
  })
  test('instant collision fails, life collision resets and preserves collected gems', () => {
    const base = {
      ...simple,
      collectibles: [
        { x: 2, y: 1, sprite: '/gem.png' },
        { x: 3, y: 3, sprite: '/gem.png' },
      ],
      requiredCollectibles: 2,
      enemies: [{ formId: '19', spawn: { x: 3, y: 1 }, moveTicks: 8, behavior: 'chase' as const }],
    }
    let state = createMazeState({ ...base, collision: 'instant' }, 1)
    for (let i = 0; i < 10; i++) state = stepMaze({ ...base, collision: 'instant' }, 5, state)
    expect(state.status).toBe('lost')
    expect(state.lives).toBe(0)
    state = createMazeState(base, 1)
    for (let i = 0; i < 10; i++) state = stepMaze(base, 5, state)
    expect(state.lives).toBe(1)
    expect(state.collected).toContain(0)
    expect(state.graceUntil).toBeGreaterThan(state.tick)
  })
  test('maze validation rejects disconnected goals, illegal spawns, overlap and malformed rows', () => {
    expect(validateMazeSettings({ ...simple, playerSpawn: { x: 0, y: 0 } })).toBe(false)
    expect(
      validateMazeSettings({ ...simple, map: ['#####', '#...#', '#####', '#...#', '#####'] }),
    ).toBe(false)
    expect(
      validateMazeSettings({
        ...simple,
        powerUps: [{ ...simple.collectibles[0], effect: 'repel', durationTicks: 10 }],
      }),
    ).toBe(false)
    expect(
      validateMazeSettings({ ...simple, map: ['#####', '#..#', '#...#', '#...#', '#####'] }),
    ).toBe(false)
    expect(validateMazeSettings({ ...simple, requiredCollectibles: 2 })).toBe(false)
  })
  test('tunnel transport, speed and freeze are deterministic', () => {
    const s = {
      ...simple,
      tunnels: [{ a: { x: 2, y: 1 }, b: { x: 1, y: 3 } }],
      powerUps: [{ x: 2, y: 3, sprite: '/speed.png', effect: 'speed' as const, durationTicks: 12 }],
    }
    const state = run(s, [['right', 2]]).state
    expect(mazePosition(state.player)).toEqual({ x: 2, y: 3 })
    expect(state.speedUntil).toBeGreaterThan(state.tick)
    const freeze = {
      ...simple,
      powerUps: [
        { x: 2, y: 1, sprite: '/freeze.png', effect: 'freeze' as const, durationTicks: 20 },
      ],
      enemies: [{ formId: '41', spawn: { x: 1, y: 3 }, behavior: 'wander' as const, moveTicks: 8 }],
    }
    let f = createMazeState(freeze, 42)
    for (let i = 0; i < 4; i++) f = stepMaze(freeze, 10, f)
    const pos = mazePosition(f.enemies[0])
    for (let i = 0; i < 8; i++) f = stepMaze(freeze, 10, f)
    expect(mazePosition(f.enemies[0])).toEqual(pos)
  })
})
