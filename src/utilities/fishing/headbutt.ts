import type { FishingItemEntry, RodType } from '@/data/games/fishing/types'
import { GOLDEN_APRICORN_ID, HEADBUTT_TM_ID, SILVER_APRICORN_ID } from '@/data/headbutt'
import type { FishingKeepNetEntry } from './keep-net'
import {
  getFieldObservationEvBerries,
  getFieldObservationHealingBerries,
  getFieldObservationNuts,
} from '@/utilities/research/berry-drops'

/** The single Headbutt tier uses the shared gathering engine's first slot. */
export function getHeadbuttToolItemId(rodType: RodType): string | undefined {
  return rodType === 'old' ? HEADBUTT_TM_ID : undefined
}

/** Two separate 1-in-1,000 slots. Ineligible slots fall through to ordinary loot. */
export function rollHeadbuttRareApricorn(
  inventory: Record<string, number>,
  keepNet: readonly FishingKeepNetEntry[],
  random: () => number = Math.random,
): FishingItemEntry | undefined {
  const slot = Math.floor(random() * 1_000)
  const itemId = slot === 0 ? GOLDEN_APRICORN_ID : slot === 1 ? SILVER_APRICORN_ID : undefined
  if (
    !itemId ||
    (inventory[itemId] || 0) > 0 ||
    keepNet.some((entry) => entry.type === 'item' && entry.itemId === itemId)
  ) {
    return undefined
  }
  return {
    itemId,
    quantity: 1,
    weight: 1,
    reactionTime: 900,
    appearTime: { min: 2_000, max: 5_000 },
    secret: true,
  }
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
