import { ilexForestActivity, ilexForestEncounters, ilexForestItemDiscoveries, ilexForestLevelRange } from '../../../ilex-forest'
import type { FieldObservationConfig } from '../types'

export const ilexForestFieldObservationEntries: FieldObservationConfig[] = [{
  ...ilexForestActivity,
  id: 'ilex-forest-field-observation',
  rewards: ilexForestItemDiscoveries.drops,
  settings: {
    pokemonPool: ilexForestEncounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId, formId, weight: chance, requirements,
    })),
    levelRange: ilexForestLevelRange,
    timeLimit: 12,
    answerTimeLimit: 12,
    difficulty: 2,
  },
}]
