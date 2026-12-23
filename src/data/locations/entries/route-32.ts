import { route32Activity, route32Encounters, route32ItemDiscoveryDrops, route32LevelRange } from '../../route-32'
import { route32TrainerDrops } from '../../route-32-trainers'
import type { Location } from '../../types'

export const route32Locations: Location[] = [
  {
    ...route32Activity,
    id: 'route-32-catch',
    encounters: route32Encounters,
    levelRange: route32LevelRange,
    timer: 20,
    rewards: [...route32TrainerDrops, ...route32ItemDiscoveryDrops],
  },
]
