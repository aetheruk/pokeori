import { unionCave1FActivity, unionCave1FEncounters, unionCave1FItemDiscoveries, unionCave1FLevelRange } from '../../union-cave'
import type { Location } from '../../types'

export const unionCaveLocations: Location[] = [
  {
    ...unionCave1FActivity,
    id: 'union-cave-1f-catch',
    encounters: unionCave1FEncounters,
    levelRange: unionCave1FLevelRange,
    timer: 20,
    rewards: unionCave1FItemDiscoveries.drops,
  },
]
