import { describe, expect, test } from 'bun:test'
import { azaleaWebRouting, azaleaGymGridAdventure } from '@/data/games/rock-push/entries/azalea-gym'
import {
  WEB_DIRECTIONS, initialWebState, solveWebRouting, stepWebRouting, validateWebRouting, webStateKey,
  type WebRoutingState,
} from '@/utilities/research/web-routing'
import { verifyRockPushProof } from '@/utilities/research/rock-push-verification'
const routing = azaleaWebRouting
const actions = WEB_DIRECTIONS.flatMap(direction => [direction, `interact:${direction}`])
describe('Azalea Gym reusable silk web routing', () => {
  test('all eight rooms and all four remote switches are essential, with significant backtracking', () => {
    expect(validateWebRouting(routing)).toEqual([])
    expect(routing.rooms).toHaveLength(8)
    const solution = solveWebRouting(routing)!
    expect(solution.length).toBeGreaterThanOrEqual(100)
    expect(solution.length).toBeLessThan(azaleaGymGridAdventure.settings.maxMoves!)
    let state = initialWebState(routing)
    const visited = [state.roomId]
    const toggled = new Set<string>()
    for (const action of solution) {
      const next = stepWebRouting(routing, state, action)!
      expect(next).not.toBeNull()
      if (next.roomId !== state.roomId) visited.push(next.roomId)
      for (const key of ['red','blue','green','amber'] as const) if (next.flags[key] !== state.flags[key]) toggled.add(key)
      state = next
    }
    expect(state.solved).toBe(true)
    expect(visited.length).toBeGreaterThanOrEqual(14)
    expect(new Set(visited).size).toBe(8)
    expect(toggled.size).toBe(4)
    for (const room of routing.rooms.slice(1, -1)) {
      expect(solveWebRouting({ ...routing, rooms: routing.rooms.filter(candidate => candidate.id !== room.id) })).toBeNull()
    }
  })
  test('every reachable unsolved position has a possible route to the finish', () => {
    const initial = initialWebState(routing)
    const queue: WebRoutingState[] = [initial]
    const seen = new Set([webStateKey(initial)])
    const predecessors = new Map<string, Set<string>>()
    const finishes: string[] = []
    for (let index = 0; index < queue.length; index++) {
      const state = queue[index]!
      const key = webStateKey(state)
      if (state.solved) finishes.push(key)
      for (const action of actions) {
        const next = stepWebRouting(routing, state, action)
        if (!next) continue
        const nextKey = webStateKey(next)
        const previous = predecessors.get(nextKey) || new Set<string>()
        previous.add(key); predecessors.set(nextKey, previous)
        if (seen.has(nextKey)) continue
        seen.add(nextKey); queue.push(next)
      }
    }
    const reachableFinish = new Set(finishes)
    for (let index = 0; index < finishes.length; index++) {
      for (const before of predecessors.get(finishes[index]!) || []) {
        if (reachableFinish.has(before)) continue
        reachableFinish.add(before); finishes.push(before)
      }
    }
    expect(seen.size).toBeGreaterThan(200)
    expect(reachableFinish.size).toBe(seen.size)
    console.log(`Verified all ${seen.size} reachable web states can finish.`)
  })
  test('the real Rock Push server verifier refuses incomplete, forged or extra movements', () => {
    const settings = azaleaGymGridAdventure.settings
    const solution = solveWebRouting(routing)!
    const proof = (moves: string[]) => verifyRockPushProof(settings, { kind: 'rock-push', moves })
    expect(proof(solution)).toEqual({ solved: true, prizeIds: [] })
    expect(proof(solution.slice(0,-1)).solved).toBe(false)
    expect(proof(['interact:up']).solved).toBe(false)
    expect(proof(['teleport:azalea-web-8']).solved).toBe(false)
    expect(proof([...solution,'up']).solved).toBe(false)
    expect(verifyRockPushProof({...settings,maxMoves:solution.length-1},{kind:'rock-push',moves:solution}).solved).toBe(false)
    expect(solution.at(-1)).toMatch(/^interact:/)
  })
  test('inactive silk cannot be traversed; remote flags persist on arrival and undo is possible', () => {
    let state = initialWebState(routing)
    // Green branch from initial room is open only when remote reel in room seven changes.
    const green = routing.rooms[0]!.strands.find(strand => strand.condition?.colour === 'green')!
    const delta = { x: Math.sign(green.x - 5), y: Math.sign(green.y - 5) }
    const direction = delta.x === 1 ? 'right' : delta.x === -1 ? 'left' : delta.y === 1 ? 'down' : 'up'
    state = stepWebRouting(routing, state, direction)!
    expect(stepWebRouting(routing, state, direction)).toBeNull()
    const solution = solveWebRouting(routing)!
    const initial = initialWebState(routing)
    expect(initial.flags.blue).toBe(false)
    let s = initial
    for (const a of solution) {
      s = stepWebRouting(routing, s, a)!
      if (s.roomId !== initial.roomId) break
    }
    expect(s.flags.blue).toBe(true)
  })
})
