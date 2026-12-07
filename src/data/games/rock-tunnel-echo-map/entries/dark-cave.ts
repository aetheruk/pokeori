import { JOHTO_DARK_CAVE_FLASH_GAME_ID, JOHTO_ON_HIS_TRAIL_TASK_ID } from '@/data/johto-crystal-investigation'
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
    rewards: [],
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
]
