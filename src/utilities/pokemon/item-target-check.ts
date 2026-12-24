import type { Item } from '@/data/items/types'

/**
 * Pure check for whether an inventory item opens the Pokémon target picker.
 * Kept separate from `item-usability.ts` so Inventory does not pull the full
 * Pokémon, ability, and move catalogs into its client bundle.
 */
export function isPokemonTargetedInventoryItem(item: Item): boolean {
  return (
    item.category === 'vitamin' ||
    item.category === 'candy' ||
    item.category === 'ability-patch' ||
    !!item.effects?.decreaseEv ||
    !!item.effects?.changeForm ||
    !!item.effects?.fusePokemon ||
    !!item.effects?.setTeraType ||
    !!item.effects?.unlockResearchTmsThroughLevel ||
    !!(
      item.effects?.grantPokemonResearchXp &&
      !item.effects.grantPokemonResearchXp.formId
    )
  )
}
