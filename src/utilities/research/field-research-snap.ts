import type { WeatherSnapshot } from '@/utilities/weather'

export const FIELD_RESEARCH_SNAP_TIME_LIMIT = 30
export const FIELD_RESEARCH_SNAP_WINDOW_MS = 2000
export const FIELD_RESEARCH_SNAP_CATCH_PREFIX = 'field-research-snap:'

export interface FieldResearchSnapRound {
  gameType: 'field-research-snap'
  snapTargetId: number
  snapTargetAppearAtMs: number
  targetFormId: string
  shiny?: boolean
  decoyIds: number[]
}

export function shouldStartFieldResearchSnap(roll: number) {
  return roll === 0
}

export function createFieldResearchSnapRound(
  target: { speciesId: number; formId: string; shiny?: boolean },
  eligibleIds: number[],
  random: () => number = Math.random,
): FieldResearchSnapRound {
  return {
    gameType: 'field-research-snap',
    snapTargetId: target.speciesId,
    // Give the route and sprites time to load before the target comes out.
    snapTargetAppearAtMs: 5000 + Math.floor(random() * 7001),
    targetFormId: target.formId,
    shiny: target.shiny || undefined,
    decoyIds: [...new Set(eligibleIds)].filter((id) => id !== target.speciesId).slice(0, 5),
  }
}

export interface FieldResearchSnapCatchOffer {
  speciesId: number
  formId: string
  level: number
  category: string
  subCategory?: string
  background?: string
  weather?: WeatherSnapshot
  gridAdventureContext?: { encounterId: string; objectKey: string; rollSnapshot?: number }
  openedAt?: number
}

export function getFieldResearchSnapCatchStatus(
  offer: Pick<FieldResearchSnapCatchOffer, 'openedAt'>,
  active: { locationId: string; startTime: number; expiry: number } | null,
  locationId: string,
  now: number,
) {
  if (offer.openedAt === undefined) return active && active.expiry > now ? 'busy' : 'available'
  return active?.locationId === locationId && active.startTime === offer.openedAt && active.expiry > now
    ? 'resume'
    : 'ended'
}

export function getFieldResearchSnapWindows(firstAppearanceMs: number) {
  return [firstAppearanceMs, firstAppearanceMs + 12000]
}

export function isFieldResearchSnapCorrect(
  round: FieldResearchSnapRound,
  answer: unknown,
  elapsedMs: number,
) {
  return answer === round.snapTargetId &&
    elapsedMs < FIELD_RESEARCH_SNAP_TIME_LIMIT * 1000 &&
    getFieldResearchSnapWindows(round.snapTargetAppearAtMs).some((startMs) =>
      elapsedMs >= startMs - 250 &&
      elapsedMs <= startMs + FIELD_RESEARCH_SNAP_WINDOW_MS + 1000,
    )
}
