import type { Pokemon } from '@/payload-types'
import { resolvePokemonRarity } from './rarity-effects'

export const SHADOW_MAGIKARP_GIFT_TASK_ID = 'magikarp-secret-deal'
export const POKEMON_RELEASE_LOCKED_MESSAGE = 'This Pokémon cannot be released.'

type PokemonReleaseIdentity = Partial<Pick<
  Pokemon,
  'releaseLocked' | 'speciesId' | 'obtainedMethod' | 'obtainedSourceId' |
  'ballType' | 'background' | 'rarity' | 'isShadow' | 'ivs'
>>

const giftIvKeys = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed'] as const

/** Older copies may predate acquisition metadata. Match the authored gift, not its rarity alone. */
export function isShadowMagikarpGift(pokemon: PokemonReleaseIdentity): boolean {
  if (pokemon.obtainedSourceId) return pokemon.obtainedSourceId === SHADOW_MAGIKARP_GIFT_TASK_ID
  return pokemon.speciesId === 129 &&
    (pokemon.obtainedMethod == null || pokemon.obtainedMethod === 'reward' || pokemon.obtainedMethod === 'purchased') &&
    pokemon.ballType === 'rocket-ball' &&
    pokemon.background === '/backgrounds/pokemon-center.avif' &&
    resolvePokemonRarity(pokemon) === 'shadow' &&
    giftIvKeys.every((stat) => pokemon.ivs?.[stat] === 0)
}

export function isPokemonReleaseLocked(pokemon: PokemonReleaseIdentity): boolean {
  return pokemon.releaseLocked === true || isShadowMagikarpGift(pokemon)
}
