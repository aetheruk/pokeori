import { randomInt } from 'node:crypto'
import { SHINY_STAMP_ODDS, type PokemonStamp } from '@/data/stamp-rally'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'

type SeenEntry = {
  speciesId: number
  formId: string
  seen?: boolean | null
  caught?: boolean | null
}

export function buildStampPool(entries: readonly SeenEntry[]): Omit<PokemonStamp, 'shiny'>[] {
  const seenForms = new Map<number, Set<string>>()
  for (const entry of entries) {
    if (!entry.seen && !entry.caught) continue
    const forms = seenForms.get(entry.speciesId) ?? new Set<string>()
    forms.add(String(entry.formId))
    seenForms.set(entry.speciesId, forms)
  }

  return [...seenForms.entries()].sort(([a], [b]) => a - b).flatMap(([speciesId, ids]) => {
    const base = getPokemonSpecies(speciesId)
    const form = base && ids.has(base.id)
      ? base
      : [...ids].sort().map((id) => getPokemonForm(id)).find((candidate) => candidate)
    return form ? [{ formId: form.id, name: form.name, types: form.types.map((type) => type.toLowerCase()) }] : []
  })
}

export function rollPokemonStamp(
  pool: readonly Omit<PokemonStamp, 'shiny'>[],
  draw: (upperBound: number) => number = randomInt,
): PokemonStamp | null {
  if (!pool.length) return null
  return { ...pool[draw(pool.length)]!, shiny: draw(SHINY_STAMP_ODDS) === 0 }
}
