import { mock } from 'bun:test'
import assert from 'node:assert/strict'
import { getUtcDateKey } from '@/utilities/date-utils'
import { POKE_MILES_ID, STAMP_CARD_ITEM_ID, STAMP_RALLY_INTRO_ID, type StampRallyState } from '@/data/stamp-rally'

mock.module('@payload-config', () => ({ default: {} }))
mock.module('next/headers', () => ({ headers: async () => new Headers() }))
const stampTools = await import('@/utilities/stamp-rally')
const originalRoll = stampTools.rollPokemonStamp
mock.module('@/utilities/stamp-rally', () => ({
  ...stampTools,
  rollPokemonStamp: (pool: Parameters<typeof stampTools.rollPokemonStamp>[0]) =>
    originalRoll(pool, () => 0),
}))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async () => ({ acquired: true }),
  releaseActionLock: async () => {},
  checkActionRateLimit: async () => ({ allowed: true }),
}))
mock.module('@/utilities/events/participation', () => ({
  recordEventStateProgress: async () => {},
}))

const userId = 'rally-player'
const day = getUtcDateKey(new Date())
let unlocked = false
let hasSeenPokemon = false
let authenticated = false
let failReceipt = false
let committed = {
  user: { id: userId, stampRally: null as StampRallyState | null, currency: { [POKE_MILES_ID]: 20, crystals: 99 } },
  inventory: [] as { user: string; itemId: string; quantity: number }[],
  receipts: [] as { key: string; response: unknown }[],
}
let working: typeof committed

const payload = {
  db: { beginTransaction: () => 'stamp-transaction' },
  auth: async () => ({ user: authenticated ? { id: userId } : null }),
  async find({ collection, where, req }: any) {
    if (collection === 'economy-action-receipts') {
      return { docs: (req ? working : committed).receipts.filter(({ key }) => key === where.key.equals) }
    }
    assert.equal(req.transactionID, 'stamp-transaction')
    assert.equal(where.and[0].user.equals, userId)
    if (collection === 'user-task-progress') {
      assert.equal(where.and[1].taskId.equals, STAMP_RALLY_INTRO_ID)
      return { docs: unlocked ? [{ id: 'done' }] : [] }
    }
    if (collection === 'user-pokedex-entries') {
      return { docs: hasSeenPokemon ? [{ speciesId: 16, formId: '16', seen: true }] : [] }
    }
    assert.equal(collection, 'user-inventory-items')
    return { docs: working.inventory }
  },
  async findByID({ collection, id, req }: any) {
    assert.equal(collection, 'users')
    assert.equal(id, userId)
    assert.equal(req.transactionID, 'stamp-transaction')
    return structuredClone(working.user)
  },
  async create({ collection, data, req }: any) {
    assert.equal(req.transactionID, 'stamp-transaction')
    if (collection === 'user-inventory-items') working.inventory.push(data)
    else {
      assert.equal(collection, 'economy-action-receipts')
      if (failReceipt) throw new Error('Simulated receipt failure')
      working.receipts.push(data)
    }
  },
  async update({ collection, id, data, req }: any) {
    assert.equal(collection, 'users')
    assert.equal(id, userId)
    assert.equal(req.transactionID, 'stamp-transaction')
    Object.assign(working.user, structuredClone(data))
  },
}
mock.module('payload', () => ({
  getPayload: async () => payload,
  createLocalReq: async () => ({ transactionID: 'stamp-transaction' }),
  initTransaction: async () => { working = structuredClone(committed); return true },
  commitTransaction: async () => { committed = working },
  killTransaction: async () => {},
}))

const { claimPokemonStamp } = await import('@/app/(frontend)/game/stamp-rally/actions')
assert.equal((await claimPokemonStamp(day)).ok, false)
authenticated = true
assert.equal((await claimPokemonStamp('2020-01-01')).ok, false)
assert.equal((await claimPokemonStamp(day)).ok, false)
unlocked = true
assert.equal((await claimPokemonStamp(day)).ok, false)
assert.equal(committed.inventory.length, 0)
assert.equal(committed.receipts.length, 0)
hasSeenPokemon = true
assert.equal((await claimPokemonStamp(day, 'rollover')).ok, false)

const first = await claimPokemonStamp(day)
assert(first.ok)
assert.equal(first.stamp.shiny, true)
assert.equal(first.stampReward, 10)
assert.equal(first.balance, 30)
assert.deepEqual(committed.inventory, [{ user: userId, itemId: STAMP_CARD_ITEM_ID, quantity: 1 }])
assert.deepEqual(await claimPokemonStamp(day), first)
assert.equal(committed.user.stampRally?.card.stamps.length, 1)
assert.equal(committed.user.currency[POKE_MILES_ID], 30)
assert.equal((await claimPokemonStamp(day, 'rollover')).ok, false)

// Set up four earlier stamps on an existing card and simulate a failed settlement.
committed.receipts = []
committed.user.stampRally = {
  lastClaimDay: '2026-01-10',
  card: {
    startedOn: '2026-01-01',
    stamps: Array(4).fill({ ...first.stamp, shiny: false }),
  },
}
failReceipt = true
assert.equal((await claimPokemonStamp(day)).ok, false)
assert.equal(committed.user.stampRally.card.stamps.length, 4)
assert.equal(committed.user.currency[POKE_MILES_ID], 30)
assert.equal(committed.receipts.length, 0)

failReceipt = false
const fifth = await claimPokemonStamp(day)
assert(fifth.ok && fifth.payout)
assert.equal(fifth.payout.total, 1500)
assert.equal(fifth.stampReward, 10)
assert.equal(fifth.balance, 1540)
assert.equal(fifth.completedCard?.stamps.length, 5)
assert.equal(committed.user.stampRally?.card.stamps.length, 0)
assert.equal(committed.user.currency[POKE_MILES_ID], 1540)
assert.equal(committed.user.currency.crystals, 99)
assert.equal(committed.inventory.length, 1)
assert.deepEqual(await claimPokemonStamp(day), fifth)
assert.equal(committed.user.stampRally.card.stamps.length, 0)

const rollover = await claimPokemonStamp(day, 'rollover')
assert(rollover.ok)
assert.equal(rollover.payout, null)
assert.equal(rollover.completedCard, null)
assert.equal(rollover.stampReward, 10)
assert.equal(rollover.balance, 1550)
assert.equal(committed.user.stampRally.card.stamps.length, 1)
assert.deepEqual(await claimPokemonStamp(day, 'rollover'), rollover)
assert.deepEqual(await claimPokemonStamp(day), fifth)
assert.equal(committed.user.stampRally.card.stamps.length, 1)
assert.equal(committed.receipts.length, 2)
assert.equal(committed.user.currency[POKE_MILES_ID], 1550)
console.log('Stamp Rally settlement passed')
