import {
  VIOLET_BARE_SHELVES_TASK_ID,
  VIOLET_LIMITED_POKE_BALL_ID,
  VIOLET_MART_BACKGROUND,
  VIOLET_MART_ID,
  VIOLET_POKE_BALL_DAILY_STOCK,
} from '@/data/violet-mart'
import type { ShopConfig, ShopItem } from '../types'

function offer(id: string, name: string, price: number, itemId = id): ShopItem {
  return {
    id,
    name,
    icon: { type: 'item', id: itemId },
    cost: [{ type: 'currency', id: 'pokedollars', amount: price }],
    rewards: [{ type: 'item', targetId: itemId, quantity: 1, dropChance: 100 }],
  }
}

const berries = [
  ['oran-berry', 'Oran Berry'],
  ['cheri-berry', 'Cheri Berry'],
  ['chesto-berry', 'Chesto Berry'],
  ['pecha-berry', 'Pecha Berry'],
  ['rawst-berry', 'Rawst Berry'],
  ['aspear-berry', 'Aspear Berry'],
  ['persim-berry', 'Persim Berry'],
] as const

export const violetCityShops: ShopConfig[] = [
  {
    id: VIOLET_MART_ID,
    name: 'Violet City Poké Mart',
    description: 'A few Poké Balls behind the counter and plenty of local berries.',
    category: 'Johto',
    subCategory: 'Violet City',
    icon: { type: 'item', id: 'oran-berry' },
    background: VIOLET_MART_BACKGROUND,
    requirements: [{ type: 'task_completed', targetId: VIOLET_BARE_SHELVES_TASK_ID }],
    items: [
      {
        ...offer(VIOLET_LIMITED_POKE_BALL_ID, 'Poké Ball', 2_000, 'poke-ball'),
        stock: VIOLET_POKE_BALL_DAILY_STOCK,
        daily: true,
      },
      ...berries.map(([id, name]) => offer(`violet-city-${id}`, name, 750, id)),
    ],
  },
]
