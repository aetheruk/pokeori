import { slowpokeWellB1FActivity, slowpokeWellB1FEncounters, slowpokeWellB1FLevelRange, slowpokeWellYawnDrop } from '../../slowpoke-well'
import type { Location } from '../../types'

export const slowpokeWellLocations: Location[] = [
  {
    ...slowpokeWellB1FActivity,
    id: 'slowpoke-well-b1f-catch',
    encounters: slowpokeWellB1FEncounters,
    levelRange: slowpokeWellB1FLevelRange,
    timer: 20,
    rewards: [slowpokeWellYawnDrop],
  },
]
