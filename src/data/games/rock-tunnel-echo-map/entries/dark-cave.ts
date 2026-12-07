import {
  JOHTO_AQUATIC_MELODY_TASK_ID,
  JOHTO_DARK_CAVE_BAG_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_2_ID,
  JOHTO_DARK_CAVE_FLASH_3_ID,
  JOHTO_DARK_CAVE_FLASH_4_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_DARK_CAVE_FLASH_XP,
  JOHTO_DARK_CAVE_GOLEM_BATTLE_ID,
  JOHTO_ON_HIS_TRAIL_TASK_ID,
} from '@/data/johto-crystal-investigation'
import type { TaskCondition } from '@/data/types'
import type { RockTunnelEchoMapGameConfig } from '../types'

const background = '/backgrounds/johto-dark-cave.avif'

// # rock, o pit, . passable floor, S entrance, E doorway.
// The back wall is decorative; only the passage below E has a safe approach.
const layout = [
  '#########E##',
  '###o#####.#o',
  '#.........#.',
  '#.##o.###.#.',
  '#...#...#...',
  '#.###o#.####',
  '#.#...#.....',
  '###.o.o.#oo.',
  '#...#.o.#...',
  '#.#oo.##o.#.',
  '#.#.......#.',
  '#S##########',
] as const

const positions = layout.flatMap((row, y) =>
  [...row].map((kind, x) => ({ kind, x, y })),
)

function storyPassage(
  id: string,
  name: string,
  description: string,
  gate: TaskCondition,
  rows: readonly string[],
  limits: { timeLimit: number; maxMoves: number; revealDurationMs: number },
): RockTunnelEchoMapGameConfig {
  const tiles = rows.flatMap((row, y) => [...row].map((kind, x) => ({ kind, x, y })))
  const point = (marker: string) => {
    const { x, y } = tiles.find(({ kind }) => kind === marker)!
    return { x, y }
  }
  return {
    id, name, description, background,
    category: 'Johto',
    subCategory: 'Dark Cave',
    icon: { type: 'item', id: 'tm-flash' },
    requirements: [gate, { type: 'game_result', targetId: id, battleStatus: 'win', count: 1, inverse: true }],
    criteria: [
      { type: 'item_owned', targetId: 'tm-flash' },
      { type: 'companion', count: 1, companionCheck: { type: 'electric' } },
    ],
    rewards: [JOHTO_DARK_CAVE_FLASH_XP],
    isEligibleForReplay: false,
    settings: {
      variant: 'echo-map',
      light: true,
      tilePaletteId: 'basic-cave',
      themeColour: '#9aa5ff',
      background,
      gridSize: { cols: rows[0].length, rows: rows.length },
      playerStart: point('S'),
      exit: point('E'),
      walls: tiles.filter(({ kind, y }) => kind === '#' && y > 0).map(({ x, y }) => ({ x, y })),
      holes: tiles.filter(({ kind }) => kind === 'o').map(({ x, y }) => ({ x, y })),
      ...limits,
      winRate: 1,
    },
  }
}

export const darkCaveEchoMapEntries: RockTunnelEchoMapGameConfig[] = [
  {
    id: JOHTO_DARK_CAVE_FLASH_GAME_ID,
    name: 'Light in the Dark',
    description: 'The floor drops away in places. Use Flash to find a safe way in while you can still see.',
    category: 'Johto',
    subCategory: 'Dark Cave',
    icon: { type: 'item', id: 'tm-flash' },
    background,
    requirements: [
      { type: 'task_completed', targetId: JOHTO_ON_HIS_TRAIL_TASK_ID },
      { type: 'game_result', targetId: JOHTO_DARK_CAVE_FLASH_GAME_ID, battleStatus: 'win', count: 1, inverse: true },
    ],
    criteria: [
      { type: 'item_owned', targetId: 'tm-flash' },
      { type: 'companion', count: 1, companionCheck: { type: 'electric' } },
    ],
    rewards: [JOHTO_DARK_CAVE_FLASH_XP],
    isEligibleForReplay: false,
    settings: {
      variant: 'echo-map',
      light: true,
      tilePaletteId: 'basic-cave',
      themeColour: '#9aa5ff',
      background,
      gridSize: { cols: layout[0].length, rows: layout.length },
      playerStart: { x: 1, y: 11 },
      exit: { x: 9, y: 0 },
      walls: positions.filter(({ kind, y }) => kind === '#' && y > 0).map(({ x, y }) => ({ x, y })),
      holes: positions.filter(({ kind }) => kind === 'o').map(({ x, y }) => ({ x, y })),
      timeLimit: 125,
      maxMoves: 49,
      revealDurationMs: 3600,
      winRate: 1,
    },
  },
  storyPassage(
    JOHTO_DARK_CAVE_FLASH_2_ID,
    'Along the Deep Pools',
    'There’s a dry ledge along the pools. Use Flash to see where it leads.',
    { type: 'task_completed', targetId: JOHTO_AQUATIC_MELODY_TASK_ID },
    [
      '#########E##',
      '#.#.......##',
      '#.#.#.o##.##',
      '#...#...#.##',
      '#.#o##o.####',
      '#.#...#...##',
      '#o#.#.###.o#',
      '#...o.....##',
      '#.#####o#.o#',
      '#.#.......##',
      '#.o#########',
      '#S##########',
    ],
    { timeLimit: 100, maxMoves: 43, revealDurationMs: 3800 },
  ),
  storyPassage(
    JOHTO_DARK_CAVE_FLASH_3_ID,
    'Around the Rockfall',
    'With Golem out of the way, Flash lights up a way around the fallen rocks.',
    { type: 'battle_result', targetId: JOHTO_DARK_CAVE_GOLEM_BATTLE_ID, battleStatus: 'win', count: 1 },
    [
      '########E###',
      '##.........#',
      '##.#.oo###o#',
      '##.#.#.....#',
      '####.#.o##.#',
      '##...#.o.#.#',
      '##.#oo.o.#.#',
      '#o...#.#.#.#',
      '##.#.#.#.#.#',
      '##.#.....#.#',
      '#######o##.#',
      '##########S#',
    ],
    { timeLimit: 115, maxMoves: 49, revealDurationMs: 3800 },
  ),
  storyPassage(
    JOHTO_DARK_CAVE_FLASH_4_ID,
    'Follow the Noise',
    'The sound came from deeper in. Use Flash to pick your way through the last passage.',
    { type: 'task_completed', targetId: JOHTO_DARK_CAVE_BAG_TASK_ID },
    [
      '#########E##',
      '#.........##',
      '#.#.#o######',
      '#.#.......##',
      '#oo##o#.#.##',
      '#.....#.#.##',
      '#.##o.#.#.##',
      '#.#...#.#.##',
      '#.o.####o.##',
      '#.#.......o#',
      '#.###ooo####',
      '#S##########',
    ],
    { timeLimit: 130, maxMoves: 55, revealDurationMs: 3800 },
  ),
]
