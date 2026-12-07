import { darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop, darkCaveWestActivity, darkCaveWestEncounters, darkCaveWestLevelRange } from '../../../dark-cave-west'
import type { FieldObservationConfig } from '../types'

export const darkCaveWestFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-field-observation',
    rewards: [darkCaveCrumblingRocksDrop, darkCaveSlightGlimmerDrop],
    settings: {
      pokemonPool: darkCaveWestEncounters.map(({ speciesId, formId, chance }) => ({
        speciesId, formId, weight: chance,
      })),
      levelRange: darkCaveWestLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
