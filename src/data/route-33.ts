import { route32LevelRange } from './route-32'
import { UNION_CAVE_EXIT_TASK_ID } from './union-cave'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const EXPLORE_AZALEA_TOWN_TASK_ID = 'explore-azalea-town'
export const AZALEA_EAVESDROPPING_TASK_ID = 'azalea-eavesdropping'
export const AZALEA_RED_HAIRED_BOY_BATTLE_ID = 'azalea-red-haired-boy-battle'
export const AZALEA_SILVER_TASK_ID = 'azalea-silver'
export const AZALEA_IMPRESSED_ONLOOKER_TASK_ID = 'azalea-impressed-onlooker'
export const AZALEA_MYSTERIOUS_GIRL_TASK_ID = 'azalea-mysterious-girl'

export const azaleaStory = {
  category: 'Johto',
  subCategory: 'Azalea Town',
  background: '/backgrounds/johto-azalea-town.avif',
}

export const azaleaSilverWin: TaskCondition = {
  type: 'battle_result', targetId: AZALEA_RED_HAIRED_BOY_BATTLE_ID, battleStatus: 'win', count: 1,
}
export const ROUTE_33_ANTHONY_TASK_ID = 'route-33-approach-hiker-anthony'
export const ROUTE_33_ANTHONY_BATTLE_ID = 'route-33-hiker-anthony'

export const route33Activity = {
  name: 'Route 33',
  description: 'A short, rocky stretch of road from Union Cave to Azalea Town.',
  category: 'Johto',
  subCategory: 'Azalea Town',
  icon: { type: 'local', id: '/sprites/tall_grass-v2.avif' } satisfies TaskIcon,
  background: '/backgrounds/rocky-path.avif',
  requirements: [{ type: 'task_completed', targetId: UNION_CAVE_EXIT_TASK_ID }] satisfies TaskCondition[],
}

export const route33LevelRange = {
  min: route32LevelRange.min + 2,
  max: route32LevelRange.max + 2,
}

const day: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
const night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function slot(speciesId: number, chance: number, time?: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, ...(time ? { requirements: [time] } : {}) }
}

// Both time bands total 100%, with the evolved forms less common.
export const route33Encounters: LocationEncounter[] = [
  slot(21, 25), // Spearow
  slot(22, 10), // Fearow
  slot(23, 25), // Ekans
  slot(24, 10), // Arbok
  slot(187, 25, day), // Hoppip
  slot(189, 5, day), // Jumpluff
  slot(167, 25, night), // Spinarak
  slot(168, 5, night), // Ariados
]

export const route33AnthonyWin: TaskCondition = {
  type: 'battle_result', targetId: ROUTE_33_ANTHONY_BATTLE_ID, battleStatus: 'win', count: 1,
}

export const route33AnthonyDrop: Reward = {
  type: 'task_complete',
  targetId: ROUTE_33_ANTHONY_TASK_ID,
  dropChance: 80,
  secret: true,
  requirements: [
    ...route33Activity.requirements,
    { type: 'task_completed', targetId: ROUTE_33_ANTHONY_TASK_ID, inverse: true },
  ],
}
