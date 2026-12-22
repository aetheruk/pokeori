import { test, expect } from 'bun:test'
import { createImageCache } from '@/utilities/games/image-cache'

test('decoded images share pending loads, respect memory and count limits and retry failures', async () => {
  const calls: string[] = []
  const get = createImageCache(async url => {
    calls.push(url)
    if (url === 'error') return null
    return { naturalWidth: url === 'big' ? 5 : 1, naturalHeight: 1 }
  }, 2, 8)
  expect(get('a')).toBe(get('a'))
  await get('b')
  await get('a')
  await get('c')
  await get('b')
  expect(calls).toEqual(['a', 'b', 'c', 'b'])
  await get('big')
  await get('big')
  await get('error')
  await get('error')
  expect(calls.slice(-4)).toEqual(['big', 'big', 'error', 'error'])
})

test('an evicted pending request cannot clear its newer replacement', async () => {
  const hold = Promise.withResolvers<{ naturalHeight: number; naturalWidth: number } | null>()
  let calls = 0
  const get = createImageCache(async () => ++calls === 1 ? hold.promise : { naturalHeight: 2, naturalWidth: 2 }, 1)
  const pending = get('a')
  await get('b')
  const replacement = get('a')
  hold.resolve(null)
  await pending
  expect(get('a')).toBe(replacement)
})
