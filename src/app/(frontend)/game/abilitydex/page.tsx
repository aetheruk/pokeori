import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import {
  ALL_ABILITY_DEX_ENTRIES,
  getAbilityDexPartnerEffectLines,
  getAbilityLearnersForAbility,
} from '@/utilities/pokemon/abilitydex'
import { getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { getPokemonPokedexBackground } from '@/utilities/pokemon/pokemon-background'
import AbilityDexClient, {
  type AbilityDexSummaryEntry,
} from './abilitydex-client'

const UNIVERSAL_REPRESENTATIVE = {
  speciesId: 132,
  formId: '132',
}

const ABILITY_DEX_SUMMARY_ENTRIES: AbilityDexSummaryEntry[] =
  ALL_ABILITY_DEX_ENTRIES.map((entry) => {
    const { learners, allPokemon } = getAbilityLearnersForAbility(entry.ability)
    const representative = allPokemon
      ? UNIVERSAL_REPRESENTATIVE
      : learners[0]
        ? { speciesId: learners[0].speciesId, formId: learners[0].form.id }
        : null
    const representativeSpecies = representative
      ? (getPokemonSpecies(representative.speciesId) ?? undefined)
      : undefined

    return {
      abilityId: entry.abilityId,
      name: entry.ability.name,
      description: entry.ability.description,
      partnerEffects: getAbilityDexPartnerEffectLines(entry.ability),
      representativeFormId: representative?.formId ?? null,
      cardBackground: getPokemonPokedexBackground(representativeSpecies),
      panelBackground: representativeSpecies
        ? getPokemonPokedexBackground(representativeSpecies)
        : '/backgrounds/pokedex.avif',
    }
  })

export default function AbilityDexPage() {
  return (
    <GameDomainGate scope="abilitydex" skeleton="dex">
      <AbilityDexClient entries={ABILITY_DEX_SUMMARY_ENTRIES} />
    </GameDomainGate>
  )
}
