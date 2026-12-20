import { expect, test } from 'bun:test'

test('Friends overview does one owner-scoped read and never serves blocked trainers', async () => {
  const result = Bun.spawn([process.execPath, '--eval', `
    import { mock } from 'bun:test'
    import assert from 'node:assert/strict'
    mock.module('server-only', () => ({}))
    let user = {
      id:'owner', friends:['friend'],
      friendRequests:[
        { id:'pending', from:'sender', to:'owner', status:'pending' },
        { id:'blocked', from:'blocked', to:'owner', status:'pending' },
        { id:'outgoing', from:'owner', to:'another', status:'pending' },
      ],
    }
    let requests = 0
    let allow = true
    const payload = {
      find: async (query) => {
        requests++
        assert.equal(query.collection,'users')
        assert.deepEqual(query.where, { and:[{ id:{ in:['friend','sender','blocked'] } },{ kidMode:{ not_equals:true } }] })
        assert.equal(query.select.email, undefined)
        return { docs:[{ id:'friend', trainerName:'Friend' },{ id:'sender', trainerName:'Sender', icon:'ditto', email:'never-show@example.test' }] }
      },
    }
    mock.module('@/utilities/game-request-context', () => ({ getGameRequestContext: async () => ({ payload, user }) }))
    mock.module('@/utilities/game-integrity', () => ({ checkActionRateLimit: async (id) => {
      assert.equal(id,'owner');return { allowed:allow }
    } }))
    mock.module('@/utilities/trainers/public-summary', () => ({ buildPublicTrainerSummaries: async ({trainers,viewer}) => {
      assert.equal(viewer.id,'owner');assert.deepEqual(trainers.map(t=>t.id),['friend']);return [{id:'friend',trainerName:'Friend'}]
    } }))
    const { GET } = await import('./src/app/api/game/friends/route.ts')
    const response = await GET()
    assert.equal(response.status,200)
    assert.equal(response.headers.get('cache-control'),'private, no-store')
    assert.deepEqual(await response.json(),{
      viewerId:'owner',friends:[{id:'friend',trainerName:'Friend'}],
      pendingRequests:[{id:'pending',senderName:'Sender',senderIcon:'ditto'}],
    })
    assert.equal(requests,1)
    allow = false; assert.equal((await GET()).status,429)
    user = { ...user,kidMode:true }; assert.equal((await GET()).status,403)
    user = null; assert.equal((await GET()).status,401)
    assert.equal(requests,1)
  `], { stdout: 'pipe', stderr: 'pipe' })
  const [exitCode, stderr] = await Promise.all([result.exited, new Response(result.stderr).text()])
  expect(stderr).toBe('')
  expect(exitCode).toBe(0)
})
