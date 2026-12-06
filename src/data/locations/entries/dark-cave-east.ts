import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange, darkCaveGlimmerDrop } from '../../dark-cave-east'
import type { Location } from '../../types'

export const darkCaveEastLocations: Location[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-catch',
    rewards: [darkCaveGlimmerDrop],
    encounters: darkCaveEastEncounters,
    levelRange: darkCaveEastLevelRange,
    timer: 20,
    catchRateModifier: 30,
  },
]
