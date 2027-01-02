import { createItemDiscoveries } from './item-discoveries'
import { AZALEA_MYSTERIOUS_GIRL_TASK_ID, route33LevelRange } from './route-33'
import type { LocationEncounter, TaskCondition, TaskIcon } from './types'

export const ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID = 'ilex-searching-far-and-wide'
export const ILEX_FAR_AND_FETCHD_TASK_ID = 'ilex-far-and-fetchd'

export const ilexForestRequirements: TaskCondition[] = [
  { type: 'task_completed', targetId: AZALEA_MYSTERIOUS_GIRL_TASK_ID },
]

export const ilexForestActivity = {
  name: 'Ilex Forest',
  description: 'Explore the ancient woodland beyond Azalea Town.',
  category: 'Johto',
  subCategory: 'Ilex Forest',
  icon: { type: 'local', id: '/sprites/tall_grass-v2.avif' } satisfies TaskIcon,
  background: '/backgrounds/johto-ilex-forest.avif',
  requirements: ilexForestRequirements,
}

export const ilexForestLevelRange = {
  min: route33LevelRange.min + 2,
  max: route33LevelRange.max + 2,
}

export const ilexForestDay: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
export const ilexForestNight: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function slot(speciesId: number, chance: number, time: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, requirements: [time] }
}

// Each time band totals 100%. Farfetch'd is present in both for its two named encounters.
export const ilexForestEncounters: LocationEncounter[] = [
  slot(44, 18, ilexForestDay), // Gloom
  slot(47, 16, ilexForestDay), // Parasect
  slot(49, 14, ilexForestDay), // Venomoth
  slot(83, 12, ilexForestDay), // Farfetch'd
  slot(274, 10, ilexForestDay), // Nuzleaf
  slot(541, 10, ilexForestDay), // Swadloon
  slot(585, 8, ilexForestDay), // Deerling
  slot(123, 5, ilexForestDay), // Scyther
  slot(275, 4, ilexForestDay), // Shiftry
  slot(470, 3, ilexForestDay), // Leafeon
  slot(44, 16, ilexForestNight), // Gloom
  slot(47, 14, ilexForestNight), // Parasect
  slot(168, 14, ilexForestNight), // Ariados
  slot(164, 12, ilexForestNight), // Noctowl
  slot(83, 12, ilexForestNight), // Farfetch'd
  slot(755, 10, ilexForestNight), // Morelull
  slot(756, 9, ilexForestNight), // Shiinotic
  slot(708, 8, ilexForestNight), // Phantump
  slot(709, 3, ilexForestNight), // Trevenant
  slot(429, 2, ilexForestNight), // Mismagius
]

export const ilexForestItemDiscoveries = createItemDiscoveries('ilex-forest', ilexForestActivity, [
  { itemId: 'tiny-mushroom', name: 'Tiny Mushroom', chance: 10, message: 'A little mushroom growing between the roots. I’ll take that with me.' },
  { itemId: 'big-mushroom', name: 'Big Mushroom', chance: 5, message: 'Whoa, that’s a big mushroom! This forest must be perfect for them.' },
  { itemId: 'ether', name: 'Ether', chance: 5, message: 'An Ether tucked away under a fallen branch. That’ll come in handy.' },
  { itemId: 'x-attack', name: 'X Attack', chance: 10, message: 'An X Attack! Another Trainer must have dropped it.' },
  { itemId: 'revive', name: 'Revive', chance: 5, message: 'A Revive! I’m sure I’ll need this at some point.' },
])
