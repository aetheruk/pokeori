import { ilexForestActivity, ilexForestEncounters, ilexForestItemDiscoveries, ilexForestLevelRange } from '../../ilex-forest'
import type { Location } from '../../types'

export const ilexForestLocations: Location[] = [{
  ...ilexForestActivity,
  id: 'ilex-forest-catch',
  encounters: ilexForestEncounters,
  levelRange: ilexForestLevelRange,
  timer: 20,
  rewards: ilexForestItemDiscoveries.drops,
}]
