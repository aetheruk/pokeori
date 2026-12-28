import { getItemByMoveId, itemsByMoveId } from '@/data/items'
import { getAllMoves, getMove } from '@/data/moves'
import { getNamedPokemonInnateMoveIds } from '@/data/named-pokemon'
import type { MoveConfig, MoveContinuousConfig, MoveStance } from '@/data/moves/types'
import type { BattleAiProfileId } from '@/data/types'
import { selectBattleMoveLoadoutFromCandidates } from '@/utilities/battle/enemy-ai'
import type { BattlePokemon } from '@/utilities/battle/types'
import { MAX_RESEARCHER_MOVE_SLOTS } from '@/utilities/skills/unlocks'
import { isSmeargle } from '@/utilities/pokemon/sketch'

export const MAX_ASSIGNED_MOVES = MAX_RESEARCHER_MOVE_SLOTS

export interface PokemonMoveOption {
  id: string
  name: string
  description: string
  forcedType?: string
  stance: MoveStance
  damage: number
  level: number
  critChance?: number
  accuracy: number
  charged?: number
  recharge?: number
  continuous?: MoveContinuousConfig
  innate?: true
}

export type AssignedMoveInput =
  | string[]
  | {
      moveId?: string | null
    }[]
  | null
  | undefined

export function normalizeAssignedMoveIds(assignedMoves: AssignedMoveInput): string[] {
  if (!Array.isArray(assignedMoves)) return []

  const seen = new Set<string>()
  const moveIds: string[] = []

  for (const entry of assignedMoves) {
    const moveId = typeof entry === 'string' ? entry : entry?.moveId
    if (!moveId || seen.has(moveId)) continue
    seen.add(moveId)
    moveIds.push(moveId)
  }

  return moveIds
}

export function toAssignedMoveRows(moveIds: string[]): { moveId: string }[] {
  return moveIds.map((moveId) => ({ moveId }))
}

export function getInventoryMoveIds(inventory: Record<string, number>): string[] {
  const moveIds: string[] = []

  for (const [moveId, item] of itemsByMoveId) {
    if ((inventory[item.id] || 0) <= 0) continue
    moveIds.push(moveId)
  }

  return moveIds
}

export function canPokemonUseMove(params: {
  move: MoveConfig
  pokemonTypes: string[]
  pokemonFormId?: string | null
  namedPokemonId?: string | null
  pokemonLevel?: number | null
  inventory?: Record<string, number>
  sketchedMoveIds?: string[]
  enforceLevel?: boolean
}): boolean {
  const {
    move,
    pokemonFormId,
    pokemonLevel,
    inventory = {},
    sketchedMoveIds = [],
    enforceLevel = false,
  } = params
  if (move.aiOnly || move.manualOnly) return false
  // Innate access belongs to the named individual, even after evolution.
  if (getNamedPokemonInnateMoveIds(params.namedPokemonId).includes(move.id)) return true

  const tmItem = getItemByMoveId(move.id)
  const isSketchedMove =
    isSmeargle(pokemonFormId) && sketchedMoveIds.includes(move.id)
  const isAvailable = isSketchedMove || (tmItem ? (inventory[tmItem.id] || 0) > 0 : false)
  if (!isAvailable) return false

  if (!isSketchedMove && move.formId && move.formId.length > 0) {
    if (!pokemonFormId) return false
    if (!move.formId.includes(pokemonFormId)) return false
  }

  if (
    !isSketchedMove &&
    pokemonFormId &&
    move.excludedFormIds?.some((formId) => String(formId) === String(pokemonFormId))
  ) {
    return false
  }

  if (enforceLevel && move.level) {
    const level = pokemonLevel || 1
    if (level < move.level) return false
  }

  return true
}

export function getAvailableMoveOptions(params: {
  pokemonTypes: string[]
  pokemonFormId?: string | null
  namedPokemonId?: string | null
  pokemonLevel?: number | null
  inventory?: Record<string, number>
  sketchedMoveIds?: string[]
  enforceLevel?: boolean
}): PokemonMoveOption[] {
  const {
    pokemonTypes,
    pokemonFormId,
    pokemonLevel,
    inventory,
    sketchedMoveIds,
    enforceLevel = false,
  } = params

  return getAllMoves()
    .filter((move) =>
      canPokemonUseMove({
        move,
        pokemonTypes,
        pokemonFormId,
        namedPokemonId: params.namedPokemonId,
        pokemonLevel,
        inventory,
        sketchedMoveIds,
        enforceLevel,
      }),
    )
    .map((move) => toPokemonMoveOption(move, params.namedPokemonId))
}

export function getAssignedMoveOptions(params: {
  assignedMoves: AssignedMoveInput
  pokemonTypes: string[]
  pokemonFormId?: string | null
  namedPokemonId?: string | null
  pokemonLevel?: number | null
  inventory?: Record<string, number>
  sketchedMoveIds?: string[]
  maxAssignedMoves?: number
  allowUnavailableMoves?: boolean
}): PokemonMoveOption[] {
  const assignedIds = normalizeAssignedMoveIds(params.assignedMoves).slice(
    0,
    params.maxAssignedMoves ?? MAX_ASSIGNED_MOVES,
  )
  if (assignedIds.length === 0) return []

  return assignedIds.flatMap((moveId) => {
    const move = getMove(moveId)
    if (!move) return []
    if (
      !params.allowUnavailableMoves &&
      !canPokemonUseMove({
        move,
        pokemonTypes: params.pokemonTypes,
        pokemonFormId: params.pokemonFormId,
        namedPokemonId: params.namedPokemonId,
        pokemonLevel: params.pokemonLevel,
        inventory: params.inventory,
        sketchedMoveIds: params.sketchedMoveIds,
        enforceLevel: false,
      })
    ) {
      return []
    }
    return [toPokemonMoveOption(move, params.namedPokemonId)]
  })
}

export function getBattleMoveOptions(params: {
  assignedMoves: AssignedMoveInput
  pokemonTypes: string[]
  pokemonFormId?: string | null
  namedPokemonId?: string | null
  pokemonLevel?: number | null
  inventory?: Record<string, number>
  sketchedMoveIds?: string[]
  maxAssignedMoves?: number
  allowUnavailableAssignedMoves?: boolean
  pokemon?: BattlePokemon
  profile?: BattleAiProfileId
}): PokemonMoveOption[] {
  const maxAssignedMoves = params.maxAssignedMoves ?? MAX_ASSIGNED_MOVES
  const namedPokemonId = params.namedPokemonId ?? params.pokemon?.namedPokemonId
  const assignedOptions = getAssignedMoveOptions({
    assignedMoves: params.assignedMoves,
    pokemonTypes: params.pokemonTypes,
    pokemonFormId: params.pokemonFormId,
    namedPokemonId,
    pokemonLevel: params.pokemonLevel,
    inventory: params.inventory,
    sketchedMoveIds: params.sketchedMoveIds,
    maxAssignedMoves,
    allowUnavailableMoves: params.allowUnavailableAssignedMoves,
  })

  if (assignedOptions.length >= maxAssignedMoves || !params.pokemon) {
    return assignedOptions
  }

  const assignedIds = new Set(assignedOptions.map((move) => move.id))
  const fallbackCandidateIds = getAvailableMoveOptions({
    pokemonTypes: params.pokemonTypes,
    pokemonFormId: params.pokemonFormId,
    namedPokemonId,
    pokemonLevel: params.pokemonLevel,
    inventory: params.inventory,
    sketchedMoveIds: params.sketchedMoveIds,
    // Player-selected moves may ignore authored learn levels, but an empty
    // slot should not silently auto-equip a late-game move.
    enforceLevel: true,
  })
    .map((move) => move.id)
    .filter((moveId) => !assignedIds.has(moveId))

  // An innate move is a natural default in an unassigned slot, not an extra slot.
  const innateIds = getNamedPokemonInnateMoveIds(namedPokemonId)
    .filter((id) => fallbackCandidateIds.includes(id))
    .slice(0, maxAssignedMoves - assignedOptions.length)
  const fallbackIds = selectBattleMoveLoadoutFromCandidates({
    self: params.pokemon,
    moveIds: fallbackCandidateIds.filter((id) => !innateIds.includes(id)),
    profile: params.profile,
    maxMoves: maxAssignedMoves - assignedOptions.length - innateIds.length,
  })

  return [
    ...assignedOptions,
    ...[...innateIds, ...fallbackIds].flatMap((moveId) => {
      const move = getMove(moveId)
      return move ? [toPokemonMoveOption(move, namedPokemonId)] : []
    }),
  ]
}

export function validateAssignedMoveIds(params: {
  moveIds: string[]
  pokemonTypes: string[]
  pokemonFormId?: string | null
  namedPokemonId?: string | null
  pokemonLevel?: number | null
  inventory?: Record<string, number>
  sketchedMoveIds?: string[]
  maxAssignedMoves?: number
}): { success: true; moveIds: string[] } | { success: false; error: string } {
  const moveIds = normalizeAssignedMoveIds(params.moveIds)
  const maxAssignedMoves = params.maxAssignedMoves ?? MAX_ASSIGNED_MOVES

  if (moveIds.length > maxAssignedMoves) {
    return { success: false, error: `Choose up to ${maxAssignedMoves} moves` }
  }

  const availableIds = new Set(
    getAvailableMoveOptions({
      pokemonTypes: params.pokemonTypes,
      pokemonFormId: params.pokemonFormId,
      namedPokemonId: params.namedPokemonId,
      pokemonLevel: params.pokemonLevel,
      inventory: params.inventory,
      sketchedMoveIds: params.sketchedMoveIds,
    }).map((move) => move.id),
  )

  for (const moveId of moveIds) {
    if (!availableIds.has(moveId)) {
      return {
        success: false,
        error: 'One or more moves are not available for this Pokemon',
      }
    }
  }

  return { success: true, moveIds }
}

function toPokemonMoveOption(move: MoveConfig, namedPokemonId?: string | null): PokemonMoveOption {
  return {
    id: move.id,
    ...(getNamedPokemonInnateMoveIds(namedPokemonId).includes(move.id) ? { innate: true as const } : {}),
    name: move.name,
    description: move.description,
    forcedType: move.forcedType,
    stance: move.stance,
    damage: move.damage,
    level: move.level || 1,
    critChance: move.critChance,
    accuracy: move.accuracy,
    charged: move.charged,
    recharge: move.recharge,
    continuous: move.continuous,
  }
}
