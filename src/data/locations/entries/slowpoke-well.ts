import { slowpokeWellB1FActivity, slowpokeWellB1FEncounters, slowpokeWellB1FLevelRange, slowpokeWellYawnDrop, slowpokeWellB2FActivity, slowpokeWellB2FEncounters, slowpokeWellB2FLevelRange, slowpokeWellBarbarianDrop } from '../../slowpoke-well'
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
  {
    ...slowpokeWellB2FActivity,
    id: 'slowpoke-well-b2f-catch',
    encounters: slowpokeWellB2FEncounters,
    levelRange: slowpokeWellB2FLevelRange,
    timer: 20,
    rewards: [slowpokeWellBarbarianDrop],
  },
]
