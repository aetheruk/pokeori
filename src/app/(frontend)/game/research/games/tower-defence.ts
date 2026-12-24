'use server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  getGameActivityStateForUser,
  getUser,
} from '@/app/(frontend)/game/_shared/activity-actions'
import { getGameById } from '@/data/games'
import {
  acquireActionLock,
  checkActionRateLimit,
  getIdempotentResult,
  releaseActionLock,
} from '@/utilities/game-integrity'
import { redis } from '@/utilities/redis'
import {
  type DefenceProof,
  type DefenceRound,
  verifyDefenceCheckpoint,
} from '@/utilities/research/tower-defence'
import {
  persistDefenceEntry,
  readUnsettledDefenceEntry,
} from '@/utilities/research/tower-defence-entry'

export type DefenceCheckpointResult =
  { success: true; roundData: DefenceRound } | { success: false; error: string }
export async function checkpointDefence(
  proof: DefenceProof,
): Promise<DefenceCheckpointResult> {
  const user = await getUser()
  if (!user) return { success: false, error: 'Not authenticated' }
  if (
    !proof ||
    typeof proof.sessionId !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(proof.sessionId) ||
    !Number.isSafeInteger(proof.revision) ||
    proof.revision < 0 ||
    !Number.isSafeInteger(proof.targetTick) ||
    proof.targetTick < 0
  )
    return { success: false, error: 'Invalid defence checkpoint' }
  const key = `defence:checkpoint:${user.id}:${proof.sessionId}:${proof.revision}:${proof.targetTick}`
  const cached = await getIdempotentResult<DefenceCheckpointResult>(key)
  if (cached) return cached
  const rate = await checkActionRateLimit(user.id, 'defence-checkpoint', 60, 60)
  if (!rate.allowed)
    return { success: false, error: 'Please wait before saving again.' }
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired)
    return { success: false, error: 'Game action already in progress.' }
  try {
    const repeated = await getIdempotentResult<DefenceCheckpointResult>(key)
    if (repeated) return repeated
    const state = await getGameActivityStateForUser(user.id, 'game')
    if (
      !state ||
      state.expiry <= Date.now() ||
      getGameById(state.encounterId)?.gameType !== 'tower-defence'
    )
      return { success: false, error: 'Defence session expired.' }
    const next = verifyDefenceCheckpoint(state.roundData, proof, Date.now())
    if (!next)
      return {
        success: false,
        error: 'Defence checkpoint could not be verified.',
      }
    const result: DefenceCheckpointResult = { success: true, roundData: next }
    const saved = await redis.setManyIfValue(`game:${user.id}`, state, [
      {
        key: `game:${user.id}`,
        value: { ...state, roundData: next },
        ttlSeconds: Math.max(
          120,
          Math.ceil((state.expiry - Date.now()) / 1000) + 120,
        ),
      },
      { key, value: result, ttlSeconds: 7200 },
    ])
    return saved
      ? result
      : { success: false, error: 'The game changed while saving. Retry.' }
  } finally {
    await releaseActionLock(lock)
  }
}
/** Recover a committed, not-yet-settled paid entry after a lost start response or Redis outage. */
export async function recoverDefenceEntry(): Promise<boolean> {
  const user = await getUser()
  if (!user) return false
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired) return false
  try {
    const existing = await getGameActivityStateForUser(user.id, 'game')
    if (existing && existing.expiry > Date.now())
      return getGameById(existing.encounterId)?.gameType === 'tower-defence'
    const payload = await getPayload({ config: configPromise })
    const pending = await readUnsettledDefenceEntry(payload, user.id)
    if (!pending) return false
    await persistDefenceEntry(pending)
    return true
  } finally {
    await releaseActionLock(lock)
  }
}
