import { mock } from 'bun:test'
import assert from 'node:assert/strict'
import { shops } from '@/data/shops'
import { POKE_MILES_ID, STAMP_RALLY_INTRO_ID } from '@/data/stamp-rally'

const shop = shops.find(({ id }) => id === 'new-bark-poke-miles-shop')!
const offer = shop.items.find(({ id }) => id === 'poke-miles-shiny-pokemon-egg')!
const userId = 'shop-player'
let full = true
let failReceipt = false
let committed = {
  currency: { [POKE_MILES_ID]: 5_000, crystals: 50 },
  purchases: {},
  eggs: [] as unknown[],
  receipts: [] as { key: string }[],
}
let working: typeof committed
const payload = {
  db: { beginTransaction: () => 'shop-transaction' },
  async find({ where, req }: any) {
    return { docs: (req ? working : committed).receipts.filter(({ key }) => key === where.key.equals) }
  },
  async findByID() { return { id: userId, currency: working.currency } },
  async update({ data, req }: any) {
    assert.equal(req.transactionID, 'shop-transaction')
    working.currency = data.currency
  },
  async create({ collection, data, req }: any) {
    assert.equal(req.transactionID, 'shop-transaction')
    if (collection === 'user-eggs') working.eggs.push(data)
    else {
      assert.equal(collection, 'economy-action-receipts')
      if (failReceipt) throw new Error('Simulated receipt failure')
      working.receipts.push(data)
    }
  },
}

mock.module('payload', () => ({
  getPayload: async () => payload,
  createLocalReq: async () => ({ transactionID: 'shop-transaction' }),
  initTransaction: async () => { working = structuredClone(committed); return true },
  commitTransaction: async () => { committed = working },
  killTransaction: async () => {},
}))
mock.module('@/payload.config', () => ({ default: {} }))
mock.module('@payload-config', () => ({ default: {} }))
mock.module('next/cache', () => ({ revalidatePath: () => {} }))
mock.module('@/utilities/auth/server-auth', () => ({
  checkUserAuth: async () => ({ user: { id: userId } }),
}))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
}))
mock.module('@/utilities/events/participation', () => ({ recordEventStateProgress: async () => {} }))
mock.module('@/utilities/events/server', () => ({ getEffectiveContent: async () => shop }))
mock.module('@/utilities/game-data', () => ({
  getGameUserData: async () => ({
    currency: working.currency,
    completedTasks: [{
      taskId: STAMP_RALLY_INTRO_ID,
      completedAt: '2026-12-04T17:00:00.000Z',
      count: 1,
    }],
  }),
}))
mock.module('@/utilities/user-state', () => ({
  getUserInventoryMap: async () => ({}),
  setUserInventoryMap: async () => { assert.fail('Egg purchases must not change item inventory') },
  getUserShopPurchasesRecord: async () => working.purchases,
  setUserShopPurchasesRecord: async (_payload: unknown, _userId: string, purchases: object) => {
    working.purchases = purchases
  },
}))
mock.module('@/utilities/tasks/daily-progress', () => ({ recordDailyActivityProgress: async () => {} }))
mock.module('@/utilities/rewards/reward-logic', () => ({
  grantRewards: async (_userId: string, rewards: typeof offer.rewards, options: { payload: typeof payload }) => {
    if (full) return { summary: { eggs: [] } }
    const data = rewards[0].eggData
    await options.payload.create({ collection: 'user-eggs', data })
    return { summary: { eggs: [{ rarity: data?.rarity }] } }
  },
}))

const { purchaseShopItem } = await import('@/utilities/shops/actions')
const buy = (token: string) => purchaseShopItem(shop.id, offer.id, token, offer.cost)
const before = structuredClone(committed)
const blocked = await buy('full-box')
assert.equal(blocked.success, false)
assert.match(blocked.message ?? '', /no room/)
assert.deepEqual(committed, before)

full = false
failReceipt = true
assert.equal((await buy('receipt-failed')).success, false)
assert.deepEqual(committed, before)

failReceipt = false
const purchased = await buy('success')
assert.equal(purchased.success, true)
assert.deepEqual(committed.currency, { [POKE_MILES_ID]: 0, crystals: 50 })
assert.deepEqual(purchased.confirmedResources?.currency, committed.currency)
assert.equal(purchased.confirmedResources?.userId, userId)
assert.equal(purchased.confirmedResources?.inventory, undefined)
assert.deepEqual(committed.eggs, [offer.rewards[0].eggData])
assert.deepEqual(await buy('success'), purchased)
assert.equal(committed.eggs.length, 1)
console.log('PokéMiles shop settlement passed')
