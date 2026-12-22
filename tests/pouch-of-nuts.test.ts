import { describe, expect, test } from 'bun:test'
import { fieldObservationGlobalItemEvents } from '@/data/games/field-observation/global-events'
import { FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL } from '@/data/games/field-observation/rewards'
import { items, getItemSpriteUrl } from '@/data/items'
import { authoredSkillGuideUnlocks } from '@/data/skills/guide'
import {
  buildFieldObservationNutPouchRewards,
  getFieldObservationDyeNuts,
} from '@/utilities/research/berry-drops'
import { rollFieldObservationGlobalItemEvents } from '@/utilities/research/field-observation-global-events'

const userData = (researchingLevel: number) =>
  ({
    inventory: [],
    pokemon: [],
    tcg: [],
    pokedex: [],
    completedTasks: [],
    battleResults: [],
    locationEncounterResults: [],
    gameResults: [],
    fieldResearchResults: [],
    user: { skills: { researching: { level: researchingLevel } } },
  }) as any

describe('Pouch of Apricorns', () => {
  test('joins the shared Field Research table at Researcher 31', () => {
    const event = fieldObservationGlobalItemEvents.find(
      (entry) => entry.id === 'global-field-observation-nut-pouch',
    )
    if (!event) throw new Error('Missing global Pouch of Apricorns event')

    expect(FIELD_OBSERVATION_NUT_POUCH_UNLOCK_LEVEL).toBe(31)
    expect(event).toMatchObject({
      itemId: 'pouch-of-nuts',
      weight: 3,
      requirements: [
        { type: 'skill_level', targetId: 'researching', count: 31 },
      ],
    })
    const roll = (researchingLevel: number) => rollFieldObservationGlobalItemEvents({
      events: [event],
      userData: userData(researchingLevel),
      category: 'Kanto',
      researchingLevel,
      random: () => 0.5,
    })
    expect(roll(30)).toEqual([])
    expect(roll(31)).toMatchObject([{ itemId: 'pouch-of-nuts', dropChance: 100 }])
  })

  test('uses the materials pouch sprite and opens for 3–5 Apricorns', () => {
    const pouch = items.find((item) => item.id === 'pouch-of-nuts')

    expect(pouch).toMatchObject({
      name: 'Pouch of Apricorns',
      spriteId: 'pouch-of-materials',
      effects: { grantRandomDyeNuts: { min: 3, max: 5 } },
    })
    expect(getItemSpriteUrl('pouch-of-nuts')).toBe(
      '/sprites/items/pouch-of-materials.avif',
    )
    expect(
      authoredSkillGuideUnlocks.find(
        (unlock) => unlock.itemId === 'pouch-of-nuts',
      ),
    ).toMatchObject({
      skillId: 'researching',
      level: 31,
      label: 'Pouch of Apricorns',
    })
  })

  test('dye items are displayed as Apricorns', () => {
    const expectedNames = {
      'nut-red': 'Red Apricorn',
      'nut-purple': 'Purple Apricorn',
      'nut-green': 'Green Apricorn',
      'nut-blue': 'Blue Apricorn',
      'nut-yellow': 'Yellow Apricorn',
      'nut-white': 'White Apricorn',
      'nut-black': 'Black Apricorn',
    }

    for (const [itemId, name] of Object.entries(expectedNames)) {
      expect(items.find((item) => item.id === itemId)?.name).toBe(name)
    }
  })

  test('chooses from unlocked dye colours with replacement', () => {
    expect(getFieldObservationDyeNuts(31)).toEqual([
      'nut-red',
      'nut-purple',
      'nut-green',
      'nut-blue',
      'nut-yellow',
    ])
    expect(getFieldObservationDyeNuts(40)).toEqual([
      'nut-red',
      'nut-purple',
      'nut-green',
      'nut-blue',
      'nut-yellow',
      'nut-white',
      'nut-black',
    ])

    const rewards = buildFieldObservationNutPouchRewards(5, 31, () => 0)
    expect(rewards).toHaveLength(5)
    expect(rewards).toEqual(
      Array.from({ length: 5 }, () => ({
        type: 'item',
        targetId: 'nut-red',
        quantity: 1,
        dropChance: 100,
      })),
    )
    expect(rewards.some((reward) => reward.targetId === 'razz-berry')).toBe(
      false,
    )
  })
})
