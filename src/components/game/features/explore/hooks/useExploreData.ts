import { areaIndex } from '../area-index'
import { activityCards } from '../activity-cards'
import { isRoamingLegendaryActivity } from '@/data/roaming-legendaries'
import { useMemo } from 'react'
import { getDailyTaskTitle } from '@/utilities/tasks/daily-task-title'
// Data Imports
import { getNewRootsChallengeConfig } from '@/data/games/rock-push/entries/new-roots'
import { NEW_ROOTS_CHALLENGE_ID, sagelySuccessCompleted } from '@/data/new-roots-challenge'
import tasks from '@/data/explore-tasks.json'
import type { RequirementData } from '@/utilities/requirements'
import { checkRequirement } from '@/utilities/requirements'
import { getTaskProgress } from '@/utilities/tasks/task-logic'
import { shouldDisplayShop } from '@/utilities/shops/stock'
import {
  getVsSeekerCandyRewards,
  getVsSeekerCurrencyRewards,
  getSeenPokemonOptions,
  getVsSeekerCooldownRemaining,
  getVsSeekerTrainerLevel,
  hasVsSeeker,
  VS_SEEKER_MIN_DIFFICULTY,
  VS_SEEKER_MAX_DIFFICULTY,
  VS_SEEKER_BACKGROUND,
} from '@/utilities/vs-seeker-preview'
import type { ExploreItem } from '../types'

const { battles, expeditions, fieldResearchGames, miniGames, locations, shops, voyages } = activityCards

const STATIC_EXPLORE_ITEMS: ExploreItem[] = [
  ...locations.map((l) => ({
    ...l,
    type: 'location' as const,
    originalData: l,
  })),
  ...battles.map((b) => ({
    ...b,
    type: 'battle' as const,
    originalData: b,
  })),
  ...miniGames.map((game) => ({
    ...game,
    type: 'game' as const,
    originalData: game,
  })),
  ...fieldResearchGames.map((study) => ({
    ...study,
    type: 'field-research' as const,
    originalData: study,
  })),
  ...shops.map((s) => ({
    ...s,
    category: s.category || 'General',
    type: 'shop' as const,
    originalData: s,
  })),
  ...voyages.map((v) => ({
    ...v,
    type: 'voyage' as const,
    originalData: v,
  })),
  ...expeditions.map((expedition) => ({
    ...expedition,
    type: 'expedition' as const,
    originalData: expedition,
  })),
  ...tasks.map((t) => ({
    deferredTask: true,
    ...t,
    type: 'task' as const,
    originalData: t,
  })),
] as ExploreItem[]

const VS_SEEKER_EXPLORE_ITEM: ExploreItem = {
  id: 'vs-seeker-dynamic-battle',
  name: 'VS Seeker',
  description: 'A nearby trainer challenges you to a 3-on-3 battle.',
  category: 'Special',
  subCategory: 'Trainer Rematch',
  icon: { type: 'item', id: 'vs-seeker' },
  type: 'vs-seeker',
  originalData: {
    id: 'vs-seeker-dynamic-battle',
    isVsSeeker: true,
    background: VS_SEEKER_BACKGROUND,
  },
  requirements: [],
}

function getRandomEventRarity(item: ExploreItem): number {
  const rollRequirements = (item.requirements || []).filter(
    (requirement: any) =>
      requirement.type === 'roll' &&
      !requirement.inverse &&
      typeof requirement.count === 'number',
  )

  if (rollRequirements.length === 0) return Number.MAX_SAFE_INTEGER
  return Math.min(
    ...rollRequirements.map((requirement: any) => requirement.count),
  )
}

function selectDeterministicRandomEvent(
  randomEvents: ExploreItem[],
  lastRoll: number,
) {
  if (randomEvents.length === 0) return null
  if (!Number.isFinite(lastRoll) || lastRoll <= 0) return null
  if (randomEvents.length === 1) return randomEvents[0] as ExploreItem

  const orderedEvents = [...randomEvents].sort((a, b) =>
    a.id.localeCompare(b.id),
  )
  if (orderedEvents.length === 1) return orderedEvents[0]!

  const normalizedRoll =
    Number.isFinite(lastRoll) && lastRoll > 0 ? lastRoll : 1
  const index = (normalizedRoll - 1) % orderedEvents.length
  return orderedEvents[index]!
}

export function shouldHideIncompleteSecretTask(
  item: ExploreItem,
  completedTaskIds: Set<string>,
): boolean {
  if (item.type !== 'task') return false

  const task = item.originalData as any
  if (!task.secret) return false
  if (task.isRandomEvent) return false

  return !completedTaskIds.has(item.id)
}

// Only these predicates depend on a single immutable array. Time, events,
// nested requirements and player-specific checks must always be reevaluated.
const predicateCache = new WeakMap<object, WeakMap<object, boolean>>()
function meetsRequirement(data: RequirementData, requirement: any, item: ExploreItem) {
  const domain = requirement.type === 'task_completed' ? data.completedTasks
    : requirement.type === 'item_owned' ? data.inventory : undefined
  if (!domain) return checkRequirement(data, requirement, item)
  let cache = predicateCache.get(domain)
  if (!cache) {
    cache = new WeakMap()
    predicateCache.set(domain, cache)
  }
  const cached = cache.get(requirement)
  if (cached !== undefined) return cached
  const met = checkRequirement(data, requirement, item)
  cache.set(requirement, met)
  return met
}

export function useExploreCatalog(
  userData: RequirementData | null,
  eventItems: ExploreItem[],
) {
  const active = userData?.user.activeDailyTasks
  const dailyTasks = Array.isArray(active) ? active as unknown as import('@/data/tasks/types').Task[] : undefined
  // Preserve the authored order and object identity when there are no replacements.
  const allItems: ExploreItem[] = useMemo(() => {
    if (!eventItems.length && !dailyTasks?.length) return STATIC_EXPLORE_ITEMS
    const replaced = new Set(eventItems.map(item => `${item.type}:${item.id}`))
    const items: ExploreItem[] = eventItems.length
      ? [...STATIC_EXPLORE_ITEMS.filter(item => !replaced.has(`${item.type}:${item.id}`)), ...eventItems]
      : STATIC_EXPLORE_ITEMS.slice()

    // Active Daily Tasks (dynamically generated for the user)
    if (dailyTasks) {
      dailyTasks.forEach((t) => {
        const name = getDailyTaskTitle(t)
        items.push({
          ...t,
          name,
          type: 'task',
          isChallenge: true,
          originalData: t,
        })
      })
    }

    return items
  }, [dailyTasks, eventItems])

  const itemById = useMemo(() => new Map(allItems.map(item => [item.id, item])), [allItems])

  // Filter Unlocked Items
  const availableItems = useMemo(() => {
    if (!userData) return []

    const completedTaskIds = new Set(
      userData.completedTasks.map((task) => task.taskId),
    )
    const activeVoyages = (userData.user as any).activeVoyages || []
    const activeExpedition = (userData as any).activeExpedition

    const isItemUnlocked = (
      item: ExploreItem,
      visited?: Set<string>,
      allowGridAdventureOnly = false,
    ): boolean => {
      if (visited?.has(item.id)) return false

      // Filter out Secret category items (never show on explore list)
      if (item.category === 'Secret' || isRoamingLegendaryActivity(item.id)) return false

      const originalData = item.originalData as {
        expeditionOnly?: boolean
        gridAdventureOnly?: boolean
        gameType?: string
        settings?: { variant?: string }
      }
      if (originalData.expeditionOnly) {
        return false
      }

      if (originalData.gridAdventureOnly && !allowGridAdventureOnly) {
        return false
      }

      // Check Hide Condition
      if (item.hide) {
        const isHidden = completedTaskIds.has(item.hide)
        if (isHidden) return false
      }

      // Check requirements
      const reqs = item.requirements
      let ownReqsMet =
        !reqs ||
        reqs.length === 0 ||
        reqs.every((req: any) =>
          meetsRequirement(userData, req, item),
        )

      // EXCEPTION: If it's an active voyage, it's always considered "unlocked"
      // so it doesn't disappear if the roll changes while it's in progress.
      if (!ownReqsMet && item.type === 'voyage') {
        if (activeVoyages.some((v: any) => v.voyageId === item.id)) {
          ownReqsMet = true
        }
      }

      // EXCEPTION: If this expedition is currently active/claimable,
      // keep it visible even if requirement state changes mid-run.
      if (!ownReqsMet && item.type === 'expedition') {
        if (activeExpedition && activeExpedition.expeditionId === item.id) {
          ownReqsMet = true
        }
      }

      // Special logic for Secret Tasks
      if (shouldHideIncompleteSecretTask(item, completedTaskIds)) return false

      if (!ownReqsMet) return false

      if (
        item.type === 'shop' &&
        !shouldDisplayShop(item.originalData, userData.shopPurchases)
      ) {
        return false
      }

      // Check Overrides (Recursive)
      if (item.overrides) {
        const overriddenItem = itemById.get(item.overrides)
        if (overriddenItem) {
          const isGridAdventure =
            item.type === 'game' &&
            originalData.gameType === 'grid-puzzle' &&
            originalData.settings?.variant === 'rock-push'
          const chain = visited ?? new Set<string>()
          chain.add(item.id)
          return isItemUnlocked(overriddenItem, chain, isGridAdventure)
        }
      }
      return true
    }

    // First pass
    const unlocked = allItems.filter((item) => isItemUnlocked(item))

    // Second pass: Filter out items overwritten by other UNLOCKED items
    const overridden = new Set(unlocked.map((other) => other.overrides))
    const valid = unlocked.filter((item) => !overridden.has(item.id))

    if (!checkRequirement(userData, sagelySuccessCompleted)) return valid

    return valid.map((item) => {
      if (item.type !== 'game' || item.id !== NEW_ROOTS_CHALLENGE_ID) return item
      const game = { ...item.originalData, ...getNewRootsChallengeConfig(true) }
      return { ...item, ...game, originalData: game }
    })
  }, [userData, allItems, itemById])

  // Random Event logic
  const randomEvent = useMemo(() => {
    if (!userData) return null

    const randomEvents = availableItems.filter((item) => {
      return item.originalData.isRandomEvent === true
    })

    if (randomEvents.length === 0) return null

    // Filter out ineligible events (completed tasks, etc)
    const eligibleEvents = randomEvents.filter((item) => {
      if (item.type === 'task') {
        const task = item.originalData
        const { isCompleted } = getTaskProgress(userData, task)
        if (isCompleted && (!task.repeatable || task.daily)) {
          return false
        }
      }
      return true
    })

    if (eligibleEvents.length === 0) return null

    // EXCEPTION: If any of these eligible events is an ACTIVE VOYAGE,
    // we MUST show it until it is completed.
    const activeVoyages = (userData.user as any).activeVoyages || []
    const activeRandomVoyage = eligibleEvents.find((item) => {
      if (item.type !== 'voyage') return false
      return activeVoyages.some((v: any) => v.voyageId === item.id)
    })

    if (activeRandomVoyage) {
      return activeRandomVoyage
    }

    const activeExpedition = (userData as any).activeExpedition
    if (activeExpedition) {
      const activeRandomExpedition = eligibleEvents.find((item) => {
        if (item.type !== 'expedition') return false
        return activeExpedition.expeditionId === item.id
      })

      if (activeRandomExpedition) {
        return activeRandomExpedition
      }
    }

    const rarestThreshold = Math.min(
      ...eligibleEvents.map(getRandomEventRarity),
    )
    const rarestEvents = eligibleEvents.filter(
      (item) => getRandomEventRarity(item) === rarestThreshold,
    )
    return selectDeterministicRandomEvent(rarestEvents, userData.lastRoll || 0)
  }, [availableItems, userData])

  const vsSeekerEvent = useMemo(() => {
    if (!userData) return null

    const inventoryMap = Object.fromEntries(
      userData.inventory.map((item) => [item.itemId, item.quantity]),
    )
    if (!hasVsSeeker(inventoryMap)) return null

    const pokedexMap = userData.pokedex.reduce<
      Record<string, Record<string, any>>
    >((map, { speciesId, formId, ...entry }) => {
      const speciesKey = String(speciesId)
      map[speciesKey] ||= {}
      map[speciesKey][formId] = entry
      return map
    }, {})
    if (getSeenPokemonOptions(pokedexMap).length < 3) return null

    const stats = ((userData.user as any).stats || {}) as any
    const cooldownRemaining = getVsSeekerCooldownRemaining(
      stats.vsSeeker?.lastUsedAt,
    )
    if (cooldownRemaining > 0) return null

    const trainerLevel = getVsSeekerTrainerLevel(inventoryMap)

    return {
      ...VS_SEEKER_EXPLORE_ITEM,
      description: 'A nearby trainer challenges you to a 3-on-3 battle.',
      originalData: {
        ...VS_SEEKER_EXPLORE_ITEM.originalData,
        rewards: [
          ...getVsSeekerCurrencyRewards(trainerLevel),
          ...getVsSeekerCandyRewards(trainerLevel),
        ],
        maxPokemon: 3,
        levelCap: trainerLevel,
        difficulty: VS_SEEKER_MIN_DIFFICULTY,
        maxDifficulty: VS_SEEKER_MAX_DIFFICULTY,
      },
    }
  }, [userData])

  return { availableItems, randomEvent, vsSeekerEvent }
}

export function useFilteredExploreItems(
  availableItems: ExploreItem[],
  userData: RequirementData | null,
  activeCategory: string,
  activeSubCategory: string,
) {
  return useMemo(() => {
    if (!activeCategory) return []
    const region = areaIndex(availableItems).get(activeCategory)
    const isDailyView = activeCategory === 'Dailies'
    const candidates = isDailyView ? availableItems
      : activeSubCategory ? region?.areas.get(activeSubCategory) : region?.items
    return (candidates ?? []).filter((item) => {
      // Filter out items that are marked as Random Events (they show in their own section)
      if (item.originalData.isRandomEvent) return false

      if (isDailyView && !item.originalData.daily) return false

      // Filter out completed tasks
      if (item.type === 'task') {
        if (!userData) return false
        const task = item.originalData
        const { isCompleted } = getTaskProgress(userData, task)

        // Hide if completed (and not repeatable), OR if it's a daily and done today
        if (isCompleted) {
          if (!task.repeatable || task.daily) {
            return false
          }
        }
      }

      return true
    })
  }, [availableItems, activeCategory, activeSubCategory, userData])

}
