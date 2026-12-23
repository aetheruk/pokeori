import {
  ALPH_OPPORTUNIST_ARTIST_TASK_ID,
  ALPH_OUTSIDE_RESEARCH_ID,
  alphOutsideActivity,
  alphOutsideEncounters,
  alphOutsideLevelRange,
  alphOutsideItemDiscoveries,
  alphResearchMilestone,
} from '../../../ruins-of-alph'
import type { FieldObservationConfig } from '../types'

export const ruinsOfAlphFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...alphOutsideActivity,
    id: ALPH_OUTSIDE_RESEARCH_ID,
    rewards: [{
      type: 'task_complete',
      targetId: ALPH_OPPORTUNIST_ARTIST_TASK_ID,
      dropChance: 100,
      secret: true,
      requirements: [
        alphResearchMilestone,
        { type: 'task_completed', targetId: ALPH_OPPORTUNIST_ARTIST_TASK_ID, inverse: true },
      ],
    }, ...alphOutsideItemDiscoveries.drops],
    settings: {
      pokemonPool: alphOutsideEncounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: alphOutsideLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
