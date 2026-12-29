import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { type TcgBattleSide, type TcgBattleState } from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import { settleTcgPvpAction } from './pvp-turns'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function runTurnAbility(
  expectedRevision: number | undefined,
  fallback: string,
  apply: (state: TcgBattleState, side: TcgBattleSide) => string | undefined,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = apply(state, viewerSide)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = apply(state, 'player')
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : fallback }
  }
}
