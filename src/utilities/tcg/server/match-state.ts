import 'server-only'
import {
  TCG_BATTLE_PERFORMANCE_LOGS,
  roundTcgBattleDuration,
  logTcgBattlePerformance,
  trimTcgBattleLog,
  getTcgBattleCardCount,
} from '@/utilities/tcg/battle-session.server'
import { getGameById, type TcgBattleGameConfig } from '@/data/games'
import { redis } from '@/utilities/redis'
import {
  compactTcgBattleBoard,
  syncTcgBattleFloetteFlowerVeil,
  getTcgBattleWinner,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import { type GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import { BATTLE_TTL_SECONDS, GAME_TTL_SECONDS } from './battle-types'
import { syncTcgBattleDittoTransform } from './card-events'
import { promoteOpponentIfNeeded, requirePlayerPromotionIfNeeded } from './turn-effects'
import { applyTcgBattleReactivePowerDamage } from './pvp-turns'

export function battleKey(userId: string) {
  return `tcg-battle:${userId}`
}

export async function rejectTcgBattleStart(userId: string, error: string) {
  // startGameActivity creates the parent research session before the TCG
  // battle-specific validation runs. Clear that session when the deck cannot
  // satisfy this battle so the failed launch cannot trap the user in it.
  await redis.del(`game:${userId}`)
  return { success: false as const, error }
}

export async function getActiveTcgBattleEncounter(
  userId: string,
  encounterId?: string,
) {
  const startedAt = performance.now()
  const researchState = (await redis.get(
    `game:${userId}`,
  )) as GameActivityState | null
  if (!researchState) throw new Error('No active research encounter.')
  if (encounterId && researchState.encounterId !== encounterId) {
    throw new Error('Invalid TCG battle encounter.')
  }

  const encounter = getGameById(
    researchState.encounterId,
  ) as TcgBattleGameConfig | undefined
  if (encounter?.gameType !== 'tcg-battle') {
    throw new Error('Active encounter is not a TCG battle.')
  }

  await redis.expire(`game:${userId}`, GAME_TTL_SECONDS)
  const durationMs = roundTcgBattleDuration(performance.now() - startedAt)
  logTcgBattlePerformance('encounter-read', {
    mode: encounter.settings.battleMode || 'pve',
    durationMs,
  }, durationMs >= 100)
  return encounter
}

export async function loadState(userId: string): Promise<TcgBattleState> {
  const startedAt = performance.now()
  const state = (await redis.get(battleKey(userId))) as TcgBattleState | null
  if (!state) throw new Error('No active TCG battle.')
  const trimmedLogEntries = trimTcgBattleLog(state)
  if (state.lastReactiveAbilityId === undefined) state.lastReactiveAbilityId = state.lastAction?.id
  const durationMs = roundTcgBattleDuration(performance.now() - startedAt)
  logTcgBattlePerformance('state-read', {
    mode: 'pve',
    durationMs,
    turnNumber: state.turnNumber,
    logEntries: state.log.length,
    trimmedLogEntries,
    cardCount: getTcgBattleCardCount(state),
  }, durationMs >= 100)
  return state
}

export function clearTcgBattleActiveOnlyTypeOverrides(state: TcgBattleState) {
  for (const side of [state.player, state.opponent]) {
    const activeIds = new Set(side.front.filter((card) => card.currentHp > 0).map((card) => card.instanceId))
    for (const card of [...side.front, ...side.back]) {
      if (!card.temporaryEffects?.typeOverrideActiveOnly || activeIds.has(card.instanceId)) continue
      delete card.temporaryEffects.typeOverride
      delete card.temporaryEffects.typeOverrides
      delete card.temporaryEffects.typeOverrideOwner
      delete card.temporaryEffects.typeOverrideActiveOnly
    }
  }
}

export async function saveState(state: TcgBattleState): Promise<TcgBattleState> {
  clearTcgBattleActiveOnlyTypeOverrides(state)
  const reactivePowerKnockout = applyTcgBattleReactivePowerDamage(state)
  if (reactivePowerKnockout) {
    compactTcgBattleBoard(state.player)
    compactTcgBattleBoard(state.opponent)
    if (state.phase === 'battle') {
      promoteOpponentIfNeeded(state)
      requirePlayerPromotionIfNeeded(state)
    }
  }
  syncTcgBattleDittoTransform(state)
  if (syncTcgBattleFloetteFlowerVeil(state)) {
    compactTcgBattleBoard(state.player)
    compactTcgBattleBoard(state.opponent)
    if (state.phase === 'battle') {
      promoteOpponentIfNeeded(state)
      requirePlayerPromotionIfNeeded(state)
    }
  }
  state.updatedAt = Date.now()
  const winner =
    state.phase === 'battle' || state.phase === 'promotion'
      ? getTcgBattleWinner(state)
      : null
  if (winner) {
    state.phase = 'finished'
    state.winner = winner
  }
  trimTcgBattleLog(state)
  const payloadChars = TCG_BATTLE_PERFORMANCE_LOGS ? JSON.stringify(state).length : undefined
  const writeStartedAt = performance.now()
  await redis.set(battleKey(state.userId), state, { ex: BATTLE_TTL_SECONDS })
  const durationMs = roundTcgBattleDuration(performance.now() - writeStartedAt)
  logTcgBattlePerformance('state-write', {
    mode: 'pve',
    durationMs,
    turnNumber: state.turnNumber,
    logEntries: state.log.length,
    cardCount: getTcgBattleCardCount(state),
    payloadChars,
  }, durationMs >= 100)
  return state
}
