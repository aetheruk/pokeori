import { route30Activity, route30Encounters, route30FlyingFishTaskId, route30LevelRange } from '../../../route-30'
import type { FieldObservationConfig } from '../types'

export const route30FieldObservationEntries: FieldObservationConfig[] = [
  {
    ...route30Activity,
    id: 'route-30-field-observation',
    rewards: [{ type: 'task_complete', targetId: route30FlyingFishTaskId, dropChance: 5, secret: true }],
    settings: {
      pokemonPool: route30Encounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: route30LevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
