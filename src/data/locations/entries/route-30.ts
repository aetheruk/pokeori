import { route30Activity, route30Encounters, route30LevelRange } from '../../route-30'
import type { Location } from '../../types'

export const route30Locations: Location[] = [
  {
    ...route30Activity,
    id: 'route-30-catch',
    encounters: route30Encounters,
    levelRange: route30LevelRange,
    timer: 20,
    catchRateModifier: 30,
  },
]
