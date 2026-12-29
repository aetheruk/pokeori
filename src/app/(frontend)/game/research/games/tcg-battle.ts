'use server'

import {
  type TcgPvpStatus,
  PVP_LOBBY_PREFIX,
  withTcgPvpLock,
  withTcgBattleLock,
  pvpStatusKey,
  pvpMatchKey,
  pvpBattleKey,
  pvpResultKey,
  pvpQueueKey,
  pvpQueueMemberKey,
  loadTcgPvpStatus,
  loadTcgPvpSharedState,
} from '@/utilities/tcg/battle-session.server'
import { tcgReadDecision } from '@/utilities/games/pvp-revision'
import { randomInt, randomUUID } from 'node:crypto'
import { getGameById, type TcgBattleGameConfig } from '@/data/games'
import { redis } from '@/utilities/redis'
import {
  getTcgBattleAbilityDamageCounterEffect,
  compactTcgBattleBoard,
  isTcgBattleAbilitySuppressedByShadyTail,
  getTcgBattleWinner,
  flipTcgBattleSide,
  toTcgPvpPerspectiveState,
} from '@/utilities/tcg/tcg-battle'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import {
  getUser,
  type GameActivityState,
  type GameActivityCompletionResult,
} from '@/app/(frontend)/game/_shared/activity-actions'
import { completeGame } from '@/app/(frontend)/game/games/actions'
import {
  type TcgBattleActionResult,
  BATTLE_TTL_SECONDS,
  PVP_QUEUE_TTL_SECONDS,
  type TcgPvpLobby,
} from '@/utilities/tcg/server/battle-types'
import {
  applyTcgBattlePsychicDiscardEnergyAbility,
  applyTcgBattleIonoEnergyAbility,
  applyTcgBattleFrosmothEnergyAbility,
  applyTcgBattleBaxcaliburEnergyAbility,
  applyTcgBattleEmboarEnergyAbility,
  applyTcgBattleGardevoirGxEnergyAbility,
  applyTcgBattleVolcanionExDamageBoost,
  applyTcgBattleLudicoloCheerfulVoice,
  applyTcgBattlePalkiaVstarEnergyAbility,
  applyTcgBattleElectrodeGxEnergyAbility,
  applyTcgBattleDiscardRevivalEnergyAbility,
  applyTcgBattleFlareonEnergyAbility,
} from '@/utilities/tcg/server/energy-abilities'
import {
  promoteOpponentIfNeeded,
  requirePlayerPromotionIfNeeded,
  finishByStallIfNeeded,
} from '@/utilities/tcg/server/turn-effects'
import {
  afterPlayerFreeEvolution,
  resolveKogaKakunaEmerge,
  resolveClefableMoonGuidanceFlip,
  resolveInkayUpsideDownEvolution,
  resolveKarrablastShellOn,
  resolveAegislashStanceChange,
  resolveClefableMoonGuidanceEvolution,
} from '@/utilities/tcg/server/evolution'
import {
  resolveTcgBattlePokemonSwapPower,
  resolveTcgBattleDamageCounterAbility,
  resolveTcgBattleDamageCounterMoveAbility,
  resolveTcgBattleIgglybuffGaze,
  resolveTcgBattleElekidPlayfulPunch,
  resolveTcgBattleTentacoolCowardice,
  resolveTcgBattleUnownVanish,
  resolveTcgBattleUnownUndo,
  resolveTcgBattleBenchShuffleAbility,
} from '@/utilities/tcg/server/ability-effects'
import { getTcgPvpSideName, settleTcgPvpAction } from '@/utilities/tcg/server/pvp-turns'
import { afterPlayerAction } from '@/utilities/tcg/server/opponent-turn'
import {
  battleKey,
  getActiveTcgBattleEncounter,
  loadState,
  saveState,
} from '@/utilities/tcg/server/match-state'
import {
  isTcgPvpEncounter,
  assertPreparedTcgPvp,
  initializeTcgPvpMatch,
} from '@/utilities/tcg/server/matchmaking'
import {
  saveTcgPvpSharedState,
  finalizeTcgPvpResult,
  resolveExpiredTcgPvpDeadline,
  runTcgPvpMutation,
} from '@/utilities/tcg/server/pvp-mutations'
import { runTurnAbility } from '@/utilities/tcg/server/turn-ability'
import {
  executePrepareTcgPvp,
  executeStartTcgBattle,
  executeArrangeTcgBattle,
} from '@/utilities/tcg/server/deck-actions'
import {
  executeTcgBattleAttack,
  executeTcgBattleRetreat,
  executeTcgBattlePromote,
  executeTcgBattleCharge,
} from '@/utilities/tcg/server/combat-actions'
import {
  executeTcgBattleEvolve,
  executeTcgBattlePlayBasicToBench,
} from '@/utilities/tcg/server/evolution-actions'
import {
  executeTcgBattleHealActiveAbility,
  executeTcgBattleUseActiveStatusAbility,
} from '@/utilities/tcg/server/status-actions'
import {
  executeTcgBattleUseBenchEntryAbility,
  executeTcgBattleUseBenchSwitchAbility,
} from '@/utilities/tcg/server/bench-actions'
import { executeTcgBattleUseDrawAbility } from '@/utilities/tcg/server/draw-action'
import {
  executeTcgBattleUseDiscardRecoveryAbility,
  executeTcgBattleUseVenomothShift,
} from '@/utilities/tcg/server/recovery-actions'

export async function tcgBattleUseInkayUpsideDownEvolution(sourceId: string, abilityIndex: number, deckIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveInkayUpsideDownEvolution(state, viewerSide, sourceId, abilityIndex, deckIndex)
        if (error) return error
        const source = [...state[viewerSide].front, ...state[viewerSide].back].find((card) => card.instanceId === sourceId)
        const effect = source?.abilities?.[abilityIndex] && getTcgBattleAbilityDamageCounterEffect(source.abilities[abilityIndex].text)
        settleTcgPvpAction(state, viewerSide, false, !effect?.endsTurn)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveInkayUpsideDownEvolution(state, 'player', sourceId, abilityIndex, deckIndex)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Upside-Down Evolution.' }
  }
}

export async function tcgBattleUseKarrablastShellOn(sourceId: string, abilityIndex: number, deckIndex: number, shelmetId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveKarrablastShellOn(state, viewerSide, sourceId, abilityIndex, deckIndex, shelmetId)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveKarrablastShellOn(state, 'player', sourceId, abilityIndex, deckIndex, shelmetId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Shell On.' }
  }
}

export async function tcgBattleUseAegislashStanceChange(sourceId: string, abilityIndex: number, replacementInstanceId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveAegislashStanceChange(state, viewerSide, sourceId, abilityIndex, replacementInstanceId)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveAegislashStanceChange(state, 'player', sourceId, abilityIndex, replacementInstanceId)
      if (error) return { success: false, error }
      compactTcgBattleBoard(state.player)
      compactTcgBattleBoard(state.opponent)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
      } else {
        requirePlayerPromotionIfNeeded(state)
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Stance Change.' }
  }
}

export async function tcgBattleUseClefableMoonGuidance(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveClefableMoonGuidanceFlip(state, viewerSide, sourceId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveClefableMoonGuidanceFlip(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Moon Guidance.' }
  }
}

export async function tcgBattleResolveClefableMoonGuidance(targetId: string, deckIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveClefableMoonGuidanceEvolution(state, viewerSide, targetId, deckIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      }, false, true)
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveClefableMoonGuidanceEvolution(state, 'player', targetId, deckIndex)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to resolve Moon Guidance.' }
  }
}

export async function prepareTcgPvp(...args: Parameters<typeof executePrepareTcgPvp>) {
  return executePrepareTcgPvp(...args)
}

export async function createTcgPvpLobby(encounterId: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false as const, error: 'Not authenticated' }
    const rateLimit = await checkActionRateLimit(
      user.id,
      'tcg-pvp-lobby-create',
      10,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false as const,
        error: 'Too many lobby requests. Please wait.',
      }
    }
    const prepared = await assertPreparedTcgPvp(user.id, encounterId, user)
    if (!prepared.success) return prepared

    const existing = await loadTcgPvpStatus(user.id)
    if (existing?.matchId) {
      return { success: true as const, matchId: existing.matchId }
    }
    if (existing?.code) await redis.del(`${PVP_LOBBY_PREFIX}${existing.code}`)

    let code = ''
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = randomInt(100000, 1000000).toString()
      const reserved = await redis.set(
        `${PVP_LOBBY_PREFIX}${candidate}`,
        {
          code: candidate,
          encounterId,
          hostUserId: user.id,
          createdAt: Date.now(),
        } satisfies TcgPvpLobby,
        { ex: BATTLE_TTL_SECONDS, nx: true },
      )
      if (reserved) {
        code = candidate
        break
      }
    }
    if (!code)
      return { success: false as const, error: 'Unable to create lobby.' }

    await redis.set(
      pvpStatusKey(user.id),
      { status: 'lobby', encounterId, code } satisfies TcgPvpStatus,
      { ex: BATTLE_TTL_SECONDS },
    )
    return { success: true as const, code }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Unable to create lobby.',
    }
  }
}

export async function joinTcgPvpLobby(encounterId: string, code: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false as const, error: 'Not authenticated' }
    const rateLimit = await checkActionRateLimit(
      user.id,
      'tcg-pvp-lobby-join',
      12,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false as const,
        error: 'Too many lobby attempts. Please wait.',
      }
    }
    if (!/^\d{6}$/.test(code)) {
      return { success: false as const, error: 'Enter a valid six-digit code.' }
    }
    const prepared = await assertPreparedTcgPvp(user.id, encounterId, user)
    if (!prepared.success) return prepared

    const lobby = (await redis.get(
      `${PVP_LOBBY_PREFIX}${code}`,
    )) as TcgPvpLobby | null
    if (!lobby || lobby.encounterId !== encounterId) {
      return { success: false as const, error: 'Lobby not found.' }
    }
    if (lobby.hostUserId === user.id) {
      return {
        success: false as const,
        error: 'You cannot join your own lobby.',
      }
    }

    return await withTcgPvpLock(`lobby:${code}`, async () => {
      const currentLobby = (await redis.get(
        `${PVP_LOBBY_PREFIX}${code}`,
      )) as TcgPvpLobby | null
      if (!currentLobby || currentLobby.encounterId !== encounterId) {
        return {
          success: false as const,
          error: 'Lobby is no longer available.',
        }
      }
      const match = await initializeTcgPvpMatch(
        prepared.encounter,
        currentLobby.hostUserId,
        user.id,
      )
      if (!match.success) return match
      await redis.del(`${PVP_LOBBY_PREFIX}${code}`)
      return match
    })
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Unable to join lobby.',
    }
  }
}

export async function joinTcgPvpQuickMatch(encounterId: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false as const, error: 'Not authenticated' }
    const rateLimit = await checkActionRateLimit(
      user.id,
      'tcg-pvp-quick-match',
      12,
      60,
    )
    if (!rateLimit.allowed) {
      return {
        success: false as const,
        error: 'Too many matchmaking requests. Please wait.',
      }
    }
    const prepared = await assertPreparedTcgPvp(user.id, encounterId, user)
    if (!prepared.success) return prepared
    const memberKey = pvpQueueMemberKey(encounterId, user.id)
    if (await redis.get(memberKey)) {
      return { success: true as const, status: 'queued' as const }
    }

    return await withTcgPvpLock(`queue:${encounterId}`, async () => {
      const queueKey = pvpQueueKey(encounterId)
      while (true) {
        const candidateId = (await redis.lpop(queueKey)) as string | null
        if (!candidateId) break
        const candidateMarker = await redis.get(
          pvpQueueMemberKey(encounterId, candidateId),
        )
        if (!candidateMarker) continue
        await redis.del(pvpQueueMemberKey(encounterId, candidateId))
        if (candidateId === user.id) continue

        const candidate = await assertPreparedTcgPvp(candidateId, encounterId)
        if (!candidate.success) {
          await redis.del(pvpStatusKey(candidateId))
          continue
        }
        const match = await initializeTcgPvpMatch(
          prepared.encounter,
          candidateId,
          user.id,
        )
        if (!match.success) {
          await redis.del(pvpStatusKey(candidateId))
          continue
        }
        return {
          success: true as const,
          status: 'matched' as const,
          matchId: match.matchId,
        }
      }

      await Promise.all([
        redis.rpush(queueKey, user.id),
        redis.expire(queueKey, PVP_QUEUE_TTL_SECONDS * 2),
        redis.set(memberKey, '1', { ex: PVP_QUEUE_TTL_SECONDS }),
        redis.set(
          pvpStatusKey(user.id),
          { status: 'queued', encounterId } satisfies TcgPvpStatus,
          { ex: PVP_QUEUE_TTL_SECONDS },
        ),
      ])
      return { success: true as const, status: 'queued' as const }
    })
  } catch (error) {
    return {
      success: false as const,
      error:
        error instanceof Error ? error.message : 'Unable to enter Quick Match.',
    }
  }
}

export async function cancelTcgPvpMatchmaking(encounterId: string) {
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Not authenticated' }
  const status = await loadTcgPvpStatus(user.id)
  if (status?.matchId) {
    return {
      success: false as const,
      error: 'The match has started. Surrender from the battle table instead.',
    }
  }
  if (status?.code) await redis.del(`${PVP_LOBBY_PREFIX}${status.code}`)
  await Promise.all([
    redis.del(pvpQueueMemberKey(encounterId, user.id)),
    redis.del(pvpStatusKey(user.id)),
  ])
  const session = (await redis.get(
    `game:${user.id}`,
  )) as GameActivityState | null
  if (session?.encounterId === encounterId) await redis.del(`game:${user.id}`)
  return { success: true as const }
}

export async function getTcgPvpMatchmakingStatus(encounterId: string) {
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Not authenticated' }
  const status = await loadTcgPvpStatus(user.id)
  if (!status || status.encounterId !== encounterId) {
    return { success: true as const, status: 'idle' as const }
  }
  if (!status.matchId) return { success: true as const, ...status }

  await withTcgPvpLock(status.matchId, async () => {
    const state = await loadTcgPvpSharedState(status.matchId as string)
    if (state) await resolveExpiredTcgPvpDeadline(state)
  })
  const refreshed = await loadTcgPvpStatus(user.id)
  return {
    success: true as const,
    ...(refreshed || { status: 'idle' as const }),
  }
}

export async function refreshTcgBattleState(
  known?: { matchId?: string; revision?: number },
): Promise<TcgBattleActionResult | { success: true; unchanged: true }> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (!isTcgPvpEncounter(encounter)) {
      const state = await loadState(user.id)
      return { success: true, state }
    }
    const status = await loadTcgPvpStatus(user.id)
    if (!status?.matchId) {
      return { success: false, error: 'No active TCG PVP match.' }
    }
    const snapshot = await loadTcgPvpSharedState(status.matchId)
    if (!snapshot) return { success: false, error: 'TCG PVP match expired.' }
    const decision = tcgReadDecision(snapshot, user.id, known)
    if (decision === 'denied') return { success: false, error: 'Not a match participant.' }
    if (decision === 'unchanged') return { success: true, unchanged: true }
    if (decision === 'snapshot') {
      const state = toTcgPvpPerspectiveState(snapshot, user.id)
      return state ? { success: true, state } : { success: false, error: 'Not a match participant.' }
    }
    // A turn can win the race to the deadline. Reload under the mutation lock.
    return await withTcgPvpLock(status.matchId, async () => {
      const state = await loadTcgPvpSharedState(status.matchId as string)
      if (!state) return { success: false, error: 'TCG PVP match expired.' }
      if (tcgReadDecision(state, user.id) === 'denied') {
        return { success: false, error: 'Not a match participant.' }
      }
      await resolveExpiredTcgPvpDeadline(state)
      const perspective = toTcgPvpPerspectiveState(state, user.id)
      if (!perspective)
        return { success: false, error: 'Not a match participant.' }
      return { success: true, state: perspective }
    })
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Unable to refresh battle.',
    }
  }
}

export async function startTcgBattle(...args: Parameters<typeof executeStartTcgBattle>) {
  return executeStartTcgBattle(...args)
}

export async function arrangeTcgBattle(...args: Parameters<typeof executeArrangeTcgBattle>) {
  return executeArrangeTcgBattle(...args)
}

export async function tcgBattleAttack(...args: Parameters<typeof executeTcgBattleAttack>) {
  return executeTcgBattleAttack(...args)
}

export async function tcgBattleRetreat(...args: Parameters<typeof executeTcgBattleRetreat>) {
  return executeTcgBattleRetreat(...args)
}

export async function tcgBattlePromote(...args: Parameters<typeof executeTcgBattlePromote>) {
  return executeTcgBattlePromote(...args)
}

export async function tcgBattleEvolve(...args: Parameters<typeof executeTcgBattleEvolve>) {
  return executeTcgBattleEvolve(...args)
}

export async function tcgBattleUseIgglybuffGaze(sourceId: string, targetId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
      const error = resolveTcgBattleIgglybuffGaze(state, viewerSide, sourceId, targetId)
      if (error) return error
      settleTcgPvpAction(state, viewerSide, false, true)
    })
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      const error = resolveTcgBattleIgglybuffGaze(state, 'player', sourceId, targetId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Gaze.' }
  }
}

export async function tcgBattleUseElekidPlayfulPunch(sourceId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
      const error = resolveTcgBattleElekidPlayfulPunch(state, viewerSide, sourceId)
      if (error) return error
      settleTcgPvpAction(state, viewerSide, false, true)
    })
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      const error = resolveTcgBattleElekidPlayfulPunch(state, 'player', sourceId)
      if (error) return { success: false, error }
      afterPlayerFreeEvolution(state)
      finishByStallIfNeeded(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Playful Punch.' }
  }
}

export async function tcgBattleUseKogaKakunaEmerge(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const error = resolveKogaKakunaEmerge(state, viewerSide, sourceId, abilityIndex)
        if (error) return error
        state.consecutivePasses = 0
        settleTcgPvpAction(state, viewerSide, false, true)
      }, true)
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveKogaKakunaEmerge(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      state.consecutivePasses = 0
      afterPlayerFreeEvolution(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Emerge.' }
  }
}

export async function tcgBattleUseTentacoolCowardice(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => resolveTcgBattleTentacoolCowardice(state, viewerSide, sourceId, abilityIndex))
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      const error = resolveTcgBattleTentacoolCowardice(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Tentacool’s Cowardice.' }
  }
}

export async function tcgBattleUseUnownVanish(sourceId: string, targetId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => resolveTcgBattleUnownVanish(state, viewerSide, sourceId, targetId))
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      const error = resolveTcgBattleUnownVanish(state, 'player', sourceId, targetId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Unown V’s Vanish.' }
  }
}

export async function tcgBattleUseUnownUndo(sourceId: string, targetId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => resolveTcgBattleUnownUndo(state, viewerSide, sourceId, targetId))
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      const error = resolveTcgBattleUnownUndo(state, 'player', sourceId, targetId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Unown U’s Undo.' }
  }
}

export async function tcgBattlePlayBasicToBench(...args: Parameters<typeof executeTcgBattlePlayBasicToBench>) {
  return executeTcgBattlePlayBasicToBench(...args)
}

export async function tcgBattleHealActiveAbility(...args: Parameters<typeof executeTcgBattleHealActiveAbility>) {
  return executeTcgBattleHealActiveAbility(...args)
}

export async function tcgBattleUseActiveStatusAbility(...args: Parameters<typeof executeTcgBattleUseActiveStatusAbility>) {
  return executeTcgBattleUseActiveStatusAbility(...args)
}

export async function tcgBattleUseBenchEntryAbility(...args: Parameters<typeof executeTcgBattleUseBenchEntryAbility>) {
  return executeTcgBattleUseBenchEntryAbility(...args)
}

export async function tcgBattleUseBenchSwitchAbility(...args: Parameters<typeof executeTcgBattleUseBenchSwitchAbility>) {
  return executeTcgBattleUseBenchSwitchAbility(...args)
}

export async function tcgBattleUseDrawAbility(...args: Parameters<typeof executeTcgBattleUseDrawAbility>) {
  return executeTcgBattleUseDrawAbility(...args)
}

export async function tcgBattleUsePokemonSwapPower(
  sourceId: string,
  abilityIndex: number,
  replacementCardId: string,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        return resolveTcgBattlePokemonSwapPower(state, viewerSide, sourceId, abilityIndex, replacementCardId)
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveTcgBattlePokemonSwapPower(state, 'player', sourceId, abilityIndex, replacementCardId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that Pokémon swap Power.' }
  }
}

export async function tcgBattleUseBenchShuffleAbility(
  sourceId: string,
  abilityIndex: number,
  targetId: string,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId)
        if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
        return resolveTcgBattleBenchShuffleAbility(state, viewerSide, sourceId, abilityIndex, targetId, true) || undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const source = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId)
      if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const error = resolveTcgBattleBenchShuffleAbility(state, 'player', sourceId, abilityIndex, targetId)
      if (error) return { success: false, error }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that Bench shuffle Ability.' }
  }
}

export async function tcgBattleUseDiscardRecoveryAbility(...args: Parameters<typeof executeTcgBattleUseDiscardRecoveryAbility>) {
  return executeTcgBattleUseDiscardRecoveryAbility(...args)
}

export async function tcgBattleUseVenomothShift(...args: Parameters<typeof executeTcgBattleUseVenomothShift>) {
  return executeTcgBattleUseVenomothShift(...args)
}

export async function tcgBattleUseDamageCounterAbility(
  sourceId: string,
  abilityIndex: number,
  targetCardId: string,
  expectedRevision?: number,
  discardCardIds?: string[],
  counterTargetIds?: string[],
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = resolveTcgBattleDamageCounterAbility(state, viewerSide, sourceId, abilityIndex, targetCardId, discardCardIds, counterTargetIds)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveTcgBattleDamageCounterAbility(state, 'player', sourceId, abilityIndex, targetCardId, discardCardIds, counterTargetIds)
      if (error) return { success: false, error }
      const source = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId)
      const effect = source?.abilities?.[abilityIndex] && getTcgBattleAbilityDamageCounterEffect(source.abilities[abilityIndex].text)
      if (effect?.endsTurn) {
        afterPlayerAction(state)
        await saveState(state)
        return { success: true, state }
      }
      compactTcgBattleBoard(state.player)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
      } else {
        requirePlayerPromotionIfNeeded(state)
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that damage-counter Ability.' }
  }
}

export async function tcgBattleUseDamageCounterMoveAbility(sourceId: string, abilityIndex: number, fromCardId: string, toCardId: string, counterCount: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = resolveTcgBattleDamageCounterMoveAbility(state, viewerSide, sourceId, abilityIndex, fromCardId, toCardId, counterCount)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = resolveTcgBattleDamageCounterMoveAbility(state, 'player', sourceId, abilityIndex, fromCardId, toCardId, counterCount)
      if (error) return { success: false, error }
      compactTcgBattleBoard(state.player)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
      } else {
        requirePlayerPromotionIfNeeded(state)
        if (state.pendingPromotion) {
          state.resumeSideAfterPromotion = 'player'
          state.resumeTurnAfterPromotion = true
          state.activeSide = 'player'
        }
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to move a damage counter with that Ability.' }
  }
}

export async function tcgBattleUsePsychicDiscardEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to attach Psychic Energy with that Ability.', (state, side) =>
    applyTcgBattlePsychicDiscardEnergyAbility(state, side, sourceId, targetId, abilityIndex),
  )
}

export async function tcgBattleUseIonoEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = applyTcgBattleIonoEnergyAbility(state, viewerSide, sourceId, targetId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const houndoomAbility = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId)?.abilities?.[abilityIndex]?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().startsWith('once during your turn, you may search your deck for a single strike energy card')
      const error = applyTcgBattleIonoEnergyAbility(state, 'player', sourceId, targetId, abilityIndex)
      if (error) return { success: false, error }
      if (houndoomAbility) afterPlayerFreeEvolution(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to resolve that Energy Ability.' }
  }
}

export async function tcgBattleUseFlareonEnergyAbility(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = applyTcgBattleFlareonEnergyAbility(state, viewerSide, sourceId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = applyTcgBattleFlareonEnergyAbility(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      compactTcgBattleBoard(state.player)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
      } else {
        requirePlayerPromotionIfNeeded(state)
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that Fire Energy Ability.' }
  }
}

export async function tcgBattleUseFrosmothEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to attach Water Energy with that Ability.', (state, side) =>
    applyTcgBattleFrosmothEnergyAbility(state, side, sourceId, targetId, abilityIndex),
  )
}

export async function tcgBattleUseBaxcaliburEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to attach Water Energy with that Ability.', (state, side) =>
    applyTcgBattleBaxcaliburEnergyAbility(state, side, sourceId, targetId, abilityIndex),
  )
}

export async function tcgBattleUseEmboarEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to attach Fire Energy with that Ability.', (state, side) =>
    applyTcgBattleEmboarEnergyAbility(state, side, sourceId, targetId, abilityIndex),
  )
}

export async function tcgBattleUseGardevoirGxEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to attach Fairy Energy with that Ability.', (state, side) =>
    applyTcgBattleGardevoirGxEnergyAbility(state, side, sourceId, targetId, abilityIndex),
  )
}

export async function tcgBattleUseVolcanionExDamageBoost(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to use that damage-boost Ability.', (state, side) =>
    applyTcgBattleVolcanionExDamageBoost(state, side, sourceId, abilityIndex),
  )
}

export async function tcgBattleUseLudicoloCheerfulVoice(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = applyTcgBattleLudicoloCheerfulVoice(state, viewerSide, sourceId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = applyTcgBattleLudicoloCheerfulVoice(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      afterPlayerAction(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Cheerful Voice.' }
  }
}

export async function tcgBattleUsePalkiaVstarEnergyAbility(sourceId: string, targetId: string, energyCount: number, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  return runTurnAbility(expectedRevision, 'Unable to use that Water Energy VSTAR Power.', (state, side) =>
    applyTcgBattlePalkiaVstarEnergyAbility(state, side, sourceId, targetId, energyCount, abilityIndex),
  )
}

export async function tcgBattleUseElectrodeGxEnergyAbility(sourceId: string, targetId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = applyTcgBattleElectrodeGxEnergyAbility(state, viewerSide, sourceId, targetId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, true)
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = applyTcgBattleElectrodeGxEnergyAbility(state, 'player', sourceId, targetId, abilityIndex)
      if (error) return { success: false, error }
      compactTcgBattleBoard(state.player)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
      } else {
        requirePlayerPromotionIfNeeded(state)
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that Energy Ability.' }
  }
}

export async function tcgBattleUseDiscardRevivalEnergyAbility(sourceId: string, abilityIndex: number, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        if (state.extraAttackPending?.side === viewerSide) return 'You must use the pending extra attack first.'
        const error = applyTcgBattleDiscardRevivalEnergyAbility(state, viewerSide, sourceId, abilityIndex)
        if (error) return error
        settleTcgPvpAction(state, viewerSide, false, state.lastAction?.abilityEffect !== 'turnEnd')
        return undefined
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const error = applyTcgBattleDiscardRevivalEnergyAbility(state, 'player', sourceId, abilityIndex)
      if (error) return { success: false, error }
      if (state.lastAction?.abilityEffect === 'turnEnd') afterPlayerAction(state)
      else {
        compactTcgBattleBoard(state.player)
        promoteOpponentIfNeeded(state)
        const winner = getTcgBattleWinner(state)
        if (winner) {
          state.phase = 'finished'
          state.winner = winner
          state.outcomeReason = 'knockout'
        } else {
          requirePlayerPromotionIfNeeded(state)
        }
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that discard-pile Ability.' }
  }
}

export async function tcgBattleCharge(...args: Parameters<typeof executeTcgBattleCharge>) {
  return executeTcgBattleCharge(...args)
}

export async function surrenderTcgPvp(
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (!isTcgPvpEncounter(encounter)) {
      return { success: false, error: 'This is not a TCG PVP battle.' }
    }
    return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
      if (state.phase === 'finished') return 'Battle is already finished.'
      state.phase = 'finished'
      state.winner = flipTcgBattleSide(viewerSide)
      state.outcomeReason = 'surrender'
      state.lastAction = {
        id: randomUUID(),
        side: viewerSide,
        kind: 'surrender',
      }
      state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} surrendered.`)
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to surrender.',
    }
  }
}

export async function claimTcgBattleResult(): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    // Revalidating here rerenders the active game route after its session is
    // cleared, which redirects to Explore before the client can show results.

    const status = await loadTcgPvpStatus(user.id)
    if (status?.matchId) {
      if (!status.encounterId) {
        return { success: false, error: 'No finished TCG PVP match.' }
      }
      const pvpEncounter = getGameById(
        status.encounterId,
      ) as TcgBattleGameConfig | undefined
      if (!pvpEncounter || !isTcgPvpEncounter(pvpEncounter)) {
        return { success: false, error: 'Invalid TCG PVP encounter.' }
      }
      return await withTcgPvpLock(status.matchId, async () => {
        const shared = await loadTcgPvpSharedState(status.matchId as string)
        if (!shared) return { success: false, error: 'TCG PVP match expired.' }
        await resolveExpiredTcgPvpDeadline(shared)
        if (shared.phase !== 'finished' || !shared.winner) {
          return { success: false, error: 'Battle is not finished.' }
        }
        await finalizeTcgPvpResult(shared)
        const completion = (await redis.get(
          pvpResultKey(shared.matchId, user.id),
        )) as GameActivityCompletionResult | null
        if (!completion) {
          return { success: false, error: 'Unable to load the match result.' }
        }
        const perspective = toTcgPvpPerspectiveState(shared, user.id)
        if (!perspective) {
          return { success: false, error: 'Not a match participant.' }
        }

        shared.acknowledgedBy = Array.from(
          new Set([...(shared.acknowledgedBy || []), user.id]),
        )
        await Promise.all([
          redis.del(pvpStatusKey(user.id)),
          redis.del(`game:${user.id}`),
        ])
        if (shared.acknowledgedBy.length >= 2) {
          await Promise.all([
            redis.del(pvpBattleKey(shared.matchId)),
            redis.del(pvpMatchKey(shared.matchId)),
          ])
        } else {
          await saveTcgPvpSharedState(shared)
        }
        return { success: true, state: perspective, completion }
      })
    }

    const state = await loadState(user.id)
    await getActiveTcgBattleEncounter(user.id, state.encounterId)
    if (state.phase !== 'finished' || !state.winner) {
      return { success: false, error: 'Battle is not finished.' }
    }

    const completion = await completeGame(
      state.encounterId,
      state.winner === 'player',
    )
    if (!completion.success) {
      return {
        success: false,
        error: completion.error || 'Unable to claim battle result.',
      }
    }

    if (completion.success) await redis.del(battleKey(user.id))
    return { success: true, state, completion }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to claim battle result.',
    }
  }
}
