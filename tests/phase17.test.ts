import { afterEach, expect, test } from 'bun:test'
import { planRoute, useGameAccountStore } from '@/app/(frontend)/store/game-account-store'

const original = globalThis.fetch
const store = useGameAccountStore.getState()
afterEach(() => {
  globalThis.fetch = original
  store.resetForAccount(null)
})

test('route accepts only its own assembled data and keeps stale data visible', async () => {
  globalThis.fetch = (async () => Response.json({ user: { id: 'one' }, inventory: [] })) as unknown as typeof fetch
  await store.ensureDomains(['inventory'])
  store.markDomainsDirty(['inventory'])
  const state = useGameAccountStore.getState()
  expect(planRoute(state, state.gameData, 'trainer')).toEqual({
    ready: true, toFetch: ['inventory'], snapshot: state.gameData!,
  })
  expect(planRoute(state, { user: state.user! }, 'trainer').ready).toBe(false)
  expect(planRoute(state, state.gameData, 'explore').ready).toBe(false)
  expect(planRoute({ ...state, accountId: 'two' }, state.gameData, 'trainer').ready).toBe(false)
})

test('full collection consumer upgrades an in-flight compact read once', async () => {
  const requests: string[] = []
  globalThis.fetch = (async (url: string) => {
    requests.push(url)
    return Response.json({ user: { id: 'one' }, pokemon: [] })
  }) as unknown as typeof fetch
  await Promise.all(['explore', 'full', 'full'].map(tier =>
    store.ensureDomains(['pokemon'], { pokemonPayload: tier === 'full' ? 'full' : 'explore' })))
  expect(requests).toHaveLength(2)
  expect(requests[1]).toContain('pokemonPayload=full')
  expect(useGameAccountStore.getState().pokemonPayload).toBe('full')
})

test('switching account cancels network work and rejects late data', async () => {
  const gate = Promise.withResolvers<Response>()
  let signal: AbortSignal | null | undefined
  globalThis.fetch = ((_url: string, init: RequestInit) => {
    signal = init.signal
    return gate.promise
  }) as unknown as typeof fetch
  store.resetForAccount('one')
  const pending = store.refreshScope('trainer')
  store.resetForAccount('two')
  expect(signal?.aborted).toBe(true)
  gate.resolve(Response.json({ user: { id: 'one' }, inventory: [] }))
  expect(await pending).toBeUndefined()
  expect(useGameAccountStore.getState().gameData).toBeNull()
})

test('simultaneous receipts survive reversed delivery without duplicate inventory', async () => {
  globalThis.fetch = (async () => Response.json({ user: { id: 'one' }, inventory: [] })) as unknown as typeof fetch
  await store.refreshScope('trainer')
  const confirmedAt = new Date().toISOString()
  const receipt = { userId: 'one', confirmedAt, receiptId: 'a', inventory: { potion: 3 } }
  store.applyConfirmedReceipt({ ...receipt, receiptId: 'b', inventory: { ball: 1 } })
  store.applyConfirmedReceipt(receipt)
  store.applyConfirmedReceipt(receipt)
  store.applyConfirmedReceipt({ ...receipt, receiptId: 'foreign', userId: 'other', inventory: { potion: 99 } })
  const state = useGameAccountStore.getState()
  expect(state.receipts).toHaveLength(2)
  expect(state.gameData?.inventory).toEqual([{ itemId: 'ball', quantity: 1 }, { itemId: 'potion', quantity: 3 }])
})
