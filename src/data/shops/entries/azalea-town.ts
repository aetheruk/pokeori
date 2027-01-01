import { KURT_APRICORN_RECIPES, KURT_RECIPE_PRICE, KURT_WORKSHOP_BACKGROUND, KURT_WORKSHOP_SHOP_ID, KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import type { ShopConfig } from '../types'
import { AZALEA_GIVING_TOWN_TASK_ID, AZALEA_HARVEST_LOTTERY_ID, AZALEA_HARVEST_CARD_ID, AZALEA_HARVEST_TICKET_PRICE, AZALEA_HARVEST_DAILY_STOCK } from '@/data/azalea-harvest'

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
  {
    id: AZALEA_HARVEST_LOTTERY_ID,
    name: 'Azalea Harvest Lottery',
    description: 'A small contribution to Azalea’s communal harvest earns you a guaranteed share of the town’s surplus. Three tickets per day.',
    category: 'Johto',
    subCategory: 'Azalea Town',
    icon: { type: 'item', id: 'scratchcard' },
    background: '/backgrounds/johto-azalea-town.avif',
    requirements: [{ type: 'task_completed', targetId: AZALEA_GIVING_TOWN_TASK_ID }],
    items: [{
      id: AZALEA_HARVEST_CARD_ID,
      name: 'Azalea Harvest Lottery Ticket',
      description: 'Every card wins berries, wood, Apricorns, nature herbs or a bumper harvest. Scratch it in your inventory!',
      icon: { type: 'item', id: AZALEA_HARVEST_CARD_ID },
      cost: [{ type: 'currency', id: 'pokedollars', amount: AZALEA_HARVEST_TICKET_PRICE }],
      stock: AZALEA_HARVEST_DAILY_STOCK,
      daily: true,
      rewards: [{ type: 'item', targetId: AZALEA_HARVEST_CARD_ID, quantity: 1, dropChance: 100 }],
    }],
  },
]
