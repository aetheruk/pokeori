import { darkCaveWestLevelRange } from './dark-cave-west'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID = 'dark-cave-through-the-fissure'
export const JOHTO_DARK_CAVE_GLIMMER_TASK_ID = 'dark-cave-glimmer-in-the-wall'
export const JOHTO_DARK_CAVE_WALL_MINING_GAME_ID = 'dark-cave-east-wall-mining'
export const JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID = 'dark-cave-ruinous-roger'

const requirements: TaskCondition[] = [
  { type: 'game_result', targetId: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, battleStatus: 'win', count: 1 },
]

const icon: TaskIcon = { type: 'pokemon', id: '202' }

export const darkCaveEastActivity = {
  name: 'Dark Cave (East)',
  description: 'Explore the far side of the fissure, where the tunnels open up again.',
  category: 'Johto',
  subCategory: 'Dark Cave',
  background: '/backgrounds/johto-dark-cave.avif',
  icon,
  requirements,
  rewards: [] as Reward[],
}

export const darkCaveEastLevelRange = darkCaveWestLevelRange

export const darkCaveGlimmerDrop: Reward = {
  type: 'task_complete',
  targetId: JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
  dropChance: 5,
  secret: true,
}

export const darkCaveEastEncounters: LocationEncounter[] = [
  { speciesId: 75, formId: '75', chance: 36 }, // Graveler
  { speciesId: 74, formId: '74', chance: 18 }, // Geodude
  { speciesId: 42, formId: '42', chance: 22 }, // Golbat
  { speciesId: 41, formId: '41', chance: 14 }, // Zubat
  { speciesId: 202, formId: '202', chance: 10 }, // Wobbuffet
]
