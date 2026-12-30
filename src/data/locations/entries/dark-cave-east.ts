import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange, darkCaveGlimmerDrop } from '../../dark-cave-east'
import { darkCaveSlightGlimmerDrop } from '../../dark-cave-west'
import type { Location } from '../../types'

export const darkCaveEastLocations: Location[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-catch',
    rewards: [
      darkCaveGlimmerDrop,
      darkCaveSlightGlimmerDrop,
      { type: 'task_complete', targetId: 'chipped-glasses-recipe', dropChance: 12 },
    ],
    encounters: darkCaveEastEncounters,
    levelRange: darkCaveEastLevelRange,
    timer: 20,
  },
]
