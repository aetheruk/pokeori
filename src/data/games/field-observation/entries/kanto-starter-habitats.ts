import { getStarterHabitatActivity, kantoStarterHabitats } from '../../../kanto-starter-habitats'
import type { FieldObservationConfig } from '../types'

export const kantoStarterHabitatResearch: FieldObservationConfig[] = kantoStarterHabitats.map((habitat) => ({
  ...getStarterHabitatActivity(habitat),
  id: `${habitat.id}-field-observation`,
  rewards: [],
  settings: {
    pokemonPool: habitat.encounters.map(({ speciesId, formId, chance }) => ({
      speciesId, formId, weight: chance,
    })),
    levelRange: habitat.levelRange,
    timeLimit: 12,
    answerTimeLimit: 12,
    difficulty: 2,
  },
}))
