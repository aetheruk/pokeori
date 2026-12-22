/**
 * Zero-dependency lookup for abilities that suppress battle held-item effects.
 * Kept separate from `src/utilities/battle/abilities.ts` so `requirements/index.ts`
 * does not transitively pull the full move/TM (~1.7 MB) and ability (~332 kB)
 * catalogs into Explore, Inventory, Artisan, and mini-game client bundles.
 */
export const BATTLE_HELD_ITEM_SUPPRESSING_ABILITY_IDS: ReadonlySet<string> =
  new Set(['klutz'])

export function suppressesBattleHeldItemEffectsByAbility(pokemon: {
  ability?: string | null
}): boolean {
  const normalized = pokemon.ability?.trim().toLowerCase()
  return Boolean(
    normalized && BATTLE_HELD_ITEM_SUPPRESSING_ABILITY_IDS.has(normalized),
  )
}
