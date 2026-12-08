import {
  chikoritaDiscoveryReward,
  noctowlSightingReward,
  route29Activity,
  route29Encounters,
  route29LevelRange,
  route29MarillReward,
} from '../../../route-29'
import type { FieldObservationConfig } from '../types'

export const route29FieldObservationEntries: FieldObservationConfig[] = [
  {
    ...route29Activity,
    id: 'route-29-field-observation',
    rewards: [route29MarillReward(15), noctowlSightingReward, chikoritaDiscoveryReward],
    settings: {
      pokemonPool: route29Encounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: route29LevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
