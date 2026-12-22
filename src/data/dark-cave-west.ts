import { JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID, JOHTO_DARK_CAVE_FLASH_GAME_ID } from './johto-crystal-investigation'
import { route30LevelRange } from './route-30'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID = 'dark-cave-slight-glimmer'

export const darkCaveSlightGlimmerDrop: Reward = {
  type: 'task_complete',
  targetId: JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID,
  dropChance: 100 / 256,
  secret: true,
}

const requirements: TaskCondition[] = [
  { type: 'game_result', targetId: JOHTO_DARK_CAVE_FLASH_GAME_ID, battleStatus: 'win', count: 1 },
]

const icon: TaskIcon = { type: 'pokemon', id: '42' }

export const darkCaveWestActivity = {
  name: 'Dark Cave (West)',
  description: 'Explore the tunnels and still pools beyond the Route 31 entrance.',
  category: 'Johto',
  subCategory: 'Dark Cave',
  background: '/backgrounds/johto-dark-cave.avif',
  icon,
  requirements,
  rewards: [] as Reward[],
}

export const darkCaveWestLevelRange = {
  min: route30LevelRange.min + 1,
  max: route30LevelRange.max + 1,
}

export const darkCaveCommonEncounters: LocationEncounter[] = [
  { speciesId: 75, formId: '75', chance: 40 }, // Graveler
  { speciesId: 74, formId: '74', chance: 20 }, // Geodude
  { speciesId: 42, formId: '42', chance: 24 }, // Golbat
  { speciesId: 41, formId: '41', chance: 15 }, // Zubat
]

export const darkCaveWestEncounters: LocationEncounter[] = [
  ...darkCaveCommonEncounters,
  { speciesId: 206, formId: '206', chance: 1 }, // Dunsparce
]

export const darkCaveCrumblingRocksDrop: Reward = {
  type: 'task_complete',
  targetId: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  dropChance: 5,
  secret: true,
}
