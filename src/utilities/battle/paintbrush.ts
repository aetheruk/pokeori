import type { BattlePokemon } from './types'
import { getHeldItemDefinition } from '@/utilities/pokemon/held-items'
import { suppressesBattleHeldItemEffectsByAbility } from './held-item-suppression'

/** The brush is a held-item effect, not a persistent form mutation. */
export function getBattlePaintbrushType(pokemon: BattlePokemon): string | undefined {
  const item = getHeldItemDefinition(pokemon.heldItem?.id ?? pokemon.heldItemId)
  const effect = item?.heldConfig.effect
  if (!effect?.changesHolderType ||
      !effect.pokemonType ||
      !effect.eligibleSpeciesIds?.includes(pokemon.speciesId) ||
      (pokemon.pokemonResearchLevel !== undefined && pokemon.pokemonResearchLevel < 1) ||
      (!pokemon.battleAbilityState?.suppressed && suppressesBattleHeldItemEffectsByAbility(pokemon)) ||
      pokemon.battleAbilityState?.originalTransform) {
    return undefined
  }
  return effect.pokemonType
}

/**
 * Change the base battle typing underneath temporary type-changing moves or
 * Tera. Restoring those effects returns to the brush type, not the Pokédex type.
 * A removed/transferred brush restores the user's original (possibly rare) type.
 */
export function syncBattlePaintbrushType(
  pokemon: BattlePokemon,
  newNaturalTypes?: string[],
): void {
  // Transform has its own copied types and original-state restoration.
  if (pokemon.battleAbilityState?.originalTransform) return
  const nextType = getBattlePaintbrushType(pokemon)
  if (!nextType && !pokemon.battlePaintbrushOriginalTypes) return

  const naturalTypes = [...(newNaturalTypes ??
    pokemon.battlePaintbrushOriginalTypes ??
    pokemon.battleTypeOriginalTypes ??
    pokemon.types)]
  const nextTypes = nextType ? [nextType] : naturalTypes
  pokemon.battlePaintbrushOriginalTypes = nextType ? naturalTypes : undefined
  if (pokemon.battleTypeOverride?.length) {
    pokemon.battleTypeOriginalTypes = nextTypes
  } else {
    pokemon.types = nextTypes
  }
}
