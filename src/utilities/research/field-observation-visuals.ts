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

export function getFieldObservationQuestionGuide(type: string) {
  if (type === 'left-side' || type === 'species-region') return 'horizontal'
  if (type === 'top-side') return 'vertical'
  return undefined
}

export function getFieldObservationSpawnClue(spawn: FieldObservationSpawn, questionType: string): string | undefined {
  switch (questionType) {
    case 'shiny-species':
    case 'shiny-count': return spawn.shiny ? '✦ Shiny' : undefined
    case 'female-species':
    case 'male-species':
    case 'female-count-species':
    case 'male-count-species':
    case 'gender-majority-species': return spawn.gender === 'genderless' ? undefined : spawn.gender === 'female' ? '♀ Female' : '♂ Male'
    case 'large-species':
    case 'small-species': return spawn.sizeVariant === 'normal' ? undefined : spawn.sizeVariant === 'large' ? 'Large' : 'Small'
    case 'alternate-form': return spawn.formId !== String(spawn.speciesId) ? 'Alternate form' : undefined
    case 'hidden-species': return spawn.hidden ? 'Obscured' : undefined
    case 'after-event': return spawn.event === 'flash' ? 'Flash' : spawn.event === 'rustle' ? 'Rustle' : undefined
    case 'most-common-type':
    case 'type-appeared': return getFieldObservationSpawnTypes(spawn).join(' · ') || undefined
    default: return undefined
  }
}
