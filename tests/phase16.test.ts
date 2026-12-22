import { expect, test } from 'bun:test'
import {
  acceptsSamples, type Histogram, maxBucket, metrics, recordDuration, upperBoundsMs, validHistogram,
} from '@/utilities/performance-samples'

test('only bounded per-metric counts are retained and posted', () => {
  const batch: Histogram = {}
  for (const ms of [-1, NaN, Infinity, 0, 16, 16.5, 4000, 4001]) recordDuration(batch, 'sync', ms)
  expect(batch.sync).toEqual([2, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1])
  for (const name of metrics) {
    batch[name] = Array(upperBoundsMs.length + 1).fill(maxBucket)
    recordDuration(batch, name, 1)
  }
  expect(validHistogram(batch)).toBe(true)
  expect(JSON.stringify(batch).length).toBeLessThan(2048)
})

test('rejects identifiers, raw samples, invalid counts and unknown metrics', () => {
  const batch: Histogram = {}
  recordDuration(batch, 'sync', 123)
  for (const value of [null, {}, [], { sync: 42 }, { sync: [1] }, { ...batch, accountId: 'a' },
    { ...batch, url: '/game' }, { ...batch, other: batch.sync },
    ...[-1, 1.1, maxBucket + 1, '2', null, {}].map(n => ({ sync: [n, ...batch.sync!.slice(1)] })),
  ]) expect(validHistogram(value)).toBe(false)
})

test('reports require same-origin bounded JSON and respect privacy headers', () => {
  const headers = new Headers({
    'sec-fetch-site': 'same-origin', 'content-type': 'application/json', 'content-length': '100',
  })
  expect(acceptsSamples(headers)).toBe(true)
  for (const [name, value] of Object.entries({
    'sec-fetch-site': 'same-site', 'content-type': 'text/plain', 'content-length': '2049',
    'content-encoding': 'gzip', 'sec-gpc': '1', dnt: '1',
  })) {
    const unsafe = new Headers(headers)
    unsafe.set(name, value)
    expect(acceptsSamples(unsafe)).toBe(false)
  }
  headers.delete('content-length')
  expect(acceptsSamples(headers)).toBe(false)
})
