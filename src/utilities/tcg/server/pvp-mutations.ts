import 'server-only'
import {
  type TcgPvpStatus,
  TCG_BATTLE_PERFORMANCE_LOGS,
  withTcgPvpLock,
  pvpStatusKey,
  pvpBattleKey,
  pvpResultKey,
  loadTcgPvpStatus,
  loadTcgPvpSharedState,
  roundTcgBattleDuration,
  logTcgBattlePerformance,
  trimTcgBattleLog,
  getTcgBattleCardCount,
} from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redis } from '@/utilities/redis'
import {
  flipTcgBattleSide,
  toTcgPvpPerspectiveState,
  type TcgBattleSide,
  type TcgPvpSharedBattleState,
} from '@/utilities/tcg/tcg-battle'
import { type GameActivityCompletionResult } from '@/app/(frontend)/game/_shared/activity-actions'
import { incrementUserActivityResult } from '@/utilities/user-state'
import { type TcgBattleActionResult, BATTLE_TTL_SECONDS, PVP_RESULT_TTL_SECONDS } from './battle-types'
import { syncTcgBattleDittoTransform } from './card-events'
import { getTcgPvpViewerSide, makeEmptyTcgPvpSummary } from './pvp-turns'
import { clearTcgBattleActiveOnlyTypeOverrides } from './match-state'

export async function saveTcgPvpSharedState(state: TcgPvpSharedBattleState) {
  state.updatedAt = Date.now()
  trimTcgBattleLog(state)
  const payloadChars = TCG_BATTLE_PERFORMANCE_LOGS ? JSON.stringify(state).length : undefined
  const writeStartedAt = performance.now()
  await redis.set(pvpBattleKey(state.matchId), state, {
    ex: BATTLE_TTL_SECONDS,
  })
  const durationMs = roundTcgBattleDuration(performance.now() - writeStartedAt)
  logTcgBattlePerformance('state-write', {
    mode: 'pvp',
    durationMs,
    turnNumber: state.turnNumber,
    logEntries: state.log.length,
    cardCount: getTcgBattleCardCount(state),
    payloadChars,
  }, durationMs >= 100)
}

export async function finalizeTcgPvpResult(state: TcgPvpSharedBattleState) {
  if (state.statsFinalized) {
    await saveTcgPvpSharedState(state)
    return
  }

  const playerId = state.participantIds.player
  const opponentId = state.participantIds.opponent
  const payload = await getPayload({ config: configPromise })
  if (!state.noContest && state.winner && state.winner !== 'tie') {
    const winnerId = state.winner === 'player' ? playerId : opponentId
    const loserId = state.winner === 'player' ? opponentId : playerId
    await Promise.all([
      incrementUserActivityResult(
        payload as any,
        winnerId,
        'gameResults',
        state.encounterId,
        { wins: 1 },
      ),
      incrementUserActivityResult(
        payload as any,
        loserId,
        'gameResults',
        state.encounterId,
        { losses: 1 },
      ),
    ])
  }

  const resultFor = (userId: string): GameActivityCompletionResult => {
    const side = getTcgPvpViewerSide(state, userId)
    const viewerWinner =
      state.winner === 'tie' || !state.winner || !side
        ? state.winner
        : state.winner === side
          ? 'player'
          : 'opponent'
    const message = state.noContest
      ? 'The match expired before either collector was ready.'
      : viewerWinner === 'player'
        ? state.outcomeReason === 'timeout'
          ? 'You won when the opposing collector ran out of time.'
          : state.outcomeReason === 'surrender'
            ? 'The opposing collector surrendered.'
            : 'You won the TCG battle.'
        : viewerWinner === 'opponent'
          ? state.outcomeReason === 'timeout'
            ? 'You ran out of time.'
            : state.outcomeReason === 'surrender'
              ? 'You surrendered the TCG battle.'
              : 'You lost the TCG battle.'
          : 'The TCG battle ended in a draw.'
    return {
      success: true,
      summary: makeEmptyTcgPvpSummary(),
      message,
      invalidates: ['gameResults'],
    }
  }

  state.statsFinalized = true
  await Promise.all([
    redis.set(pvpResultKey(state.matchId, playerId), resultFor(playerId), {
      ex: PVP_RESULT_TTL_SECONDS,
    }),
    redis.set(pvpResultKey(state.matchId, opponentId), resultFor(opponentId), {
      ex: PVP_RESULT_TTL_SECONDS,
    }),
    redis.set(
      pvpStatusKey(playerId),
      {
        status: 'finished',
        encounterId: state.encounterId,
        matchId: state.matchId,
      } satisfies TcgPvpStatus,
      { ex: PVP_RESULT_TTL_SECONDS },
    ),
    redis.set(
      pvpStatusKey(opponentId),
      {
        status: 'finished',
        encounterId: state.encounterId,
        matchId: state.matchId,
      } satisfies TcgPvpStatus,
      { ex: PVP_RESULT_TTL_SECONDS },
    ),
  ])
  await saveTcgPvpSharedState(state)
}

export async function resolveExpiredTcgPvpDeadline(state: TcgPvpSharedBattleState) {
  if (state.phase === 'finished' || Date.now() <= state.deadlineAt) return false

  if (state.phase === 'arranging') {
    if (state.ready.player !== state.ready.opponent) {
      state.winner = state.ready.player ? 'player' : 'opponent'
    } else {
      state.winner = 'tie'
      state.noContest = true
    }
  } else {
    const timedOutSide =
      state.phase === 'promotion' && state.pendingPromotion
        ? state.pendingPromotion
        : state.activeSide
    state.winner = flipTcgBattleSide(timedOutSide)
  }
  state.phase = 'finished'
  state.outcomeReason = 'timeout'
  state.revision += 1
  state.lastAction = {
    id: randomUUID(),
    side:
      state.winner === 'tie' || !state.winner
        ? state.activeSide
        : flipTcgBattleSide(state.winner),
    kind: 'timeout',
  }
  await finalizeTcgPvpResult(state)
  return true
}

export async function runTcgPvpMutation(
  userId: string,
  expectedRevision: number | undefined,
  mutate: (
    state: TcgPvpSharedBattleState,
    viewerSide: TcgBattleSide,
  ) => string | undefined,
  allowPendingDeckOrder = false,
  allowPendingMoonGuidance = false,
): Promise<TcgBattleActionResult> {
  const status = await loadTcgPvpStatus(userId)
  if (!status?.matchId) {
    return { success: false, error: 'No active TCG PVP match.' }
  }

  return withTcgPvpLock(status.matchId, async () => {
    const state = await loadTcgPvpSharedState(status.matchId as string)
    if (!state) return { success: false, error: 'TCG PVP match expired.' }
    const viewerSide = getTcgPvpViewerSide(state, userId)
    if (!viewerSide)
      return { success: false, error: 'Not a match participant.' }
    if (await resolveExpiredTcgPvpDeadline(state)) {
      return { success: false, error: 'The action clock expired.' }
    }
    if (state.lastAction?.abilityEffect === 'deckOrderPending' && !allowPendingDeckOrder) {
      return { success: false, error: 'Finish choosing the Bug’s Radar deck order first.' }
    }
    if (state.lastAction?.abilityEffect === 'moonGuidancePending' && !allowPendingMoonGuidance) {
      return { success: false, error: 'Finish choosing Moon Guidance’s Evolution first.' }
    }
    if (
      typeof expectedRevision !== 'number' ||
      expectedRevision !== state.revision
    ) {
      return {
        success: false,
        error: 'The battle changed. Refreshing the latest state.',
      }
    }

    const error = mutate(state, viewerSide)
    if (error) return { success: false, error }
    clearTcgBattleActiveOnlyTypeOverrides(state)
    syncTcgBattleDittoTransform(state)
    state.revision += 1
    state.updatedAt = Date.now()
    if (state.phase === 'finished') await finalizeTcgPvpResult(state)
    else await saveTcgPvpSharedState(state)

    const perspective = toTcgPvpPerspectiveState(state, userId)
    if (!perspective) return { success: false, error: 'Unable to load match.' }
    return { success: true, state: perspective }
  })
}
