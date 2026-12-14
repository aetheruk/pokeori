import type {
  FieldObservationGlobalItemEvent,
  FieldObservationGlobalPokemonEvent,
} from './types'
import {
  FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL,
  FIELD_OBSERVATION_RAZZ_UNLOCK_LEVEL,
} from './rewards'

const notOwned = (itemId: string) => ({
  type: 'item_owned' as const,
  targetId: itemId,
  inverse: true,
})
const clearBellRequirement = { type: 'item_owned' as const, targetId: 'clear-bell' }
const legendaryBirdResearcherRequirement = {
  type: 'skill_level' as const,
  targetId: 'researching',
  count: 50,
}
const legendaryBirdMythRequirement = {
  type: 'task_completed' as const,
  targetId: 'pallet-kanto-myths-mystery-of-the-branches',
}

export const fieldObservationGlobalPokemonEvents: FieldObservationGlobalPokemonEvent[] = [
  {
    id: 'field-observation-entei',
    speciesId: 244,
    formId: '244',
    odds: 256,
    requirements: [
      clearBellRequirement,
      notOwned('token-of-fire'),
      notOwned('lifeless-fire'),
      notOwned('concentrated-fire'),
    ],
  },
  {
    id: 'field-observation-raikou',
    speciesId: 243,
    formId: '243',
    odds: 256,
    requirements: [
      clearBellRequirement,
      notOwned('token-of-thunder'),
      notOwned('lifeless-thunder'),
      notOwned('concentrated-thunder'),
    ],
  },
  {
    id: 'field-observation-suicune',
    speciesId: 245,
    formId: '245',
    odds: 256,
    requirements: [
      clearBellRequirement,
      notOwned('token-of-water'),
      notOwned('lifeless-water'),
      notOwned('concentrated-water'),
    ],
  },
  {
    id: 'field-observation-moltres',
    speciesId: 146,
    formId: '146',
    odds: 256,
    requirements: [
      legendaryBirdResearcherRequirement,
      legendaryBirdMythRequirement,
      notOwned('flaming-twig'),
      notOwned('lifeless-flaming-branch'),
      notOwned('concentrated-flaming-branch'),
    ],
  },
  {
    id: 'field-observation-zapdos',
    speciesId: 145,
    formId: '145',
    odds: 256,
    requirements: [
      legendaryBirdResearcherRequirement,
      legendaryBirdMythRequirement,
      notOwned('charged-twig'),
      notOwned('lifeless-charged-branch'),
      notOwned('concentrated-charged-branch'),
    ],
  },
  {
    id: 'field-observation-articuno',
    speciesId: 144,
    formId: '144',
    odds: 256,
    requirements: [
      legendaryBirdResearcherRequirement,
      legendaryBirdMythRequirement,
      notOwned('frozen-twig'),
      notOwned('lifeless-frozen-branch'),
      notOwned('concentrated-frozen-branch'),
    ],
  },
]

const skill = (targetId: 'researching' | 'catching', count: number) => ({
  type: 'skill_level' as const,
  targetId,
  count,
})

/** Weights total 100 with every requirement met. Locked entries are excluded. */
export const fieldObservationGlobalItemEvents: FieldObservationGlobalItemEvent[] = [
  { id: 'global-field-observation-broken-ball', itemId: 'broken-ball-t1', weight: 28.75, filler: true },
  { id: 'global-field-observation-researchers-journal-page', itemId: 'researchers-journal-page', weight: 28 },
  { id: 'global-field-observation-researchers-journal-volume', itemId: 'researchers-journal-volume', weight: 10 },
  { id: 'global-field-observation-researchers-journal-archive', itemId: 'researchers-journal-archive', weight: 0.9 },
  { id: 'global-field-observation-researchers-journal-compendium', itemId: 'researchers-journal-compendium', weight: 0.35 },
  { id: 'global-field-observation-escape-rope', itemId: 'escape-rope', weight: 5 },
  {
    id: 'global-field-observation-razz-berry',
    itemId: 'razz-berry',
    weight: 6,
    requirements: [skill('researching', FIELD_OBSERVATION_RAZZ_UNLOCK_LEVEL)],
  },
  {
    id: 'global-field-observation-repel',
    itemId: 'repel',
    weight: 5,
    requirements: [skill('catching', 20)],
  },
  {
    id: 'global-field-observation-neutral-stone',
    itemId: 'neutral-stone',
    weight: 4,
    guaranteed: true,
    requirements: [skill('researching', 25), { type: 'task_completed', targetId: 'a-craftsmans-secret' }],
  },
  {
    id: 'global-field-observation-nut-pouch',
    itemId: 'pouch-of-nuts',
    weight: 3,
    requirements: [skill('researching', FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL)],
  },
  {
    id: 'global-field-observation-material-pouch',
    itemId: 'pouch-of-materials',
    weight: 3,
    requirements: [skill('researching', FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL)],
  },
  {
    id: 'global-field-observation-research-kit',
    itemId: 'research-kit',
    weight: 6,
    guaranteed: true,
    requirements: [skill('researching', 35)],
  },
]
