import { sproutTower2FLevelRange } from './johto-sprout-tower'
import { A_CHAT_WITH_FALKNER_TASK_ID } from './johto-violet-gym'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const EXPLORE_UNION_CAVE_TASK_ID = 'explore-union-cave'
export const ROUTE_32_ROCK_SMASH_ID = 'route-32-rock-smash'
export const ROUTE_32_SHINY_BELL_TASK_ID = 'route-32-a-shiny-bell'
export const route32RockSmashMilestone = {
  type: 'game_result',
  targetId: ROUTE_32_ROCK_SMASH_ID,
  battleStatus: 'win',
  count: 10,
} satisfies TaskCondition

export const route32Activity = {
  name: 'Route 32',
  description: 'Follow the road south from Violet City towards Union Cave.',
  category: 'Johto',
  subCategory: 'Violet City',
  icon: { type: 'local', id: '/sprites/tall_grass-v2.avif' } satisfies TaskIcon,
  background: '/backgrounds/grassy-route.avif',
  requirements: [{ type: 'task_completed', targetId: A_CHAT_WITH_FALKNER_TASK_ID }] satisfies TaskCondition[],
}

// One-time discoveries roll independently on successful normal Route 32
// catches, wild battles and Field Research, just like its trainer approaches.
export const route32ItemDiscoveries = [
  { itemId: 'unstable-poison-barb', name: 'Unstable Poison Barb', quantity: 1, chance: 5 },
  { itemId: 'unstable-miracle-seed', name: 'Unstable Miracle Seed', quantity: 1, chance: 5 },
  { itemId: 'battle-super-potion', name: 'Super Potion', quantity: 3, chance: 10 },
  { itemId: 'great-ball', name: 'Great Ball', quantity: 5, chance: 10 },
].map((entry) => ({
  ...entry,
  taskId: `route-32-found-${entry.itemId}`,
}))

export const route32ItemDiscoveryDrops: Reward[] = route32ItemDiscoveries.map(({ taskId, chance }) => ({
  type: 'task_complete',
  targetId: taskId,
  dropChance: chance,
  secret: true,
  requirements: [{ type: 'task_completed', targetId: taskId, inverse: true }],
}))

export const route32LevelRange = {
  min: sproutTower2FLevelRange.min + 2,
  max: sproutTower2FLevelRange.max + 2,
}

const day: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
const night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function slot(speciesId: number, chance: number, time?: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, ...(time ? { requirements: [time] } : {}) }
}

// The all-day pool is 80%; each time band adds another 20%.
export const route32Encounters: LocationEncounter[] = [
  slot(20, 24), // Raticate
  slot(23, 22), // Ekans
  slot(70, 12), // Weepinbell
  slot(179, 22), // Mareep
  slot(187, 20, day), // Hoppip
  slot(42, 8, night), // Golbat
  slot(194, 12, night), // Wooper
]
