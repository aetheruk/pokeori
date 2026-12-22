import 'server-only'

import { battles } from '@/data/battles'
import { fieldResearchGames, miniGames } from '@/data/games'
import { locations } from '@/data/locations'
import pokemonData from '@/data/pokemon-data'
import { tcgSetSummaries } from '@/data/tcg/summaries'
import { ALL_ABILITY_DEX_ENTRIES } from '@/utilities/pokemon/abilitydex'
import { ALL_MOVE_DEX_ENTRIES } from '@/utilities/pokemon/movedex'

export interface DexCollectionSummary {
  totalPokemon: number
  totalTcgCards: number
  totalMoveDexEntries: number
  totalAbilityDexEntries: number
  moveDexItemIds: string[]
  speciesFormIds: string[][]
  battleNames: Record<string, string>
  locationNames: Record<string, string>
  gameNames: Record<string, string>
  fieldResearchNames: Record<string, string>
}

// Computed once on the server so `/game/dex` does not bundle ~6.8 MB of full
// battle, game, location, Pokemon, move, and ability catalogs into client JS.
const CACHED_DEX_COLLECTION_SUMMARY: DexCollectionSummary = {
  totalPokemon: pokemonData.length,
  totalTcgCards: tcgSetSummaries.reduce((total, set) => total + set.total, 0),
  totalMoveDexEntries: ALL_MOVE_DEX_ENTRIES.length,
  totalAbilityDexEntries: ALL_ABILITY_DEX_ENTRIES.length,
  moveDexItemIds: ALL_MOVE_DEX_ENTRIES.map((entry) => entry.itemId),
  speciesFormIds: pokemonData.map((pokemon) =>
    pokemon.forms.map((form) => form.id),
  ),
  battleNames: Object.fromEntries(
    battles.map((battle) => [battle.id, battle.name]),
  ),
  locationNames: Object.fromEntries(
    locations.map((location) => [location.id, location.name]),
  ),
  gameNames: Object.fromEntries(
    miniGames.map((game) => [game.id, game.name]),
  ),
  fieldResearchNames: Object.fromEntries(
    fieldResearchGames.map((study) => [study.id, study.name]),
  ),
}

export function getDexCollectionSummary(): DexCollectionSummary {
  return CACHED_DEX_COLLECTION_SUMMARY
}
