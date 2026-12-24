import { unionCave1FActivity, unionCave1FEncounters, unionCave1FItemDiscoveries, unionCave1FLevelRange, unionCaveB1FActivity, unionCaveB1FEncounters, unionCaveB1FLevelRange, unionCaveFuriousFirebreatherDrop } from '../../../union-cave'
import type { FieldObservationConfig } from '../types'

export const unionCaveFieldObservationEntries: FieldObservationConfig[] = [
  {
    ...unionCave1FActivity,
    id: 'union-cave-1f-field-observation',
    rewards: unionCave1FItemDiscoveries.drops,
    settings: {
      pokemonPool: unionCave1FEncounters.map(({ speciesId, formId, chance }) => ({
        speciesId, formId, weight: chance,
      })),
      levelRange: unionCave1FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
  {
    ...unionCaveB1FActivity,
    id: 'union-cave-b1f-field-observation',
    rewards: [unionCaveFuriousFirebreatherDrop],
    settings: {
      pokemonPool: unionCaveB1FEncounters.map(({ speciesId, formId, chance, requirements }) => ({ speciesId, formId, weight: chance, requirements })),
      levelRange: unionCaveB1FLevelRange,
      timeLimit: 12,
      answerTimeLimit: 12,
      difficulty: 2,
    },
  },
]
