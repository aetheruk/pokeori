import { expect, test } from 'bun:test'
import {
  mergeConfirmedGameResources,
  isSameGameResourceReceipt,
  type ConfirmedGameResources,
} from '@/utilities/confirmed-game-resources'
import { selectFreshestGameData } from '@/utilities/game-data-snapshot'
import { mergeRefreshedAccount } from '@/utilities/game-data-invalidation'
import type { RequirementData } from '@/utilities/requirements'
import { createLatestRequest } from '@/utilities/latest-request'

const time = (seconds: number) => `2026-12-16T12:00:${String(seconds).padStart(2, '0')}.000Z`
function snapshot(seconds = 1, id = 'trainer') {
  return {
    snapshotAt: time(seconds),
    user: { id, updatedAt: time(seconds), currency: { pokedollars: 250 } },
    currency: { pokedollars: 250 },
    inventory: [{ itemId: 'apricorn', quantity: 4 }, { itemId: 'potion', quantity: 2 }],
    pokemon: [{ id: 'kept' }],
  } as unknown as RequirementData
}
const receipt: ConfirmedGameResources = {
  userId: 'trainer',
  confirmedAt: time(10),
  currency: { pokedollars: 125 },
  inventory: { apricorn: 0, 'poke-ball': 2 },
}

test('a confirmed purchase patches absolute balances without claiming other data was refreshed', () => {
  const original = snapshot()
  const patched = mergeConfirmedGameResources(original, receipt)!
  expect(patched.user.currency?.pokedollars).toBe(125)
  expect(patched.currency?.pokedollars).toBe(125)
  expect(patched.inventory).toEqual([{ itemId: 'potion', quantity: 2 }, { itemId: 'poke-ball', quantity: 2 }])
  expect(patched.pokemon).toBe(original.pokemon)
  expect(patched.snapshotAt).toBe(time(1))
  expect(mergeConfirmedGameResources(patched, receipt)).toBe(patched)
})

test('a receipt does not apply to another account or invent an inventory for a narrow scope', () => {
  const other = snapshot(1, 'other')
  const core = { ...snapshot() }
  delete (core as Partial<RequirementData>).inventory
  expect(mergeConfirmedGameResources(other, receipt)).toBe(other)
  expect(mergeConfirmedGameResources(core, receipt)?.inventory).toBeUndefined()
})

test('independent confirmed operations from the same millisecond are not deduplicated', () => {
  const purchase = { ...receipt, receiptId: 'purchase-1' }
  const capture = {
    userId: receipt.userId,
    confirmedAt: receipt.confirmedAt,
    receiptId: 'capture:pokemon-instance-1',
    inventory: { potion: 3 },
  }
  expect(isSameGameResourceReceipt(purchase, capture)).toBe(false)
  expect(isSameGameResourceReceipt(capture, { ...capture })).toBe(true)
  const both = mergeConfirmedGameResources(
    mergeConfirmedGameResources(snapshot(), purchase),
    capture,
  )!
  expect(both.inventory).toEqual([{ itemId: 'potion', quantity: 3 }, { itemId: 'poke-ball', quantity: 2 }])
  expect(mergeConfirmedGameResources(both, capture)).toBe(both)
})

test('a late pre-purchase route snapshot cannot put spent resources back', () => {
  const patched = mergeConfirmedGameResources(snapshot(), receipt)!
  const staleRoute = selectFreshestGameData(patched, snapshot(8))!
  expect(staleRoute.user.currency?.pokedollars).toBe(125)
  expect(staleRoute.inventory.some(({ itemId }) => itemId === 'apricorn')).toBe(false)
  expect(mergeRefreshedAccount(patched, snapshot(8))?.currency?.pokedollars).toBe(125)
  const fresh = snapshot(11)
  expect(selectFreshestGameData(patched, fresh)).toBe(fresh)
  expect(mergeConfirmedGameResources(fresh, receipt)).toBe(fresh)
})

test('the latest box request invalidates older first-page and pagination responses', () => {
  const reads = createLatestRequest()
  const nextPage = reads.begin()
  const boxA = reads.begin()
  const boxB = reads.begin()
  expect(reads.isLatest(nextPage)).toBe(false)
  expect(reads.isLatest(boxA)).toBe(false)
  expect(reads.isLatest(boxB)).toBe(true)
})

test('completion time cannot hide that a read began before the purchase', () => {
  const overlapping = { ...snapshot(12), user: snapshot(8).user, readStartedAt: time(8) }
  const patched = mergeConfirmedGameResources(overlapping, receipt)
  expect(patched?.currency?.pokedollars).toBe(125)
  expect(patched?.inventory.some(({ itemId }) => itemId === 'apricorn')).toBe(false)
})

test('a late response cannot win merely because it finished after a newer read', () => {
  const earlierRead = { ...snapshot(20), readStartedAt: time(2) }
  const laterRead = { ...snapshot(16), readStartedAt: time(13) }
  expect(selectFreshestGameData(earlierRead, laterRead)).toBe(laterRead)
  expect(selectFreshestGameData(laterRead, earlierRead)).toBe(laterRead)
})
