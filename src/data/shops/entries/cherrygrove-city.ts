import { cherrygroveGuideTaskId } from '@/data/route-29'
import type { ShopConfig, ShopItem } from '../types'

const remedy = (id: string, name: string): ShopItem => ({
  id,
  name,
  icon: { type: 'item', id },
  cost: [{ type: 'currency', id: 'pokedollars', amount: 550 }],
  rewards: [{ type: 'item', targetId: id, quantity: 1, dropChance: 100 }],
})

export const cherrygroveCityShops: ShopConfig[] = [
  {
    id: 'cherrygrove-city-mart',
    name: 'Cherrygrove Poké Mart',
    description: 'A little shop stocking status remedies and local Apricorns.',
    category: 'Johto',
    subCategory: 'Cherrygrove City',
    icon: { type: 'item', id: 'antidote' },
    background: '/backgrounds/shop.avif',
    requirements: [{ type: 'task_completed', targetId: cherrygroveGuideTaskId }],
    items: [
      remedy('antidote', 'Antidote'),
      remedy('awakening', 'Awakening'),
      remedy('burn-heal', 'Burn Heal'),
      remedy('ice-heal', 'Ice Heal'),
      remedy('paralyze-heal', 'Paralyze Heal'),
      {
        id: 'cherrygrove-apricorn-pouch',
        name: 'Pouch of Apricorns',
        description: 'Open for 3–5 Apricorns in colours unlocked by your Researching level. Colours may repeat.',
        icon: { type: 'item', id: 'pouch-of-nuts' },
        cost: [{ type: 'currency', id: 'pokedollars', amount: 1_000 }],
        rewards: [{ type: 'item', targetId: 'pouch-of-nuts', quantity: 1, dropChance: 100 }],
        stock: 3,
        daily: true,
      },
    ],
  },
]
