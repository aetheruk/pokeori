'use server'

import {
  createFriendlyLobby as logicCreate,
  joinFriendlyLobby as logicJoin,
  getLobbyStatus as logicGetStatus,
  closeFriendlyLobby as logicCloseLobby,
  joinRankedQueue as logicQueue,
  leaveRankedQueue as logicLeaveQueue,
  checkPvpStatus as logicCheck,
} from '@/utilities/battle/pvp-logic'
import { getBattleById } from '@/data/battles'
import { getUser } from '../helpers/user'
import { redis } from '@/utilities/redis'
import { KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { getGameUserData } from '@/utilities/game-data'
import { checkRequirement } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

function kidModeBlocked(user: Awaited<ReturnType<typeof getUser>>) {
  return user?.kidMode === true
}

async function validatePvpEntry(
  user: NonNullable<Awaited<ReturnType<typeof getUser>>>,
  configId: string,
  mode: 'friendly' | 'ranked',
): Promise<{ ok: true } | { ok: false; error: string }> {
  const battleConfig = getBattleById(configId)
  if (!battleConfig || battleConfig.pvp !== true) {
    return { ok: false, error: 'Invalid PvP battle configuration' }
  }
  if (mode === 'ranked' && battleConfig.pvp_type !== 'ranked') {
    return { ok: false, error: 'Invalid ranked PvP battle configuration' }
  }
  if (mode === 'friendly' && battleConfig.pvp_type === 'ranked') {
    return { ok: false, error: 'Ranked battles must use the ranked queue' }
  }
  const allChecks = [
    ...(battleConfig.requirements || []),
    ...(battleConfig.criteria || []),
  ]
  if (allChecks.length > 0) {
    const payload = await getPayload({ config: configPromise })
    const requiredKeys = analyzeRequirements(allChecks)
    const userData = await getGameUserData(user, requiredKeys, { payload })
    for (const req of allChecks) {
      if (!checkRequirement(req, userData)) {
        return { ok: false, error: 'Battle requirements not met' }
      }
    }
  }
  return { ok: true }
}

export async function createFriendlyLobby(configId: string, _userId?: string) {
  const user = await getUser({ fresh: true })
  if (!user) return { success: false, error: 'Not authenticated' }
  if (kidModeBlocked(user)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }
  const rate = await checkActionRateLimit('pvp:lobby:create', user.id, 15, 60)
  if (!rate.allowed) {
    return { success: false, error: 'Too many lobby requests. Please wait a moment.' }
  }
  const entry = await validatePvpEntry(user, configId, 'friendly')
  if (!entry.ok) return { success: false, error: entry.error }

  return await logicCreate(configId, user.id)
}

export async function joinFriendlyLobby(code: string, _userId?: string) {
  const user = await getUser({ fresh: true })
  if (!user) return { success: false, error: 'Not authenticated' }
  if (kidModeBlocked(user)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }
  const rate = await checkActionRateLimit('pvp:lobby:join', user.id, 20, 60)
  if (!rate.allowed) {
    return { success: false, error: 'Too many lobby join attempts. Please wait a moment.' }
  }

  const lobby = await logicGetStatus(code)
  if (lobby) {
    const entry = await validatePvpEntry(user, lobby.configId, 'friendly')
    if (!entry.ok) return { success: false, error: entry.error }

    const payload = await getPayload({ config: configPromise })
    try {
      const host = await payload.findByID({
        collection: 'users',
        id: lobby.hostUserId,
        depth: 0,
        select: { kidMode: true },
      })
      if (host?.kidMode === true) {
        await logicCloseLobby(code)
        return { success: false, error: 'This lobby is no longer available.' }
      }
    } catch (error) {
      console.error('[PvP] Failed to verify friendly lobby host:', error)
      return { success: false, error: 'Could not verify lobby right now. Please try again.' }
    }
  }

  return await logicJoin(code, user.id)
}

export async function getLobbyStatus(code: string) {
  const user = await getUser({ fresh: true })
  if (!user) return null
  if (kidModeBlocked(user)) return null

  const lobby = await logicGetStatus(code)
  if (!lobby) return null
  if (lobby.hostUserId !== user.id && lobby.guestUserId !== user.id) return null

  const participantIds = [
    lobby.hostUserId,
    ...(lobby.guestUserId ? [lobby.guestUserId] : []),
  ]
  const payload = await getPayload({ config: configPromise })
  try {
    const participants = await Promise.all(
      participantIds.map((id) =>
        payload.findByID({
          collection: 'users',
          id,
          depth: 0,
          select: { kidMode: true },
        }),
      ),
    )
    if (
      participants.some(
        (participant) => !participant || participant.kidMode === true,
      )
    ) {
      await logicCloseLobby(code)
      return null
    }
  } catch (error) {
    // Do not destroy an active lobby on a transient database read failure.
    console.error('[PvP] Transient error checking lobby participants:', error)
  }

  return lobby
}

export async function joinRankedQueue(configId: string, _userId?: string) {
  const user = await getUser({ fresh: true })
  if (!user) return { success: false, status: 'queued' as const, error: 'Not authenticated' }
  if (kidModeBlocked(user)) {
    return {
      success: false,
      status: 'queued' as const,
      error: KID_MODE_ACCESS_ERROR,
    }
  }
  const rate = await checkActionRateLimit('pvp:ranked:join', user.id, 15, 60)
  if (!rate.allowed) {
    return {
      success: false,
      status: 'queued' as const,
      error: 'Too many matchmaking requests. Please wait a moment.',
    }
  }
  const entry = await validatePvpEntry(user, configId, 'ranked')
  if (!entry.ok) {
    return {
      success: false,
      status: 'queued' as const,
      error: entry.error,
    }
  }

  const payload = await getPayload({ config: configPromise })
  return await logicQueue(configId, user.id, async (candidateId) => {
    try {
      const candidate = await payload.findByID({
        collection: 'users',
        id: candidateId,
        depth: 0,
        select: { kidMode: true },
      })
      return Boolean(candidate && candidate.kidMode !== true)
    } catch (error) {
      console.error('[PvP] Failed checking ranked queue candidate:', error)
      return false
    }
  })
}

export async function leaveRankedQueue(configId: string, _userId?: string) {
  const user = await getUser({ fresh: true })
  if (!user) return { success: false, error: 'Not authenticated' }

  return await logicLeaveQueue(configId, user.id)
}

export async function checkPvpStatus(_userId?: string) {
  const user = await getUser({ fresh: true })
  if (!user) return { status: 'idle', error: 'Not authenticated' }
  if (kidModeBlocked(user)) {
    const status = await logicCheck(user.id)
    if (status.configId) {
      await logicLeaveQueue(status.configId, user.id)
    }
    await redis.del(`pvp:status:${user.id}`)
    return { status: 'idle', error: KID_MODE_ACCESS_ERROR }
  }

  return await logicCheck(user.id)
}
