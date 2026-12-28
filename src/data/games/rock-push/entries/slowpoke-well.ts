import {
  SLEEPY_SLOWPOKE_TASK_ID, SLOWPOKE_WELL_PASSAGE_GAME_ID, slowpokeWellPassageWin,
  slowpokeWellRequirements, slowpokeWellStory, SLOWPOKE_SLEEP_TASK_ID, SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID, slowpokeWellDeepPassageWin,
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

// Deeper rooms require longer routing, repositioning and constrained parking decisions.
export const slowpokeWellDeepLayouts = [
  [
    '#########G#',
    '.......P...',
    '.##.#####..',
    '..P..###.#.',
    '.#.##.##.##',
    '.##..###.#.',
    '.P..#.#....',
    '.P...#..###',
    '#.P.#.#.##.',
    '.S#.#.####.',
    'P...#####.#',
  ],
  [
    '#######G###',
    '.##.###....',
    '.#.##.##.#.',
    'P..........',
    '.P#####....',
    '.....###P##',
    '###..###..#',
    '.SP.#.###.#',
    '.#P.#..#PP.',
    '...#####P##',
    '.###.####.#',
  ],
  [
    '###G#########',
    '......#######',
    '...#.#..#####',
    '.#.#.#.######',
    '##P.P#.######',
    '#....PP.##...',
    '###.#....PP..',
    '###.#.#.##.#.',
    '#####..#####P',
    '##########...',
    '###...#...P#.',
    '#.....P......',
    '#..S...#...##',
  ],
] as const

function positions(layout: readonly string[], symbol: string) {
  return layout.flatMap((row, y) => [...row].flatMap((cell, x) => cell === symbol ? [{ x, y }] : []))
}
function buildRooms(gameId: string, layouts: readonly (readonly string[])[]) {
  const roomId = (index: number) => `${gameId}-room-${index + 1}`
  const start = (index: number) => positions(layouts[index]!, 'S')[0]!
  const screens: RockPushScreenConfig[] = layouts.map((layout, index) => {
    const goal = positions(layout, 'G')[0]!
    return {
      id: roomId(index),
      grid_size: layout.length,
      barriers: positions(layout, '#').filter(({ y }) => y !== 0),
      boulders: positions(layout, 'P'),
      ...(index === layouts.length - 1
        ? { winTiles: [goal] }
        : { teleporters: [{ id: 'next-passage', ...goal, target: { screen: roomId(index + 1), ...start(index + 1) }, oneWay: true }] }),
    }
  })
  return { grid_size: layouts[0]!.length, playerStart: start(0), startScreen: roomId(0), screens }
}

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
    pushablePokemonFormId: '79',
    timeLimit: 900,
    maxMoves: 300,
    ...buildRooms(SLOWPOKE_WELL_PASSAGE_GAME_ID, slowpokeWellLayouts),
  },
}


export const slowpokeWellDeepPassage: RockPushGameConfig = {
  ...slowpokeWellStory,
  id: SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID,
  name: 'Traversing Slowpoke Well 2',
  description: 'Head deeper into the well, nudging the sleeping Slowpoke out of the increasingly narrow passages.',
  requirements: [
    ...slowpokeWellRequirements,
    { type: 'task_completed', targetId: SLOWPOKE_SLEEP_TASK_ID },
    { ...slowpokeWellDeepPassageWin, inverse: true },
  ],
  criteria: [],
  rewards: [],
  isEligibleForReplay: false,
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'basic-cave',
    pushablePokemonFormId: '79',
    timeLimit: 900,
    maxMoves: 450,
    ...buildRooms(SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID, slowpokeWellDeepLayouts),
  },
}
