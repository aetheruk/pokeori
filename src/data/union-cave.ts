import { createItemDiscoveries } from './item-discoveries'
import { route32LevelRange } from './route-32'
import type { LocationEncounter, TaskCondition, TaskIcon } from './types'

export const UNION_CAVE_SHADY_SELLER_TASK_ID = 'union-cave-shady-seller'
export const UNION_CAVE_TRAVERSALS = [
  'union-cave-traversing-1',
  'union-cave-traversing-2',
  'union-cave-traversing-3',
] as const
export const UNION_CAVE_DISTANCE_TASK_ID = 'union-cave-something-in-the-distance'
export const UNION_CAVE_EXIT_TASK_ID = 'union-cave-exiting'

export const unionCaveTraversalWin = (id: string): TaskCondition => ({
  type: 'game_result', targetId: id, battleStatus: 'win', count: 1,
})

export function unionCaveTraversalRequirements(index: number): TaskCondition[] {
  return [
    { type: 'task_completed', targetId: UNION_CAVE_SHADY_SELLER_TASK_ID },
    ...(index > 0 ? [unionCaveTraversalWin(UNION_CAVE_TRAVERSALS[index - 1]!)] : []),
    { ...unionCaveTraversalWin(UNION_CAVE_TRAVERSALS[index]!), inverse: true },
  ]
}

export const unionCave1FActivity = {
  name: 'Union Cave 1F',
  description: 'Explore the rocky tunnels and quiet pools on the first floor of Union Cave.',
  category: 'Johto',
  subCategory: 'Union Cave',
  background: '/backgrounds/johto-union-cave.avif',
  icon: { type: 'pokemon', id: '95' } satisfies TaskIcon,
  requirements: [{ type: 'task_completed', targetId: UNION_CAVE_SHADY_SELLER_TASK_ID }] satisfies TaskCondition[],
}

export const unionCave1FLevelRange = route32LevelRange

export const unionCave1FEncounters: LocationEncounter[] = [
  { speciesId: 27, formId: '27', chance: 17 }, // Sandshrew
  { speciesId: 28, formId: '28', chance: 5 }, // Sandslash
  { speciesId: 19, formId: '10091', chance: 17 }, // Alolan Rattata
  { speciesId: 42, formId: '42', chance: 17 }, // Golbat
  { speciesId: 41, formId: '41', chance: 17 }, // Zubat
  { speciesId: 74, formId: '74', chance: 17 }, // Geodude
  { speciesId: 95, formId: '95', chance: 8 }, // Onix
  { speciesId: 208, formId: '208', chance: 2 }, // Steelix
]

export const unionCaveB1FActivity = {
  ...unionCave1FActivity,
  name: 'Union Cave B1F',
  description: 'The tunnels descend into a larger cavern, with deep pools blocking the way further down.',
  icon: { type: 'pokemon', id: '75' } satisfies TaskIcon,
  requirements: [unionCaveTraversalWin(UNION_CAVE_TRAVERSALS[1])],
}

export const unionCaveB1FLevelRange = { ...unionCave1FLevelRange }
export const unionCaveB1FEncounters: LocationEncounter[] = [
  { speciesId: 28, formId: '28', chance: 5 }, // Sandslash
  { speciesId: 42, formId: '42', chance: 24 }, // Golbat
  { speciesId: 169, formId: '169', chance: 1 }, // Crobat
  { speciesId: 75, formId: '75', chance: 25 }, // Graveler
  { speciesId: 20, formId: '20', chance: 25 }, // Raticate
  { speciesId: 95, formId: '95', chance: 20 }, // Onix
]

export const unionCave1FItemDiscoveries = createItemDiscoveries('union-cave-1f', unionCave1FActivity, [
  { itemId: 'x-attack', name: 'X Attack', chance: 10, message: 'An X Attack! Someone must have been training down here.' },
  { itemId: 'x-speed', name: 'X Speed', chance: 10, message: 'An X Speed! Guess someone was in a hurry.' },
  { itemId: 'x-defense', name: 'X Defense', chance: 10, message: 'An X Defense, tucked away between the rocks.' },
  { itemId: 'big-pearl', name: 'Big Pearl', chance: 5, message: 'Whoa, that’s a pretty big pearl! I wonder how it ended up here.' },
  { itemId: 'calcium', name: 'Calcium', chance: 5, message: 'A bottle of Calcium! That should come in handy.' },
  { itemId: 'ether', name: 'Ether', chance: 5, message: 'An Ether! I could do with one of those.' },
])
