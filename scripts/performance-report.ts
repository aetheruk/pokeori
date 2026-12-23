import { createInterface } from 'node:readline'
import { type Histogram, metrics, upperBoundsMs, validHistogram } from '../src/utilities/performance-samples'

const marker = '[game-performance] '
export function addLine(releases: Map<string, Histogram>, line: string) {
  const offset = line.indexOf(marker)
  if (offset === -1 || line.length > 4096) return
  try {
    const { version, batch } = JSON.parse(line.slice(offset + marker.length))
    if (typeof version !== 'string' || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version) || !validHistogram(batch)) return
    if (!releases.has(version) && releases.size >= 100) return
    const total = releases.get(version) ?? {}
    for (const name of metrics) {
      const counts = batch[name]
      if (counts) total[name] = counts.map((n, i) => n + (total[name]?.[i] ?? 0))
    }
    releases.set(version, total)
  } catch {
    // Ignore truncated log entries without echoing the input.
  }
}

export function report(releases: Map<string, Histogram>) {
  const rows = [
    '| Release | Metric | Observations | p50 ms | p75 ms | p95 ms |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
  ]
  for (const [version, batch] of releases) {
    for (const name of metrics) {
      const counts = batch[name]
      if (!counts) continue
      const total = counts.reduce((a, b) => a + b, 0)
      if (!total) continue
      const bounds = [50, 75, 95].map(p => {
        let rank = Math.ceil(total * p / 100)
        for (const [i, ms] of upperBoundsMs.entries()) {
          rank -= counts[i]!
          if (rank <= 0) return '≤' + ms
        }
        return '>' + upperBoundsMs.at(-1)
      })
      rows.push('| ' + [version, name, total, ...bounds].join(' | ') + ' |')
    }
  }
  return rows.length > 2 ? rows.join('\n') : 'No valid observations.'
}

if (import.meta.main) {
  const releases = new Map<string, Histogram>()
  for await (const line of createInterface({ input: process.stdin })) addLine(releases, line)
  console.log(report(releases))
}
