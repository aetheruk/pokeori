import cards from '@/data/explore-activities.json'
import type { ExploreItem } from './types'

type Card = Pick<ExploreItem, 'id' | 'category' | 'name' | 'icon' | 'description'> & {
  background?: string
  mapItemId?: string
  chronicle?: boolean | { completionMessage?: string }
}
export const activityCards = cards as unknown as Record<keyof typeof cards, Card[]>
