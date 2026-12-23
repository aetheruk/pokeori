import { oddlyDressedManDrop, roadToVioletCityDrop, route31Activity, route31Encounters, route31LevelRange, route31ItemDiscoveries } from '../../../route-31'
import type { FieldObservationConfig } from '../types'

export const route31FieldObservationEntries: FieldObservationConfig[] = [
  {
    ...route31Activity,
    id: 'route-31-field-observation',
    rewards: [roadToVioletCityDrop, oddlyDressedManDrop, ...route31ItemDiscoveries.drops],
    settings: {
      pokemonPool: route31Encounters.map(({ speciesId, formId, chance, requirements }) => ({
        speciesId,
        formId,
        weight: chance,
        requirements,
      })),
      levelRange: route31LevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
