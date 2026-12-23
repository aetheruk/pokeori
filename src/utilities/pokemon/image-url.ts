import type { PokemonGender } from '@/data/pokemon-data'
import { getBundledPokemonSpriteUrl } from './local-sprites'

export type PokemonImageType = 'home' | 'sprite'

export function getPokemonImageUrl(
  formId: string | number,
  type: PokemonImageType = 'home',
  shiny = false,
  genderOrFemale?: PokemonGender | boolean | null,
): string {
  return getBundledPokemonSpriteUrl({
    formId,
    family: type === 'home' ? 'home' : 'gen-v',
    direction: 'front',
    shiny,
    female: genderOrFemale === true || genderOrFemale === 'female',
  })
}
