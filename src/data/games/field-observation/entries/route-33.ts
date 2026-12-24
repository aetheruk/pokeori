import { route33Activity, route33Encounters, route33LevelRange, route33AnthonyDrop } from '../../../route-33'
import type { FieldObservationConfig } from '../types'

export const route33FieldObservationEntries: FieldObservationConfig[] = [
  {
    ...route33Activity,
    id: 'route-33-field-observation',
    rewards: [route33AnthonyDrop],
    settings: {
      pokemonPool: route33Encounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId, formId, weight: chance, requirements,
      })),
      levelRange: route33LevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
