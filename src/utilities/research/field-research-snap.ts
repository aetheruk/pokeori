import type { WeatherSnapshot } from '@/utilities/weather'

export const FIELD_RESEARCH_VARIANT_TIME_LIMIT = 30
export const FIELD_RESEARCH_SNAP_TIME_LIMIT = FIELD_RESEARCH_VARIANT_TIME_LIMIT
export const FIELD_RESEARCH_SNAP_WINDOW_MS = 1000
export const FIELD_RESEARCH_SNAP_CATCH_PREFIX = 'field-research-snap:'

export interface FieldResearchSnapRound {
  gameType: 'field-research-snap'
  snapTargetId: number
  snapTargetAppearAtMs: number
  targetFormId: string
  shiny?: boolean
  decoyIds: number[]
}

const FIELD_RESEARCH_VARIANTS = [
  'observation', 'count-survey', 'snap', 'cry', 'compare', 'investigation', 'gather',
] as const
const MUTED_FIELD_RESEARCH_VARIANTS = FIELD_RESEARCH_VARIANTS.filter((mode) => mode !== 'cry')

export function getFieldResearchVariants(gameAudioEnabled: boolean) {
  return gameAudioEnabled ? FIELD_RESEARCH_VARIANTS : MUTED_FIELD_RESEARCH_VARIANTS
}

/** Every eligible mode gets one equally weighted slot. */
export function rollFieldResearchVariant(gameAudioEnabled: boolean, roll: (max: number) => number) {
  const modes = getFieldResearchVariants(gameAudioEnabled)
  return modes[roll(modes.length)]
}

/** Ordinary Observation and Investigation are the only rounds with tappable bubbles. */
export function allowsFieldResearchBubbleClaims(hasVariantSubject: boolean, isInvestigation: boolean) {
  return !hasVariantSubject || isInvestigation
}

export interface FieldResearchCryRound {
  gameType: 'field-research-cry'
  targetFormId: string
  shiny?: boolean
  optionIds: number[]
}

export function createFieldResearchCryRound(
  target: { speciesId: number; formId: string; shiny?: boolean },
  eligibleIds: number[],
  random: () => number = Math.random,
): FieldResearchCryRound {
  const decoys = [...new Set(eligibleIds)].filter((id) => id !== target.speciesId)
  for (let i = decoys.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[decoys[i], decoys[j]] = [decoys[j], decoys[i]]
  }
  // Keep short or single-species route pools from revealing the answer.
  for (const id of [16, 19, 41, 25]) {
    if (decoys.length >= 3) break
    if (id !== target.speciesId && !decoys.includes(id)) decoys.push(id)
  }
  return {
    gameType: 'field-research-cry',
    targetFormId: target.formId,
    shiny: target.shiny || undefined,
    optionIds: [target.speciesId, ...decoys.slice(0, 5)].sort((a, b) => a - b),
  }
}

export function isFieldResearchCryCorrect(
  targetSpeciesId: number,
  answer: unknown,
  elapsedMs: number,
) {
  return answer === targetSpeciesId && elapsedMs >= 0 && elapsedMs < FIELD_RESEARCH_VARIANT_TIME_LIMIT * 1000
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
