import { describe, expect, test } from 'bun:test'
import { gemChaseSettings, gemChaseEndlessSettings, mazeChaseTestGames } from '@/data/games/maze-chase'
import { validateGameItem } from '@/data/games/schemas'
import type { MazeChaseSettings, MazeDirection } from '@/data/games/maze-chase/types'
import {
  createMazeState,
  getMazeVisibleCollectibles,
  getVerifiedMazeResult,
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
    expect(validateGameItem(mazeChaseTestGames[0]).success).toBe(true)
    expect(validateMazeSettings(gemChaseSettings)).toBe(true)
    expect(getRequiredResearchWins(mazeChaseTestGames[0])).toBe(1)
    expect(getGameById('gem-chase-test')).toBeFalsy()
    expect(getGameById('gem-chase-endless-test')).toBeFalsy()
  })
  test('endless entries respawn gems on reachable empty cells and clear at a verified target above the initial gem count', () => {
    expect(validateGameItem(mazeChaseTestGames[1]).success).toBe(true)
    expect(validateMazeSettings(gemChaseEndlessSettings)).toBe(true)
    const settings: MazeChaseSettings = {
      ...simple,
      objective: 'endless',
      requiredCollectibles: 0,
      collectibles: [{ x: 2, y: 1, sprite: '/initial.png' }],
      endless: { respawnTicks: 3, targetScore: 6, spawnSprites: ['/replacement.png'] },
    }
    const simulate = (s: MazeChaseSettings, time: number) => {
      let state = createMazeState(s, round.seed)
      const proof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: 0, inputs: [] }
      while (state.status === 'playing') {
        let direction: MazeDirection | undefined
        if (!state.player.duration) {
          const gem = getMazeVisibleCollectibles(s, state)[0]
          if (gem) {
            const dx = gem.x - state.player.to.x
            const dy = gem.y - state.player.to.y
            direction = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'
          } else {
            direction = state.player.to.x === 1 ? 'right' : 'left'
          }
        }
        if (direction && direction !== state.desired) proof.inputs.push({ tick: state.tick + 1, direction })
        state = stepMaze(s, time, state, direction)
        const visible = getMazeVisibleCollectibles(s, state)
        expect(visible.length).toBeLessThanOrEqual(s.collectibles.length)
        for (const gem of visible) {
          expect(s.map[gem.y][gem.x]).toBe('.')
          expect(gem.x === s.playerSpawn.x && gem.y === s.playerSpawn.y).toBe(false)
        }
        expect(new Set(visible.map((gem) => `${gem.x},${gem.y}`)).size).toBe(visible.length)
      }
      proof.tick = state.tick
      return { state, proof }
    }
    const { state, proof } = simulate(settings, 60)
    expect(state.status).toBe('won')
    expect(state.score).toBe(6)
    expect(state.collected).toHaveLength(0)
    expect(state.endlessSlots).toHaveLength(1)
    expect(replayMaze(settings, 60, round, startTime, proof)).toEqual(state)
    expect(getVerifiedMazeResult(settings, 60, round, startTime, startTime + 60000, { ...proof, score: 999 }, true)?.score).toBe(6)
    expect(getVerifiedMazeResult(settings, 60, round, startTime, startTime + 100, proof, true)).toBeNull()
    expect(replayMaze(settings, 60, round, startTime, { ...proof, tick: proof.tick + 1 })).toBeNull()
    const untargeted = { ...settings, endless: { ...settings.endless!, targetScore: undefined } }
    const finished = simulate(untargeted, 15)
    expect(finished.state.status).toBe('lost')
    expect(finished.state.score).toBeGreaterThan(6)
    expect(getVerifiedMazeResult(untargeted, 15, round, startTime, startTime + 15000, finished.proof, false)?.score).toBe(finished.state.score)
    expect(validateMazeSettings({ ...untargeted, collectibles: [] })).toBe(false)
    expect(validateMazeSettings({ ...untargeted, exit: { x: 3, y: 3 } })).toBe(false)
  })

  test('a final life loss preserves the endless score and validates a terminal run', () => {
    const settings: MazeChaseSettings = {
      ...simple,
      collision: 'instant',
      objective: 'endless',
      requiredCollectibles: 0,
      collectibles: [{ x: 2, y: 1, sprite: '/gem.png' }],
      endless: { respawnTicks: 3 },
      enemies: [{ formId: '19', spawn: { x: 3, y: 1 }, moveTicks: 8, behavior: 'chase' }],
    }
    let state = createMazeState(settings, round.seed)
    while (state.status === 'playing') state = stepMaze(settings, 60, state)
    expect(state.status).toBe('lost')
    expect(state.score).toBe(1)
    const proof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: state.tick, inputs: [] }
    expect(getVerifiedMazeResult(settings, 60, round, startTime, startTime + 60000, proof, false)?.score).toBe(1)
    expect(getVerifiedMazeResult(settings, 60, round, startTime, startTime + 60000, proof, true)).toBeNull()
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
