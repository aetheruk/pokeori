import { createItemDiscoveries } from './item-discoveries'
import { route32LevelRange } from './route-32'
import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const UNION_CAVE_SHADY_SELLER_TASK_ID = 'union-cave-shady-seller'
export const UNION_CAVE_TRAVERSALS = [
  'union-cave-traversing-1',
  'union-cave-traversing-2',
  'union-cave-traversing-3',
] as const
export const UNION_CAVE_DISTANCE_TASK_ID = 'union-cave-something-in-the-distance'
export const UNION_CAVE_EXIT_TASK_ID = 'union-cave-exiting'
export const UNION_CAVE_FIREBREATHER_TASK_ID = 'union-cave-furious-firebreather'
export const UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID = 'union-cave-collapsed-corridor'
export const UNION_CAVE_DIG_GAME_ID = 'union-cave-what-cave-in'
export const UNION_CAVE_CORRIDOR_GAME_ID = 'union-cave-exploring-corridor'
export const UNION_CAVE_TINY_FLICKER_TASK_ID = 'union-cave-tiny-flicker'
export const UNION_CAVE_TYPHLOSION_BATTLE_ID = 'union-cave-corridor-typhlosion'

export const unionCaveFuriousFirebreatherDrop: Reward = {
  type: 'task_complete',
  targetId: UNION_CAVE_FIREBREATHER_TASK_ID,
  dropChance: 10,
  secret: true,
  requirements: [{ type: 'task_completed', targetId: UNION_CAVE_FIREBREATHER_TASK_ID, inverse: true }],
}

export const unionCaveTinyFlickerComplete: TaskCondition = {
  type: 'task_completed', targetId: UNION_CAVE_TINY_FLICKER_TASK_ID,
}

export const unionCaveXLOnix: TaskCondition = {
  type: 'companion',
  companionCheck: { speciesId: 95, size: ['XL', 'XXL', 'XXXL'] },
  secret: true,
}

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
// Preserve the rare slots and the original pre-quest pool. After Tiny Flicker,
// make Cyndaquil a 10% encounter by trimming only the four common slots.
function b1fCommonSlot(speciesId: number, before: number, after: number): LocationEncounter[] {
  const slot = { speciesId, formId: String(speciesId) }
  return [
    { ...slot, chance: before, requirements: [{ ...unionCaveTinyFlickerComplete, inverse: true }] },
    { ...slot, chance: after, requirements: [unionCaveTinyFlickerComplete] },
  ]
}

export const unionCaveB1FEncounters: LocationEncounter[] = [
  { speciesId: 28, formId: '28', chance: 5 }, // Sandslash
  ...b1fCommonSlot(42, 24, 21.5), // Golbat
  { speciesId: 169, formId: '169', chance: 1 }, // Crobat
  ...b1fCommonSlot(75, 25, 22.5), // Graveler
  ...b1fCommonSlot(20, 25, 22.5), // Raticate
  ...b1fCommonSlot(95, 20, 17.5), // Onix
  { speciesId: 155, formId: '155', chance: 10, requirements: [unionCaveTinyFlickerComplete] },
]

export const unionCave1FItemDiscoveries = createItemDiscoveries('union-cave-1f', unionCave1FActivity, [
  { itemId: 'x-attack', name: 'X Attack', chance: 10, message: 'An X Attack! Someone must have been training down here.' },
  { itemId: 'x-speed', name: 'X Speed', chance: 10, message: 'An X Speed! Guess someone was in a hurry.' },
  { itemId: 'x-defense', name: 'X Defense', chance: 10, message: 'An X Defense, tucked away between the rocks.' },
  { itemId: 'big-pearl', name: 'Big Pearl', chance: 5, message: 'Whoa, that’s a pretty big pearl! I wonder how it ended up here.' },
  { itemId: 'calcium', name: 'Calcium', chance: 5, message: 'A bottle of Calcium! That should come in handy.' },
  { itemId: 'ether', name: 'Ether', chance: 5, message: 'An Ether! I could do with one of those.' },
])
