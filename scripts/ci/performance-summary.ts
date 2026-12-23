import { readFile } from 'node:fs/promises'
import budgets from '../../e2e/production-js-budgets.json' with { type: 'json' }
import { APP_VERSION } from '../../src/utilities/app-version'

type Route = { route: string, gzipBytes: number }
type Timing = { label: string, ms: number }

export function summary(routes: Route[], timings: Timing[]) {
  const lines = [
    '## Performance ' + APP_VERSION,
    '### Initial JavaScript in gzip bytes',
    '| Route | Measured | Change from baseline | Limit | Result |',
    '| --- | ---: | ---: | ---: | --- |',
  ]
  for (const [route, { baselineGzipBytes, maxGzipBytes }] of Object.entries(budgets.routes)) {
    const bytes = routes.find(row => row.route === route)?.gzipBytes
    if (!bytes || !Number.isSafeInteger(bytes) || bytes < 0) {
      lines.push('| ' + route + ' | — | — | ' + maxGzipBytes + ' | Missing |')
      continue
    }
    const delta = (100 * (bytes - baselineGzipBytes) / baselineGzipBytes).toFixed(1) + '%'
    lines.push('| ' + [route, bytes, delta, maxGzipBytes, bytes > maxGzipBytes ? 'Over budget' : 'Pass'].join(' | ') + ' |')
  }
  lines.push('', '### Touch Chromium, 390 × 844, 160 Pokémon', 'Timings are diagnostic. Use paired runs to confirm a change.', '',
    '| Journey | Runs | Median ms |', '| --- | ---: | ---: |')
  for (const label of ['cold-open-explore', 'first-tab-to-box', 'revisit-box', 'revisit-explore']) {
    const values = timings.filter(row => row.label === label && Number.isSafeInteger(row.ms) && row.ms >= 0)
      .map(row => row.ms).sort((a, b) => a - b)
    const mid = Math.floor(values.length / 2)
    const median = values.length % 2 ? values[mid] : (values[mid - 1]! + values[mid]!) / 2
    lines.push('| ' + [label, values.length, values.length ? median : '—'].join(' | ') + ' |')
  }
  return lines.join('\n')
}

if (import.meta.main) {
  const rows = async (path: string) => JSON.parse(await readFile(path, 'utf8').catch(() => '[]'))
  console.log(summary(await rows('/tmp/pokeori-production-network-3112.json'), await rows('/tmp/pokeori-mobile-timings.json')))
}
