import type { PokemonRarityId } from './rarity-effects'

export function getDenseRarityCrystalId<Rarity extends PokemonRarityId>(
  rarity: Rarity,
): `dense-${Rarity}-crystal` {
  return `dense-${rarity}-crystal`
}
