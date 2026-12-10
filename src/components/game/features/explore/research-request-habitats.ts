import type { FieldObservationSettings } from '@/data/games/field-observation/types'
import type { TaskCondition } from '@/data/tasks/types'
import { checkRequirement, getRegionTimeLabel, type RequirementData } from '@/utilities/requirements'
import { getResearchRequestFormId, meetsResearchHabitatRequirement } from '@/utilities/research/research-requests'
import { groupExploreLocations, isLocationCardMode } from './grouping'
import type { ExploreItem } from './types'

/** Keep recurring habitats visible even when their subject isn't in the pool right now. */
export function getResearchRequestHabitatCards(
  unlockedItems: readonly ExploreItem[],
  formId: string,
  userData: RequirementData,
) {
  return groupExploreLocations(unlockedItems.filter((item) =>
    isLocationCardMode(item) && !item.originalData.isRandomEvent && !item.originalData.daily,
  )).flatMap((entry) => {
    const items = entry.kind === 'group' ? entry.group.items : [entry.item]
    const matches = items.flatMap((item) => {
      if (item.type !== 'field-research' || item.originalData.gameType !== 'field-observation') return []
      const context = { category: item.category, subCategory: item.subCategory }
      const settings = item.originalData.settings as FieldObservationSettings
      const check = (condition: TaskCondition) => checkRequirement(userData, condition, context)
      const candidates = settings.pokemonPool
        .filter((pokemon) => getResearchRequestFormId(pokemon) === formId && pokemon.weight > 0)
        .map((pokemon) => [...(item.criteria || []), ...(pokemon.requirements || [])])
        .filter((conditions) => conditions.every((condition) => meetsResearchHabitatRequirement(condition, check)))
      if (!candidates.length) return []
      const availableNow = candidates.some((conditions) => conditions.every(check))
      const windows = candidates.flatMap((conditions) => conditions.flatMap((condition) =>
        condition.type === 'time_range' && condition.timeRange && !condition.inverse && !check(condition)
          ? [`${condition.timeRange.start}–${condition.timeRange.end} (${getRegionTimeLabel(item.category)})`]
          : [],
      ))
      return [{ item, availableNow, windows }]
    })
    if (!matches.length) return []
    const playable = matches.filter(({ availableNow }) => availableNow)
    return [{
      entry,
      studies: (playable.length ? playable : matches).map(({ item }) => item),
      availableNow: playable.length > 0,
      windows: [...new Set(matches.flatMap(({ windows }) => windows))],
    }]
  }).sort((a, b) => Number(b.availableNow) - Number(a.availableNow)).slice(0, 3)
}
