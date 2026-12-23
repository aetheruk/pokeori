import { expect, test } from 'bun:test'
import { createRewardClaim } from '@/components/game/features/explore/reward-claim'

test('multiple reward taps submit once and transport retry preserves its idempotency key', async () => {
  const claim = createRewardClaim()
  const gate = Promise.withResolvers<void>()
  const keys: string[] = []
  const first = claim('voyage/1', async key => {
    keys.push(key)
    await gate.promise
  })
  const submit = async (key: string) => { keys.push(key) }
  await claim('voyage/1', submit)
  expect(keys).toHaveLength(1)
  gate.reject(new Error('connection lost'))
  await expect(first).rejects.toThrow('connection lost')
  await claim('voyage/1', submit)
  expect(keys[1]).toBe(keys[0])
  await claim('voyage/2', submit)
  expect(keys[2]).not.toBe(keys[0])
})

test('independent interrupted expeditions keep their own keys until acknowledged', async () => {
  const claim = createRewardClaim()
  const keys: string[] = []
  for (const id of ['a', 'b']) {
    await expect(claim(id, async key => {
      keys.push(key)
      throw new Error('lost')
    })).rejects.toThrow()
  }
  for (const id of ['b', 'a', 'a']) await claim(id, async key => { keys.push(key) })
  expect(keys[2]).toBe(keys[1])
  expect(keys[3]).toBe(keys[0])
  expect(keys[4]).not.toBe(keys[0])
})
