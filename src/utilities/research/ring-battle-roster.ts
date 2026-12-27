import {
  getRumbleFigure,
  RUMBLE_FIG_PREFIX,
} from '@/data/items/entries/rumble-figures'
import type {
  RingBattleSettings,
  RingPokemon,
} from '@/data/games/ring-battle/types'
import type { Pokemon } from '@/payload-types'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import { isDefencePokemonEligible } from './tower-defence'

type RingSource = Partial<Pokemon> & Pick<Pokemon, 'speciesId' | 'formId'>
export function getRingRosterPokemon(p: RingSource): RingPokemon | null {
  const gender = getOwnedPokemonGender(p)
  const form =
    getPokemonForm(p.formId, gender) ||
    getPokemonSpecies(p.speciesId, undefined, gender)
  if (!form || p.fusedIntoPokemonId || p.identified === false) return null
  return {
    formId: form.id,
    rarity: resolvePokemonRarity(p),
    female: gender === 'female',
    isAlpha: p.isAlpha === true,
  }
}
export function isRingRosterEligible(p: RingSource, consume: boolean) {
  return (
    getRingRosterPokemon(p) !== null &&
    (!consume || isDefencePokemonEligible(p))
  )
}
/** Selection order determines authored spawn order. The source objects are read
 * from the authenticated owner's Box, never accepted from the client. */
export function withRingRoster(
  settings: RingBattleSettings,
  owned: RingSource[],
): RingBattleSettings | null {
  const selection = settings.rosterSelection
  if (
    !selection ||
    owned.length !== selection.count ||
    owned.some((p) => !isRingRosterEligible(p, selection.consume))
  )
    return null
  return {
    ...settings,
    player: owned.map((p, i) => ({
      ...getRingRosterPokemon(p)!,
      spawn: settings.player[i]?.spawn,
    })),
  }
}

/** Figure IDs are item IDs, not Box Pokémon IDs. Neither inventory nor Box is mutated. */
export function withRumbleFigureRoster(
  settings: RingBattleSettings,
  inventory: Record<string, number>,
  ids: string[],
): RingBattleSettings | null {
  const selection = settings.rosterSelection
  if (
    !selection?.figures ||
    selection.consume ||
    ids.length !== selection.count ||
    new Set(ids).size !== ids.length
  )
    return null
  const chosen = ids.map((id) =>
    inventory[id] > 0 ? getRumbleFigure(id) : undefined,
  )
  if (chosen.some((f) => !f)) return null
  return {
    ...settings,
    player: chosen.map((f, i) => ({
      formId: f!.formId,
      stars: f!.stars,
      spawn: settings.player[i]?.spawn,
    })),
    opponent: settings.opponent.map((p) => ({
      ...p,
      stars: getRumbleFigure(RUMBLE_FIG_PREFIX + p.formId)?.stars ?? 1,
    })),
  }
}
