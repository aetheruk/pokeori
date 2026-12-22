import { route29LevelRange } from './route-29'
import type { LocationEncounter, TaskCondition, TaskIcon } from './types'

const icon: TaskIcon = { type: 'local', id: '/sprites/tall_grass-v2.avif' }
export const cherrygroveSalesmanTaskId = 'cherrygrove-traveling-salesman'
export const route30JohnPokemonTaskId = 'route-30-reaching-john-pokemon'
export const route30MrPokemonHouseTaskId = 'route-30-mr-pokemons-house'
export const route30FlyingFishTaskId = 'route-30-flying-fish'
export const route30MikeyBattleId = 'route-30-youngster-mikey'
export const route30DonBattleId = 'route-30-bug-catcher-don'
export const route30JoeyTaskId = 'route-30-an-old-friend'
export const route30JoeyBattleId = 'route-30-youngster-joey'
export const route30RattataRunId = 'route-30-rattata-run-hard'
export const joeyBestFriendTitleId = 'joey-friend'
const requirements: TaskCondition[] = [
  { type: 'task_completed', targetId: cherrygroveSalesmanTaskId },
]

export const route30Activity = {
  name: 'Route 30',
  description: 'Head north from Cherrygrove City towards Mr. Pokémon’s house.',
  category: 'Johto',
  subCategory: 'Cherrygrove City',
  icon,
  background: '/backgrounds/grassy-route.avif',
  requirements,
  rewards: [],
}

export const route30LevelRange = {
  min: route29LevelRange.min + 1,
  max: route29LevelRange.max + 1,
}

const day: TaskCondition = { type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }
const night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }

function slot(speciesId: number, chance: number, time: TaskCondition): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, requirements: [time] }
}

// Blend the version-specific grass tables into one pool per Johto time band.
// Day combines the morning and daytime tables, rounded to whole percentages.
// The old Pidgey share is split between Pidgeotto and the rarer Pidgeot.
export const route30Encounters: LocationEncounter[] = [
  slot(11, 21, day), // Metapod
  slot(12, 6, day), // Butterfree
  slot(14, 21, day), // Kakuna
  slot(15, 6, day), // Beedrill
  slot(17, 30, day), // Pidgeotto
  slot(18, 8, day), // Pidgeot
  slot(165, 8, day), // Ledyba
  slot(20, 40, night), // Raticate
  slot(163, 45, night), // Hoothoot
  slot(167, 15, night), // Spinarak
]
