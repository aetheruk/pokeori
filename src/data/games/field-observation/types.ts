import { BaseGameConfig } from '../shared'
import type { TaskCondition } from '@/data/tasks/types'
import type { Reward } from '@/data/types'
import type { InvestigationSettings } from '@/utilities/research/field-investigation'

export interface FieldObservationPokemonPoolEntry {
  speciesId: number
  formId?: string
  weight: number
  requirements?: TaskCondition[]
}

export interface FieldObservationTimeRange {
  min: number
  max: number
}

export interface FieldObservationSettings {
  pokemonPool: FieldObservationPokemonPoolEntry[]
  levelRange: {
    min: number
    max: number
  }
  timeLimit: number | FieldObservationTimeRange
  answerTimeLimit?: number | FieldObservationTimeRange
  difficulty?: number
  investigation?: Partial<InvestigationSettings>
  itemDrops?: FieldObservationItemDrop[]
}

export interface FieldObservationConfig extends BaseGameConfig {
  settings: FieldObservationSettings
}

export interface FieldObservationGlobalPokemonEvent {
  id: string
  speciesId: number
  formId?: string
  odds: number
  requirements?: TaskCondition[]
}

export interface FieldObservationItemDrop {
  id: string
  itemId: string
  /** Optional direct reward override for authored collectible bubbles. */
  reward?: Reward
  /** Label shown on the collectible bubble instead of the item name. */
  label?: string
  dropChance: number
  quantity?: number | { min: number; max: number }
  /** Preserve a drop that has already won its chance roll when the round is full. */
  guaranteed?: boolean
  secret?: boolean
  requirements?: TaskCondition[]
}

export interface FieldObservationGlobalItemEvent extends Omit<FieldObservationItemDrop, 'dropChance'> {
  /** Relative chance within the eligible global drop table. */
  weight: number
  /** A low-value fallback whose weight is not boosted by companion abilities. */
  filler?: boolean
}
