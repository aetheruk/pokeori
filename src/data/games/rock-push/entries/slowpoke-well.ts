import {
  SLEEPY_SLOWPOKE_TASK_ID, SLOWPOKE_WELL_PASSAGE_GAME_ID, slowpokeWellPassageWin,
  slowpokeWellRequirements, slowpokeWellStory,
} from '@/data/slowpoke-well'
import type { RockPushGameConfig, RockPushScreenConfig } from '../types'

// P = sleeping Slowpoke, # = solid rock, S = entrance, G = next passage/ladder.
// Push one Slowpoke at a time; unlike chasm puzzles, they stay on the board.
// Each route has constrained parking spaces, and only room three has a win tile.
export const slowpokeWellLayouts = [
  [
    '####G####',
    '..#....##',
    '#.....###',
    '....P#...',
    '#...P.P..',
    '.#.#P#.#.',
    '#.#.P...#',
    '.#..S#...',
    '##..#...#',
  ],
  [
    '#######G#',
    '...##.P..',
    '..#.P...#',
    '#.P..#..#',
    '...P##...',
    '#....#...',
    '.##P.##..',
    '.S#.#....',
    '.....#..#',
  ],
  [
    '###########',
    '#.P.P...PG.',
    '.#...#..#..',
    '..P.##....#',
    '.#P#..#..#.',
    '.#.....#.##',
    '.P..#..P.#.',
    '.P..#...#.#',
    '#..#..#..##',
    '.S.##....##',
    '.#.#.......',
  ],
] as const

const roomId = (index: number) => `${SLOWPOKE_WELL_PASSAGE_GAME_ID}-room-${index + 1}`
function positions(layout: readonly string[], symbol: string) {
  return layout.flatMap((row, y) => [...row].flatMap((cell, x) => cell === symbol ? [{ x, y }] : []))
}
const start = (index: number) => positions(slowpokeWellLayouts[index]!, 'S')[0]!
const screens: RockPushScreenConfig[] = slowpokeWellLayouts.map((layout, index) => {
  const goal = positions(layout, 'G')[0]!
  return {
    id: roomId(index),
    grid_size: layout.length,
    barriers: positions(layout, '#').filter(({ y }) => y !== 0),
    boulders: positions(layout, 'P'),
    ...(index === slowpokeWellLayouts.length - 1
      ? { winTiles: [goal] }
      : { teleporters: [{ id: 'next-passage', ...goal, target: { screen: roomId(index + 1), ...start(index + 1) }, oneWay: true }] }),
  }
})

export const slowpokeWellPassage: RockPushGameConfig = {
  ...slowpokeWellStory,
  id: SLOWPOKE_WELL_PASSAGE_GAME_ID,
  name: 'Traversing Slowpoke Well',
  description: 'Gently nudge the sleeping Slowpoke out of the way and find a way further into the well.',
  requirements: [
    ...slowpokeWellRequirements,
    { type: 'task_completed', targetId: SLEEPY_SLOWPOKE_TASK_ID },
    { ...slowpokeWellPassageWin, inverse: true },
  ],
  criteria: [],
  rewards: [],
  isEligibleForReplay: false,
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'basic-cave',
    grid_size: 9,
    pushablePokemonFormId: '79',
    timeLimit: 900,
    maxMoves: 300,
    playerStart: start(0),
    startScreen: roomId(0),
    screens,
  },
}
