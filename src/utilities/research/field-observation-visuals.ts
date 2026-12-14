import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import type { FieldObservationSpawn } from './field-observation'

export const FIELD_OBSERVATION_ZONE_START = 100 / 3
export const FIELD_OBSERVATION_ZONE_END = 200 / 3

export function getFieldObservationSpawnPosition(spawn: FieldObservationSpawn, progress: number) {
  const offset = (progress - 0.5) * 16
  switch (spawn.movement) {
    case 'left-to-right': return { x: spawn.x + offset, y: spawn.y }
    case 'right-to-left': return { x: spawn.x - offset, y: spawn.y }
    case 'up': return { x: spawn.x, y: spawn.y - offset }
    case 'down': return { x: spawn.x, y: spawn.y + offset }
    default: return { x: spawn.x, y: spawn.y }
  }
}

export function getFieldObservationSpawnTypes(spawn: FieldObservationSpawn): readonly string[] {
  return (getPokemonForm(spawn.formId) ?? getPokemonSpecies(spawn.speciesId))?.types ?? []
}

export function isFieldObservationPositionQuestion(type: string) {
  return type === 'left-side' || type === 'top-side' || type === 'species-region'
}
