import { expect, test } from 'bun:test'

test('game sync authenticates once, enforces ownership, and emits private timing', async () => {
  // Isolate module replacements from the rest of the Bun suite.
  const child = Bun.spawn([process.execPath, '--eval', `
    import { mock } from 'bun:test'
    import assert from 'node:assert/strict'
    let authCalls = 0
    let reads = 0
    let snapshots = 0
    let signedIn = true
    const user = {
      id: 'player-1',
      trainerName: 'Pilot',
      email: 'pilot@example.test',
      kidMode: true,
      guilds: { researchers: { level: 2 } },
      currency: { pokedollars: 900 },
      weatherSlot: 7,
      collection: 'users',
      sessions: [{ id: 'private-session-id' }],
      _sid: 'private-session-id',
      _strategy: 'local-jwt',
      friends: ['private-friend'],
      pokemon: { docs: ['owned-join'] },
    }
    const payload = {
      auth: async () => {
        authCalls++
        return { user: signedIn ? await payload.findByID({ id: user.id, collection: 'users' }) : null }
      },
      findByID: async (args) => {
        reads++
        assert.equal(args.id, user.id)
        assert.equal(args.collection, 'users')
        assert.equal(args.select, undefined, 'only the full user read from auth should run')
        return user
      },
    }
    mock.module('payload', () => ({ getPayload: async () => payload }))
    mock.module('@payload-config', () => ({ default: {} }))
    mock.module('next/headers', () => ({ headers: async () => new Headers() }))
    mock.module('@/utilities/rate-limiter', () => ({ getClientIp: () => '127.0.0.1', rateLimit: async () => ({ allowed: true }) }))
    mock.module('@/utilities/game-request-context', () => ({
      getGameRequestContext: async (headers) => {
        const readStartedAt = '2026-12-20T12:00:00.000Z'
        return { payload, readStartedAt, ...(await payload.auth({ headers })) }
      },
    }))
    mock.module('@/utilities/game-data', () => ({
      getGameUserData: async (snapshotUser, keys, options) => {
        snapshots++
        assert.equal(options.payload, payload)
        assert.deepEqual(snapshotUser, {
          id: 'player-1',
          trainerName: 'Pilot',
          email: 'pilot@example.test',
          kidMode: true,
          guilds: { researchers: { level: 2 } },
          currency: { pokedollars: 900 },
          weatherSlot: 7,
          collection: 'users',
        })
        assert.ok(keys.includes('storyState') || keys.includes('weather'))
        return { user: snapshotUser }
      },
    }))
    const { GET } = await import('./src/app/api/game/sync/route.ts')
    const response = await GET(new Request('https://example.test/api/game/sync?scope=core&userId=someone-else'))
    assert.equal(response.status, 200)
    assert.equal(authCalls, 1)
    assert.equal(reads, 1)
    assert.equal(snapshots, 1)
    assert.equal((await response.json()).user.id, 'player-1')
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.match(response.headers.get('server-timing'), /^game-data;dur=/)
    assert.match(response.headers.get('server-timing'), /auth;dur=/)
    assert.match(response.headers.get('server-timing'), /serialize;dur=/)
    assert.match(response.headers.get('server-timing'), /total;dur=/)

    const deltaResponse = await GET(new Request('https://example.test/api/game/sync?domains=storyState,inventory'))
    assert.equal(deltaResponse.status, 200)
    assert.equal((await deltaResponse.json()).user.id, 'player-1')
    assert.equal(authCalls, 2)
    assert.equal(snapshots, 2)

    const invalidDomain = await GET(new Request('https://example.test/api/game/sync?domains=notARealDomain'))
    assert.equal(invalidDomain.status, 400)

    const { getGameRouteData } = await import('./src/utilities/game-route-data.ts')
    const explore = await getGameRouteData('explore')
    assert.equal(explore.readStartedAt, '2026-12-20T12:00:00.000Z')
    assert.equal(explore.user.id, 'player-1')
    assert.equal(authCalls, 3)
    assert.equal(reads, 3)
    assert.equal(snapshots, 3)
    signedIn = false
    const denied = await GET(new Request('https://example.test/api/game/sync'))
    assert.equal(denied.status, 401)
    assert.equal(denied.headers.get('cache-control'), 'private, no-store')
    assert.equal(reads, 3)
    assert.equal(snapshots, 3)
  `], { cwd: process.cwd(), stdout: 'pipe', stderr: 'pipe' })
  const [exitCode, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()])
  expect(stderr).toBe('')
  expect(exitCode).toBe(0)
})
