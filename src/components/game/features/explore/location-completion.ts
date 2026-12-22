import { getItemById } from '@/data/items'
import tasks from '@/data/explore-tasks.json'
import type { FishingItemEntry } from '@/data/games/fishing/types'
import {
  checkRequirement,
  type RequirementData,
} from '@/utilities/requirements'
import type { ExploreDisplayItem, ExploreItem } from './types'

const TASK_BY_ID = new Map(tasks.map((entry) => [entry.id, entry]))

type PokedexEntry = RequirementData['pokedex'][number]
interface PokedexLookupIndex {
  byFormAndSpecies: Map<string, PokedexEntry>
  byFormId: Map<string, PokedexEntry>
}

const pokedexIndexCache = new WeakMap<
  RequirementData['pokedex'],
  PokedexLookupIndex
>()

function getPokedexIndex(
  pokedex: RequirementData['pokedex'],
): PokedexLookupIndex {
  const cached = pokedexIndexCache.get(pokedex)
  if (cached) return cached
  const byFormAndSpecies = new Map<string, PokedexEntry>()
  const byFormId = new Map<string, PokedexEntry>()
  for (const entry of pokedex) {
    const formKey = String(entry.formId)
    if (!byFormId.has(formKey)) byFormId.set(formKey, entry)
    const compositeKey = `${formKey}:${Number(entry.speciesId)}`
    if (!byFormAndSpecies.has(compositeKey)) {
      byFormAndSpecies.set(compositeKey, entry)
    }
  }
  const index = { byFormAndSpecies, byFormId }
  pokedexIndexCache.set(pokedex, index)
  return index
}

type RewardLike = {
  type: string
  targetId?: string | number
  itemId?: string
  requirements?: any[]
}

type PokemonTarget = {
  formId: string
  speciesId?: number
  requiresCaught: boolean
}

function isLocationMode(item: ExploreItem) {
  return (
    item.type === 'location' ||
    (item.type === 'battle' && (item.originalData as any).isWildBattle) ||
    item.type === 'field-research' ||
    (item.type === 'game' && (item.originalData as any).gameType === 'fishing')
  )
}

function getEntryItems(entry: ExploreDisplayItem) {
  const items = entry.kind === 'group' ? entry.group.items : [entry.item]
  return items.filter(isLocationMode)
}

function getFormId(entry: any) {
  if (entry?.formId) return String(entry.formId)
  if (entry?.speciesId !== undefined && entry?.speciesId !== null) {
    return String(entry.speciesId)
  }
  return null
}

function getPokemonTarget(
  entry: any,
  requiresCaught: boolean,
): PokemonTarget | null {
  const formId = getFormId(entry)
  if (!formId) return null
  return {
    formId,
    requiresCaught,
    speciesId:
      entry?.speciesId !== undefined && entry?.speciesId !== null
        ? Number(entry.speciesId)
        : undefined,
  }
}

function addPokemonTarget(
  pokemonTargets: Map<string, PokemonTarget>,
  target: PokemonTarget | null,
) {
  if (!target) return

  const existing = pokemonTargets.get(target.formId)
  pokemonTargets.set(target.formId, {
    ...target,
    speciesId: existing?.speciesId ?? target.speciesId,
    requiresCaught: Boolean(existing?.requiresCaught || target.requiresCaught),
  })
}

function getPokedexEntry(
  userData: RequirementData,
  target: Pick<PokemonTarget, 'formId' | 'speciesId'>,
) {
  const index = getPokedexIndex(userData.pokedex)
  if (target.speciesId !== undefined) {
    const exactMatch = index.byFormAndSpecies.get(
      `${target.formId}:${target.speciesId}`,
    )
    if (exactMatch) return exactMatch
  }
  return index.byFormId.get(target.formId) || null
}

function areRequirementsMet(
  requirements: any[] | undefined,
  item: ExploreItem,
  userData: RequirementData,
) {
  return (
    !requirements?.length ||
    requirements.every((requirement) =>
      checkRequirement(userData, requirement, {
        category: item.category,
        subCategory: item.subCategory,
      }),
    )
  )
}

function addPokemonFormIds(
  pokemonTargets: Map<string, PokemonTarget>,
  item: ExploreItem,
  userData: RequirementData,
) {
  const data = item.originalData as any

  if (item.type === 'location') {
    for (const encounter of data.encounters || []) {
      if (!areRequirementsMet(encounter.requirements, item, userData)) continue
      addPokemonTarget(pokemonTargets, getPokemonTarget(encounter, true))
    }
    return
  }

  if (item.type === 'battle' && data.isWildBattle) {
    for (const enemy of data.enemyTeam || []) {
      if (!areRequirementsMet(enemy.requirements, item, userData)) continue
      addPokemonTarget(pokemonTargets, getPokemonTarget(enemy, false))
    }
    return
  }

  if (item.type === 'field-research') {
    for (const entry of data.settings?.pokemonPool || []) {
      if (!areRequirementsMet(entry.requirements, item, userData)) continue
      addPokemonTarget(pokemonTargets, getPokemonTarget(entry, false))
    }
    return
  }

  if (item.type === 'game' && data.gameType === 'fishing') {
    for (const rodConfig of Object.values(data.settings?.rods || {}) as any[]) {
      for (const encounter of rodConfig?.encounters?.entries || []) {
        if (!areRequirementsMet(encounter.requirements, item, userData))
          continue
        addPokemonTarget(pokemonTargets, getPokemonTarget(encounter, true))
      }
    }
  }
}

function getAuthoredFishingItemRewards(rodConfig: any): FishingItemEntry[] {
  return rodConfig?.items?.entries || []
}

function getCollectibleRewards(item: ExploreItem): RewardLike[] {
  const data = item.originalData as any
  const rewards: RewardLike[] = [...(data.rewards || [])]

  if (item.type === 'game' && data.gameType === 'underground-mining' && data.settings?.awardLoot !== false) {
    for (const entry of data.settings?.lootPool || []) {
      rewards.push({ type: 'item', targetId: entry.itemId, requirements: entry.requirements })
    }
  }

  if (item.type === 'field-research') {
    for (const drop of data.settings?.itemDrops || []) {
      rewards.push({
        type: 'item',
        targetId: drop.itemId,
        requirements: drop.requirements,
      })
    }
  }

  if (item.type === 'game' && data.gameType === 'fishing') {
    for (const rodConfig of Object.values(data.settings?.rods || {})) {
      for (const entry of getAuthoredFishingItemRewards(rodConfig)) {
        if (entry.currencyId) {
          rewards.push({
            type: 'currency',
            targetId: entry.currencyId,
            requirements: (entry as any).requirements,
          })
        } else if (entry.itemId) {
          rewards.push({
            type: 'item',
            targetId: entry.itemId,
            requirements: (entry as any).requirements,
          })
        }
      }
    }
  }

  return rewards
}

function hasRewardLeftToClaim(
  reward: RewardLike,
  item: ExploreItem,
  userData: RequirementData,
  inventoryByItemId: Map<string, number>,
  completedTaskIds: Set<string>,
) {
  if (!areRequirementsMet(reward.requirements, item, userData)) return false

  if (reward.type === 'task_complete') {
    const taskId = String(reward.targetId || '')
    if (!taskId) return false
    const task = TASK_BY_ID.get(taskId)
    return !completedTaskIds.has(taskId) || !!task?.repeatable
  }

  if (reward.type === 'item') {
    const itemId = String(reward.targetId || reward.itemId || '')
    const itemDef = getItemById(itemId)
    return !!itemDef?.unique && (inventoryByItemId.get(itemId) || 0) <= 0
  }

  if (reward.type === 'banner') {
    return !((userData.user as any).unlockedBanners || []).includes(
      reward.targetId,
    )
  }

  if (reward.type === 'icon') {
    return !((userData.user as any).unlockedIcons || []).includes(
      reward.targetId,
    )
  }

  if (reward.type === 'title') {
    return !((userData.user as any).unlockedTitles || []).includes(
      reward.targetId,
    )
  }

  if (reward.type === 'pokemon') {
    const formId = String(reward.targetId || '')
    const pokedexEntry = getPokedexEntry(userData, { formId })
    return !pokedexEntry?.caught
  }

  return false
}

export function isLocationEntryMastered(
  entry: ExploreDisplayItem,
  userData: RequirementData,
) {
  const locationItems = getEntryItems(entry)
  if (locationItems.length === 0) return false

  const pokemonTargets = new Map<string, PokemonTarget>()
  const inventoryByItemId = new Map(
    (userData.inventory || []).map((item) => [item.itemId, item.quantity]),
  )
  const completedTaskIds = new Set(
    (userData.completedTasks || []).map((task) => task.taskId),
  )

  for (const item of locationItems) {
    addPokemonFormIds(pokemonTargets, item, userData)

    for (const reward of getCollectibleRewards(item)) {
      if (
        hasRewardLeftToClaim(
          reward,
          item,
          userData,
          inventoryByItemId,
          completedTaskIds,
        )
      ) {
        return false
      }
    }
  }

  if (pokemonTargets.size === 0) return false

  for (const target of pokemonTargets.values()) {
    const pokedexEntry = getPokedexEntry(userData, target)
    const researchLevel = pokedexEntry?.researchLevel || 0
    const isCaught =
      !!pokedexEntry?.caught ||
      Number((pokedexEntry as any)?.totalCaught || 0) > 0

    if (
      !pokedexEntry ||
      researchLevel < 1 ||
      (target.requiresCaught && !isCaught)
    ) {
      return false
    }
  }

  return true
}
