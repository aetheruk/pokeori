import type { GameDataKeys } from '@/utilities/requirements/analysis'

export interface RewardSummaryInvalidationShape {
  items?: readonly unknown[]
  pokemon?: readonly unknown[]
  pokemonExperience?: readonly unknown[]
  companionEvs?: readonly unknown[]
  sketchedMoves?: readonly unknown[]
  cards?: readonly unknown[]
  tasksCompleted?: readonly unknown[]
  researchXp?: readonly unknown[]
  researchBreakthroughs?: readonly unknown[]
  eggs?: readonly unknown[]
  levelUp?: unknown
  expeditionProgress?: unknown
}

export interface TaskCriteriaInvalidationShape {
  type?: string
  consume?: boolean
}

/**
 * Derives the minimal set of normalized account-store domains invalidated by a
 * reward summary (plus optional base domains and consumed criteria).
 *
 * Keeps `/api/game/sync?domains=...` delta refreshes tight so routine task
 * completions, expedition actions, and item uses avoid re-fetching untouched
 * payloads like 1,000+ Pokémon rows, TCG cards, or activity histories.
 */
export function deriveInvalidatedDomainsFromRewardSummary(
  summary?: RewardSummaryInvalidationShape | null,
  options?: {
    baseDomains?: readonly GameDataKeys[]
    requirements?: readonly TaskCriteriaInvalidationShape[]
    criteria?: readonly TaskCriteriaInvalidationShape[]
    expeditionProgress?: unknown
  },
): GameDataKeys[] {
  const domains = new Set<GameDataKeys>(options?.baseDomains ?? [])

  const consumedConditions = [
    ...(options?.requirements ?? []),
    ...(options?.criteria ?? []),
  ]
  for (const criterion of consumedConditions) {
    if (!criterion?.consume) continue
    if (criterion.type === 'item' || criterion.type === 'item_owned') {
      domains.add('inventory')
    } else if (criterion.type === 'pokemon_owned') {
      domains.add('pokemon')
    } else if (criterion.type === 'tcg_card_owned') {
      domains.add('tcg')
    } else if (criterion.type === 'egg_owned') {
      domains.add('ordinaryEggCount')
    }
  }

  if (options?.expeditionProgress) {
    domains.add('activeExpedition')
    domains.add('expeditionResults')
  }

  if (summary) {
    if (summary.items && summary.items.length > 0) {
      domains.add('inventory')
    }
    if (summary.pokemon && summary.pokemon.length > 0) {
      domains.add('pokemon')
      domains.add('pokedex')
      domains.add('abilityDex')
    }
    if (summary.pokemonExperience?.length || summary.companionEvs?.length) {
      domains.add('pokemon')
    }
    if (summary.sketchedMoves && summary.sketchedMoves.length > 0) {
      domains.add('sketchedMoves')
    }
    if (summary.cards && summary.cards.length > 0) {
      domains.add('tcg')
    }
    if (summary.tasksCompleted && summary.tasksCompleted.length > 0) {
      domains.add('completedTasks')
      domains.add('storyState')
    }
    if (summary.researchXp && summary.researchXp.length > 0) {
      domains.add('pokedex')
    }
    if (
      summary.researchBreakthroughs &&
      summary.researchBreakthroughs.length > 0
    ) {
      domains.add('pokedex')
      domains.add('inventory')
    }
    if (summary.eggs && summary.eggs.length > 0) {
      domains.add('ordinaryEggCount')
    }
    if (summary.levelUp) {
      domains.add('inventory')
      domains.add('completedTasks')
    }
    if (summary.expeditionProgress) {
      domains.add('activeExpedition')
      domains.add('expeditionResults')
    }
  }

  return Array.from(domains)
}
