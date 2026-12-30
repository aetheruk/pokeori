import {
  ALPH_GRAFFITI_ARTIST_CATCH_ID,
  ALPH_OPPORTUNIST_ARTIST_TASK_ID,
  ALPH_OUTSIDE_CATCH_ID,
  alphArtistCaught,
  alphOutsideActivity,
  alphOutsideEncounters,
  alphOutsideLevelRange,
  alphOutsideItemDiscoveries,
} from '../../ruins-of-alph'
import type { Location } from '../../types'

export const ruinsOfAlphLocations: Location[] = [
  {
    ...alphOutsideActivity,
    id: ALPH_OUTSIDE_CATCH_ID,
    encounters: alphOutsideEncounters,
    levelRange: alphOutsideLevelRange,
    timer: 20,
    rewards: [
      ...alphOutsideItemDiscoveries.drops,
      { type: 'task_complete', targetId: 'chipped-dragon-fang-recipe', dropChance: 12 },
    ],
  },
  {
    ...alphOutsideActivity,
    id: ALPH_GRAFFITI_ARTIST_CATCH_ID,
    name: 'Catch the Graffiti Artist',
    description: 'There’s the Smeargle that’s been painting the ruins. Don’t let it slip away!',
    icon: { type: 'pokemon', id: '235' },
    keyEncounter: true,
    allowAlpha: false,
    requirements: [
      ...alphOutsideActivity.requirements,
      { type: 'task_completed', targetId: ALPH_OPPORTUNIST_ARTIST_TASK_ID },
      { ...alphArtistCaught, inverse: true },
    ],
    encounters: [{ speciesId: 235, formId: '235', chance: 100 }],
    levelRange: { min: 20, max: 20 },
    timer: 30,
    rewards: [],
  },
]
