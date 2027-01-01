import { describe, expect, test } from 'bun:test'
import { getItemById } from '@/data/items'
import { getItemSpriteUrl } from '@/data/items/sprite-source'
import { getTaskById } from '@/data/tasks'
import { shops } from '@/data/shops'
import { scratchCards } from '@/data/scratchcards'
import { AZALEA_GIVING_TOWN_TASK_ID, AZALEA_HARVEST_LOTTERY_ID, AZALEA_HARVEST_CARD_ID, AZALEA_HARVEST_PRIZE_IDS, AZALEA_HARVEST_APRICORNS, AZALEA_HARVEST_HERBS, AZALEA_HARVEST_HEALING_BERRIES, AZALEA_HARVEST_EV_BERRIES, AZALEA_HARVEST_MEDICINES } from '@/data/azalea-harvest'
import { EXPLORE_AZALEA_TOWN_TASK_ID } from '@/data/route-33'
import { AZALEA_SLOW_SUCCESS_TASK_ID } from '@/data/slowpoke-well'
import { natureHerbItems } from '@/data/items/entries/nature-herbs'
import { healingItems } from '@/data/items/entries/healing'
import { berryItems } from '@/data/items/entries/berries'
import { getTrainerSprite } from '@/data/trainers'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import { checkShopRequirements } from '@/utilities/shops/requirements'
import { getRemainingStock, isOutOfStock } from '@/utilities/shops/stock'
import { getEligibleScratchCardRewards, selectScratchCardReward } from '@/utilities/research/scratch-cards'
import type { RequirementData } from '@/utilities/requirements'
import exploreTasks from '@/data/explore-tasks.json'

const snapshot = (...ids: string[]) => ({ user: {}, completedTasks: ids.map(taskId => ({ taskId, completedAt: '2026-12-31T00:00:00Z', count: 1 })), inventory: [], pokemon: [] }) as unknown as RequirementData
const intro = getTaskById(AZALEA_GIVING_TOWN_TASK_ID)!
const shop = shops.find(s => s.id === AZALEA_HARVEST_LOTTERY_ID)!
const ticket = shop.items[0]
const card = scratchCards[AZALEA_HARVEST_CARD_ID]

describe('Azalea Harvest Raffle', () => {
  test('the introduction unlocks after Slow Success alongside the town’s later tasks', () => {
    expect(checkTaskRequirements(snapshot(), intro)).toBe(false)
    expect(checkTaskRequirements(snapshot(EXPLORE_AZALEA_TOWN_TASK_ID), intro)).toBe(false)
    expect(checkTaskRequirements(snapshot(AZALEA_SLOW_SUCCESS_TASK_ID), intro)).toBe(true)
    expect(intro.name).toBe('A Lucky Harvest')
    expect(intro.icon).toEqual({ type: 'trainer', id: 'expert-f' })
    expect(getTrainerSprite('expert-f').spriteId).toBe('/sprites/trainers/expert-f.avif')
    expect(shop.name).toBe('Harvest Raffle')
    expect(checkShopRequirements(snapshot(AZALEA_SLOW_SUCCESS_TASK_ID), shop)).toBe(false)
    expect(intro.repeatable).toBe(false)
    expect(checkShopRequirements(snapshot(EXPLORE_AZALEA_TOWN_TASK_ID), shop)).toBe(false)
    expect(checkShopRequirements(snapshot(intro.id), shop)).toBe(true)
    expect(exploreTasks.find(t => t.id === intro.id)).toMatchObject({ requirements: intro.requirements })
  })
  test('tickets cost 500 Pokédollars, have unlimited stock and open via the scratch-card system', () => {
    expect(ticket).toMatchObject({ cost: [{ type: 'currency', id: 'pokedollars', amount: 500 }], rewards: [{ type: 'item', targetId: AZALEA_HARVEST_CARD_ID, quantity: 1, dropChance: 100 }] })
    expect(ticket.stock).toBeUndefined()
    expect(ticket.daily).toBeUndefined()
    const now = new Date().toISOString()
    for (const purchased of [{ count: 3, lastPurchasedAt: now }, { count: 100, lastPurchasedAt: now }, { count: 100, lastPurchasedAt: '2000-01-01T12:00:00Z' }]) {
      expect(getRemainingStock(ticket, purchased)).toBeUndefined()
      expect(isOutOfStock(ticket, purchased)).toBe(false)
    }
    expect(card.name).toBe('Harvest Scratchcard')
    expect(getItemById(AZALEA_HARVEST_CARD_ID)).toMatchObject({ name: 'Harvest Scratchcard', category: 'scratch-card', scratchCardId: AZALEA_HARVEST_CARD_ID })
    expect(getItemSpriteUrl(AZALEA_HARVEST_CARD_ID)).toBe('/sprites/items/scratchcard.avif')
  })
  test('all 57 individual prizes are equally likely, stackable and award 1–3 of the same item', () => {
    expect(AZALEA_HARVEST_PRIZE_IDS).toHaveLength(57)
    expect(new Set(AZALEA_HARVEST_PRIZE_IDS).size).toBe(57)
    expect(card.rewards).toHaveLength(57)
    expect(card.rewards.reduce((sum, outcome) => sum + outcome.chance, 0)).toBeCloseTo(100, 10)
    expect(getEligibleScratchCardRewards(card.rewards, { inventory: {} }, snapshot())).toHaveLength(57)
    expect(card.rewards.map(outcome => outcome.reward?.[0].targetId)).toEqual(AZALEA_HARVEST_PRIZE_IDS)
    for (const [index, outcome] of card.rewards.entries()) {
      expect(outcome.chance).toBe(100 / 57)
      expect(selectScratchCardReward(card.rewards, (index + 0.5) / 57)).toBe(outcome)
      expect(outcome.reward).toHaveLength(1)
      const reward = outcome.reward![0]
      expect(reward.type).toBe('item')
      expect(reward.quantity).toEqual({ min: 1, max: 3 })
      const item = getItemById(String(reward.targetId))
      expect(item).toBeDefined()
      expect(item?.unique).not.toBe(true)
      expect(['golden-apricorn', 'silver-apricorn']).not.toContain(String(reward.targetId))
      expect(outcome.icon).toEqual({ type: 'item', id: String(reward.targetId) })
    }
  })
  test('covers the full authored ordinary Apricorn, encounter herb, healing berry, EV berry and bitter medicine pools', () => {
    expect(AZALEA_HARVEST_APRICORNS).toHaveLength(7)
    expect(AZALEA_HARVEST_HERBS.map(nature => `${nature}-herb`).sort()).toEqual(natureHerbItems.map(item => item.id).sort())
    expect(AZALEA_HARVEST_HEALING_BERRIES.map(berry => `${berry}-berry`).sort()).toEqual(berryItems.filter(item => {
      const effect = item.heldConfig?.effect
      return effect?.type === 'heal' || effect?.type === 'berry-move-use' || Boolean(effect?.healPercent)
    }).map(item => item.id).sort())
    expect(AZALEA_HARVEST_EV_BERRIES.map(berry => `${berry}-berry`).sort()).toEqual(berryItems.filter(item => item.effects?.decreaseEv).map(item => item.id).sort())
    expect(Array.from(AZALEA_HARVEST_MEDICINES, String).sort()).toEqual(healingItems.filter(item => item.battleEffect?.bitterMedicine).map(item => item.id).sort())
  })
})
