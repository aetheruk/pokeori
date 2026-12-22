import { expect, test } from 'bun:test'
import { initialArcadeRound } from '@/utilities/games/arcade-start'
import { createArcadeRound } from '@/utilities/research/arcade-authority'

test('reuse a matching unplayed round without mutating the route snapshot', () => {
  const roundData = createArcadeRound('run', {}, 500, 32)
  const state = { startTime: 500, encounterId: 'race', expiry: 90000, roundData }
  const initial = initialArcadeRound(state, 'race', 'run', 550)!
  expect(initial).toEqual(roundData)
  initial.simulation.tick = 10
  expect(roundData.simulation.tick).toBe(0)
  expect(initialArcadeRound(state, 'race', 'flap', 550)).toBeNull()
  expect(initialArcadeRound(state, 'other', 'run', 550)).toBeNull()
  expect(initialArcadeRound(state, 'race', 'run', 35000)).toBeNull()
  for (const change of [{ expiry: 549 }, { roundData: undefined },
    { roundData: { ...roundData, revision: 1 } }, { startTime: 501 }]) {
    expect(initialArcadeRound({ ...state, ...change }, 'race', 'run', 550)).toBeNull()
  }
})
