import { noctowlEmperorBackground } from '@/data/route-29'
import type { Pokemon } from '@/payload-types'

type PokemonNameIdentity = Pick<
  Pokemon,
  | 'nameLocked'
  | 'speciesId'
  | 'formId'
  | 'isAlpha'
  | 'rarity'
  | 'shiny'
  | 'obtainedMethod'
  | 'obtainedRegion'
  | 'obtainedLocation'
  | 'background'
>

/** Old captures stored a per-battle UUID rather than the authored battle ID. */
export function isLegacyEmperor(pokemon: Partial<PokemonNameIdentity>): boolean {
  return pokemon.speciesId === 164 &&
    pokemon.formId === '164' &&
    pokemon.isAlpha === true &&
    (pokemon.rarity === 'shiny' || (pokemon.rarity == null && pokemon.shiny === true)) &&
    pokemon.obtainedMethod === 'caught' &&
    pokemon.obtainedRegion === 'Johto' &&
    pokemon.obtainedLocation === 'New Bark Town' &&
    pokemon.background === noctowlEmperorBackground
}

export function isPokemonNameLocked(pokemon: Partial<PokemonNameIdentity>): boolean {
  return pokemon.nameLocked === true || isLegacyEmperor(pokemon)
}

export const POKEMON_NAME_LOCKED_MESSAGE = 'This Pokémon’s name is locked.'
