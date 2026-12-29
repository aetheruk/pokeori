import { getCurrency } from '@/data/currencies'
import {
  getItemHueRotate,
  getItemSpriteFilter,
  getItemSpriteUrl,
} from '@/data/items/utils'
import type { LocationReward } from '@/data/types'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'

export function getSurfRewardTexture(reward: LocationReward): {
  sprite?: string
  filter?: string
} {
  const targetId = reward.targetId == null ? '' : String(reward.targetId)
  if (reward.type === 'pokemon_research_xp' && targetId)
    return { sprite: getPokemonImageUrl(targetId, 'sprite') }
  const currency =
    reward.type === 'currency' ? getCurrency(targetId) : undefined
  const itemId = currency?.iconId || (reward.type === 'item' ? targetId : '')
  if (!itemId) return {}
  const hue = getItemHueRotate(itemId)
  const filter = [
    getItemSpriteFilter(itemId),
    hue && `hue-rotate(${hue}deg)`,
    currency?.iconHueRotate && `hue-rotate(${currency.iconHueRotate}deg)`,
  ]
    .filter(Boolean)
    .join(' ')
  return { sprite: getItemSpriteUrl(itemId), filter: filter || undefined }
}
