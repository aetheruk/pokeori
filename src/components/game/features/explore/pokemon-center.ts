import {
  STAMP_RALLY_ACTIVITY_ID,
  STAMP_RALLY_BACKGROUND,
  STAMP_RALLY_ICON,
  STAMP_RALLY_INTRO_ID,
  STAMPS_PER_CARD,
} from '@/data/stamp-rally'
import type { ExploreItem } from './types'

const chanseyWheelId = 'chansey-wheel-viridian'

export function getStampRallyExploreItem(
  completedTasks: readonly { taskId: string; count?: number | null }[],
  stampCount?: number,
): ExploreItem | null {
  if (!completedTasks.some((entry) =>
    entry.taskId === STAMP_RALLY_INTRO_ID && (entry.count ?? 1) > 0,
  )) return null

  return {
    id: STAMP_RALLY_ACTIVITY_ID,
    type: 'task',
    name: 'Stamp Rally',
    description: stampCount === undefined
      ? 'Pick up a Stamp Card at the Pokémon Center.'
      : `${stampCount}/${STAMPS_PER_CARD} stamps on your card.`,
    category: 'Johto',
    subCategory: 'New Bark Town',
    icon: STAMP_RALLY_ICON,
    originalData: { background: STAMP_RALLY_BACKGROUND, repeatable: true },
  }
}

export function getPokemonCenterDailyItems(
  category: string,
  unlockedItems: readonly ExploreItem[],
  stampRally: ExploreItem | null,
): ExploreItem[] {
  if (category !== 'Dailies') return []
  const wheel = unlockedItems.find((item) => item.id === chanseyWheelId && item.type === 'game')
  return [
    ...(wheel ? [{ ...wheel, name: 'Chansey Wheel' }] : []),
    ...(stampRally ? [stampRally] : []),
  ]
}
