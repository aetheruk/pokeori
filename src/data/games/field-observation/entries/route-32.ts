import { route32Activity, route32Encounters, route32LevelRange } from '../../../route-32'
import type { FieldObservationConfig } from '../types'

export const route32FieldObservationEntries: FieldObservationConfig[] = [
  {
    ...route32Activity,
    id: 'route-32-field-observation',
    rewards: [],
    settings: {
      pokemonPool: route32Encounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: route32LevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
