'use server'

import { randomUUID } from 'node:crypto'
import { redis } from '@/utilities/redis'
import { acquireActionLock, checkActionRateLimit, releaseActionLock } from '@/utilities/game-integrity'
import {
  CAPTURE_RING_PERIOD_MS,
  canBeginEarlyCapture,
  isCaptureAimSessionValid,
} from '@/utilities/pokemon/capture-timing'
import { getUser } from './utils'
import { getEncounterRedisTtlSeconds, type EncounterState } from './types'
import { getEncounterMechanicsLockKey } from './lock'

export async function beginCaptureAim(mode?: 'early') {
  if (mode !== undefined && mode !== 'early') {
    return { success: false as const, error: 'Invalid aiming mode' }
  }
  const user = await getUser()
  if (!user) return { success: false as const, error: 'Not authenticated' }
  if (!(await checkActionRateLimit(user.id, 'capture-aim', 60, 60)).allowed) {
    return { success: false as const, error: 'Too many aiming requests. Please wait a moment.' }
  }
  const lock = await acquireActionLock(getEncounterMechanicsLockKey(user.id), 60)
  if (!lock.acquired) return { success: false as const, error: 'Another capture action is being processed' }
  try {
    const key = `encounter:${user.id}`
    const state = await redis.get<EncounterState>(key)
    const now = Date.now()
    if (!isCaptureAimSessionValid(state, user.id)) {
      return { success: false as const, error: 'Encounter expired' }
    }
    if (mode === 'early' && !canBeginEarlyCapture(state, now)) {
      return { success: false as const, error: 'Finish the current encounter action before aiming.' }
    }
    const attempt = state.captureAttempts || 0
    if (!state.captureTiming || state.captureTiming.attempt !== attempt || state.captureTiming.mode !== mode) {
      const previous = structuredClone(state)
      state.captureTiming = { id: randomUUID(), startedAt: now, serverNow: now,
        periodMs: CAPTURE_RING_PERIOD_MS, attempt,
        ...(mode === 'early' && { mode }),
      }
      const saved = await redis.setManyIfValue(key, previous,
        [{ key, value: state, ttlSeconds: getEncounterRedisTtlSeconds(state) }])
      if (!saved) return { success: false as const, error: 'Encounter changed. Please aim again.' }
    }
    return { success: true as const, timing: { ...state.captureTiming, serverNow: now } }
  } finally {
    await releaseActionLock(lock)
  }
}
