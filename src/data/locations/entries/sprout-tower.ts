import { sproutTower2FActivity, sproutTower2FEncounters, sproutTower2FLevelRange } from '../../johto-sprout-tower'
import type { Location } from '../../types'

export const sproutTowerLocations: Location[] = [
  {
    ...sproutTower2FActivity,
    id: 'sprout-tower-2f-catch',
    encounters: sproutTower2FEncounters,
    levelRange: sproutTower2FLevelRange,
    timer: 20,
    rewards: [],
  },
]
