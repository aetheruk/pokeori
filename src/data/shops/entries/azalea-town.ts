import { KURT_APRICORN_RECIPES, KURT_RECIPE_PRICE, KURT_WORKSHOP_BACKGROUND, KURT_WORKSHOP_SHOP_ID, KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import type { ShopConfig } from '../types'

export const azaleaTownShops: ShopConfig[] = [
  {
    id: KURT_WORKSHOP_SHOP_ID,
    name: 'Kurt’s Workshop',
    description: 'Bring Kurt Apricorns and learn the old masters’ Poké Ball crafting techniques.',
    category: 'Johto',
    subCategory: 'Azalea Town',
    icon: { type: 'trainer', id: 'kurt' },
    background: KURT_WORKSHOP_BACKGROUND,
    requirements: [{ type: 'task_completed', targetId: KURT_WORKSHOP_TASK_ID }],
    hideWhenSoldOut: true,
    items: KURT_APRICORN_RECIPES.map(({ ballId, name, color }) => ({
      id: `${ballId}-manual`,
      name: `${name} Recipe`,
      description: `Learn to craft ${name}s from ${color} Apricorns.`,
      icon: { type: 'item', id: ballId },
      cost: [{ type: 'item', id: `nut-${color}`, amount: KURT_RECIPE_PRICE }],
      stock: 1,
      requirements: [{ type: 'task_completed', targetId: `${ballId}-manual`, inverse: true }],
      rewards: [{ type: 'task_complete', targetId: `${ballId}-manual`, quantity: 1, dropChance: 100 }],
    })),
  },
]
