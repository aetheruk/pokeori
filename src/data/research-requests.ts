export const EGG_MAN_TASK_ID = 'new-bark-the-egg-man'
export const RESEARCH_REQUESTS_ID = 'new-bark-research-requests'
export const RESEARCH_REQUESTS_BACKGROUND = '/backgrounds/lab.avif'
export const RESEARCH_REQUESTS_ICON = { type: 'trainer', id: 'researcher-m' } as const
export const RESEARCH_REQUEST_OFFER_LIMIT = 5

export const RESEARCH_REQUEST_TIERS = [
  { title: 'Survey', minLevel: 0, weight: 45, goal: 10, pokemonXp: [1, 5], researcherXp: 200 },
  { title: 'Investigation', minLevel: 1, weight: 26, goal: 20, pokemonXp: [5, 15], researcherXp: 500 },
  { title: 'Research', minLevel: 2, weight: 16, goal: 35, pokemonXp: [15, 35], researcherXp: 1_000 },
  { title: 'Study', minLevel: 3, weight: 9, goal: 65, pokemonXp: [35, 65], researcherXp: 2_000 },
  { title: 'Delve', minLevel: 4, weight: 4, goal: 125, pokemonXp: [100, 100], researcherXp: 8_000 },
] as const

export interface ResearchRequestSubject {
  speciesId: number
  formId: string
  name: string
  habitats: string[]
  researchLevel: number
}

export interface ResearchRequestOffer extends Omit<ResearchRequestSubject, 'researchLevel'> {
  id: string
  tier: number
}

export interface ActiveResearchRequest extends ResearchRequestOffer {
  points: number
}

export interface ResearchRequestBoard {
  offers: ResearchRequestOffer[]
  active: ActiveResearchRequest | null
  offerLimit?: number
}

export const EMPTY_RESEARCH_BOARD: ResearchRequestBoard = { offers: [], active: null }

export function researchRequestTitle(offer: ResearchRequestOffer) {
  return `${offer.name} ${RESEARCH_REQUEST_TIERS[offer.tier].title}`
}
