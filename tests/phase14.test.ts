import { expect, test } from 'bun:test'
import { battleRevision, tcgReadDecision } from '@/utilities/games/pvp-revision'
import type { BattleState } from '@/utilities/battle/types'

test('only a participant with the exact unexpired revision may skip the TCG perspective', () => {
  const known = { matchId: 'match', revision: 2 }
  const state = { ...known, participantIds: { player: 'p', opponent: 'o' },
    phase: 'arranging' as const, deadlineAt: 100 }
  expect(tcgReadDecision(state, 'outsider', known, 101)).toBe('denied')
  expect(tcgReadDecision(state, 'p', known, 100)).toBe('unchanged')
  expect(tcgReadDecision(state, 'o', known, 101)).toBe('resolve')
  expect(tcgReadDecision(state, 'p', { ...known, revision: 1 }, 90)).toBe('snapshot')
  expect(tcgReadDecision(state, 'o', { ...known, matchId: 'other' }, 90)).toBe('snapshot')
  expect(tcgReadDecision({ ...state, phase: 'finished' }, 'p', known, 101)).toBe('unchanged')
})

test('turn revisions include same-turn replacements and log changes', () => {
  const state = { battleId: 'battle', turn: 2, history: [{ turn: 2, message: 'switch' }] } as BattleState
  for (const change of [{ battleId: 'new' }, { turn: 3 }, { activePlayerIndex: 1 },
    { activeEnemyIndex: 2 }, { history: [] }]) {
    expect(battleRevision({ ...state, ...change })).not.toBe(battleRevision(state))
  }
})

test('hidden or slow polls never overlap and resume immediately exactly once', () => {
  const proc = Bun.spawnSync([process.execPath, 'tests/fixtures/phase14-poll.ts'])
  expect(proc.stderr.toString()).toBe('')
  expect(proc.exitCode).toBe(0)
})
