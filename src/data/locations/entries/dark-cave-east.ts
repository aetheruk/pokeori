import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange } from '../../dark-cave-east'
import type { Location } from '../../types'

export const darkCaveEastLocations: Location[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-catch',
    encounters: darkCaveEastEncounters,
    levelRange: darkCaveEastLevelRange,
    timer: 20,
    catchRateModifier: 30,
  },
]
