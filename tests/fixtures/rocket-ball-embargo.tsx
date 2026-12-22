import { mock } from 'bun:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { ROCKET_BALL_EMBARGO_TASK_ID } from '@/data/rocket-ball-embargo'
import { shops } from '@/data/shops'
import { EXPLORE_VIOLET_CITY_TASK_ID, VIOLET_BARE_SHELVES_TASK_ID, VIOLET_LIMITED_POKE_BALL_ID, VIOLET_MART_ID } from '@/data/violet-mart'
import type { ShopPurchaseData } from '@/utilities/shops/stock'

let shop = shops.find(({ id }) => id === 'lavender-town-mart')!
const userId = 'embargo-test-player'
const now = '2026-12-06T18:00:00.000Z'
let completedTasks = [{ taskId: 'explore-lavender-town', completedAt: now, count: 1 }]
let currency = { pokedollars: 10_000 }
let purchases: Record<string, ShopPurchaseData> = {}
const inventory = { 'poke-ball': 9, 'great-ball': 2 }
let rewardCalls = 0
let lastReward: unknown
const getUserData = () => ({
  user: { id: userId, currency },
  completedTasks,
  currency,
  shopPurchases: purchases,
})
const payload = {
  async findByID() {
    return { id: userId }
  },
  async update({ data }: { data: { currency: typeof currency } }) {
    currency = data.currency
  },
}

mock.module('payload', () => ({ getPayload: async () => payload }))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath: () => {} }))
mock.module('@/context/UserContext', () => ({
  useUser: () => ({ refreshUser: () => {} }),
}))
mock.module('@/hooks/useGameUserData', () => ({ useGameUserData: getUserData }))
mock.module('@/utilities/auth/server-auth', () => ({
  checkUserAuth: async () => ({ user: { id: userId } }),
}))
mock.module('@/utilities/economy/transactions', () => ({
  getEconomyActionErrorMessage: (error: unknown) => String(error),
  runEconomyAction: async (_context: unknown, run: (input: object) => unknown) =>
    run({ payload, req: { transactionID: 'embargo-test' } }),
}))
mock.module('@/utilities/events/server', () => ({ getEffectiveContent: async () => shop }))
mock.module('@/utilities/game-data', () => ({
  getGameUserData: async (_user: unknown, keys: string[]) => {
    // Model the server's selective load rather than returning completion unconditionally.
    const data = getUserData()
    return { ...data, completedTasks: keys.includes('completedTasks') ? completedTasks : [] }
  },
}))
mock.module('@/utilities/user-state', () => ({
  getUserInventoryMap: async () => inventory,
  setUserInventoryMap: async () => assert.fail('No existing balls should be removed'),
  getUserShopPurchasesRecord: async () => purchases,
  setUserShopPurchasesRecord: async (_payload: unknown, _userId: string, next: Record<string, ShopPurchaseData>) => {
    purchases = next
  },
}))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_userId: string, rewards: unknown) => {
    rewardCalls++
    lastReward = rewards
    return { summary: {} }
  },
}))
mock.module('@/utilities/tasks/daily-progress', () => ({
  recordDailyActivityProgress: async () => {},
}))
const RewardResultOverlay = () => null
mock.module('@/components/game/shared/RewardResultOverlay', () => ({ RewardResultOverlay }))

const { ShopDetailContent } = await import('@/components/game/shops/shop-detail-content')
const { purchaseShopItem } = await import('@/utilities/shops/actions')
const renderShop = () => renderToStaticMarkup(<ShopDetailContent shop={shop} />)
const buy = (offerId: string, token: string) =>
  purchaseShopItem(shop.id, offerId, token, shop.items.find(({ id }) => id === offerId)?.cost)

const before = renderShop()
assert.match(before, /title="Poke Ball"/)
assert.match(before, /title="Ball Bundle"/)
assert.match(before, /title="Great Ball"/)
assert.match(before, /title="Great Ball Bundle"/)
assert.equal((await buy('poke-ball', 'before')).success, true)

completedTasks = [...completedTasks, { taskId: ROCKET_BALL_EMBARGO_TASK_ID, completedAt: now, count: 1 }]
const after = renderShop()
assert.doesNotMatch(after, /title="(?:Poke Ball|Ball Bundle|Great Ball|Great Ball Bundle)"/)
assert.match(after, /title="Potion"/)
const previousCurrency = structuredClone(currency)
const previousPurchases = structuredClone(purchases)
for (const id of ['poke-ball', 'poke-ball-bundle', 'great-ball', 'great-ball-daily-bundle']) {
  assert.deepEqual(await buy(id, `after-${id}`), { success: false, message: 'Item locked' })
}
assert.deepEqual(currency, previousCurrency)
assert.deepEqual(purchases, previousPurchases)
assert.deepEqual(inventory, { 'poke-ball': 9, 'great-ball': 2 })
assert.equal(rewardCalls, 1)
assert.equal((await buy('potion', 'allowed')).success, true)
assert.equal(rewardCalls, 2)
console.log('Rocket embargo passed')

shop = shops.find(({ id }) => id === VIOLET_MART_ID)!
currency = { pokedollars: 15_000 }
completedTasks.push({ taskId: EXPLORE_VIOLET_CITY_TASK_ID, completedAt: now, count: 1 })
assert.equal((await buy(VIOLET_LIMITED_POKE_BALL_ID, 'violet-before')).message, 'Shop locked')
completedTasks.push({ taskId: VIOLET_BARE_SHELVES_TASK_ID, completedAt: now, count: 1 })
assert.match(renderShop(), /title="Poké Ball"/)
assert.match(renderShop(), /title="Oran Berry"/)
for (let i = 1; i <= 3; i++) {
  assert.equal((await buy(VIOLET_LIMITED_POKE_BALL_ID, `violet-ball-${i}`)).success, true)
  assert.deepEqual(lastReward, [{ type: 'item', targetId: 'poke-ball', quantity: 1, dropChance: 100 }])
}
assert.equal(currency.pokedollars, 9000)
assert.equal((await buy(VIOLET_LIMITED_POKE_BALL_ID, 'violet-ball-fourth')).message, 'Out of stock')
assert.equal(currency.pokedollars, 9000)
assert.match(renderShop(), /disabled="" aria-label="Buy Poké Ball"/)
for (let i = 1; i <= 4; i++) {
  assert.equal((await buy('violet-city-oran-berry', `violet-berry-${i}`)).success, true)
}
assert.equal(currency.pokedollars, 6000)
purchases[VIOLET_LIMITED_POKE_BALL_ID].lastPurchasedAt = '2026-01-01T23:59:59.000Z'
assert.equal((await buy(VIOLET_LIMITED_POKE_BALL_ID, 'violet-ball-next-day')).success, true)
assert.equal(currency.pokedollars, 4000)
assert.equal(purchases[VIOLET_LIMITED_POKE_BALL_ID].count, 1)
console.log('Violet stock passed')
