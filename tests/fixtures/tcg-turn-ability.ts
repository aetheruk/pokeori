import { mock } from 'bun:test'
import { strict as assert } from 'node:assert'

let authenticated = false
let pvp = false
let saved = 0
let applied = 0
let settled = 0
let locked = false
const state = {
  phase: 'battle', activeSide: 'player', encounterId: 'table',
  extraAttackPending: undefined as { side: string } | undefined,
}
mock.module('server-only', () => ({}))
mock.module('@/app/(frontend)/game/_shared/activity-actions', () => ({
  getUser: () => authenticated ? { id: 'trainer' } : null,
}))
mock.module('@/utilities/tcg/battle-session.server', () => ({
  withTcgBattleLock: async (id: string, work: () => Promise<unknown>) => {
    assert.equal(id, 'trainer')
    locked = true
    try { return await work() } finally { locked = false }
  },
}))
mock.module('@/utilities/tcg/server/match-state', () => ({
  getActiveTcgBattleEncounter: (id: string, encounter?: string) => {
    assert.equal(id, 'trainer')
    if (locked) assert.equal(encounter, state.encounterId)
    return { pvp }
  },
  loadState: () => { assert.ok(locked); return state },
  saveState: (value: unknown) => {
    assert.equal(value, state)
    assert.ok(locked)
    saved++
  },
}))
mock.module('@/utilities/tcg/server/matchmaking', () => ({
  isTcgPvpEncounter: (encounter: { pvp: boolean }) => encounter.pvp,
}))
mock.module('@/utilities/tcg/server/pvp-mutations', () => ({
  runTcgPvpMutation: (id: string, revision: number, mutate: (value: unknown, side: string) => string | undefined) => {
    assert.equal(id, 'trainer')
    assert.equal(revision, 42)
    const error = mutate(state, 'opponent')
    return error ? { success: false, error } : { success: true, state }
  },
}))
mock.module('@/utilities/tcg/server/pvp-turns', () => ({
  settleTcgPvpAction: (...args: unknown[]) => {
    assert.deepEqual(args, [state, 'opponent', false, true])
    settled++
  },
}))

const { runTurnAbility } = await import('@/utilities/tcg/server/turn-ability')
const play = (error?: string) => runTurnAbility(42, 'failed', (value, side) => {
  assert.equal(value, state)
  assert.equal(side, pvp ? 'opponent' : 'player')
  applied++
  return error
})
assert.deepEqual(await play(), { success: false, error: 'Not authenticated' })
authenticated = true
state.phase = 'finished'
assert.equal((await play()).success, false)
state.phase = 'battle'
assert.deepEqual(await play('illegal'), { success: false, error: 'illegal' })
assert.equal(saved, 0)
assert.equal((await play()).success, true)
assert.equal(saved, 1)
assert.equal(locked, false)
pvp = true
assert.equal((await play()).success, false)
state.activeSide = 'opponent'
state.extraAttackPending = { side: 'opponent' }
assert.equal((await play()).success, false)
state.extraAttackPending = undefined
assert.equal(applied, 2)
assert.deepEqual(await play('illegal'), { success: false, error: 'illegal' })
assert.equal(settled, 0)
assert.equal((await play()).success, true)
assert.equal(applied, 4)
assert.equal(settled, 1)
assert.equal(saved, 1)
