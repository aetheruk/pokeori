import { slowpokeWellB1FActivity, slowpokeWellB1FEncounters, slowpokeWellB1FLevelRange, slowpokeWellYawnDrop, slowpokeWellB2FActivity, slowpokeWellB2FEncounters, slowpokeWellB2FLevelRange, slowpokeWellBarbarianDrop } from '../../../slowpoke-well'
import type { FieldObservationConfig } from '../types'

export const slowpokeWellFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...slowpokeWellB1FActivity,
    id: 'slowpoke-well-b1f-field-observation',
    rewards: [slowpokeWellYawnDrop],
    settings: {
      pokemonPool: slowpokeWellB1FEncounters.map(({ speciesId, formId, chance }) => ({ speciesId, formId, weight: chance })),
      levelRange: slowpokeWellB1FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
  {
    ...slowpokeWellB2FActivity,
    id: 'slowpoke-well-b2f-field-observation',
    rewards: [slowpokeWellBarbarianDrop],
    settings: {
      pokemonPool: slowpokeWellB2FEncounters.map(({ speciesId, formId, chance }) => ({ speciesId, formId, weight: chance })),
      levelRange: slowpokeWellB2FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
