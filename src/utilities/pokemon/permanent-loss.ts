import type { Pokemon } from '@/payload-types'
import { getPokemonSpecies } from './pokedex'
import { resolvePokemonRarity } from './rarity-effects'

type LossCandidate = Pick<Pokemon, 'id' | 'speciesId'> &
  Partial<Pick<Pokemon, 'rarity' | 'isShadow' | 'isRadiant' | 'shiny'>>

export function isRarePokemonForPermanentLoss(pokemon: LossCandidate) {
  const rarity = resolvePokemonRarity(pokemon)
  if (rarity !== 'normal' && rarity !== 'shadow') return true
  const species = getPokemonSpecies(pokemon.speciesId)
  return species?.is_legendary === true || species?.is_mythical === true
}

export function selectionNeedsRarePokemonWarning(
  selectedIds: readonly string[],
  pokemon: readonly LossCandidate[],
) {
  const selected = new Set(selectedIds)
  return selected.size > 0 &&
    pokemon.some((entry) => selected.has(entry.id) && isRarePokemonForPermanentLoss(entry))
}
