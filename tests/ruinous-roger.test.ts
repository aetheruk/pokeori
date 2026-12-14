import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { battles } from '@/data/battles'
import {
  JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID,
  JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
  JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID,
  JOHTO_DARK_CAVE_WALL_MINING_GAME_ID,
} from '@/data/dark-cave-east'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { undergroundMiningGames } from '@/data/games/underground-mining'
import { items } from '@/data/items'
import { getInventoryDisplayPlacement } from '@/data/items/types'
import { getItemSpriteUrl } from '@/data/items/utils'
import { locations } from '@/data/locations'
import { oddlyDressedManTaskId, rogerOfTheRuinsTaskId, route31WadeBattleId } from '@/data/route-31'
import { shops } from '@/data/shops'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { rollRandomPoolItemRewards } from '@/utilities/rewards/random-item-pool'
import { checkShopRequirements } from '@/utilities/shops/requirements'

const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-13T19:00:00Z' })
const state = (...taskIds: string[]) => ({
  user: { id: 'trainer' },
  completedTasks: taskIds.map(stamp),
  battleResults: [],
  gameResults: [{ gameId: JOHTO_DARK_CAVE_EAST_FLASH_GAME_ID, wins: 1, losses: 0 }],
}) as unknown as RequirementData

test('Route 31 ordinary successes share the 5% one-time secret, not Wade or fishing', () => {
  const catchRoute = locations.find(({ id }) => id === 'route-31-catch')!
  const wild = battles.find(({ id }) => id === 'route-31-battle')!
  const research = fieldObservationGames.find(({ id }) => id === 'route-31-field-observation')!
  const area = { category: 'Johto', subCategory: 'Violet City' }
  for (const entry of [catchRoute, wild, research]) {
    const reward = entry.rewards!.find(({ targetId }) => targetId === oddlyDressedManTaskId)!
    expect(reward).toMatchObject({ type: 'task_complete', dropChance: 5, secret: true })
    expect(reward.requirements?.every((req) => checkRequirement(state(), req, area))).toBe(true)
    expect(reward.requirements?.every((req) => checkRequirement(state(oddlyDressedManTaskId), req, area))).toBe(false)
  }
  const otherActivities = [
    battles.find(({ id }) => id === route31WadeBattleId)!,
    ...fishingGames.filter(({ id }) => id.startsWith('route-31-')),
  ]
  for (const entry of otherActivities) {
    expect(entry.rewards?.some(({ targetId }) => targetId === oddlyDressedManTaskId) ?? false).toBe(false)
  }
})

test('meeting Roger and unlocking mining are both needed before the cave conversation and shop', () => {
  const intro = tasks.find(({ id }) => id === rogerOfTheRuinsTaskId)!
  const cave = tasks.find(({ id }) => id === JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID)!
  const shop = shops.find(({ id }) => id === 'dark-cave-ruinous-roger-shop')!
  const eligible = (task: { requirements?: TaskCondition[]; category?: string; subCategory?: string }, data: RequirementData) =>
    task.requirements?.every((req) => checkRequirement(data, req, task))
  expect(eligible(intro, state())).toBe(false)
  expect(eligible(intro, state(oddlyDressedManTaskId))).toBe(true)
  expect(intro.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 1000 }])
  expect(eligible(cave, state(JOHTO_DARK_CAVE_GLIMMER_TASK_ID))).toBe(false)
  expect(eligible(cave, state(intro.id))).toBe(false)
  const ready = state(intro.id, JOHTO_DARK_CAVE_GLIMMER_TASK_ID)
  expect(eligible(cave, { ...ready, gameResults: [] })).toBe(false)
  expect(eligible(cave, ready)).toBe(true)
  expect(checkShopRequirements(ready, shop)).toBe(false)
  expect(checkShopRequirements(state(intro.id, JOHTO_DARK_CAVE_GLIMMER_TASK_ID, cave.id), shop)).toBe(true)
  expect(shop.items.map(({ cost, rewards, stock }) => [
    cost, rewards.map(({ targetId, quantity }) => [targetId, quantity]), stock,
  ])).toEqual([
    [[{ type: 'item', id: 'red-shard', amount: 1 }], [['pouch-of-berries', 1]], undefined],
    [[{ type: 'item', id: 'blue-shard', amount: 1 }], [['pouch-of-materials', 1]], undefined],
    [[{ type: 'item', id: 'green-shard', amount: 1 }], [['pouch-of-nuts', 1]], undefined],
    [[{ type: 'item', id: 'yellow-shard', amount: 4 }], [['innate-memory', 1]], undefined],
  ])
})

test('Roger’s Berry Pouch uses the shipped pouch sprite in shops and inventory', () => {
  const shop = shops.find(({ id }) => id === 'dark-cave-ruinous-roger-shop')!
  const offer = shop.items.find(({ id }) => id === 'ruinous-roger-pouch-of-berries')!
  expect(offer.icon).toEqual({ type: 'item', id: 'pouch-of-berries' })
  const sprite = getItemSpriteUrl('pouch-of-berries')
  expect(sprite).toBe('/sprites/items/pouch-of-materials.avif')
  expect(existsSync(`public${sprite}`)).toBe(true)
})

test('berry pouch yields 3–5 basic berries and Dark Cave mining matches Rock Tunnel XP per find', () => {
  const pouch = items.find(({ id }) => id === 'pouch-of-berries')!
  const pool = pouch.effects!.grantRandomPoolItems!
  expect(getInventoryDisplayPlacement(pouch)).toEqual({ group: 'training', subCategory: 'trainer' })
  expect(pool.itemIds).toHaveLength(7)
  for (const itemId of pool.itemIds) {
    expect(items.some(({ id }) => id === itemId)).toBe(true)
  }
  expect(rollRandomPoolItemRewards(pool, () => 0).map(({ targetId }) => targetId))
    .toEqual(Array(3).fill('oran-berry'))
  expect(rollRandomPoolItemRewards(pool, () => 0.999).map(({ targetId }) => targetId))
    .toEqual(Array(5).fill('persim-berry'))
  const cave = undergroundMiningGames.find(({ id }) => id === JOHTO_DARK_CAVE_WALL_MINING_GAME_ID)!
  const tunnel = undergroundMiningGames.find(({ id }) => id === 'rock-tunnel-hidden-chamber-mining')!
  expect(cave.settings.complete).toBe(false)
  expect(cave.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 50, dropChance: 100 }])
  expect(cave.rewards[0]).toEqual(tunnel.rewards.find(({ type }) => type === 'xp')!)
})
