import { acquireActionLock, releaseActionLock } from '@/utilities/game-integrity'
import { redis } from '@/utilities/redis'
import type { TcgBattleState, TcgPvpSharedBattleState } from './tcg-battle'

const MAX_TCG_BATTLE_LOG_ENTRIES = 40
export const TCG_BATTLE_PERFORMANCE_LOGS = process.env.GAME_PERFORMANCE_LOGS === 'true'
export const PVP_LOBBY_PREFIX = 'tcg:pvp:lobby:'
const PVP_QUEUE_PREFIX = 'tcg:pvp:queue:'
const PVP_QUEUE_MEMBER_PREFIX = 'tcg:pvp:queue-member:'
const PVP_STATUS_PREFIX = 'tcg:pvp:status:'
const PVP_MATCH_PREFIX = 'tcg:pvp:match:'
const PVP_BATTLE_PREFIX = 'tcg:pvp:battle:'
const PVP_RESULT_PREFIX = 'tcg:pvp:result:'

function lockKey(userId: string) {
  return `lock:tcg-battle:${userId}`
}

export type TcgPvpStatus = {
  status: 'lobby' | 'queued' | 'matched' | 'battle' | 'finished'
  encounterId: string
  code?: string
  matchId?: string
}

export function pvpStatusKey(userId: string) {
  return `${PVP_STATUS_PREFIX}${userId}`
}

export function pvpMatchKey(matchId: string) {
  return `${PVP_MATCH_PREFIX}${matchId}`
}

export function pvpBattleKey(matchId: string) {
  return `${PVP_BATTLE_PREFIX}${matchId}`
}

export function pvpResultKey(matchId: string, userId: string) {
  return `${PVP_RESULT_PREFIX}${matchId}:${userId}`
}

export function pvpQueueKey(encounterId: string) {
  return `${PVP_QUEUE_PREFIX}${encounterId}`
}

export function pvpQueueMemberKey(encounterId: string, userId: string) {
  return `${PVP_QUEUE_MEMBER_PREFIX}${encounterId}:${userId}`
}

export async function loadTcgPvpStatus(userId: string) {
  return (await redis.get(pvpStatusKey(userId))) as TcgPvpStatus | null
}

export async function loadTcgPvpSharedState(matchId: string) {
  const startedAt = performance.now()
  const state = (await redis.get(
    pvpBattleKey(matchId),
  )) as TcgPvpSharedBattleState | null
  const durationMs = roundTcgBattleDuration(performance.now() - startedAt)
  if (state) {
    const trimmedLogEntries = trimTcgBattleLog(state)
    logTcgBattlePerformance('state-read', {
      mode: 'pvp',
      durationMs,
      turnNumber: state.turnNumber,
      logEntries: state.log.length,
      trimmedLogEntries,
      cardCount: getTcgBattleCardCount(state),
    }, durationMs >= 100)
  }
  return state
}

export function roundTcgBattleDuration(durationMs: number) {
  return Math.round(durationMs * 10) / 10
}

export function logTcgBattlePerformance(
  event: string,
  details: Record<string, string | number | boolean | undefined>,
  slow = false,
) {
  if (!TCG_BATTLE_PERFORMANCE_LOGS && !slow) return
  try {
    console.info(JSON.stringify({ event: `tcg-battle-${event}`, ...details }))
  } catch {
    // Diagnostic logging must not affect battle actions.
  }
}

export function trimTcgBattleLog(state: Pick<TcgBattleState, 'log'>) {
  if (!Array.isArray(state.log)) {
    state.log = []
    return 0
  }
  const removed = Math.max(0, state.log.length - MAX_TCG_BATTLE_LOG_ENTRIES)
  if (removed > 0) state.log.length = MAX_TCG_BATTLE_LOG_ENTRIES
  return removed
}

export function getTcgBattleCardCount(state: TcgBattleState) {
  return [state.player, state.opponent].reduce(
    (total, side) =>
      total +
      side.deck.length +
      side.hand.length +
      side.front.length +
      side.back.length +
      side.discard.length +
      (side.lostZone?.length || 0),
    0,
  )
}

async function withLock<T>(mode: 'pve' | 'pvp', key: string, seconds: number, action: () => Promise<T>) {
  const lockStartedAt = performance.now()
  const lock = await acquireActionLock(key, seconds)
  const acquiredAt = performance.now()
  if (!lock.acquired) {
    logTcgBattlePerformance('action', {
      mode,
      outcome: 'busy',
      lockWaitMs: roundTcgBattleDuration(acquiredAt - lockStartedAt),
    }, true)
    throw new Error(mode === 'pvp' ? 'Another TCG PVP action is already being processed.' : 'Another TCG battle action is already being processed.')
  }
  let outcome = 'success'
  try {
    return await action()
  } catch (error) {
    outcome = 'error'
    throw error
  } finally {
    const actionFinishedAt = performance.now()
    try {
      await releaseActionLock(lock)
    } finally {
      const releasedAt = performance.now()
      const actionMs = roundTcgBattleDuration(actionFinishedAt - acquiredAt)
      logTcgBattlePerformance('action', {
        mode,
        outcome,
        lockWaitMs: roundTcgBattleDuration(acquiredAt - lockStartedAt),
        actionMs,
        lockReleaseMs: roundTcgBattleDuration(releasedAt - actionFinishedAt),
      }, actionMs >= 250)
    }
  }
}

export function withTcgBattleLock<T>(userId: string, action: () => Promise<T>) {
  return withLock('pve', lockKey(userId), 10, action)
}

export function withTcgPvpLock<T>(matchId: string, action: () => Promise<T>) {
  return withLock('pvp', `lock:tcg:pvp:${matchId}`, 12, action)
}
