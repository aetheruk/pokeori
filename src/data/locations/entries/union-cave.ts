import { unionCave1FActivity, unionCave1FEncounters, unionCave1FItemDiscoveries, unionCave1FLevelRange, unionCaveB1FActivity, unionCaveB1FEncounters, unionCaveB1FLevelRange, unionCaveFuriousFirebreatherDrop } from '../../union-cave'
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
  {
    ...unionCaveB1FActivity,
    id: 'union-cave-b1f-catch',
    encounters: unionCaveB1FEncounters,
    levelRange: unionCaveB1FLevelRange,
    timer: 20,
    rewards: [unionCaveFuriousFirebreatherDrop],
  },
]
