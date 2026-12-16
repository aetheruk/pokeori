import { SPROUT_TOWER_LOST_BALLOON_TASK_ID, sproutTowerB2FActivity, sproutTowerB2FEncounters, sproutTower2FActivity, sproutTower2FEncounters, sproutTower2FLevelRange } from '../../../johto-sprout-tower'
import type { FieldObservationConfig } from '../types'

export const sproutTowerFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...sproutTower2FActivity,
    id: 'sprout-tower-2f-field-observation',
    rewards: [{ type: 'task_complete', targetId: SPROUT_TOWER_LOST_BALLOON_TASK_ID, dropChance: 100, secret: true }],
    settings: {
      pokemonPool: sproutTower2FEncounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: sproutTower2FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
  {
    ...sproutTowerB2FActivity,
    id: 'sprout-tower-b2f-field-observation',
    rewards: [],
    settings: {
      pokemonPool: sproutTowerB2FEncounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: sproutTower2FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
