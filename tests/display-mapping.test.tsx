import { describe, expect, test } from 'bun:test'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { mapCriteriaToDisplayItem } from '@/components/game/shared/criteria-mapping'
import { mapRewardToDisplayItem } from '@/components/game/shared/reward-mapping'
import { ItemSprite } from '@/components/ui/item-sprite'
import { getTaskById } from '@/data/tasks'

describe('display mapping copy', () => {
  test('Primo’s egg handover criterion matches the action button', () => {
    const requirement = mapCriteriaToDisplayItem({ type: 'egg_owned', count: 1, consume: true })

    expect(requirement.label).toBe('Hand Over Egg')
  })

  test('consumed item and currency criteria say Hand Over', () => {
    const itemRequirement = mapCriteriaToDisplayItem({
      type: 'item_owned',
      targetId: 'battle-potion',
      count: 2,
      consume: true,
    })
    const currencyRequirement = mapCriteriaToDisplayItem({
      type: 'currency_owned',
      targetId: 'pokedollars',
      count: 2,
      consume: true,
    })

    expect(itemRequirement.label).toBe('Hand Over 2x Potion')
    expect(currencyRequirement.label).toBe('Hand Over 2x PokeDollars')
  })

  test('non-consuming item and currency requirements say Own', () => {
    const itemRequirement = mapCriteriaToDisplayItem({
      type: 'item_owned',
      targetId: 'battle-potion',
      count: 2,
    })
    const currencyRequirement = mapCriteriaToDisplayItem({
      type: 'currency_owned',
      targetId: 'pokedollars',
      count: 2,
    })
    const pokemonRequirement = mapCriteriaToDisplayItem({
      type: 'pokemon_owned',
      targetId: 25,
      count: 1,
    })

    expect(itemRequirement.label).toBe('Own 2x Potion')
    expect(currencyRequirement.label).toBe('Own 2x PokeDollars')
    expect(pokemonRequirement.label).toBe('Own Pikachu')
  })

  test('Pokemon collection requirements identify Alpha Pokemon', () => {
    const requirement = mapCriteriaToDisplayItem({
      type: 'pokemon_owned',
      targetId: 25,
      count: 1,
      pokemonCriteria: { isAlpha: true },
    })

    expect(requirement.label).toBe('Own Alpha Pikachu')
  })

  test('companion and battle-team requirements identify Alpha Pokemon', () => {
    const companionRequirement = mapCriteriaToDisplayItem({
      type: 'companion',
      companionCheck: { isAlpha: true },
    })
    const battleTeamRequirement = mapCriteriaToDisplayItem({
      type: 'battle_team',
      battleTeamCheck: { position: 'any', isAlpha: true },
    })

    expect(companionRequirement.label).toBe('Set an Alpha Pokemon as your companion')
    expect(battleTeamRequirement.label).toBe('Put Alpha Pokemon on your battle team')
  })

  test('location and wild battle result criteria use activity-specific language', () => {
    const catchRequirement = mapCriteriaToDisplayItem({
      type: 'location_encounter_result',
      targetId: 'route-6',
      count: 3,
    })
    const battleRequirement = mapCriteriaToDisplayItem({
      type: 'battle_result',
      targetId: 'route-6-battle',
      battleStatus: 'win',
      count: 3,
    })

    expect(catchRequirement.label).toBe('Catch 3 Pokemon on Route 6')
    expect(battleRequirement.label).toBe('Defeat 3 Pokemon on Route 6')
  })

  test('single-species catch areas name the Pokemon being caught', () => {
    const requirement = mapCriteriaToDisplayItem({
      type: 'location_encounter_result',
      targetId: 'charmander-den',
      count: 1,
    })

    expect(requirement.label).toBe('Catch Charmander in (Not) Cerulean Cave')
  })

  test('content prerequisites use content icons instead of generic requirement icons', () => {
    const requirement = mapCriteriaToDisplayItem({
      type: 'task_completed',
      targetId: 'charred-hiker-3',
    })
    const reward = mapRewardToDisplayItem(
      {
        type: 'task_complete',
        targetId: 'charred-hiker-4',
      },
      { checkRequirements: () => true, completedTasks: [], getTaskDef: getTaskById },
    )

    expect(requirement.label).toBe('Complete (Not) Cerulean Cave')
    expect((requirement.icon as any).type).toBe(TaskIconDisplay)
    expect(reward?.label).toBe('Unlock: A CHARming Culprit')
    expect((reward!.icon as any).type).toBe(TaskIconDisplay)
  })

  test('secret task-complete rewards do not reveal their icons', () => {
    const reward = mapRewardToDisplayItem(
      {
        type: 'task_complete',
        targetId: 'cerulean-city-complete',
        secret: true,
      },
      { checkRequirements: () => true, completedTasks: [], getTaskDef: getTaskById },
    )

    expect(reward?.label).toBe('Secret to Unlock')
    expect(reward?.subLabel).toBe('')
    expect((reward!.icon as any).type).not.toBe(TaskIconDisplay)

    const targetSecretReward = mapRewardToDisplayItem(
      {
        type: 'task_complete',
        targetId: 'mt-moon-strange-wall',
      },
      { checkRequirements: () => true, completedTasks: [], getTaskDef: getTaskById },
    )

    expect(targetSecretReward?.label).toBe('Secret to Unlock')
    expect((targetSecretReward!.icon as any).type).not.toBe(TaskIconDisplay)
  })

  test('Safari discovery rewards remain visibly secret before their Field Research drop', () => {
    const reward = mapRewardToDisplayItem(
      {
        type: 'task_complete',
        targetId: 'safari-discovery-east',
        dropChance: 25,
      },
      { checkRequirements: (requirements) => (requirements?.length || 0) === 0, completedTasks: [], getTaskDef: getTaskById },
    )

    expect(reward?.label).toBe('Secret to Unlock')
  })

  test('companion criteria can use authored requirement copy', () => {
    const requirement = mapCriteriaToDisplayItem({
      type: 'companion',
      count: 1,
      companionCheck: {
        speciesId: 25,
        formId: '25',
        minLevel: 20,
      },
      label: 'Bring a Level 20 Pikachu to start the power supply',
    })

    expect(requirement.label).toBe('Bring a Level 20 Pikachu to start the power supply')
    expect(requirement.subLabel).toBe('Active Companion')
  })

  test('companion service rewards use visible, specific reward icons', () => {
    const friendship = mapRewardToDisplayItem({
      type: 'active_companion_friendship',
      quantity: 25,
    })
    const research = mapRewardToDisplayItem({
      type: 'active_companion_research_xp',
      quantity: 25,
    })

    expect(friendship?.label).toBe('Companion Friendship +25')
    expect(friendship?.icon).toBeTruthy()
    expect(friendship?.subLabel).toBe('Active Companion')
    expect(research?.label).toBe('Companion Research XP +25')
    expect(research?.icon).toBeTruthy()
    expect(research?.subLabel).toBe('Active Companion')
  })

  test('expedition Safari Ball rewards use the Safari Ball sprite', () => {
    const reward = mapRewardToDisplayItem({
      type: 'expedition_safari_balls',
      quantity: { min: 1, max: 3 },
    })

    expect(reward?.label).toBe('Safari Ball x1-3')
    expect(reward?.subLabel).toBe('Added to this expedition')
    expect((reward?.icon as any)?.props.children.type).toBe(ItemSprite)
    expect((reward?.icon as any)?.props.children.props.itemId).toBe('safari-ball')
  })

  test('Pokemon storage and PC box rewards use the Poke Ball sprite', () => {
    for (const rewardType of ['increase_max_pokemon', 'increase_max_boxes']) {
      const reward = mapRewardToDisplayItem({
        type: rewardType,
        quantity: 1,
      })

      expect((reward?.icon as any)?.props.children.type).toBe(ItemSprite)
      expect((reward?.icon as any)?.props.children.props.itemId).toBe('poke-ball')
    }
  })

  test('guild XP rewards use the target guild name', () => {
    const reward = mapRewardToDisplayItem({
      type: 'guild_xp',
      targetId: 'underground-society',
      quantity: 5,
    })

    expect(reward?.label).toBe('Underground Society XP x5')
  })

  test('guild membership rewards use the guild name and icon', () => {
    const reward = mapRewardToDisplayItem({
      type: 'guild_membership',
      targetId: 'underground-society',
    })

    expect(reward?.label).toBe('Underground Society Membership')
    expect((reward?.icon as any)?.type).toBe(TaskIconDisplay)
    expect((reward?.icon as any)?.props.icon).toEqual({
      type: 'trainer',
      id: 'tcg-maniac-m',
    })
  })

  test('set collection criteria use set names without duplicating progress counts', () => {
    const requirement = mapCriteriaToDisplayItem({
      type: 'card_collected_set',
      targetId: 'base3',
      count: 40,
    })

    expect(requirement.label).toBe('Fossil Collection')
    expect(requirement.subLabel).toBe('Collection Requirement')
  })
})
