// Only these fixed histogram names and counts can cross the wire.
export const metrics = [
  'openExplore', 'tabExplore', 'tabBox', 'tabInventory',
  'sync', 'arcadeSetup', 'battleFrame', 'tcgFrame', 'longTask', 'interactionEvent',
] as const

export type Metric = (typeof metrics)[number]
export const upperBoundsMs = [16, 25, 50, 100, 200, 300, 500, 1000, 2000, 4000] as const
export type Histogram = Partial<Record<Metric, number[]>>
export const maxBucket = 65535

export function recordDuration(batch: Histogram, name: Metric, duration: number) {
  if (!Number.isFinite(duration) || duration < 0) return
  batch[name] ??= Array<number>(upperBoundsMs.length + 1).fill(0)
  const counts = batch[name]
  const index = upperBoundsMs.findIndex(limit => duration <= limit)
  const bucket = index === -1 ? upperBoundsMs.length : index
  if (counts[bucket]! < maxBucket) counts[bucket]!++
}

export function validHistogram(value: unknown): value is Histogram {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const entries = Object.entries(value)
  return entries.length > 0 && entries.every(([name, counts]) =>
    metrics.includes(name as Metric) && Array.isArray(counts) &&
    counts.length === upperBoundsMs.length + 1 &&
    counts.every(n => Number.isInteger(n) && n >= 0 && n <= maxBucket),
  )
}

export function acceptsSamples(headers: Headers) {
  const size = Number(headers.get('content-length'))
  return headers.get('sec-fetch-site') === 'same-origin' &&
    headers.get('content-type') === 'application/json' &&
    headers.get('sec-gpc') !== '1' && headers.get('dnt') !== '1' &&
    !headers.has('content-encoding') &&
    Number.isInteger(size) && size > 0 && size <= 2048
}
