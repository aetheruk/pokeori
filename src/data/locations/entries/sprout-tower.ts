import { sproutTowerB2FActivity, sproutTowerB2FEncounters, SPROUT_TOWER_B2F_CATCH_ID, sproutTower2FActivity, sproutTower2FEncounters, sproutTower2FLevelRange } from '../../johto-sprout-tower'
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
  {
    ...sproutTowerB2FActivity,
    id: SPROUT_TOWER_B2F_CATCH_ID,
    encounters: sproutTowerB2FEncounters,
    levelRange: sproutTower2FLevelRange,
    timer: 20,
    rewards: [],
  },
]
