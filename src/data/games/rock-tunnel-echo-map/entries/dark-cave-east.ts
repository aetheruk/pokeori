import { JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, darkCaveEastActivity } from '@/data/dark-cave-east'
import { JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID, JOHTO_DARK_CAVE_FLASH_XP } from '@/data/johto-crystal-investigation'
import type { RockTunnelEchoMapGameConfig } from '../types'

const background = darkCaveEastActivity.background

// # rock, o pit, . passable floor, S entrance, E doorway.
// When Flash fades, the upper pits and dead ends can look like shortcuts.
const layout = [
  '##E#########',
  'o#.###o###o#',
  '.....#.....#',
  '###o.o.o.o.#',
  '.....#.#.o.#',
  '.#oo.o.#.###',
  '.o...#.#...#',
  '.#o#o#.###.#',
  '...#...#...#',
  '.#.#.###.o##',
  '.#.....#...#',
  '##########S#',
] as const

const positions = layout.flatMap((row, y) =>
  [...row].map((kind, x) => ({ kind, x, y })),
)

export const darkCaveEastEchoMapEntries: RockTunnelEchoMapGameConfig[] = [
  {
    id: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID,
    name: 'Through the Fissure',
    description: 'The new passage bends out of sight. Use Flash to pick a route past the fissures.',
    category: 'Johto',
    subCategory: 'Dark Cave',
    icon: { type: 'item', id: 'tm-flash' },
    background,
    requirements: [
      { type: 'task_completed', targetId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID },
      { type: 'game_result', targetId: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, battleStatus: 'win', count: 1, inverse: true },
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
      themeColour: '#80d6cf',
      background,
      gridSize: { cols: layout[0].length, rows: layout.length },
      playerStart: { x: 10, y: 11 },
      exit: { x: 2, y: 0 },
      walls: positions.filter(({ kind, y }) => kind === '#' && y > 0).map(({ x, y }) => ({ x, y })),
      holes: positions.filter(({ kind }) => kind === 'o').map(({ x, y }) => ({ x, y })),
      timeLimit: 135,
      maxMoves: 57,
      revealDurationMs: 4000,
      winRate: 1,
    },
  },
]
