import type { VoyageCriteria } from '@/data/voyages/types'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'

export function isVoyagePokemonEligible(
  pokemon: {
    speciesId: number
    formId?: string | null
    level?: number | null
    obtainedMethod?: string | null
    obtainedSourceId?: string | null
    partner?: boolean | null
    isCompanion?: boolean | null
    onBattleTeam?: boolean | null
    fusedWithPokemonId?: string | null
    fusedIntoPokemonId?: string | null
  },
  criteria: VoyageCriteria,
): boolean {
  if (
    criteria.caughtSourceIds &&
    (pokemon.obtainedMethod !== 'caught' ||
      !pokemon.obtainedSourceId ||
      !criteria.caughtSourceIds.includes(pokemon.obtainedSourceId))
  ) {
    return false
  }
  if (
    criteria.reserveOnly &&
    (pokemon.partner ||
      pokemon.isCompanion ||
      pokemon.onBattleTeam ||
      pokemon.fusedWithPokemonId ||
      pokemon.fusedIntoPokemonId)
  ) {
    return false
  }
  if (
    criteria.allowedSpeciesIds?.length &&
    !criteria.allowedSpeciesIds.includes(pokemon.speciesId)
  ) {
    return false
  }
  if (
    criteria.allowedFormIds?.length &&
    (!pokemon.formId || !criteria.allowedFormIds.includes(pokemon.formId))
  ) {
    return false
  }
  if (criteria.allowedTypes?.length) {
    const formData =
      (pokemon.formId
        ? getPokemonForm(pokemon.formId)
        : null) || getPokemonSpecies(pokemon.speciesId)
    const types = formData?.types || []
    const normalizedTypes = types.map((type) => type.toLowerCase())
    if (
      !criteria.allowedTypes.some((type) =>
        normalizedTypes.includes(type.toLowerCase()),
      )
    ) {
      return false
    }
  }
  const level = pokemon.level || 1
  if (criteria.minLevel && level < criteria.minLevel) return false
  return true
}
