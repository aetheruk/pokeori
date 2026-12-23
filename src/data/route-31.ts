import { createItemDiscoveries } from './item-discoveries'
import { JOHTO_IT_HATCHED_TASK_ID } from './johto-crystal-investigation'
import { route30LevelRange } from './route-30'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const route31WadeBattleId = 'route-31-bug-catcher-wade'
export const roadToVioletCityTaskId = 'route-31-road-to-violet-city'
export const oddlyDressedManTaskId = 'route-31-oddly-dressed-man'
export const rogerOfTheRuinsTaskId = 'route-31-roger-of-the-ruins'
export const route31Requirements: TaskCondition[] = [
  { type: 'task_completed', targetId: JOHTO_IT_HATCHED_TASK_ID },
]
export const route31WadeWin: TaskCondition = {
  type: 'battle_result',
  targetId: route31WadeBattleId,
  battleStatus: 'win',
}

const icon: TaskIcon = { type: 'local', id: '/sprites/tall_grass-v2.avif' }
export const route31Activity = {
  name: 'Route 31',
  description: 'Follow the path past the pond towards Violet City.',
  category: 'Johto',
  subCategory: 'Violet City',
  icon,
  background: '/backgrounds/grassy-route.avif',
  requirements: route31Requirements,
}

export const route31ItemDiscoveries = createItemDiscoveries('route-31', route31Activity, [
  { itemId: 'hp-up', name: 'HP Up', chance: 5, message: 'Oh, a bottle of HP Up! That’ll come in handy.' },
  { itemId: 'battle-hyper-potion', name: 'Hyper Potion', chance: 10, message: 'A Hyper Potion! Someone must have dropped this.' },
])

export const route31LevelRange = {
  min: route30LevelRange.min + 1,
  max: route30LevelRange.max + 1,
}

export const roadToVioletCityDrop: Reward = {
  type: 'task_complete',
  targetId: roadToVioletCityTaskId,
  dropChance: 20,
  secret: true,
  requirements: [
    route31WadeWin,
    { type: 'task_completed', targetId: roadToVioletCityTaskId, inverse: true },
  ],
}

export const oddlyDressedManDrop: Reward = {
  type: 'task_complete',
  targetId: oddlyDressedManTaskId,
  dropChance: 5,
  secret: true,
  requirements: [{ type: 'task_completed', targetId: oddlyDressedManTaskId, inverse: true }],
}

const day: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
const night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function slot(speciesId: number, chance: number, time: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, requirements: [time] }
}

// Blend HGSS versions and fold morning into the 06:00–18:00 daytime pool.
// Round the daytime weights to whole percentages while keeping the total at 100.
export const route31Encounters: LocationEncounter[] = [
  slot(10, 18, day), // Caterpie
  slot(11, 7, day), // Metapod
  slot(13, 16, day), // Weedle
  slot(14, 6, day), // Kakuna
  slot(16, 25, day), // Pidgey
  slot(165, 8, day), // Ledyba
  slot(69, 20, day), // Bellsprout
  slot(69, 20, night), // Bellsprout
  slot(20, 40, night), // Raticate replaces Rattata
  slot(164, 25, night), // Noctowl replaces Hoothoot
  slot(167, 15, night), // Spinarak
]
