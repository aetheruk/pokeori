import {
  EMPTY_RESEARCH_BOARD,
  RESEARCH_REQUEST_TIERS,
  type ResearchRequestBoard,
  type ResearchRequestOffer,
  type ResearchRequestSubject,
} from '@/data/research-requests'
import type { FieldObservationPokemonPoolEntry } from '@/data/games/field-observation/types'

export function getResearchRequestBoard(value: unknown): ResearchRequestBoard {
  if (!value || typeof value !== 'object' || !('offers' in value) || !Array.isArray(value.offers)) {
    return EMPTY_RESEARCH_BOARD
  }
  return value as ResearchRequestBoard
}

export function getResearchRequestFormId(entry: FieldObservationPokemonPoolEntry) {
  return entry.formId || String(entry.speciesId)
}

export function generateResearchOffers(
  subjects: readonly ResearchRequestSubject[],
  random: () => number,
  makeId: () => string,
): ResearchRequestOffer[] {
  // One offer per species, preferring the most researched eligible form.
  const bySpecies = new Map<number, ResearchRequestSubject>()
  for (const subject of subjects) {
    const previous = bySpecies.get(subject.speciesId)
    if (!previous || subject.researchLevel > previous.researchLevel) {
      bySpecies.set(subject.speciesId, subject)
    }
  }
  const pool = [...bySpecies.values()]
  const offers: ResearchRequestOffer[] = []
  while (pool.length && offers.length < 3) {
    const [subject] = pool.splice(Math.floor(random() * pool.length), 1)
    const { researchLevel, ...details } = subject
    const tiers = RESEARCH_REQUEST_TIERS.filter((tier) => researchLevel >= tier.minLevel)
    let roll = random() * tiers.reduce((total, tier) => total + tier.weight, 0)
    const tierIndex = tiers.findIndex((tier) => {
      roll -= tier.weight
      return roll < 0
    })
    offers.push({ ...details, id: makeId(), tier: Math.max(tierIndex, 0) })
  }
  return offers.sort((a, b) => a.tier - b.tier)
}

export function researchRequestProgress(
  board: ResearchRequestBoard,
  startedRequestId: string | undefined,
  rng: number,
) {
  const request = board.active
  if (!request || request.id !== startedRequestId) return null
  const { goal } = RESEARCH_REQUEST_TIERS[request.tier]
  if (request.points >= goal) return null
  const result = rng < 0.75 ? { title: 'Good Progress', points: 1 }
    : rng < 0.95 ? { title: 'Great Progress', points: 3 }
    : { title: 'Amazing Progress', points: 5 }
  const points = Math.min(goal, request.points + result.points)
  return {
    title: result.title,
    awarded: points - request.points,
    goal,
    active: { ...request, points },
  }
}
