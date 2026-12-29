import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { getArtisanRecipe, artisanRecipes } from '@/data/artisan'
import { items } from '@/data/items'
import { getItemSpriteUrl } from '@/data/items/sprite-source'
import { getTaskById } from '@/data/tasks'
import { shops } from '@/data/shops'
import { GOLDEN_APRICORN_ID, SILVER_APRICORN_ID } from '@/data/headbutt'
import { AZALEA_SLOW_SUCCESS_TASK_ID } from '@/data/slowpoke-well'
import { GS_BALL_ITEM_ID, KURT_APRICORN_RECIPES, KURT_MYTHICAL_BALL_TASK_ID, KURT_WORKSHOP_SHOP_ID, KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { checkTaskRequirements, checkTaskCriteria } from '@/utilities/tasks/task-logic'
import { checkShopRequirements, checkShopItemRequirements } from '@/utilities/shops/requirements'
import { getArtisanCraftRequiredLevel, resolveArtisanCraftMultiplier, resolveCraftRewards, scaleArtisanCosts, shouldConsumeCraftCosts, shouldFailCraft } from '@/utilities/artisan/rewards'
import { journalEntries } from '@/data/journal/journey-journal'

const stamp = (taskId: string) => ({ taskId, completedAt: '2026-12-29T00:00:00Z', count: 1 })
const snapshot = (completedTasks: string[] = [], itemIds: string[] = []) => ({
  user: { id: 'test' }, completedTasks: completedTasks.map(stamp),
  inventory: itemIds.map(itemId => ({ itemId, quantity: 1 })), pokemon: [],
}) as unknown as RequirementData
const shop = shops.find(s => s.id === KURT_WORKSHOP_SHOP_ID)!
const workshop = getTaskById(KURT_WORKSHOP_TASK_ID)!
const mythical = getTaskById(KURT_MYTHICAL_BALL_TASK_ID)!

describe('Kurt’s Workshop', () => {
  test('the workshop follows Slow Success and unlocks Kurt’s actual shop', () => {
    expect(workshop).toMatchObject({ name: 'Kurt’s Workshop', category: 'Johto', subCategory: 'Azalea Town', completeButtonText: 'Hey Kurt!', icon: { type: 'trainer', id: 'kurt' } })
    expect(checkTaskRequirements(snapshot(), workshop)).toBe(false)
    expect(checkTaskRequirements(snapshot([AZALEA_SLOW_SUCCESS_TASK_ID]), workshop)).toBe(true)
    expect(checkShopRequirements(snapshot([AZALEA_SLOW_SUCCESS_TASK_ID]), shop)).toBe(false)
    expect(checkShopRequirements(snapshot([KURT_WORKSHOP_TASK_ID]), shop)).toBe(true)
    expect(workshop.enterModal?.[0].buttons[0].text).toBe('{Trainer}')
    expect(workshop.enterModal?.at(-1)?.buttons[0].type).toBe('success')
    expect(journalEntries.findIndex(e => e.taskId === workshop.id)).toBeGreaterThan(journalEntries.findIndex(e => e.taskId === AZALEA_SLOW_SUCCESS_TASK_ID))
  })

  test('the seven one-time manual offers consume exactly 100 matching Apricorns and cannot charge twice', () => {
    expect(shop.items).toHaveLength(7)
    expect(KURT_APRICORN_RECIPES.map(r => [r.color, r.ballId])).toEqual([
      ['red', 'level-ball'], ['blue', 'lure-ball'], ['green', 'friend-ball'], ['white', 'fast-ball'],
      ['black', 'heavy-ball'], ['purple', 'dream-ball'], ['yellow', 'quick-ball'],
    ])
    for (const { color, ballId } of KURT_APRICORN_RECIPES) {
      const manualId = `${ballId}-manual`
      const offer = shop.items.find(i => i.id === manualId)!
      expect(offer.cost).toEqual([{ type: 'item', id: `nut-${color}`, amount: 100 }])
      expect(offer.stock).toBe(1)
      expect(offer.daily).toBeUndefined()
      expect(offer.rewards).toEqual([{ type: 'task_complete', targetId: manualId, quantity: 1, dropChance: 100 }])
      expect(checkShopItemRequirements(snapshot([workshop.id]), shop, offer)).toBe(true)
      expect(checkShopItemRequirements(snapshot([workshop.id, manualId]), shop, offer)).toBe(false)
      expect(getTaskById(manualId)).toMatchObject({ completionTrigger: 'auto', secret: true, repeatable: false })
    }
  })

  test('all seven recipes are permanent level-48 unlocks, with guaranteed quality and triple level-53 crafting', () => {
    for (const { ballId, color, material } of KURT_APRICORN_RECIPES) {
      const recipe = getArtisanRecipe(`craft-${ballId}`)!
      expect(artisanRecipes.filter(r => r.id === recipe.id)).toHaveLength(1)
      expect(recipe.category).toBe('balls')
      expect(recipe.costs).toEqual([{ id: `nut-${color}`, amount: 3 }, { id: 'broken-ball-t1', amount: 3 }, { id: material, amount: 3 }])
      expect(recipe.requirements?.every(r => checkRequirement(snapshot([workshop.id]), r))).toBe(false)
      expect(recipe.requirements?.every(r => checkRequirement(snapshot([workshop.id, `${ballId}-manual`]), r))).toBe(true)
      expect(getArtisanCraftRequiredLevel(recipe)).toBe(48)
      expect(getArtisanCraftRequiredLevel(recipe, 3)).toBe(53)
      expect(resolveArtisanCraftMultiplier(recipe, 3)).toBe(3)
      expect(scaleArtisanCosts(recipe.costs, 3).map(c => c.amount)).toEqual([9, 9, 9])
      for (const quality of ['bad', 'good', 'perfect'] as const) {
        expect(shouldFailCraft(recipe, quality)).toBe(false)
        expect(shouldConsumeCraftCosts(recipe, quality)).toBe(true)
        for (const multiplier of [1, 3]) {
          expect(resolveCraftRewards(recipe, quality, multiplier).find(r => r.type === 'item')).toMatchObject({ targetId: ballId, quantity: multiplier })
        }
      }
    }
    expect(getArtisanRecipe('craft-moon-ball')).toMatchObject({ artisanLevel: 12, fail: true, requirements: [{ type: 'task_completed', targetId: 'moon-ball-manual' }] })
  })

  test('the mythical task only appears after Kurt’s promise and possession of both rare Apricorns', () => {
    const both = [GOLDEN_APRICORN_ID, SILVER_APRICORN_ID]
    expect(mythical).toMatchObject({ name: 'The Mythical Ball', repeatable: false, secret: false, completionTrigger: 'manual' })
    expect(checkTaskRequirements(snapshot([], both), mythical)).toBe(false)
    for (const single of [[], [both[0]], [both[1]]]) {
      expect(checkTaskRequirements(snapshot([workshop.id], single), mythical)).toBe(false)
      expect(checkTaskCriteria(snapshot([workshop.id], single), mythical)).toBe(false)
    }
    expect(checkTaskRequirements(snapshot([workshop.id], both), mythical)).toBe(true)
    expect(checkTaskCriteria(snapshot([workshop.id], both), mythical)).toBe(true)
    expect(mythical.criteria).toEqual(both.map(targetId => ({ type: 'item_owned', targetId, count: 1, consume: true, secret: true })))
    expect(mythical.rewards).toEqual([
      { type: 'item', targetId: GS_BALL_ITEM_ID, quantity: 1, dropChance: 100, secret: true },
      { type: 'xp', skill: 'artisan', quantity: 10000 },
    ])
    expect(items.find(i => i.id === GS_BALL_ITEM_ID)).toMatchObject({ name: 'GS Ball', category: 'key', unique: true })
    expect(getItemSpriteUrl(GS_BALL_ITEM_ID)).toBe('/sprites/items/key/gs-ball.avif')
    expect(existsSync('public' + getItemSpriteUrl(GS_BALL_ITEM_ID))).toBe(true)
    expect(journalEntries.findIndex(e => e.taskId === mythical.id)).toBeGreaterThan(journalEntries.findIndex(e => e.taskId === workshop.id))
  })
})
