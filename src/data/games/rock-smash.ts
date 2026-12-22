import { darkCaveWestActivity, darkCaveWestLevelRange } from '../dark-cave-west'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '../johto-crystal-investigation'
import { ROUTE_32_ROCK_SMASH_ID, ROUTE_32_SHINY_BELL_TASK_ID, route32Activity, route32LevelRange, route32RockSmashMilestone } from '../route-32'
import { ALPH_OUTSIDE_CATCH_ID, ALPH_ROCK_SMASH_ID, alphOutsideActivity, alphOutsideLevelRange } from '../ruins-of-alph'
import { rockSmashPokemonPool } from '@/utilities/research/rock-smash'
import type { BaseGameConfig } from './shared'

export const rockSmashEncounters = {
  [JOHTO_ROCK_SMASH_GAME_ID]: {
    locationId: 'dark-cave-west-catch',
    levelRange: darkCaveWestLevelRange,
    background: darkCaveWestActivity.background,
    pool: rockSmashPokemonPool,
  },
  [ROUTE_32_ROCK_SMASH_ID]: {
    locationId: 'route-32-catch',
    levelRange: route32LevelRange,
    background: route32Activity.background,
    pool: [
      { speciesId: 74, formId: '74', chance: 99 },
      { speciesId: 213, formId: '213', chance: 1 },
    ],
  },
  [ALPH_ROCK_SMASH_ID]: {
    locationId: ALPH_OUTSIDE_CATCH_ID,
    levelRange: alphOutsideLevelRange,
    background: alphOutsideActivity.background,
    pool: [{ speciesId: 75, formId: '75', chance: 100 }],
  },
} as const

export function getRockSmashEncounter(gameId: string) {
  return Object.hasOwn(rockSmashEncounters, gameId)
    ? rockSmashEncounters[gameId as keyof typeof rockSmashEncounters]
    : undefined
}

export const rockSmashGames: (BaseGameConfig & {
  gameType: 'rock-smash'
  settings: Record<string, never>
  exploreGroupName?: string
})[] = [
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
    // Settle configured rewards through the normal successful capture reward flow.
    rewards: [
      { type: 'item', targetId: 'red-shard', quantity: 1, dropChance: 5 },
      { type: 'item', targetId: 'blue-shard', quantity: 1, dropChance: 5 },
      { type: 'item', targetId: 'green-shard', quantity: 1, dropChance: 5 },
      { type: 'item', targetId: 'yellow-shard', quantity: 1, dropChance: 5 },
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
  {
    ...route32Activity,
    id: ROUTE_32_ROCK_SMASH_ID,
    gameType: 'rock-smash',
    exploreGroupName: route32Activity.name,
    description: 'Break open the rocks beside the path to Union Cave.',
    icon: { type: 'local', id: '/games/rockpush/boulder.avif' },
    criteria: [{ type: 'item_owned', targetId: 'tm-rock-smash' }],
    rewards: [{
      type: 'task_complete',
      targetId: ROUTE_32_SHINY_BELL_TASK_ID,
      dropChance: 100,
      secret: true,
      requirements: [route32RockSmashMilestone],
    }],
    isEligibleForReplay: false,
    settings: {},
  },
  {
    ...alphOutsideActivity,
    id: ALPH_ROCK_SMASH_ID,
    gameType: 'rock-smash',
    exploreGroupName: alphOutsideActivity.name,
    description: 'Break open the rocks along the path, away from the old stonework.',
    icon: { type: 'local', id: '/games/rockpush/boulder.avif' },
    criteria: [{ type: 'item_owned', targetId: 'tm-rock-smash' }],
    rewards: [],
    isEligibleForReplay: false,
    settings: {},
  },
]
