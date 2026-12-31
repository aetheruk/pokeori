import { describe, expect, test } from 'bun:test'
import { EventEmitter } from 'node:events'
import { mongoPoolSize } from '@/utilities/mongo-pool-config'
import { startMongoDiagnostics } from '@/utilities/admin-load-test/mongo-diagnostics'
import {
  acceptsLoadRequest,
  parseLoadConfig,
  latency,
  selectAction,
  LOAD_TEST_BOX_SIZE,
  LOAD_TEST_DATA_SECONDS,
  LOAD_TEST_MAX_USERS,
} from '@/utilities/admin-load-test/model'
import { runLoadTest, nextActionStart } from '@/utilities/admin-load-test/runner'
import { syntheticRows } from '@/utilities/admin-load-test/workload'

describe('administrator load test', () => {
  test('pool configuration defaults to 40 and supports bounded overrides', () => {
    expect(mongoPoolSize(undefined)).toBe(40)
    expect(mongoPoolSize('20')).toBe(20)
    expect(mongoPoolSize('60')).toBe(60)
    for (const raw of ['0', '1', '101', '2.5', 'abc', 'Infinity'])
      expect(() => mongoPoolSize(raw)).toThrow('MONGODB_MAX_POOL_SIZE')
  })

  test('native Mongo diagnostics distinguish checkout, commands and commit and remove listeners', () => {
    const client = Object.assign(new EventEmitter(), {
      options: { maxPoolSize: 40, waitQueueTimeoutMS: 2000, monitorCommands: true },
    })
    const monitor = startMongoDiagnostics(client as unknown as Parameters<typeof startMongoDiagnostics>[0])
    client.emit('connectionCheckOutStarted')
    client.emit('connectionCheckOutStarted')
    client.emit('connectionCheckedOut', { durationMS: 5 })
    client.emit('connectionCheckOutFailed', { durationMS: 50 })
    client.emit('commandSucceeded', { commandName: 'find', duration: 7, reply: { secret: 'never record' } })
    client.emit('commandSucceeded', { commandName: 'update', duration: 9 })
    client.emit('commandFailed', { commandName: 'commitTransaction', duration: 14 })
    const report = monitor.snapshot()
    expect(report.maxPoolSize).toBe(40)
    expect(report.peakPendingCheckouts).toBe(2)
    expect(report.checkout).toEqual(latency([5, 50], 1))
    expect(report.reads).toEqual(latency([7], 0))
    expect(report.writes).toEqual(latency([9], 0))
    expect(report.commits).toEqual(latency([14], 1))
    expect(JSON.stringify(report)).not.toContain('secret')
    monitor.stop()
    monitor.stop()
    expect(client.eventNames()).toEqual([])
    client.emit('commandSucceeded', { commandName: 'find', duration: 99 })
    expect(monitor.snapshot()).toEqual(report)
  })
  test('strictly bounds inputs and requires an allowlisted profile', () => {
    const config = { users: 100, seconds: 30, profile: 'mixed' as const }
    expect(parseLoadConfig(config)).toEqual(config)
    for (const users of [250, 500, 1000, 2000]) {
      expect(parseLoadConfig({ ...config, users })).toEqual({ ...config, users })
    }
    for (const input of [
      { ...config, users: LOAD_TEST_MAX_USERS + 1 },
      { ...config, users: 0 },
      { ...config, users: 2.5 },
      { ...config, users: '10' },
      { ...config, seconds: 31 },
      { ...config, seconds: 0 },
      { ...config, profile: 'https://example.com' },
      null,
      '',
      [],
    ])
      expect(parseLoadConfig(input)).toBeNull()
  })

  test('rejects missing custom header, cross-origin and malformed requests', () => {
    const base = {
      origin: 'https://pokeori.app',
      host: 'pokeori.app',
      'x-forwarded-proto': 'https',
      'x-pokeori-load-test': '1',
      'content-type': 'application/json',
      'sec-fetch-site': 'same-origin',
    }
    const url = 'http://pokeori.app/api/admin/load-test'
    expect(acceptsLoadRequest(new Headers(base), url)).toBe(true)
    expect(
      acceptsLoadRequest(
        new Headers({ ...base, origin: 'https://evil.example' }),
        url,
      ),
    ).toBe(false)
    expect(
      acceptsLoadRequest(
        new Headers({ ...base, 'x-pokeori-load-test': 'no' }),
        url,
      ),
    ).toBe(false)
    expect(
      acceptsLoadRequest(
        new Headers({ ...base, 'sec-fetch-site': 'cross-site' }),
        url,
      ),
    ).toBe(false)
    expect(
      acceptsLoadRequest(
        new Headers({ ...base, 'content-type': 'text/plain' }),
        url,
      ),
    ).toBe(false)
    const noOrigin = new Headers(base)
    noOrigin.delete('origin')
    expect(acceptsLoadRequest(noOrigin, url)).toBe(false)
  })

  test('synthetic player records have run-scoped unique IDs and automatic expiry', () => {
    const rows = syntheticRows(
      'test-run',
      { users: 3, seconds: 5, profile: 'mixed' as const },
      0,
    )
    expect(rows).toHaveLength(3 * (LOAD_TEST_BOX_SIZE + 3))
    expect(new Set(rows.map((r) => r._id)).size).toBe(rows.length)
    expect(
      rows.every(
        (r) => r.runId === 'test-run' && r._id.startsWith('test-run:'),
      ),
    ).toBe(true)
    expect(
      rows.every(
        (r) => r.expiresAt.getTime() === LOAD_TEST_DATA_SECONDS * 1000,
      ),
    ).toBe(true)
    expect(rows.filter((r) => r.kind === 'pokemon')).toHaveLength(
      3 * LOAD_TEST_BOX_SIZE,
    )
  })

  test('large setup batches retain actor IDs and omit unused profile documents', () => {
    const config = { users: 2000, seconds: 30, profile: 'mixed' as const }
    const finalBatch = syntheticRows('run', config, 0, 1998, 4)
    expect(finalBatch).toHaveLength(2 * (LOAD_TEST_BOX_SIZE + 3))
    expect(new Set(finalBatch.map((row) => row.actor))).toEqual(new Set([1998, 1999]))
    expect(finalBatch.every((row) => row._id.startsWith('run:'))).toBe(true)
    expect(syntheticRows('run', { ...config, profile: 'battle' })).toEqual([])
    const gameplay = syntheticRows('run', { ...config, profile: 'gameplay' }, 0, 1750, 250)
    expect(gameplay).toHaveLength(500)
    expect(gameplay.every((row) => row.kind === 'account' || row.kind === 'inventory')).toBe(true)
  })

  test('large runs stop and drain when the concurrency ceiling is reached', async () => {
    const result = await runLoadTest(
      { users: 2000, seconds: 5, profile: 'battle' },
      async () => Bun.sleep(40),
      () => {},
      async () => false,
      { thinkMs: 1, durationMs: 80, sampleMs: 10, maxInFlight: 16 },
    )
    expect(result.reason).toContain('concurrency ceiling')
    expect(result.sample.peak).toBe(16)
    expect(result.sample.active).toBe(0)
    expect(result.sample.completed).toBe(16)
    expect(result.sample.failed).toBe(0)
  })

  test('mixed workload has the documented distribution and percentiles use nearest rank', () => {
    const actions = Array.from({ length: 10 }, (_, actor) =>
      selectAction('mixed', actor, 0),
    )
    expect(actions.filter((a) => a === 'browse')).toHaveLength(5)
    expect(actions.filter((a) => a === 'gameplay')).toHaveLength(3)
    expect(actions.filter((a) => a === 'battle')).toHaveLength(2)
    expect(latency([50, 1, 5, 10], 0)).toEqual({
      count: 4,
      errors: 0,
      p50: 5,
      p95: 50,
      max: 50,
    })
    expect(latency([], 1)).toEqual({
      count: 0,
      errors: 1,
      p50: null,
      p95: null,
      max: null,
    })
  })

  test('actions beyond the deadline are never pulled into a final burst', async () => {
    expect(nextActionStart(10_999.5, 4_000, 15_000)).toBe(14_999.5)
    expect(nextActionStart(11_000, 4_000, 15_000)).toBeNull()
    expect(nextActionStart(14_999.8, 4_000, 15_000)).toBeNull()
    const seen = new Map<number, number>()
    const result = await runLoadTest(
      { users: 8, seconds: 5, profile: 'battle' },
      async (actor) => { seen.set(actor, (seen.get(actor) ?? 0) + 1) },
      () => {},
      async () => false,
      { thinkMs: 1000, durationMs: 120, sampleMs: 20 },
    )
    expect(result.reason).toBe('Completed')
    expect(result.sample.completed).toBe(8)
    expect([...seen.values()]).toEqual(Array(8).fill(1))
    expect(result.sample.elapsed).toBeGreaterThanOrEqual(0.12)
  })

  test('paced workers report real concurrency, timings and drain before returning', async () => {
    let inFlight = 0
    const result = await runLoadTest(
      { users: 4, seconds: 5, profile: 'browse' },
      async (_, action, measure) => {
        expect(action).toBe('browse')
        inFlight++
        await measure('mongo', () => Bun.sleep(10))
        await measure('redis', () => Bun.sleep(1))
        inFlight--
      },
      () => {},
      async () => false,
      { thinkMs: 15, durationMs: 80, sampleMs: 20 },
    )
    expect(result.reason).toBe('Completed')
    expect(result.sample.completed).toBeGreaterThanOrEqual(4)
    expect(result.sample.peak).toBeGreaterThan(1)
    expect(result.sample.layers.mongo.count).toBe(result.sample.completed)
    expect(result.sample.layers.redis.count).toBe(result.sample.completed)
    expect(inFlight).toBe(0)
    expect(result.sample.active).toBe(0)
  })

  test('errors circuit-break and explicit stop prevents further work', async () => {
    const config = { users: 1, seconds: 5, profile: 'gameplay' as const }
    const failure = await runLoadTest(
      config,
      async () => {
        throw new Error('offline')
      },
      () => {},
      async () => false,
      { thinkMs: 1, durationMs: 200, sampleMs: 10 },
    )
    expect(failure.reason).toContain('Safety stop')
    expect(failure.sample.failed).toBe(3)
    expect(failure.sample.active).toBe(0)
    let called = 0
    const stopped = await runLoadTest(
      config,
      async () => {
        called++
      },
      () => {},
      async () => true,
      { thinkMs: 1, durationMs: 30, sampleMs: 5 },
    )
    expect(stopped.reason).toContain('Stopped')
    expect(called).toBe(0)
  })
})
