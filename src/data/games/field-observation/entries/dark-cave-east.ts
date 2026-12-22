import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange, darkCaveGlimmerDrop } from '../../../dark-cave-east'
import { darkCaveSlightGlimmerDrop } from '../../../dark-cave-west'
import type { FieldObservationConfig } from '../types'

export const darkCaveEastFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-field-observation',
    rewards: [darkCaveGlimmerDrop, darkCaveSlightGlimmerDrop],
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
