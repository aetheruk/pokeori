import { restricted, types } from '@/data/explore-lookups.json'

const formTypes: Record<string, string[]> = types
const restrictedSpecies = new Set<number>(restricted)

export function pokemonTypes(formId: string | number) {
  return Object.hasOwn(formTypes, formId) ? formTypes[formId] : undefined
}

export function isLegendaryOrMythical(speciesId: number) {
  return restrictedSpecies.has(speciesId)
}
