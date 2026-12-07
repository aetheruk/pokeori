import { darkCaveWestActivity } from '../dark-cave-west'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '../johto-crystal-investigation'
import type { BaseGameConfig } from './shared'

export const rockSmashGames: (BaseGameConfig & { gameType: 'rock-smash'; settings: Record<string, never> })[] = [
  {
    id: JOHTO_ROCK_SMASH_GAME_ID,
    gameType: 'rock-smash',
    name: 'Crumbling Wall',
    description: 'Chip away at the crumbling rock to see what’s hiding inside.',
    category: 'Johto',
    subCategory: 'Dark Cave',
    background: darkCaveWestActivity.background,
    icon: { type: 'local', id: '/games/rockpush/boulder.avif' },
    requirements: [{ type: 'task_completed', targetId: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID }],
    criteria: [{ type: 'item_owned', targetId: 'tm-rock-smash' }],
    // The rock-smash round settlement grants this milestone; Explore previews it here.
    rewards: [
      {
        type: 'task_complete',
        targetId: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
        dropChance: 100,
        secret: true,
        requirements: [
          { type: 'game_result', targetId: JOHTO_ROCK_SMASH_GAME_ID, battleStatus: 'win', count: JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS },
        ],
      },
    ],
    isEligibleForReplay: false,
    settings: {},
  },
]
