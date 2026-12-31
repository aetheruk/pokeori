import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'
import {
  LOAD_TEST_LOCK,
  LOAD_TEST_PREFIX,
} from '@/utilities/admin-load-test/model'

let user: { id: string; isAdmin?: boolean } | null = null
let initialized = 0,
  cleaned = 0,
  releases = 0
const store = new Map<string, unknown>()
const token = '8d6c8a35-a4d1-4d0e-a7d8-981601cae9c3'
mock.module('@/utilities/game-request-context', () => ({
  getGameRequestContext: async () => ({ user, payload: {} }),
}))
mock.module('@/utilities/redis', () => ({
  redis: {
    get: async (key: string) => store.get(key) ?? null,
    set: async (key: string, value: unknown, opts?: { nx?: boolean }) => {
      if (opts?.nx && store.has(key)) return null
      store.set(key, value)
      return 'OK'
    },
    del: async (key: string) => store.delete(key),
  },
}))
mock.module('@/utilities/game-integrity', () => ({
  acquireActionLock: async (key: string) => {
    const acquired = !store.has(key)
    if (acquired) store.set(key, token)
    return { key, token, acquired }
  },
  releaseActionLock: async (lock: { key: string; token: string }) => {
    assert.equal(store.get(lock.key), lock.token)
    store.delete(lock.key)
    releases++
  },
}))
mock.module('@/utilities/admin-load-test/workload', () => ({
  createLoadWorkload: () => {
    initialized++
    return {
      prepare: async () => {},
      startDiagnostics: () => ({ snapshot: () => ({}), stop: () => {} }),
      run: async () => {},
      cleanup: async () => {
        cleaned++
        return true
      },
    }
  },
}))
mock.module('@/utilities/admin-load-test/runner', () => ({
  runLoadTest: async (
    _cfg: unknown,
    _run: unknown,
    _report: unknown,
    shouldStop: () => Promise<boolean>,
  ) => {
    const deadline = Date.now() + 1000
    while (!(await shouldStop()) && Date.now() < deadline) await Bun.sleep(1)
    return { reason: 'Stopped by administrator', sample: { completed: 1 } }
  },
}))
const { POST } = await import('@/app/api/admin/load-test/route')
const origin = 'https://pokeori.app'
const config = { users: 5, seconds: 5, profile: 'mixed', confirmed: true }
const req = (body: unknown, overrides: Record<string, string> = {}) =>
  new Request(origin + '/api/admin/load-test', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-pokeori-load-test': '1',
      ...overrides,
    },
    body: JSON.stringify(body),
  })
assert.equal((await POST(req(config))).status, 401)
user = { id: 'normal', isAdmin: false }
assert.equal((await POST(req(config))).status, 403)
user = { id: 'admin', isAdmin: true }
assert.equal(
  (await POST(req(config, { origin: 'https://other.example' }))).status,
  403,
)
assert.equal((await POST(req({ ...config, confirmed: false }))).status, 400)
assert.equal((await POST(req({ ...config, users: 2001 }))).status, 400)
assert.equal(initialized, 0)
assert.equal(store.size, 0)
const started = await POST(req(config))
assert.equal(started.status, 200)
assert.match(started.headers.get('cache-control')!, /no-store/)
assert.equal((await POST(req(config))).status, 409)
assert.equal(
  (
    await POST(
      req({ kind: 'stop', runId: '00000000-0000-0000-0000-000000000000' }),
    )
  ).status,
  409,
)
assert.equal((await POST(req({ kind: 'stop', runId: token }))).status, 200)
const events = (await started.text())
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
assert(
  events.some(
    (event) =>
      event.type === 'finished' &&
      event.cleanupOk &&
      event.reason === 'Stopped by administrator',
  ),
)
assert.equal(initialized, 1)
assert.equal(cleaned, 1)
assert.equal(releases, 1)
assert.equal(store.has(LOAD_TEST_LOCK), false)
assert.equal(store.has(LOAD_TEST_PREFIX + 'stop:' + token), false)
assert.equal((await POST(req(config))).status, 429)
assert.equal(initialized, 1)
console.log(
  'Admin access, isolation admission, stop, cleanup and cooldown verified',
)
