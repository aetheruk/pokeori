import pokemonData, {
  type PokemonData,
  type PokemonForm,
  type PokemonGender,
  type PokemonGrowthRate,
} from '@/data/pokemon-data'
import { getBundledPokemonSpriteUrl } from './local-sprites'

export type { PokemonData, PokemonForm, PokemonGender, PokemonGrowthRate } from '@/data/pokemon-data'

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
/**
 * Flattened Pokemon object with species data moved to top level
 */
export interface FlattenedPokemon extends PokemonForm {
  growth_rate: PokemonGrowthRate
  capture_rate: number
  gender_rate: number
  has_gender_differences: boolean
  is_baby: boolean
  is_legendary: boolean
  is_mythical: boolean
  habitat?: string
  shape?: string
  color?: string
}

let pokemonIndexes: {
  baseBySpeciesId: Map<string, FlattenedPokemon>
  bySpeciesIdAndForm: Map<string, FlattenedPokemon>
  byFormId: Map<string, FlattenedPokemon>
  speciesIdByFormId: Map<string, number>
} | null = null

function flattenPokemonForm(
  species: PokemonData[number],
  form: PokemonForm,
): FlattenedPokemon {
  return {
    id: form.id,
    growth_rate: species.growth_rate,
    height: form.height,
    weight: form.weight,
    base_experience: form.base_experience,
    name: form.name,
    form: form.form,
    types: form.types,
    stats: form.stats,
    evYield: form.evYield,
    ...(form.genderVariants && { genderVariants: form.genderVariants }),
    capture_rate: species.capture_rate,
    gender_rate: species.gender_rate,
    has_gender_differences: species.has_gender_differences,
    is_baby: species.is_baby,
    is_legendary: species.is_legendary,
    is_mythical: species.is_mythical,
    habitat: (species as any).habitat,
    shape: (species as any).shape,
    color: (species as any).color,
  }
}

function getPokemonIndexes() {
  if (pokemonIndexes) return pokemonIndexes

  const baseBySpeciesId = new Map<string, FlattenedPokemon>()
  const bySpeciesIdAndForm = new Map<string, FlattenedPokemon>()
  const byFormId = new Map<string, FlattenedPokemon>()
  const speciesIdByFormId = new Map<string, number>()

  for (const species of pokemonData as PokemonData) {
    const speciesKey = species.id.toString()
    let baseEntry: FlattenedPokemon | undefined
    let firstEntry: FlattenedPokemon | undefined

    for (const form of species.forms) {
      const flattened = flattenPokemonForm(species, form)
      if (!firstEntry) firstEntry = flattened
      if (form.form === 'base' && !baseEntry) baseEntry = flattened

      const formNameKey = `${speciesKey}:${form.form}`
      if (!bySpeciesIdAndForm.has(formNameKey)) {
        bySpeciesIdAndForm.set(formNameKey, flattened)
      }
      if (!byFormId.has(form.id)) {
        byFormId.set(form.id, flattened)
      }
      if (!speciesIdByFormId.has(form.id)) {
        speciesIdByFormId.set(form.id, species.id)
      }
    }

    const defaultEntry = baseEntry ?? firstEntry
    if (defaultEntry && !baseBySpeciesId.has(speciesKey)) {
      baseBySpeciesId.set(speciesKey, defaultEntry)
    }
  }

  pokemonIndexes = {
    baseBySpeciesId,
    bySpeciesIdAndForm,
    byFormId,
    speciesIdByFormId,
  }
  return pokemonIndexes
}

function withGender(
  form: FlattenedPokemon | undefined,
  gender?: PokemonGender | null,
): FlattenedPokemon | null {
  if (!form) return null
  const variant = gender && gender !== 'genderless' ? form.genderVariants?.[gender] : undefined
  return variant ? { ...form, stats: variant.stats, evYield: variant.evYield } : form
}

/**
 * Get a Pokemon species by ID, optionally filtered by form name
 * If no form name is supplied, returns the base form
 * Returns flattened data structure with species properties moved to top level
 */
export function getPokemonSpecies(
  id: string | number,
  formName?: string,
  gender?: PokemonGender | null,
): FlattenedPokemon | null {
  const indexes = getPokemonIndexes()
  const speciesId = id.toString()
  if (formName) {
    return withGender(indexes.bySpeciesIdAndForm.get(`${speciesId}:${formName}`), gender)
  }
  return withGender(indexes.baseBySpeciesId.get(speciesId), gender)
}

/**
 * Get a Pokemon form by form ID
 * Returns flattened data structure with species properties moved to top level
 */
export function getPokemonForm(
  id: string | number,
  gender?: PokemonGender | null,
): FlattenedPokemon | null {
  return withGender(getPokemonIndexes().byFormId.get(id.toString()), gender)
}

/**
 * Get all baby Pokemon IDs
 */
export function getBaby(): string[] {
  const ids: string[] = []

  for (const species of pokemonData as PokemonData) {
    if (species.is_baby) {
      ids.push(...species.forms.map((form) => form.id))
    }
  }

  return ids
}

/**
 * Get all legendary Pokemon IDs
 */
export function getLegendary(): string[] {
  const ids: string[] = []

  for (const species of pokemonData as PokemonData) {
    if (species.is_legendary) {
      ids.push(...species.forms.map((form) => form.id))
    }
  }

  return ids
}

/**
 * Get all mythical Pokemon IDs
 */
export function getMythical(): string[] {
  const ids: string[] = []

  for (const species of pokemonData as PokemonData) {
    if (species.is_mythical) {
      ids.push(...species.forms.map((form) => form.id))
    }
  }

  return ids
}

/**
 * Get all Pokemon form IDs by form type
 * @param formType - The form type to search for (e.g., "Mega", "Mega X", "Alolan Form", etc.)
 * @returns Array of Pokemon IDs with that form type
 */
export function getByForm(formType: string): string[] {
  const ids: string[] = []

  for (const species of pokemonData as PokemonData) {
    for (const form of species.forms) {
      if (form.form === formType) {
        ids.push(form.id)
      }
    }
  }

  return ids
}

/**
 * Get all species IDs that have a specific type in their base form
 * @param type - The type to search for (e.g., "Fire", "Water", "Electric", etc.)
 * @returns Array of species IDs where the base form includes the specified type
 */
export function getByType(type: string): number[] {
  const ids: number[] = []

  for (const species of pokemonData as PokemonData) {
    // Find the base form
    const baseForm = species.forms.find((form) => form.form === 'base')

    if (baseForm?.types.includes(type)) {
      ids.push(species.id)
    }
  }

  return ids
}

/**
 * Get the species ID for a given form ID
 */
export function getSpeciesIdForForm(formId: string | number): number | null {
  return getPokemonIndexes().speciesIdByFormId.get(formId.toString()) ?? null
}

export default pokemonData
