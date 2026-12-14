import { darkCaveEastActivity, JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID } from '../../dark-cave-east'
import type { ShopConfig, ShopItem } from '../types'

function trade(itemId: string, name: string, shardId: string, amount: number): ShopItem {
  return {
    id: `ruinous-roger-${itemId}`,
    name,
    icon: { type: 'item', id: itemId },
    cost: [{ type: 'item', id: shardId, amount }],
    rewards: [{ type: 'item', targetId: itemId, quantity: 1, dropChance: 100 }],
  }
}

export const darkCaveShops: ShopConfig[] = [
  {
    id: 'dark-cave-ruinous-roger-shop',
    name: 'Ruinous Roger',
    description: 'Trade colourful shards for whatever Roger has in his pack.',
    category: darkCaveEastActivity.category,
    subCategory: darkCaveEastActivity.subCategory,
    background: darkCaveEastActivity.background,
    icon: { type: 'trainer', id: 'ruin-maniac' },
    requirements: [{ type: 'task_completed', targetId: JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID }],
    items: [
      trade('pouch-of-berries', 'Pouch of Berries', 'red-shard', 1),
      trade('pouch-of-materials', 'Pouch of Materials', 'blue-shard', 1),
      trade('pouch-of-nuts', 'Pouch of Apricorns', 'green-shard', 1),
      trade('innate-memory', 'Innate Memory', 'yellow-shard', 4),
    ],
  },
]
