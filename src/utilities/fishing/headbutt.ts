import type { FishingItemEntry, RodType } from '@/data/games/fishing/types'
import { HEADBUTT_TM_ID } from '@/data/headbutt'
import {
  getFieldObservationEvBerries,
  getFieldObservationHealingBerries,
  getFieldObservationNuts,
} from '@/utilities/research/berry-drops'

/** The single Headbutt tier uses the shared gathering engine's first slot. */
export function getHeadbuttToolItemId(rodType: RodType): string | undefined {
  return rodType === 'old' ? HEADBUTT_TM_ID : undefined
}

export function getHeadbuttItemPool(
  researchingLevel: number,
  eligibleCustomItems: FishingItemEntry[] = [],
): FishingItemEntry[] {
  if (eligibleCustomItems.length > 0) return eligibleCustomItems

  const itemIds = new Set([
    ...getFieldObservationNuts(researchingLevel),
    ...getFieldObservationHealingBerries(researchingLevel),
    ...getFieldObservationEvBerries(researchingLevel),
  ])
  return [...itemIds].map((itemId) => ({
    itemId,
    quantity: 1,
    weight: 1,
    reactionTime: 900,
    appearTime: { min: 2_000, max: 5_000 },
  }))
}
