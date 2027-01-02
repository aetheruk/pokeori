import { ILEX_FAR_AND_FETCHD_TASK_ID, ilexForestDay, ilexForestNight } from './ilex-forest'
import { JOHTO_IT_HATCHED_TASK_ID } from './johto-crystal-investigation'
import type { TaskCondition } from './types'
import { POKEMON_EV_CAPS, type PokemonEvBlock } from '@/utilities/pokemon/evs'

export interface NamedPokemonEncounter {
  id: string
  name: string
  nature?: string
  ivs?: Partial<PokemonEvBlock>
  evs?: Partial<PokemonEvBlock>
  isAlpha?: true
  /** For a Named Alpha described as exceptionally large, pin both dimensions to the Alpha maximum. */
  maximumAlphaSize?: boolean
}

export interface NamedPokemonDefinition extends NamedPokemonEncounter {
  /** Individual move access independent of TM ownership, species and evolution. */
  innateMoveIds?: readonly string[]
  speciesId: number
  formId?: string
  /** Match an Explore route key, or an exact catch/battle ID. Omit for any route. */
  locationId?: string | readonly string[]
  /** Denominator of the 1-in-N roll, after a matching Normal encounter spawns. */
  chance: number
  requirements: TaskCondition[]
}

export const OLIGARCH_RON_ID = 'oligarch-ron'
export const RAPID_JIM_ID = 'rapid-jim'
export const COCO_ID = 'coco'
export const FAR_ID = 'far'
export const FETCHD_ID = 'fetchd'
export const namedPokemon: readonly NamedPokemonDefinition[] = [
  {
    id: RAPID_JIM_ID,
    name: 'Rapid Jim',
    speciesId: 69,
    formId: '69',
    locationId: 'route-31',
    chance: 16,
    requirements: [{ type: 'task_completed', targetId: JOHTO_IT_HATCHED_TASK_ID }],
    nature: 'hasty',
    innateMoveIds: ['extreme-speed'],
    ivs: { speed: 31 },
    // 252 is the training cap; 255 would yield the same stat (EVs / 4, rounded down).
    evs: { speed: POKEMON_EV_CAPS.perStat },
  },
  {
    id: OLIGARCH_RON_ID,
    name: 'Oligarch Ron',
    speciesId: 95,
    formId: '95',
    locationId: [
      'rock-tunnel-1f-ne',
      'rock-tunnel-1f-west',
      'rock-tunnel-1f-south',
      'rock-tunnel-b1f-nw',
      'rock-tunnel-b1f-se',
    ],
    chance: 64,
    requirements: [],
    nature: 'relaxed',
    isAlpha: true,
    maximumAlphaSize: true,
    ivs: { hp: 31, defense: 31 },
    evs: { hp: POKEMON_EV_CAPS.perStat, defense: POKEMON_EV_CAPS.perStat },
  },
  {
    id: COCO_ID,
    name: 'Coco',
    speciesId: 79,
    formId: '79',
    locationId: ['slowpoke-well-b1f', 'slowpoke-well-b2f'],
    chance: 256,
    requirements: [],
    nature: 'rash',
    innateMoveIds: ['fire-blast'],
    ivs: { hp: 25, attack: 20, defense: 24, specialAttack: 31, specialDefense: 22, speed: 18 },
    evs: { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
  },
  {
    id: FAR_ID,
    name: 'Far',
    speciesId: 83,
    formId: '83',
    locationId: 'ilex-forest',
    chance: 35,
    requirements: [
      ilexForestDay,
      { type: 'task_completed', targetId: ILEX_FAR_AND_FETCHD_TASK_ID, inverse: true },
      { type: 'pokemon_owned', pokemonCriteria: { speciesId: 83, namedPokemonId: FAR_ID }, inverse: true },
    ],
  },
  {
    id: FETCHD_ID,
    name: 'Fetchd',
    speciesId: 83,
    formId: '83',
    locationId: 'ilex-forest',
    chance: 35,
    requirements: [
      ilexForestNight,
      { type: 'task_completed', targetId: ILEX_FAR_AND_FETCHD_TASK_ID, inverse: true },
      { type: 'pokemon_owned', pokemonCriteria: { speciesId: 83, namedPokemonId: FETCHD_ID }, inverse: true },
    ],
  },
]

/** Use the immutable capture identity, not a player-editable nickname or current form. */
export function getNamedPokemonInnateMoveIds(namedPokemonId?: string | null): readonly string[] {
  return namedPokemonId
    ? namedPokemon.find((entry) => entry.id === namedPokemonId)?.innateMoveIds ?? []
    : []
}
