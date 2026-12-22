import { getBattleById } from '@/data/battles'
import { expeditions } from '@/data/expeditions'
import { getGameById } from '@/data/games'
import { getLocationById } from '@/data/locations'
import { shops } from '@/data/shops'
import { voyages } from '@/data/voyages'
import type { ExploreItem } from './types'

export function expandActivity(item: ExploreItem): ExploreItem {
  if (!item.originalData.deferredActivity) return item
  const definition =
    item.type === 'battle' ? getBattleById(item.id)
      : item.type === 'location' ? getLocationById(item.id)
      : item.type === 'shop' ? shops.find((shop) => shop.id === item.id)
      : item.type === 'voyage' ? voyages.find((voyage) => voyage.id === item.id)
      : item.type === 'expedition' ? expeditions.find((expedition) => expedition.id === item.id)
      : getGameById(item.id)
  if (!definition) throw new Error('Missing Explore activity ' + item.id)
  return { ...item, ...definition, type: item.type, originalData: definition }
}
