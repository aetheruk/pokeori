import type { Location, Reward } from '@/data/types'
import { ALPHA_CAPTURE_CHANCE } from './alpha'
import { BASE_SHINY_CHANCE } from './shiny-odds'

export const CATCH_STREAK_MILESTONE = 10
export const CATCH_STREAK_ALPHA_CHANCE = 0.1
export const CATCH_STREAK_SHINY_UNLOCK = 25
export const CATCH_STREAK_SHINY_BASE = 1 / 400
export const CATCH_STREAK_EXPLORER_MULTIPLIER = 5
export const CATCH_STREAK_RESEARCH_MULTIPLIER = 3
const NON_REPEATABLE_LOOT_CATEGORIES = new Set(['key', 'badge', 'tm', 'books', 'ability-patch'])

export type CatchStreak = {
  locationId?: string | null
  count?: number | null
  encounterStartedAt?: number | null
}

export function isCatchStreakLocation(location: Location & { eventContexts?: unknown[] }, scripted: boolean) {
  return !scripted && location.encounterMode !== 'safari' &&
    !location.specialEncounter && !location.keyEncounter && !location.isRandomEvent &&
    !location.expeditionOnly && !location.gridAdventureOnly && !location.eventContexts?.length &&
    !['special', 'secret', 'test'].includes(location.category.toLowerCase())
}

export function startCatchStreak(previous: CatchStreak, locationId: string, startTime: number): CatchStreak {
  const count = previous.locationId === locationId &&
    (previous.encounterStartedAt == null || previous.encounterStartedAt === startTime)
      ? Math.max(0, previous.count ?? 0)
      : 0
  return { locationId, count, encounterStartedAt: startTime }
}

export function resolveCatchStreak(
  previous: CatchStreak,
  locationId: string,
  startTime: number,
  outcome: 'catch' | 'miss' | 'retry',
): CatchStreak | undefined {
  if (previous.locationId !== locationId || previous.encounterStartedAt !== startTime) return
  if (outcome === 'miss') return { locationId: null, count: 0, encounterStartedAt: null }
  if (outcome === 'retry') return { locationId, count: 0, encounterStartedAt: startTime }
  return { locationId, count: (previous.count ?? 0) + 1, encounterStartedAt: null }
}

export function isCatchStreakMilestone(count: number) {
  return count > 0 && count % CATCH_STREAK_MILESTONE === 0
}

export function getCatchStreakShinySourceMultiplier(priorCatches: number) {
  return priorCatches >= CATCH_STREAK_SHINY_UNLOCK ? CATCH_STREAK_SHINY_BASE / BASE_SHINY_CHANCE : 1
}

export function rollCatchStreakAlpha(eligible: boolean, priorCatches: number, random = Math.random) {
  return eligible && random() < (
    isCatchStreakMilestone(priorCatches + 1) ? CATCH_STREAK_ALPHA_CHANCE : ALPHA_CAPTURE_CHANCE
  )
}

export function applyCatchStreakXp(rewards: Reward[], count: number): Reward[] {
  if (!isCatchStreakMilestone(count)) return rewards
  return rewards.map((reward) => {
    const multiplier = reward.type === 'xp' && reward.skill === 'catching'
      ? CATCH_STREAK_EXPLORER_MULTIPLIER
      : reward.type === 'pokemon_research_xp' ? CATCH_STREAK_RESEARCH_MULTIPLIER : 1
    if (multiplier === 1) return reward
    const quantity = reward.quantity ?? 1
    return {
      ...reward,
      quantity: typeof quantity === 'number'
        ? quantity * multiplier
        : { min: quantity.min * multiplier, max: quantity.max * multiplier },
    }
  })
}

export function getCatchStreakItemRerolls(
  rewards: Reward[],
  getItem: (id: string) => { unique?: boolean; category?: string } | undefined,
) {
  return rewards.filter((reward) => {
    if (reward.type !== 'item' || reward.secret || typeof reward.targetId !== 'string') return false
    const item = getItem(reward.targetId)
    return item && !item.unique && !NON_REPEATABLE_LOOT_CATEGORIES.has(item.category ?? '')
  })
}
