import { createItemDiscoveries } from './item-discoveries'
import { route32LevelRange } from './route-32'
import type { LocationEncounter, TaskCondition, TaskIcon } from './types'

export const ALPH_RESEARCH_RUINED_TASK_ID = 'route-32-research-ruined'
export const ALPH_OUTSIDE_CATCH_ID = 'ruins-of-alph-outside-catch'
export const ALPH_OUTSIDE_RESEARCH_ID = 'ruins-of-alph-outside-field-observation'
export const ALPH_ROCK_SMASH_ID = 'ruins-of-alph-outside-rock-smash'
export const ALPH_OPPORTUNIST_ARTIST_TASK_ID = 'ruins-of-alph-opportunist-artist'
export const ALPH_GRAFFITI_ARTIST_CATCH_ID = 'ruins-of-alph-graffiti-artist-catch'
export const ALPH_RELIEVED_RESEARCHER_TASK_ID = 'ruins-of-alph-relieved-researcher'

export const alphArtistCaught = {
  type: 'location_encounter_result',
  targetId: ALPH_GRAFFITI_ARTIST_CATCH_ID,
  battleStatus: 'win',
  count: 1,
} satisfies TaskCondition

export const alphResearchMilestone = {
  type: 'field_research_result',
  targetId: ALPH_OUTSIDE_RESEARCH_ID,
  battleStatus: 'win',
  count: 10,
} satisfies TaskCondition

export const alphOutsideActivity = {
  name: 'Ruins of Alph (Outside)',
  description: 'Explore the grounds and the grassy paths around the ancient ruins.',
  category: 'Johto',
  subCategory: 'Ruins of Alph',
  background: '/backgrounds/johto-ruins-of-alph.avif',
  icon: { type: 'pokemon', id: '177' } satisfies TaskIcon,
  requirements: [
    { type: 'task_completed', targetId: ALPH_RESEARCH_RUINED_TASK_ID },
  ] satisfies TaskCondition[],
}

export const alphOutsideItemDiscoveries = createItemDiscoveries('ruins-of-alph-outside', alphOutsideActivity, [
  { itemId: 'nugget', name: 'Nugget', chance: 5, message: 'Whoa, a Nugget! That’s quite a find.' },
  { itemId: 'tiny-mushroom', name: 'Tiny Mushroom', chance: 10, message: 'Oh, a little mushroom! I’ll take that with me.' },
  { itemId: 'big-mushroom', name: 'Big Mushroom', chance: 5, message: 'Wow, that’s a huge mushroom! I’ll take it with me.' },
])

export const alphOutsideLevelRange = route32LevelRange

function slot(speciesId: number, chance: number, requirements?: TaskCondition[]): LocationEncounter {
  return { speciesId, formId: String(speciesId), chance, ...(requirements ? { requirements } : {}) }
}

// Xatu is 2% in either pool. Divide the remaining weight evenly among the
// four regulars after setting aside 10% for Smeargle once the artist is caught.
export const alphOutsideEncounters: LocationEncounter[] = [
  slot(178, 2),
  ...[177, 50, 32, 29].flatMap((id) => [
    slot(id, 24.5, [{ ...alphArtistCaught, inverse: true }]),
    slot(id, 22, [alphArtistCaught]),
  ]),
  slot(235, 10, [alphArtistCaught]),
]
