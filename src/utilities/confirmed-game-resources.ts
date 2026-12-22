import type { RequirementData } from '@/utilities/requirements'

/** Absolute ledger values returned in a successful server mutation receipt. */
export interface ConfirmedGameResources {
  userId: string
  receiptId?: string
  confirmedAt: string
  currency?: NonNullable<RequirementData['currency']>
  inventory?: Record<string, number>
}

export function isSameGameResourceReceipt(
  left: ConfirmedGameResources,
  right: ConfirmedGameResources,
): boolean {
  if (left.receiptId || right.receiptId) return left.receiptId === right.receiptId
  return left.confirmedAt === right.confirmedAt
}

type WithReceipt = RequirementData & { confirmedResources?: ConfirmedGameResources }

export function readResourceReceipt(data?: RequirementData | null) {
  return (data as WithReceipt | undefined | null)?.confirmedResources
}

export function mergeConfirmedGameResources(
  data: RequirementData | undefined,
  receipt: ConfirmedGameResources,
): RequirementData | undefined {
  if (!data || data.user.id !== receipt.userId) return data

  const version = Date.parse(receipt.confirmedAt)
  const latestReceipt = readResourceReceipt(data)
  const latestVersion = latestReceipt ? Date.parse(latestReceipt.confirmedAt) : Number.NaN
  const readVersion = Date.parse(data.readStartedAt ?? data.snapshotAt ?? data.user.updatedAt)
  if (
    !Number.isFinite(version) ||
    readVersion > version ||
    latestVersion > version ||
    (latestReceipt && isSameGameResourceReceipt(latestReceipt, receipt))
  ) return data

  const next: WithReceipt = { ...data, confirmedResources: receipt }
  if (receipt.currency && !(Date.parse(data.user.updatedAt) > version)) {
    next.user = { ...data.user, currency: receipt.currency }
    next.currency = receipt.currency
  }
  // Core and other narrow scopes intentionally omit inventory.
  if (receipt.inventory && Array.isArray(data.inventory)) {
    const items = new Map(data.inventory.map(({ itemId, quantity }) => [itemId, quantity]))
    for (const [itemId, quantity] of Object.entries(receipt.inventory)) {
      if (quantity > 0) items.set(itemId, quantity)
      else items.delete(itemId)
    }
    next.inventory = Array.from(items, ([itemId, quantity]) => ({ itemId, quantity }))
  }
  return next
}
