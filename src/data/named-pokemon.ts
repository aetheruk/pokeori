import { JOHTO_IT_HATCHED_TASK_ID } from './johto-crystal-investigation'
import type { TaskCondition } from './types'
import { POKEMON_EV_CAPS, type PokemonEvBlock } from '@/utilities/pokemon/evs'

export interface NamedPokemonEncounter {
  id: string
  name: string
  nature?: string
  ivs?: Partial<PokemonEvBlock>
  evs?: Partial<PokemonEvBlock>
}

export interface NamedPokemonDefinition extends NamedPokemonEncounter {
  speciesId: number
  formId?: string
  /** Match an Explore route key, or an exact catch/battle ID. Omit for any route. */
  locationId?: string
  /** Denominator of the 1-in-N roll, after a matching Normal encounter spawns. */
  chance: number
  requirements: TaskCondition[]
}

export const namedPokemon: readonly NamedPokemonDefinition[] = [
  {
    id: 'rapid-jim',
    name: 'Rapid Jim',
    speciesId: 69,
    formId: '69',
    locationId: 'route-31',
    chance: 16,
    requirements: [{ type: 'task_completed', targetId: JOHTO_IT_HATCHED_TASK_ID }],
    nature: 'hasty',
    ivs: { speed: 31 },
    // 252 is the training cap; 255 would yield the same stat (EVs / 4, rounded down).
    evs: { speed: POKEMON_EV_CAPS.perStat },
  },
]
