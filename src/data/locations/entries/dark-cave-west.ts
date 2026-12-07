import { darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop, darkCaveWestActivity, darkCaveWestEncounters, darkCaveWestLevelRange } from '../../dark-cave-west'
import type { Location } from '../../types'

export const darkCaveWestLocations: Location[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-catch',
    rewards: [darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop],
    encounters: darkCaveWestEncounters,
    levelRange: darkCaveWestLevelRange,
    timer: 20,
    catchRateModifier: 30,
  },
]
