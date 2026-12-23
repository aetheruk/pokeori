import { expect, test } from 'bun:test'
import { sampleRate } from '@/utilities/performance-rate'
import { type Histogram, recordDuration } from '@/utilities/performance-samples'
import { summary } from '../scripts/ci/performance-summary'
import { addLine, report } from '../scripts/performance-report'

test('sampling defaults off, keeps the legacy switch and fails closed on invalid rates', () => {
  expect(sampleRate('', '')).toBe(0)
  expect(sampleRate('', 'true')).toBe(0.01)
  expect(sampleRate(' 0.025 ', '')).toBe(0.025)
  expect(sampleRate('1', '')).toBe(1)
  for (const value of ['0', '1.1', '-1', '0x1', 'NaN', '1%', 'Infinity']) expect(sampleRate(value, 'true')).toBe(0)
})

test('release percentiles use combined counts and retain overflow as an open bound', () => {
  const releases = new Map<string, Histogram>()
  for (const [version, duration] of [['1.0.1', 14], ['1.0.1', 15], ['1.0.1', 100], ['1.0.1', 5000], ['1.0.2', 27]] as const) {
    const batch: Histogram = {}
    recordDuration(batch, 'tcgFrame', duration)
    addLine(releases, `time [game-performance] ${JSON.stringify({ version, batch })}`)
  }
  const result = report(releases)
  expect(result).toContain('| 1.0.1 | tcgFrame | 4 | ≤16 | ≤100 | >4000 |')
  expect(result).toContain('| 1.0.2 | tcgFrame | 1 | ≤50 | ≤50 | ≤50 |')
})

test('unrelated logs, invalid releases, and malformed counts never appear in reports', () => {
  const releases = new Map<string, Histogram>()
  const batch: Histogram = {}
  recordDuration(batch, 'sync', 400)
  for (const value of [{ version: 'private', batch }, { version: '1.2.3', batch: { ...batch, id: 'private' } }]) {
    addLine(releases, `[game-performance] ${JSON.stringify(value)}`)
  }
  addLine(releases, '[game-performance] {')
  addLine(releases, JSON.stringify({ version: '1.2.3', batch }))
  expect(report(releases)).toBe('No valid observations.')
})

test('PR summary flags excessive and missing script bytes and includes only known timing labels', () => {
  const result = summary([{ route: '/game/pokemon', gzipBytes: 9000000 }], [
    { label: 'revisit-box', ms: 160 }, { label: 'revisit-box', ms: 90 }, { label: 'private', ms: 99 },
  ])
  expect(result).toContain('Over budget')
  expect(result).toContain('Missing')
  expect(result).toContain('| revisit-box | 2 | 125 |')
  expect(result).not.toContain('private')
})
