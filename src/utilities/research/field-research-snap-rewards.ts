import type { Reward } from '@/data/types'
import { combinedShinyChance } from '@/utilities/pokemon/rarity-chances'
import { getFieldObservationResearchXpBaseAmount } from './research-levels'

export function rollFieldResearchSnapShiny(
  { chance, formResearchLevel, extraChance }: {
    chance: number
    formResearchLevel: number
    extraChance: number
  },
  random = Math.random,
) {
  return random() < combinedShinyChance(chance, formResearchLevel >= 5 ? 2 : 1, extraChance)
}

export function getFieldResearchSnapPokemonXpRewards(
  targetFormId: string,
  partnerFormId: string | undefined,
  researcherLevel: number,
): Reward[] {
  const xp = 2 + getFieldObservationResearchXpBaseAmount(researcherLevel)
  const forms = partnerFormId && partnerFormId !== targetFormId
    ? [targetFormId, partnerFormId]
    : [targetFormId]
  return forms.map((formId) => ({
    type: 'pokemon_research_xp',
    targetId: formId,
    quantity: xp * (formId === targetFormId && partnerFormId === targetFormId ? 2 : 1),
    dropChance: 100,
  }))
}
