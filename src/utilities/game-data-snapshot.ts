import type { RequirementData } from '@/utilities/requirements'
import { mergeConfirmedGameResources, readResourceReceipt } from './confirmed-game-resources'

function getSnapshotTimestamp(data?: RequirementData | null) {
  const snapshotAt = data?.readStartedAt ?? data?.snapshotAt
  if (snapshotAt) {
    const snapshotTimestamp = Date.parse(snapshotAt)
    if (Number.isFinite(snapshotTimestamp)) return snapshotTimestamp
  }

  const value = data?.user?.updatedAt
  if (!value) return Number.NaN
  return Date.parse(value)
}

export const FRESH_SERVER_SNAPSHOT_MAX_AGE_MS = 5_000
const FRESH_SERVER_SNAPSHOT_FUTURE_SKEW_MS = 2_000

/**
 * Returns true when a server read timestamp is recent enough that mounting a
 * freshly rendered RSC route does not need an immediate duplicate /api/game/sync
 * or /api/game/box request. Older prefetched payloads (or skewed clocks outside
 * the narrow window) fall back to background revalidation.
 */
export function isFreshServerSnapshot(
  timestamp?: string | null,
  nowMs = Date.now(),
  maxAgeMs = FRESH_SERVER_SNAPSHOT_MAX_AGE_MS,
): boolean {
  if (!timestamp) return false
  const parsed = Date.parse(timestamp)
  if (!Number.isFinite(parsed)) return false
  const ageMs = nowMs - parsed
  return ageMs >= -FRESH_SERVER_SNAPSHOT_FUTURE_SKEW_MS && ageMs <= maxAgeMs
}

export function shouldRevalidateSnapshotOnMount(
  serverSnapshot?: RequirementData | null,
  nowMs = Date.now(),
): boolean {
  if (!serverSnapshot) return true
  return !isFreshServerSnapshot(
    serverSnapshot.readStartedAt ?? serverSnapshot.snapshotAt,
    nowMs,
  )
}

export function selectFreshestGameData(
  cachedData?: RequirementData,
  serverSnapshot?: RequirementData | null,
): RequirementData | undefined {
  if (!serverSnapshot) return cachedData
  if (!cachedData || cachedData.user.id !== serverSnapshot.user.id) return serverSnapshot

  const cachedTimestamp = getSnapshotTimestamp(cachedData)
  const snapshotTimestamp = getSnapshotTimestamp(serverSnapshot)

  const carryReceipt = () => {
    const receipt = readResourceReceipt(cachedData)
    return (receipt && mergeConfirmedGameResources(serverSnapshot, receipt)) ?? serverSnapshot
  }
  if (!Number.isFinite(cachedTimestamp)) return carryReceipt()
  if (!Number.isFinite(snapshotTimestamp)) return cachedData

  return snapshotTimestamp > cachedTimestamp ? carryReceipt() : cachedData
}
