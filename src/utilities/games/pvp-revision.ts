import type { BattleState } from '@/utilities/battle/types'
import type { TcgPvpSharedBattleState } from '@/utilities/tcg/tcg-battle'

export function battleRevision(state: BattleState) {
  return JSON.stringify([state.battleId, state.turn, state.status, state.activePlayerIndex,
    state.activeEnemyIndex, state.history[0]?.turn, state.history[0]?.message])
}

export function tcgReadDecision(
  state: Pick<TcgPvpSharedBattleState, 'participantIds' | 'matchId' | 'revision' | 'phase' | 'deadlineAt'>,
  userId: string,
  known?: { matchId?: string; revision?: number },
  now = Date.now(),
) {
  if (state.participantIds.player !== userId && state.participantIds.opponent !== userId) return 'denied'
  if (state.phase !== 'finished' && !(now <= state.deadlineAt)) return 'resolve'
  if (known?.matchId === state.matchId && known?.revision === state.revision) return 'unchanged'
  return 'snapshot'
}
