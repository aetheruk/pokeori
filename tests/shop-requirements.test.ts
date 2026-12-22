import { describe, expect, test } from 'bun:test'
import type { ShopConfig } from '@/data/shops/types'
import type { RequirementData } from '@/utilities/requirements'
import { tasks } from '@/data/tasks'
import { shops } from '@/data/shops'
import { POKE_MILES_ID, STAMP_RALLY_INTRO_ID } from '@/data/stamp-rally'
import { ROCKET_BALL_EMBARGO_TASK_ID } from '@/data/rocket-ball-embargo'
import { EXPLORE_VIOLET_CITY_TASK_ID, VIOLET_BARE_SHELVES_TASK_ID, VIOLET_LIMITED_POKE_BALL_ID, VIOLET_MART_ID } from '@/data/violet-mart'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  checkShopItemRequirements,
  checkShopRequirements,
  getShopItemRequirements,
} from '@/utilities/shops/requirements'

const baseRequirementData = {
  user: { id: 'user-1' },
  inventory: [],
  pokemon: [],
  tcg: [],
  pokedex: [],
  completedTasks: [],
  battleResults: [],
  locationEncounterResults: [],
  gameResults: [],
  fieldResearchResults: [],
  expeditionResults: [],
} as unknown as RequirementData

describe('shop requirements', () => {
  test('the Rocket embargo removes Poké and Great Ball offers from every regular Poké Mart only', () => {
    expect(tasks.find(({ id }) => id === ROCKET_BALL_EMBARGO_TASK_ID)).toBeDefined()
    const after = {
      ...baseRequirementData,
      completedTasks: [{
        taskId: ROCKET_BALL_EMBARGO_TASK_ID,
        completedAt: '2026-12-06T18:00:00.000Z',
        count: 1,
      }],
    }
    const stockIds = new Set(['poke-ball', 'poke-ball-bundle', 'great-ball', 'great-ball-daily-bundle'])
    const affectedShops = new Set<string>()
    let affectedOffers = 0
    for (const shop of shops) {
      const isMart = /pok[eé] mart/i.test(shop.name)
      for (const item of shop.items) {
        const beforeAvailable = checkShopItemRequirements(baseRequirementData, shop, item)
        if (isMart && stockIds.has(item.id)) {
          affectedShops.add(shop.id)
          affectedOffers++
          expect(beforeAvailable).toBe(true)
          expect(checkShopItemRequirements(after, shop, item)).toBe(false)
          expect(analyzeRequirements(getShopItemRequirements(shop, item))).toContain('completedTasks')
        } else {
          expect(checkShopItemRequirements(after, shop, item)).toBe(beforeAvailable)
        }
      }

      if (isMart) {
        // A replacement/additional event offer cannot make the embargoed stock purchasable.
        const bundle = {
          id: 'event-ball-bundle',
          name: 'Event Ball Bundle',
          cost: [],
          rewards: [{ type: 'item' as const, targetId: 'ball-bag', quantity: 1, dropChance: 100 }],
        }
        expect(checkShopItemRequirements(baseRequirementData, shop, bundle)).toBe(true)
        expect(checkShopItemRequirements(after, shop, bundle)).toBe(false)
      }
    }
    expect(affectedShops).toEqual(new Set([
      'viridian-general', 'pewter-city-mart', 'cerulean-city-mart',
      'vermilion-city-mart', 'lavender-town-mart',
    ]))
    expect(affectedOffers).toBe(12)
    for (const [shopId, offerId] of [
      ['oaks-balls', 'prof-poke-ball-bundle'],
      ['cerulean-berry-shop', 'poke-ball-bundle-bp'],
      ['celadon-department-store-1f', 'rocket-ball'],
      ['new-bark-poke-miles-shop', 'poke-miles-premier-ball'],
    ]) {
      const shop = shops.find(({ id }) => id === shopId)!
      expect(checkShopItemRequirements(after, shop, shop.items.find(({ id }) => id === offerId)!)).toBe(true)
    }
  })

  test('embargoed stock is hidden by the shop UI and rejected by the purchase action', () => {
    const result = Bun.spawnSync({
      cmd: [process.execPath, 'tests/fixtures/rocket-ball-embargo.tsx'],
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(result.stdout.toString() + result.stderr.toString()).toContain('Rocket embargo passed')
    expect(result.stdout.toString() + result.stderr.toString()).toContain('Violet stock passed')
    expect(result.exitCode).toBe(0)
  })

  test('Bare Shelves unlocks the Violet Mart with one limited single-ball offer and unlimited berries', () => {
    const task = tasks.find(({ id }) => id === VIOLET_BARE_SHELVES_TASK_ID)!
    const shop = shops.find(({ id }) => id === VIOLET_MART_ID)!
    const after = (...ids: string[]) => ({
      ...baseRequirementData,
      completedTasks: ids.map((taskId) => ({ taskId, count: 1, completedAt: '2026-12-13T00:00:00Z' })),
    })
    expect(checkTaskRequirements(baseRequirementData, task)).toBe(false)
    expect(checkTaskRequirements(after(EXPLORE_VIOLET_CITY_TASK_ID), task)).toBe(true)
    expect(checkShopRequirements(after(EXPLORE_VIOLET_CITY_TASK_ID), shop)).toBe(false)
    const unlocked = after(ROCKET_BALL_EMBARGO_TASK_ID, EXPLORE_VIOLET_CITY_TASK_ID, VIOLET_BARE_SHELVES_TASK_ID)
    expect(checkShopRequirements(unlocked, shop)).toBe(true)
    const ball = shop.items.find(({ id }) => id === VIOLET_LIMITED_POKE_BALL_ID)!
    expect(ball).toMatchObject({
      cost: [{ type: 'currency', id: 'pokedollars', amount: 2000 }],
      rewards: [{ type: 'item', targetId: 'poke-ball', quantity: 1 }],
      stock: 3,
      daily: true,
    })
    expect(checkShopItemRequirements(unlocked, shop, ball)).toBe(true)
    expect(checkShopItemRequirements(unlocked, shop, { ...ball, stock: undefined })).toBe(false)
    expect(checkShopItemRequirements(unlocked, shop, {
      ...ball, rewards: [{ type: 'item', targetId: 'poke-ball', quantity: 5 }],
    })).toBe(false)
    const berries = shop.items.filter((item) => item !== ball)
    expect(berries.map((offer) => offer.rewards[0].targetId)).toEqual([
      'oran-berry', 'cheri-berry', 'chesto-berry', 'pecha-berry', 'rawst-berry', 'aspear-berry', 'persim-berry',
    ])
    for (const berry of berries) {
      expect(berry.stock).toBeUndefined()
      expect(berry.cost).toEqual([{ type: 'currency', id: 'pokedollars', amount: 750 }])
    }
  })

  test('the New Bark PokéMiles shop unlocks after the rally intro and lists offers cheapest first', () => {
    const shop = shops.find(({ id }) => id === 'new-bark-poke-miles-shop')!
    expect(shop).toMatchObject({ category: 'Johto', subCategory: 'New Bark Town' })
    expect(checkShopRequirements(baseRequirementData, shop)).toBe(false)
    expect(checkShopRequirements({
      ...baseRequirementData,
      completedTasks: [{
        taskId: STAMP_RALLY_INTRO_ID,
        completedAt: '2026-12-04T17:00:00.000Z',
        count: 1,
      }],
    }, shop)).toBe(true)
    expect(shop.items.map(({ name, cost }) => [name, cost])).toEqual([
      ['Premier Ball', [{ type: 'currency', id: POKE_MILES_ID, amount: 100 }]],
      ['Innate Memory', [{ type: 'currency', id: POKE_MILES_ID, amount: 500 }]],
      ['Unusual Egg', [{ type: 'currency', id: POKE_MILES_ID, amount: 5_000 }]],
      ['Master Ball', [{ type: 'currency', id: POKE_MILES_ID, amount: 50_000 }]],
    ])
    expect(shop.items.map(({ rewards }) => rewards.map(({ type, targetId, eggData }) =>
      [type, targetId ?? eggData?.rarity],
    ))).toEqual([
      [['item', 'premier-ball']],
      [['item', 'innate-memory']],
      [['egg', 'shiny']],
      [['item', 'master-ball']],
    ])
  })

  test('PokéMiles egg purchase rolls back if the Box cannot accept an egg', () => {
    const result = Bun.spawnSync({
      cmd: [process.execPath, 'tests/fixtures/poke-miles-shop-settlement.ts'],
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(result.stdout.toString() + result.stderr.toString()).toContain('PokéMiles shop settlement passed')
    expect(result.exitCode).toBe(0)
  })

  test('the shop renders the Unusual Egg with the shiny sprite treatment', () => {
    const result = Bun.spawnSync({
      cmd: [process.execPath, 'tests/fixtures/poke-miles-shop-appearance.tsx'],
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(result.stdout.toString() + result.stderr.toString()).toContain('PokéMiles shop appearance passed')
    expect(result.exitCode).toBe(0)
  })

  test('Underground promo cards open as a rank-gated shop', () => {
    const shop = shops.find(
      (entry) => entry.id === 'underground-society-promo-counter',
    )

    expect(shop).toBeDefined()
    expect(shop?.guildCharterId).toBeUndefined()
    expect(shop?.requirements).toEqual([
      {
        type: 'guild_rank',
        targetId: 'underground-society',
        count: 2,
      },
    ])
    expect(shop?.items.map((item) => item.cost)).toEqual([
      [{ type: 'currency', id: 'crystals', amount: 50000 }],
      [{ type: 'currency', id: 'crystals', amount: 50000 }],
      [{ type: 'currency', id: 'crystals', amount: 50000 }],
    ])
    expect(
      shop?.items.map(
        (item) => item.rewards[0]?.cardDrawParams?.allowedCardIds,
      ),
    ).toEqual([['basep-24'], ['basep-25'], ['basep-28']])

    const rankOneData = {
      ...baseRequirementData,
      user: {
        id: 'user-1',
        guilds: { 'underground-society': { rank: 1, xp: 0 } },
      },
    } as unknown as RequirementData
    const rankTwoData = {
      ...baseRequirementData,
      user: {
        id: 'user-1',
        guilds: { 'underground-society': { rank: 2, xp: 10000 } },
      },
    } as unknown as RequirementData

    expect(checkShopRequirements(rankOneData, shop!)).toBe(false)
    expect(checkShopRequirements(rankTwoData, shop!)).toBe(true)
  })

  test('time range requirements use the shop region timezone', () => {
    const shop = {
      id: 'kanto-morning-shop',
      name: 'Kanto Morning Shop',
      description: '',
      category: 'Kanto',
      icon: { type: 'item', id: 'poke-ball' },
      requirements: [
        {
          type: 'time_range',
          timeRange: { start: '07:00', end: '08:00' },
        },
      ],
      items: [
        {
          id: 'morning-stock',
          name: 'Morning Stock',
          icon: { type: 'item', id: 'poke-ball' },
          cost: [],
          rewards: [],
          requirements: [
            {
              type: 'time_range',
              timeRange: { start: '07:00', end: '08:00' },
            },
          ],
        },
      ],
    } as ShopConfig

    const data = {
      ...baseRequirementData,
      currentTime: '2026-05-12T22:30:00.000Z',
    } as RequirementData

    expect(checkShopRequirements(data, shop)).toBe(true)
    expect(checkShopItemRequirements(data, shop, shop.items[0])).toBe(true)
  })

  test("Prof's Scrip Shop only exposes starter cosmetics the player missed", () => {
    const shop = shops.find((entry) => entry.id === 'retro-trainer-cards')
    const starterTasks = tasks.filter((task) => task.id.startsWith('starter-'))

    expect(shop).toBeDefined()
    expect(starterTasks).toHaveLength(27)
    const starterIconItemIds = new Set(
      starterTasks.flatMap((task) =>
        task.rewards
          .filter((reward) => reward.type === 'icon')
          .map((reward) => `icon-${String(reward.targetId)}`),
      ),
    )

    for (const starterTask of starterTasks) {
      const data = {
        ...baseRequirementData,
        completedTasks: [
          {
            taskId: 'tutorial-16',
            completedAt: new Date().toISOString(),
            count: 1,
          },
          {
            taskId: starterTask.id,
            completedAt: new Date().toISOString(),
            count: 1,
          },
        ],
      } as RequirementData
      const starterIconId = String(
        starterTask.rewards.find((reward) => reward.type === 'icon')?.targetId,
      )
      const starterTitleId = String(
        starterTask.rewards.find((reward) => reward.type === 'title')?.targetId,
      )

      for (const item of shop!.items.filter(
        (entry) =>
          starterIconItemIds.has(entry.id) ||
          entry.id.startsWith('title-starter-'),
      )) {
        const expectedAvailable = starterIconItemIds.has(item.id)
          ? item.id !== `icon-${starterIconId}`
          : item.id !== `title-${starterTitleId}`

        expect(checkShopItemRequirements(data, shop!, item)).toBe(
          expectedAvailable,
        )
      }
    }
  })
})
