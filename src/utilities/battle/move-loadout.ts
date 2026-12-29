import { getMove, MOVES, type MoveConfig } from '@/data/moves'
import type { BattleAiProfileId } from '@/data/types'
import type { WeatherType } from '@/data/weather'
import type { BattlePokemon, BattleStance } from './types'
import { getMoveLockMessage } from './move-effects'

type MoveFormIndex = {
  byForm: Map<string, MoveConfig[]>
  order: Map<string, number>
  hiddenPower?: MoveConfig
}
let moveFormIndex: MoveFormIndex | undefined

function getMoveFormIndex(): MoveFormIndex {
  if (moveFormIndex) return moveFormIndex

  const byForm = new Map<string, MoveConfig[]>()
  const order = new Map<string, number>()
  const authored = Object.values(MOVES)
  for (const [position, move] of authored.entries()) {
    order.set(move.id, position)
    const excluded = new Set(move.excludedFormIds?.map(String))
    for (const formId of new Set(move.formId)) {
      if (excluded.has(String(formId))) continue
      let moves = byForm.get(formId)
      if (!moves) {
        moves = []
        byForm.set(formId, moves)
      }
      moves.push(move)
    }
  }

  moveFormIndex = { byForm, order, hiddenPower: getMove('hidden-power') }
  return moveFormIndex
}

function getFormCandidates(
  formId: string,
  profile?: BattleAiProfileId,
): readonly MoveConfig[] {
  const { byForm, order, hiddenPower } = getMoveFormIndex()
  const candidates = byForm.get(formId) ?? []
  if (
    !hiddenPower ||
    !ignoresHiddenPowerFormGate(profile) ||
    candidates.includes(hiddenPower)
  )
    return candidates

  // Higher-tier AI can use Hidden Power without a learnset entry. Insert it at
  // its original authored position, preserving seeded roll and tie order.
  const hiddenPosition = order.get(hiddenPower.id)!
  const insertAt = candidates.findIndex(
    (move) => order.get(move.id)! > hiddenPosition,
  )
  if (insertAt < 0) return [...candidates, hiddenPower]
  return [
    ...candidates.slice(0, insertAt),
    hiddenPower,
    ...candidates.slice(insertAt),
  ]
}

type AiMoveOptions = {
  manualAssignment?: boolean
  isWildBattle?: boolean
  doubleBattle?: boolean
  profile?: BattleAiProfileId
}

function ignoresHiddenPowerFormGate(profile?: BattleAiProfileId): boolean {
  return profile === 'advanced' || profile === 'boss'
}

export function canEnemyPokemonUseAiMove(
  pokemon: BattlePokemon,
  move: MoveConfig,
  options: AiMoveOptions = {},
): boolean {
  if (
    !options.manualAssignment &&
    !(move.id === 'hidden-power' && ignoresHiddenPowerFormGate(options.profile))
  ) {
    if (
      !move.formId?.includes(pokemon.formId) ||
      move.excludedFormIds?.some(
        (formId) => String(formId) === String(pokemon.formId),
      )
    ) {
      return false
    }
  }
  return canUseAiMoveWithEligibleForm(pokemon, move, options)
}

function canUseAiMoveWithEligibleForm(
  pokemon: BattlePokemon,
  move: MoveConfig,
  options: AiMoveOptions = {},
): boolean {
  if (options.isWildBattle && move.trainerOnly) return false
  if (
    options.doubleBattle &&
    (move.charged || move.recharge || move.continuous)
  )
    return false
  if (move.doublesOnly && !options.doubleBattle) return false
  if (move.doublesOnly && options.manualAssignment) return true
  if ((move.manualOnly || move.doublesOnly) && !options.manualAssignment)
    return false

  const defaultTarget = move.target
  const statusTarget = move.status?.target ?? defaultTarget
  const debuffTargetsSelf = Boolean(
    move.debuffs?.some((debuff) => (debuff.target ?? 'enemy') === 'self'),
  )
  const debuffTargetsEnemy = Boolean(
    move.debuffs?.some((debuff) => (debuff.target ?? 'enemy') === 'enemy'),
  )
  const additionalStatusTargetsSelf = Boolean(
    move.additionalStatuses?.some(
      (status) => (status.target ?? defaultTarget) === 'self',
    ),
  )
  const additionalStatusTargetsEnemy = Boolean(
    move.additionalStatuses?.some(
      (status) => (status.target ?? defaultTarget) === 'enemy',
    ),
  )
  const hasEnemyEffect =
    (defaultTarget === 'enemy' ||
      statusTarget === 'enemy' ||
      additionalStatusTargetsEnemy ||
      debuffTargetsEnemy ||
      Boolean(move.secondaryStatuses?.length) ||
      Boolean(move.interruptEnemyMove) ||
      Boolean(move.calledMove) ||
      Boolean(move.damageRule) ||
      Boolean(move.itemUseEffect) ||
      Boolean(move.heldItemEffect) ||
      Boolean(move.nextDamageModifier) ||
      Boolean(move.statStageEffect) ||
      Boolean(move.statusCure) ||
      Boolean(move.partyRevive) ||
      Boolean(move.switchEffect) ||
      Boolean(move.disableStance)) &&
    (move.damage > 0 ||
      Boolean(move.calledMove) ||
      Boolean(move.damageRule) ||
      Boolean(move.itemUseEffect) ||
      Boolean(move.heldItemEffect) ||
      Boolean(move.nextDamageModifier) ||
      Boolean(move.statStageEffect) ||
      Boolean(move.statusCure) ||
      Boolean(move.partyRevive) ||
      Boolean(move.switchEffect) ||
      debuffTargetsEnemy ||
      (Boolean(move.status) && statusTarget === 'enemy') ||
      Boolean(move.disableStance) ||
      Boolean(move.interruptEnemyMove) ||
      Boolean(move.secondaryStatuses?.length) ||
      additionalStatusTargetsEnemy)
  const hasSelfEffect =
    (defaultTarget === 'self' ||
      statusTarget === 'self' ||
      additionalStatusTargetsSelf ||
      debuffTargetsSelf ||
      Boolean(move.secondaryStatuses?.length) ||
      Boolean(move.selfDamage)) &&
    (Boolean(move.buffs?.length) ||
      move.heal ||
      Boolean(move.status) ||
      additionalStatusTargetsSelf ||
      debuffTargetsSelf ||
      Boolean(move.secondaryStatuses?.length) ||
      Boolean(move.nextDamageModifier) ||
      Boolean(move.nextAccuracyBypass) ||
      Boolean(move.selfDamage))

  if (!hasEnemyEffect && !hasSelfEffect) return false

  if (
    !options.manualAssignment &&
    move.level &&
    (pokemon.level || 1) < move.level
  ) {
    return false
  }

  return true
}

export function getEnemyAiMoveIds(
  enemyMon: BattlePokemon,
  params: {
    isWildBattle?: boolean
    doubleBattle?: boolean
    profile?: BattleAiProfileId
  } = {},
): string[] {
  const seen = new Set<string>()
  const moveIds: string[] = []
  const manualMoveIds = enemyMon.aiMoves ?? []

  for (const moveId of manualMoveIds) {
    if (seen.has(moveId)) continue
    const move = getMove(moveId)
    if (!move) continue
    if (getMoveLockMessage(enemyMon, move.id)) continue
    if (
      !canEnemyPokemonUseAiMove(enemyMon, move, {
        manualAssignment: true,
        isWildBattle: params.isWildBattle,
        doubleBattle: params.doubleBattle,
        profile: params.profile,
      })
    ) {
      continue
    }
    seen.add(moveId)
    moveIds.push(moveId)
  }

  for (const move of getFormCandidates(enemyMon.formId, params.profile)) {
    const moveId = move.id
    if (seen.has(moveId)) continue
    if (
      !canUseAiMoveWithEligibleForm(enemyMon, move, {
        isWildBattle: params.isWildBattle,
        doubleBattle: params.doubleBattle,
        profile: params.profile,
      })
    ) {
      continue
    }
    seen.add(moveId)
    moveIds.push(moveId)
  }

  return moveIds
}

function scoreMoveForNeutralLoadout(params: {
  move: MoveConfig
  self: BattlePokemon
}): { score: number; stance: BattleStance; attackType: string } {
  const { move, self } = params
  const stance = move.stance === 'random' ? 'speed' : move.stance
  const attackType =
    move.forcedType && move.forcedType !== 'random'
      ? move.forcedType
      : self.types?.[0]?.toLowerCase() || 'normal'
  const accuracy = move.alwaysHits
    ? 1
    : Math.max(0, Math.min(1, move.accuracy / 100))
  const hasDamage =
    move.damage > 0 || Boolean(move.damageRule) || Boolean(move.delayedDamage)
  const hasEnemyEffect =
    move.target === 'enemy' ||
    Boolean(
      move.debuffs?.some((buff) => (buff.target ?? 'enemy') === 'enemy'),
    ) ||
    (Boolean(move.status) &&
      (move.status?.target ?? move.target) === 'enemy') ||
    Boolean(
      move.additionalStatuses?.some(
        (status) => (status.target ?? move.target) === 'enemy',
      ),
    ) ||
    Boolean(move.interruptEnemyMove) ||
    Boolean(move.disableStance) ||
    Boolean(move.statStageEffect) ||
    Boolean(move.secondaryStatuses?.length)
  const hasSelfEffect =
    Boolean(move.heal) ||
    Boolean(move.buffs?.some((buff) => (buff.target ?? 'self') === 'self')) ||
    (Boolean(move.status) && (move.status?.target ?? move.target) === 'self') ||
    Boolean(move.nextDamageModifier) ||
    Boolean(move.nextAccuracyBypass) ||
    Boolean(move.statusCure)

  let score = hasDamage ? Math.max(24, move.damage * 40) : 0
  if (move.damageRange)
    score += ((move.damageRange.min + move.damageRange.max) / 2) * 20
  if (move.multiHit)
    score += ((move.multiHit.minHits + move.multiHit.maxHits) / 2 - 1) * 12
  if (self.types?.some((type) => type.toLowerCase() === attackType)) score += 12
  if (hasEnemyEffect) score += 18
  if (hasSelfEffect) score += move.healFull ? 22 : 14
  if (move.absorb) score += 8
  if (move.charged) score /= Math.max(2, move.charged + 1)
  if (move.recharge) score /= Math.max(2, move.recharge + 1)
  if (move.selfDamage) {
    const hitChance = move.alwaysHits
      ? 1
      : Math.max(0, Math.min(1, move.accuracy / 100))
    const triggerChance =
      move.selfDamage.trigger === 'on-miss'
        ? 1 - hitChance
        : move.selfDamage.trigger === 'on-use'
          ? 1
          : hitChance
    score -= 18 * triggerChance
  }

  return { score: score * accuracy, stance, attackType }
}

type ScoredCandidate = {
  move: MoveConfig
  score: number
  stance: BattleStance
  attackType: string
  role: 'heal' | 'status' | 'setup' | 'field' | 'damage'
}

function scoreCandidate(
  move: MoveConfig,
  self: BattlePokemon,
): ScoredCandidate {
  return {
    move,
    ...scoreMoveForNeutralLoadout({ move, self }),
    role: move.heal
      ? 'heal'
      : move.status || move.additionalStatuses?.length
        ? 'status'
        : move.buffs?.length || move.debuffs?.length
          ? 'setup'
          : move.secondaryStatuses?.length
            ? 'field'
            : 'damage',
  }
}

// Neutral scores do not change between picks. Only diversity and the optional
// profile gate change, so evaluate scores once but run the gate in the original
// candidate order on each selection pass. This preserves every random draw.
function selectDiverseLoadout(params: {
  self: BattlePokemon
  candidates: string[]
  selected?: string[]
  maxMoves: number
  shouldConsider?: (move: MoveConfig, selected: string[]) => boolean
  bonus?: (move: MoveConfig) => number
}): string[] {
  const selected = params.selected ?? []
  if (selected.length >= params.maxMoves) return selected
  const selectedIds = new Set(selected)
  const stances = new Set<BattleStance>()
  const types = new Set<string>()
  const roles = new Set<string>()
  const scored = params.candidates.flatMap((id) => {
    if (selectedIds.has(id)) return []
    const move = getMove(id)
    return move ? [scoreCandidate(move, params.self)] : []
  })
  while (selected.length < params.maxMoves) {
    let best: ScoredCandidate | undefined
    let bestScore = 0
    for (const candidate of scored) {
      if (selectedIds.has(candidate.move.id)) continue
      if (
        params.shouldConsider &&
        !params.shouldConsider(candidate.move, selected)
      )
        continue
      let score = candidate.score
      if (stances.has(candidate.stance)) score -= 8
      if (types.has(candidate.attackType)) score -= 8
      if (roles.has(candidate.role)) score -= 10
      score += params.bonus?.(candidate.move) ?? 0
      // Preserve the old strict comparison, including authored tie order.
      if (!best || score > bestScore) {
        best = candidate
        bestScore = score
      }
    }
    if (!best || !Number.isFinite(bestScore) || bestScore <= 0) break
    selected.push(best.move.id)
    selectedIds.add(best.move.id)
    stances.add(best.stance)
    types.add(best.attackType)
    roles.add(best.role)
  }
  return selected
}

export function selectBattleMoveLoadoutFromCandidates(params: {
  self: BattlePokemon
  moveIds: string[]
  profile?: BattleAiProfileId
  maxMoves?: number
  weather?: WeatherType
}): string[] {
  const { self, moveIds, maxMoves = 4 } = params
  if (!moveIds.length || maxMoves <= 0) return []
  return selectDiverseLoadout({
    self,
    candidates: Array.from(new Set(moveIds)),
    maxMoves,
  })
}

function isUncuratedOpponentStatusMove(move: MoveConfig): boolean {
  if (move.damage > 0 || move.damageRule || move.delayedDamage) return false

  const defaultTarget = move.target
  const statusTargetsOpponent =
    move.status && (move.status.target ?? defaultTarget) === 'enemy'
  const additionalStatusTargetsOpponent = move.additionalStatuses?.some(
    (status) => (status.target ?? defaultTarget) === 'enemy',
  )
  const debuffTargetsOpponent = move.debuffs?.some(
    (debuff) => (debuff.target ?? 'enemy') === 'enemy',
  )
  const statStageEffectTargetsOpponent = Boolean(
    move.statStageEffect &&
      (move.target === 'enemy' ||
        ('target' in move.statStageEffect &&
          move.statStageEffect.target === 'enemy')),
  )

  return Boolean(
    statusTargetsOpponent ||
      additionalStatusTargetsOpponent ||
      debuffTargetsOpponent ||
      statStageEffectTargetsOpponent,
  )
}

function generatedOpponentStatusMoveChance(
  profile: BattleAiProfileId | undefined,
  isWildBattle: boolean | undefined,
): number {
  if (isWildBattle || profile === 'wild') return 10

  switch (profile ?? 'trainer') {
    case 'trainer':
      return 20
    case 'advanced':
      return 45
    case 'boss':
      return 70
    default:
      return 0
  }
}

export function selectEnemyAiMoveLoadout(params: {
  enemyMon: BattlePokemon
  profile?: BattleAiProfileId
  isWildBattle?: boolean
  doubleBattle?: boolean
  maxMoves?: number
  random?: () => number
  weather?: WeatherType
}): string[] {
  const { enemyMon, isWildBattle, maxMoves = 4 } = params
  const random = params.random ?? Math.random
  const candidates = getEnemyAiMoveIds(enemyMon, {
    isWildBattle,
    doubleBattle: params.doubleBattle,
    profile: params.profile,
  })
  if (!candidates.length || maxMoves <= 0) return []

  const authored = new Set(enemyMon.aiMoves)
  const selected = candidates
    .filter((moveId) => authored.has(moveId))
    .slice(0, maxMoves)
  return selectDiverseLoadout({
    self: enemyMon,
    candidates,
    selected,
    maxMoves,
    shouldConsider(move, chosen) {
      if (
        move.aiUse ||
        authored.has(move.id) ||
        !isUncuratedOpponentStatusMove(move)
      )
        return true
      const alreadyHasGeneratedStatusMove = chosen.some((moveId) => {
        const selectedMove = getMove(moveId)
        return selectedMove && isUncuratedOpponentStatusMove(selectedMove)
      })
      return (
        !alreadyHasGeneratedStatusMove &&
        !(
          random() * 100 >=
          generatedOpponentStatusMoveChance(params.profile, isWildBattle)
        )
      )
    },
    bonus: (move) => (authored.has(move.id) ? 12 : 0),
  })
}
