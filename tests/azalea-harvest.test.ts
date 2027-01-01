import { describe, expect, test } from 'bun:test'
import { getItemById } from '@/data/items'
import { getItemSpriteUrl } from '@/data/items/sprite-source'
import { getTaskById } from '@/data/tasks'
import { shops } from '@/data/shops'
import { scratchCards } from '@/data/scratchcards'
import { AZALEA_GIVING_TOWN_TASK_ID, AZALEA_HARVEST_LOTTERY_ID, AZALEA_HARVEST_CARD_ID, AZALEA_HARVEST_HERBS } from '@/data/azalea-harvest'
import { EXPLORE_AZALEA_TOWN_TASK_ID } from '@/data/route-33'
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

describe('Azalea Harvest Lottery', () => {
  test('the introduction unlocks on arrival and opens the lottery only once completed', () => {
    expect(checkTaskRequirements(snapshot(), intro)).toBe(false)
    expect(checkTaskRequirements(snapshot(EXPLORE_AZALEA_TOWN_TASK_ID), intro)).toBe(true)
    expect(intro.repeatable).toBe(false)
    expect(checkShopRequirements(snapshot(EXPLORE_AZALEA_TOWN_TASK_ID), shop)).toBe(false)
    expect(checkShopRequirements(snapshot(intro.id), shop)).toBe(true)
    expect(exploreTasks.find(t => t.id === intro.id)).toMatchObject({ requirements: intro.requirements })
  })
  test('tickets cost 500 Pokédollars, restock by UTC day and open via the scratch-card system', () => {
    expect(ticket).toMatchObject({ cost: [{ type: 'currency', id: 'pokedollars', amount: 500 }], stock: 3, daily: true, rewards: [{ type: 'item', targetId: AZALEA_HARVEST_CARD_ID, quantity: 1, dropChance: 100 }] })
    const now = new Date().toISOString()
    expect(getRemainingStock(ticket, { count: 2, lastPurchasedAt: now })).toBe(1)
    expect(isOutOfStock(ticket, { count: 3, lastPurchasedAt: now })).toBe(true)
    expect(getRemainingStock(ticket, { count: 3, lastPurchasedAt: '2000-01-01T12:00:00Z' })).toBe(3)
    expect(getItemById(AZALEA_HARVEST_CARD_ID)).toMatchObject({ category: 'scratch-card', scratchCardId: AZALEA_HARVEST_CARD_ID })
    expect(getItemSpriteUrl(AZALEA_HARVEST_CARD_ID)).toBe('/sprites/items/scratchcard.avif')
  })
  test('all outcomes grant real stackable resources; every ordinary herb and Apricorn can be won', () => {
    expect(card.rewards.reduce((sum, outcome) => sum + outcome.chance, 0)).toBe(100)
    expect(getEligibleScratchCardRewards(card.rewards, { inventory: {} }, snapshot())).toHaveLength(card.rewards.length)
    let total = 0
    for (const outcome of card.rewards) {
      expect(selectScratchCardReward(card.rewards, (total + outcome.chance / 2) / 100)).toBe(outcome)
      total += outcome.chance
      expect(outcome.reward?.length).toBeGreaterThan(0)
      for (const reward of outcome.reward!) {
        expect(reward.type).toBe('item')
        const item = getItemById(String(reward.targetId))
        expect(item).toBeDefined()
        expect(item?.unique).not.toBe(true)
        expect(['golden-apricorn', 'silver-apricorn']).not.toContain(String(reward.targetId))
      }
    }
    const herbDrops = card.rewards.filter(outcome => outcome.reward?.some(reward => String(reward.targetId).endsWith('-herb')))
    expect(herbDrops.map(outcome => outcome.reward![0].targetId)).toEqual(AZALEA_HARVEST_HERBS.map(nature => `${nature}-herb`))
    expect(herbDrops.reduce((sum, outcome) => sum + outcome.chance, 0)).toBe(21)
    expect(card.rewards.filter(outcome => outcome.reward?.length === 1 && String(outcome.reward[0].targetId).startsWith('nut-')).reduce((sum, outcome) => sum + outcome.chance, 0)).toBe(28)
  })
})
