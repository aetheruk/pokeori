import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange } from '../../../dark-cave-east'
import type { FieldObservationConfig } from '../types'

export const darkCaveEastFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-field-observation',
    settings: {
      pokemonPool: darkCaveEastEncounters.map(({ speciesId, formId, chance }) => ({
        speciesId, formId, weight: chance,
      })),
      levelRange: darkCaveEastLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
