import type { FieldObservationSettings } from '@/data/games/field-observation/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { getResearchRequestFormId } from '@/utilities/research/research-requests'
import { groupExploreLocations, isLocationCardMode } from './grouping'
import type { ExploreItem } from './types'

/** Use the same visible entries and route artwork as Explore, but only offer
 * Study actions that can contribute to the current request. */
export function getResearchRequestHabitatCards(
  unlockedItems: readonly ExploreItem[],
  formId: string,
  userData: RequirementData,
) {
  return groupExploreLocations(unlockedItems.filter((item) =>
    isLocationCardMode(item) && !item.originalData.isRandomEvent && !item.originalData.daily,
  )).flatMap((entry) => {
    const items = entry.kind === 'group' ? entry.group.items : [entry.item]
    const studies = items.filter((item) => {
      if (item.type !== 'field-research' || item.originalData.gameType !== 'field-observation') return false
      const context = { category: item.category, subCategory: item.subCategory }
      const settings = item.originalData.settings as FieldObservationSettings
      return (item.criteria || []).every((condition) => checkRequirement(userData, condition, context))
        && settings.pokemonPool.some((pokemon) =>
          getResearchRequestFormId(pokemon) === formId && pokemon.weight > 0
          && (pokemon.requirements || []).every((condition) => checkRequirement(userData, condition, context)),
        )
    })
    return studies.length ? [{ entry, studies }] : []
  }).slice(0, 3)
}
