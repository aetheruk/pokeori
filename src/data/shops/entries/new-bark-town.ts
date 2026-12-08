import { POKE_MILES_ID, STAMP_RALLY_BACKGROUND, STAMP_RALLY_INTRO_ID } from '@/data/stamp-rally'
import type { ShopConfig } from '../types'

const eggIcon = { type: 'local', id: '/sprites/items/egg.avif' } as const
const eggOrigin = {
  sourceBackground: STAMP_RALLY_BACKGROUND,
  sourceRegion: 'Johto',
  sourceLocation: 'New Bark Town',
}

export const newBarkTownShops: ShopConfig[] = [
  {
    id: 'new-bark-poke-miles-shop',
    name: 'PokéMiles Shop',
    description: 'Spend PokéMiles earned in the Stamp Rally at the Pokémon Center.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: STAMP_RALLY_BACKGROUND,
    icon: { type: 'local', id: '/sprites/items/certificate.avif' },
    requirements: [{ type: 'task_completed', targetId: STAMP_RALLY_INTRO_ID }],
    items: [
      {
        id: 'poke-miles-premier-ball',
        name: 'Premier Ball',
        icon: { type: 'item', id: 'premier-ball' },
        cost: [{ type: 'currency', id: POKE_MILES_ID, amount: 100 }],
        rewards: [{ type: 'item', targetId: 'premier-ball', quantity: 1 }],
      },
      {
        id: 'poke-miles-innate-memory',
        name: 'Innate Memory',
        icon: { type: 'item', id: 'innate-memory' },
        cost: [{ type: 'currency', id: POKE_MILES_ID, amount: 500 }],
        rewards: [{ type: 'item', targetId: 'innate-memory', quantity: 1 }],
      },
      {
        id: 'poke-miles-shiny-pokemon-egg',
        name: 'Unusual Egg',
        icon: eggIcon,
        cost: [{ type: 'currency', id: POKE_MILES_ID, amount: 5_000 }],
        rewards: [{ type: 'egg', quantity: 1, eggData: { ...eggOrigin, rarity: 'shiny' } }],
      },
      {
        id: 'poke-miles-master-ball',
        name: 'Master Ball',
        icon: { type: 'item', id: 'master-ball' },
        cost: [{ type: 'currency', id: POKE_MILES_ID, amount: 50_000 }],
        rewards: [{ type: 'item', targetId: 'master-ball', quantity: 1 }],
      },
    ],
  },
]
