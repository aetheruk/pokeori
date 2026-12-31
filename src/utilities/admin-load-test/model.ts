export const LOAD_TEST_MAX_USERS = 2000
export const LOAD_TEST_MAX_IN_FLIGHT = 96
export const LOAD_TEST_SETUP_MS = 60_000
export const LOAD_TEST_SETTLE_MS = 5_000
export const LOAD_TEST_USER_PRESETS = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2000] as const
export const LOAD_TEST_MAX_SECONDS = 30
export const LOAD_TEST_THINK_MS = 4_000
export const LOAD_TEST_BOX_SIZE = 100
export const LOAD_TEST_LEASE_SECONDS = 180
export const LOAD_TEST_DATA_SECONDS = 900
export const LOAD_TEST_PREFIX = 'pokeori:admin-load-test:'
export const LOAD_TEST_LOCK = LOAD_TEST_PREFIX + 'active'

export const profiles = ['mixed', 'browse', 'gameplay', 'battle'] as const
export type LoadProfile = (typeof profiles)[number]
export type LoadAction = Exclude<LoadProfile, 'mixed'>
export type LoadLayer = 'action' | 'mongo' | 'redis' | 'battle'
export type LoadTestConfig = {
  users: number
  seconds: number
  profile: LoadProfile
}

export type Latency = {
  count: number
  errors: number
  p50: number | null
  p95: number | null
  max: number | null
}
export type MongoDiagnostics = {
  maxPoolSize: number
  waitQueueTimeoutMs: number
  peakPendingCheckouts: number
  checkout: Latency
  reads: Latency
  writes: Latency
  commits: Latency
}
export type LoadSnapshot = {
  elapsed: number
  active: number
  peak: number
  completed: number
  failed: number
  actionsPerSecond: number
  cpuPercent: number
  rssMb: number
  heapMb: number
  loopDelayMs: number
  layers: Record<LoadLayer, Latency>
  mongoDiagnostics?: MongoDiagnostics
}
export type LoadEvent =
  | { type: 'preparing'; runId: string }
  | { type: 'started'; runId: string; setupMs: number }
  | { type: 'sample'; sample: LoadSnapshot }
  | {
      type: 'finished'
      reason: string
      sample: LoadSnapshot
      cleanupOk: boolean
    }
  | { type: 'error'; message: string }

export function parseLoadConfig(value: unknown): LoadTestConfig | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (
    typeof v.users !== 'number' ||
    !Number.isSafeInteger(v.users) ||
    v.users < 1 ||
    v.users > LOAD_TEST_MAX_USERS ||
    typeof v.seconds !== 'number' ||
    !Number.isSafeInteger(v.seconds) ||
    v.seconds < 5 ||
    v.seconds > LOAD_TEST_MAX_SECONDS ||
    !profiles.includes(v.profile as LoadProfile)
  )
    return null
  return {
    users: v.users,
    seconds: v.seconds,
    profile: v.profile as LoadProfile,
  }
}

export function selectAction(
  profile: LoadProfile,
  actor: number,
  step: number,
): LoadAction {
  if (profile !== 'mixed') return profile
  const slot = (actor + step) % 10
  return slot < 5 ? 'browse' : slot < 8 ? 'gameplay' : 'battle'
}

export function latency(values: number[], errors: number): Latency {
  const sorted = [...values].sort((a, b) => a - b)
  const percentile = (p: number) =>
    sorted.length ? Math.round(sorted[Math.ceil(p * sorted.length) - 1]!) : null
  return {
    count: sorted.length,
    errors,
    p50: percentile(0.5),
    p95: percentile(0.95),
    max: percentile(1),
  }
}

export function acceptsLoadRequest(headers: Headers, url: string): boolean {
  if (
    headers.get('x-pokeori-load-test') !== '1' ||
    headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json' ||
    (headers.get('sec-fetch-site') &&
      headers.get('sec-fetch-site') !== 'same-origin')
  )
    return false
  const origin = headers.get('origin')
  if (!origin) return false
  try {
    const host =
      headers.get('x-forwarded-host') ||
      headers.get('host') ||
      new URL(url).host
    const proto =
      headers.get('x-forwarded-proto') || new URL(url).protocol.slice(0, -1)
    return new URL(origin).origin === new URL(proto + '://' + host).origin
  } catch {
    return false
  }
}
