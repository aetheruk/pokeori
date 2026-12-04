import {
  RESEARCHERS_LENS_ARTISAN_LEVEL,
  RESEARCHERS_LENS_ID,
  RESEARCHERS_LENS_NAME,
  SCRAPS_FOR_SCIENCE_TASK_ID,
} from '@/data/researchers-lens'
import type { ArtisanRecipe } from '../types'

export const johtoArtisanRecipes: ArtisanRecipe[] = [
  {
    id: 'craft-researchers-lens',
    name: RESEARCHERS_LENS_NAME,
    description: 'Fit the wiring and metal housing together to build the lab’s wearable battle recorder.',
    category: 'held',
    artisanLevel: RESEARCHERS_LENS_ARTISAN_LEVEL,
    requirements: [{ type: 'task_completed', targetId: SCRAPS_FOR_SCIENCE_TASK_ID }],
    costs: [
      { id: 'metal-scrap-t1', amount: 15 },
      { id: 'electric-component-t1', amount: 15 },
    ],
    rewards: [{ type: 'item', targetId: RESEARCHERS_LENS_ID, quantity: 1, dropChance: 100 }],
    craftType: 'scatter',
    outputQuantity: { min: 1, max: 1 },
    iconItemId: RESEARCHERS_LENS_ID,
  },
]
