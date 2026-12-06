import { darkCaveWestActivity, darkCaveWestEncounters, darkCaveWestLevelRange } from '../../dark-cave-west'
import type { Location } from '../../types'

export const darkCaveWestLocations: Location[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-catch',
    encounters: darkCaveWestEncounters,
    levelRange: darkCaveWestLevelRange,
    timer: 20,
    catchRateModifier: 30,
  },
]
