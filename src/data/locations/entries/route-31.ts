import { oddlyDressedManDrop, roadToVioletCityDrop, route31Activity, route31Encounters, route31LevelRange, route31ItemDiscoveries } from '../../route-31'
import type { Location } from '../../types'

export const route31Locations: Location[] = [
  {
    ...route31Activity,
    id: 'route-31-catch',
    encounters: route31Encounters,
    levelRange: route31LevelRange,
    timer: 20,
    rewards: [roadToVioletCityDrop, oddlyDressedManDrop, ...route31ItemDiscoveries.drops],
  },
]
