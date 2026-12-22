import { afterEach, expect, test } from 'bun:test'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'

const original = globalThis.fetch
const store = useGameAccountStore.getState()
afterEach(() => {
  globalThis.fetch = original
  store.resetForAccount(null)
})

test('a pre-mutation read cannot satisfy a newer inventory refresh', async () => {
  const pending: Array<(response: Response) => void> = []
  globalThis.fetch = (() => new Promise<Response>(resolve => pending.push(resolve))) as unknown as typeof fetch
  const snapshot = (quantity: number) => Response.json({
    user: { id: 'player' }, inventory: [{ itemId: 'potion', quantity }],
  })
  const first = store.ensureDomains(['inventory'])
  store.markDomainsDirty(['inventory'])
  const second = store.ensureDomains(['inventory'], { force: true })
  expect(pending).toHaveLength(2)
  pending[1]!(snapshot(3))
  await second
  pending[0]!(snapshot(2))
  await first
  expect(useGameAccountStore.getState().gameData?.inventory[0]?.quantity).toBe(3)
  expect(store.getDomainsToFetch(['inventory']).toFetch).toEqual([])
})

test('only foreground consumers report a failed speculative request', async () => {
  globalThis.fetch = (async () => new Response(null, { status: 503 })) as unknown as typeof fetch
  const warm = () => store.ensureDomains(['inventory'], { speculative: true })
  await expect(warm()).rejects.toThrow()
  expect(useGameAccountStore.getState().syncError).toBeNull()
  await Promise.allSettled([warm(), store.ensureDomains(['inventory'])])
  expect(useGameAccountStore.getState().syncError?.message).toContain('503')
})
