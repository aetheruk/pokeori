import { route33Activity, route33Encounters, route33LevelRange, route33AnthonyDrop } from '../../route-33'
import type { Location } from '../../types'

export const route33Locations: Location[] = [
  {
    ...route33Activity,
    id: 'route-33-catch',
    encounters: route33Encounters,
    levelRange: route33LevelRange,
    timer: 20,
    rewards: [route33AnthonyDrop],
  },
]
