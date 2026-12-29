import {
  RESEARCHERS_LENS_ARTISAN_LEVEL,
  RESEARCHERS_LENS_ID,
  RESEARCHERS_LENS_NAME,
  SCRAPS_FOR_SCIENCE_TASK_ID,
} from '@/data/researchers-lens'
import { KURT_APRICORN_RECIPES, KURT_RECIPE_LEVEL } from '@/data/kurt-workshop'
import type { ArtisanRecipe } from '../types'

export const johtoArtisanRecipes: ArtisanRecipe[] = [
  ...KURT_APRICORN_RECIPES.map(({ ballId, name, color, material, description }): ArtisanRecipe => ({
    id: `craft-${ballId}`,
    name,
    description,
    category: 'balls',
    artisanLevel: KURT_RECIPE_LEVEL,
    requirements: [{ type: 'task_completed', targetId: `${ballId}-manual` }],
    costs: [
      { id: `nut-${color}`, amount: 3 },
      { id: 'broken-ball-t1', amount: 3 },
      { id: material, amount: 3 },
    ],
    rewards: [{ type: 'item', targetId: ballId, quantity: 1, dropChance: 100 }],
    craftType: 'precise',
    fail: false,
    outputQuantity: { min: 1, max: 1 },
    qualityOutputQuantity: { bad: 1, good: 1, perfect: 1 },
    bulk: 3,
  })),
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
