'use server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  getGameActivityStateForUser,
  getUser,
} from '@/app/(frontend)/game/_shared/activity-actions'
import {
  acquireActionLock,
  releaseActionLock,
} from '@/utilities/game-integrity'
import {
  persistRingEntry,
  readUnsettledRingEntry,
} from '@/utilities/research/ring-battle-entry'
export async function recoverRingEntry() {
  const user = await getUser()
  if (!user) return false
  const lock = await acquireActionLock(`lock:game:settle:${user.id}`, 60)
  if (!lock.acquired) return false
  try {
    const existing = await getGameActivityStateForUser(user.id, 'game')
    if (existing && existing.expiry > Date.now())
      return existing.roundData?.kind === 'ring-battle'
    const payload = await getPayload({ config: configPromise })
    const pending = await readUnsettledRingEntry(payload, user.id)
    if (!pending) return false
    await persistRingEntry(pending)
    return true
  } finally {
    await releaseActionLock(lock)
  }
}
