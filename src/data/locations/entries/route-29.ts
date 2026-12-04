import { route29Activity, route29Encounters, route29LevelRange, route29MarillReward } from '../../route-29'
import type { Location } from '../../types'

export const route29Locations: Location[] = [
  {
    ...route29Activity,
    id: 'route-29-catch',
    encounters: route29Encounters,
    levelRange: route29LevelRange,
    timer: 20,
    catchRateModifier: 30,
    rewards: [route29MarillReward(15)],
  },
]
