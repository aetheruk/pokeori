import { ROCKET_BALL_EMBARGO_TASK_ID } from '@/data/rocket-ball-embargo'
import type { ShopConfig, ShopItem } from '@/data/shops/types'
import { VIOLET_LIMITED_POKE_BALL_ID, VIOLET_MART_ID, VIOLET_POKE_BALL_DAILY_STOCK } from '@/data/violet-mart'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

// These are the regular Poké Marts, not alternative vendors like the
// Professor's surplus shop, the Berry Trade, or Celadon's Rocket counter.
const pokeMartIds = new Set([
  'viridian-general',
  'pewter-city-mart',
  'cerulean-city-mart',
  'vermilion-city-mart',
  'lavender-town-mart',
  'fuchsia-city-mart',
  'cherrygrove-city-mart',
  VIOLET_MART_ID,
])
const embargoedBallIds = new Set(['poke-ball', 'great-ball', 'ball-bag'])

export function getShopItemRequirements(
  shop: Pick<ShopConfig, 'id'>,
  item: ShopItem,
): NonNullable<ShopItem['requirements']> {
  const requirements = item.requirements ?? []
  // Violet's clerk still has a small reserve. Don't exempt the rest of
  // the Mart, or an event offer that replaces this listing with a bundle.
  if (shop.id === VIOLET_MART_ID &&
    item.id === VIOLET_LIMITED_POKE_BALL_ID &&
    item.daily === true && item.stock === VIOLET_POKE_BALL_DAILY_STOCK &&
    item.rewards.length === 1 && item.rewards[0].type === 'item' &&
    item.rewards[0].targetId === 'poke-ball' && item.rewards[0].quantity === 1) {
    return requirements
  }
  if (
    !pokeMartIds.has(shop.id) ||
    !item.rewards.some(
      (reward) =>
        reward.type === 'item' &&
        typeof reward.targetId === 'string' &&
        embargoedBallIds.has(reward.targetId),
    )
  ) {
    return requirements
  }

  return [
    ...requirements,
    {
      type: 'task_completed',
      targetId: ROCKET_BALL_EMBARGO_TASK_ID,
      inverse: true,
    },
  ]
}

function checkShopConditionList(
  userData: RequirementData,
  shop: Pick<ShopConfig, 'category' | 'subCategory'>,
  requirements?: ShopConfig['requirements'],
) {
  if (!requirements || requirements.length === 0) return true
  return requirements.every((requirement) =>
    checkRequirement(userData, requirement, {
      category: shop.category,
      subCategory: shop.subCategory,
    }),
  )
}

export function checkShopRequirements(userData: RequirementData, shop: ShopConfig) {
  return checkShopConditionList(userData, shop, shop.requirements)
}

export function checkShopItemRequirements(
  userData: RequirementData,
  shop: ShopConfig,
  item: ShopItem,
) {
  return checkShopConditionList(
    userData,
    shop,
    getShopItemRequirements(shop, item),
  )
}
