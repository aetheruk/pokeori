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
