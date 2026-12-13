import type { Reward } from '@/data/types'

export function rollRandomPoolItemRewards(
  { min, max, itemIds }: { min: number; max: number; itemIds: readonly string[] },
  random = Math.random,
): Reward[] {
  if (!itemIds.length) return []
  const count = min + Math.floor(random() * (max - min + 1))
  return Array.from({ length: count }, () => ({
    type: 'item',
    targetId: itemIds[Math.floor(random() * itemIds.length)],
    quantity: 1,
    dropChance: 100,
  }))
}
