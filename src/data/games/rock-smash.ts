import { darkCaveWestActivity } from '../dark-cave-west'
import { JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID, JOHTO_ROCK_SMASH_GAME_ID } from '../johto-crystal-investigation'
import type { BaseGameConfig } from './shared'

export const rockSmashGames: (BaseGameConfig & { gameType: 'rock-smash'; settings: { timeLimit: number } })[] = [
  {
    id: JOHTO_ROCK_SMASH_GAME_ID,
    gameType: 'rock-smash',
    name: 'Rock Smash',
    description: 'Tap the crumbling rock before time runs out to see what’s hiding inside.',
    category: 'Johto',
    subCategory: 'Dark Cave',
    background: darkCaveWestActivity.background,
    icon: { type: 'local', id: '/games/rockpush/boulder.avif' },
    requirements: [{ type: 'task_completed', targetId: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID }],
    criteria: [],
    rewards: [],
    isEligibleForReplay: false,
    // The shared game session includes prep time; the six-second round starts on demand.
    settings: { timeLimit: 120 },
  },
]
