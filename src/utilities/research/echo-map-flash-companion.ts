import type { Pokemon } from '@/payload-types'
import { getPokemonForm, getPokemonImageUrl } from '@/utilities/pokemon/pokedex'

export type EchoMapFlashCompanion = {
  name: string
  sprite: string
}

/** Only the display fields needed by the Flash intro leave the server. */
export function getEchoMapFlashCompanion(
  companion?: Pick<Pokemon, 'name' | 'formId' | 'speciesId' | 'shiny' | 'gender'> | null,
  historicalFormId?: string,
): EchoMapFlashCompanion | null {
  if (historicalFormId) {
    const form = getPokemonForm(historicalFormId)
    return form ? { name: form.name, sprite: getPokemonImageUrl(historicalFormId, 'home', false) } : null
  }
  if (!companion) return null

  const formId = companion.formId || String(companion.speciesId)
  return {
    name: companion.name?.trim() || getPokemonForm(formId)?.name || 'Your companion',
    sprite: getPokemonImageUrl(formId, 'home', companion.shiny === true, companion.gender),
  }
}
