import type { TaskIcon } from '@/data/tasks/types'

export const STAMP_RALLY_INTRO_ID = 'new-bark-stamp-rally-intro'
export const STAMP_RALLY_ACTIVITY_ID = 'new-bark-stamp-rally'
export const STAMP_CARD_ITEM_ID = 'johto-stamp-card'
export const POKE_MILES_ID = 'poke-miles'
export const STAMP_RALLY_BACKGROUND = '/backgrounds/pokemon-center.avif'
export const STAMP_RALLY_ICON: TaskIcon = { type: 'item', id: STAMP_CARD_ITEM_ID }
export const STAMPS_PER_CARD = 5
export const SHINY_STAMP_ODDS = 50
export const STAMP_CLAIM_REWARD = 10
export const STAMP_CARD_BASE_REWARD = 100
export const STAMP_TYPE_REWARD_3 = 250
export const STAMP_TYPE_REWARD_5 = 1_000
export const STAMP_SHINY_REWARD = 500

export type PokemonStamp = {
  formId: string
  name: string
  types: string[]
  shiny: boolean
}

export type StampCard = {
  startedOn: string
  stamps: PokemonStamp[]
}

export type StampRallyState = {
  card: StampCard
  lastClaimDay: string
}

export function getStampRallyState(value: unknown): StampRallyState | null {
  const state = value as StampRallyState | null | undefined
  if (
    typeof state?.lastClaimDay !== 'string' ||
    typeof state.card?.startedOn !== 'string' ||
    !Array.isArray(state.card.stamps)
  ) return null
  return state
}

export function getStampTypeCounts(stamps: readonly PokemonStamp[]) {
  const counts = new Map<string, number>()
  for (const stamp of stamps) {
    for (const type of new Set(stamp.types)) {
      counts.set(type, (counts.get(type) ?? 0) + 1)
    }
  }
  return [...counts.entries()].sort(([typeA, a], [typeB, b]) =>
    b - a || typeA.localeCompare(typeB),
  )
}

export function getStampRewards(stamps: readonly PokemonStamp[]) {
  const [bestType, count] = getStampTypeCounts(stamps)[0] ?? ['', 0]
  const typeBonus = count === 5 ? STAMP_TYPE_REWARD_5 : count >= 3 ? STAMP_TYPE_REWARD_3 : 0
  const shinyCount = stamps.filter(({ shiny }) => shiny).length
  const shinyBonus = STAMP_SHINY_REWARD * shinyCount
  const base = typeBonus || shinyBonus ? 0 : STAMP_CARD_BASE_REWARD
  return {
    base,
    typeBonus,
    matchingType: typeBonus > 0 ? bestType : null,
    matchingCount: count,
    shinyCount,
    shinyBonus,
    total: base + typeBonus + shinyBonus,
  }
}

export function getStampCardPayout(stamps: readonly PokemonStamp[]) {
  return stamps.length === STAMPS_PER_CARD ? getStampRewards(stamps) : null
}

export type StampClaimSlot = 'daily' | 'rollover'

export function getStampClaimSlot(state: StampRallyState | null, day: string): StampClaimSlot | null {
  if (!state || state.lastClaimDay < day) return 'daily'
  if (state.lastClaimDay === day && state.card.startedOn === day && state.card.stamps.length === 0) {
    return 'rollover'
  }
  return null
}

export function isStampClaimAvailable(state: StampRallyState | null, day: string) {
  return getStampClaimSlot(state, day) !== null
}

export function advanceStampCard(
  state: StampRallyState | null,
  day: string,
  stamp: PokemonStamp,
) {
  if (!isStampClaimAvailable(state, day)) return null
  const card = {
    startedOn: state?.card.startedOn ?? day,
    stamps: [...(state?.card.stamps ?? []), stamp],
  }
  const payout = getStampCardPayout(card.stamps)
  return {
    state: {
      card: payout ? { startedOn: day, stamps: [] } : card,
      lastClaimDay: day,
    } satisfies StampRallyState,
    completedCard: payout ? card : null,
    payout,
  }
}
