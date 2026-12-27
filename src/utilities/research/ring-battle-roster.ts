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
