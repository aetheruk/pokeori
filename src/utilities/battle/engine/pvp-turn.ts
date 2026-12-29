import { DYNAMAX_UNLOCK_TURNS } from '@/data/powers'
import { getMove, resolveMoveDamageMultiplier } from '@/data/moves'
import type { WeatherType } from '@/data/weather'
import {
  calculateDamage,
  clampStatStage,
  DEFAULT_STAT_STAGES,
  resolveStance,
  resolveMoveContest,
  formatTypeEffectivenessMessage,
} from '@/utilities/battle/battle-logic'
import {
  recalculateBattlePokemonStats,
  resetBattleStatStages,
} from '@/utilities/battle/stats-calc'
import { shouldFailMoveFromStance } from '@/utilities/battle/move-contest'
import {
  applyStatus,
  attemptHeldAttackStatus,
  resolveBeforeMoveStatus,
  applyMoveAbsorbHealing,
  applyMoveSelfDamage,
  shouldApplyMoveSelfDamage,
} from '@/utilities/battle/status-effects-logic'
import type {
  BattlePokemon,
  BattleStance,
  BattleState,
  PowersState,
} from '@/utilities/battle/types'
import {
  applyStanceDisable,
  tickDisabledStance,
} from '@/utilities/battle/stance-disable'
import {
  applyHeldAttackBreak,
  applyHeldBerryAfterDamage,
  applyHeldDamageBlock,
  applyHeldItemDurabilityOnHit,
  applyHeldItemChargeOnHit,
  healHeldItemFromDamage,
} from '@/utilities/battle/held-items'
import {
  applyPokemonResearchEndure,
  canApplyPokemonResearchEndure,
} from '@/utilities/battle/research-survival'
import {
  advanceBattleTypeChangeDuration,
  advanceTeraDuration,
  getEffectiveBattleTypes,
  resetBattleTypeChange,
} from '@/utilities/battle/tera'
import { clearDynamaxState } from '@/utilities/battle/dynamax'
import {
  applyBattleRarityEntryEffects,
  processBattleRarityAttackAttempt,
} from '@/utilities/battle/rarity-effects'
import { BASE_BATTLE_POWER } from '@/utilities/battle/constants'
import { formatBattleStatName } from '@/utilities/battle/stat-labels'
import { clearZMoveCharge, consumeZMoveCharge, getStanceAttackName, getStanceBasePower } from '@/utilities/battle/z-move'
import { getStanceWinCharges, POWER_STANCE_WIN_COST, spendPowerCharge } from '@/utilities/battle/power-charges'
import {
  getSecondaryStatusSwitchPreventionMessage,
  processBeforeMoveSecondaryStatuses,
} from '@/utilities/battle/secondary-statuses'
import type { MoveConfig } from '@/data/moves'
import {
  applySecondaryStatusDamageModifiers,
  applySecondaryStatusesFromMove,
  clearPokemonSecondaryStatuses,
  clearSourceLinkedTrapSecondaryStatuses,
  getSecondaryStatusStatusPreventionMessage,
  getSecondaryStatusTypeImmunityBypassAttackTypes,
  isPreDamageDefensiveSecondaryStatus,
  processSecondaryStatusFaintEffects,
  processSecondaryStatusesForSwitch,
} from '@/utilities/battle/secondary-statuses'
import { resolveHiddenPower } from '@/utilities/battle/hidden-power'
import { consumePokemonMoveUse } from '@/utilities/battle/move-uses'
import {
  applyMoveRuntimeEffects,
  getEffectiveStanceAccuracy,
  doesBattleMoveHit,
  applyNextDamageModifier,
  checkMoveBattleCondition,
  getEffectiveMoveAccuracy,
  getConditionalDamageMultiplier,
  getMoveHealAmount,
  queueDelayedMoveDamage,
  recordBattleDamage,
  recordFailedMoveUse,
  recordStatLoweredThisTurn,
  recordSwitchingOutThisTurn,
  resolveDamageRuleDamage,
  resolveDynamicMoveType,
} from '@/utilities/battle/move-effects'
import {
  applyBattleAbilityAfterKoStatStages,
  applyBattleAbilityBeforeAttackTypeChange,
  applyBattleAbilityStatStageDropTriggers,
  applyBattleAbilityDamageModifiers,
  applyBattleAbilityOnDamagedStatStages,
  applyBattleAbilityOpponentStatStageBoostCopy,
  applyBattleAbilityStatStageDropReflection,
  applyBattleAbilityStatusReflection,
  blocksBattleMentalEffectByAbility,
  blocksBattleStatStageDropByAbility,
  getBattleAbilityAfterKoFormChange,
  getBattleAbilityBeforeAttackFormChange,
  getBattleAbilityExtraHitDamageMultiplier,
  getBattleAbilityHpThresholdFormChange,
  getBattleAbilityAddedEffectMoveDamageMultiplier,
  getBattleAbilityMoveBlockMessage,
  getBattleAbilitySecondaryEffectChance,
  getBattleAbilityRecoilMoveDamageMultiplier,
  getBattleAbilitySwitchPreventionMessage,
  getBattleSecondaryEffectBlockMessage,
  getBattleMentalEffectBlockMessage,
  getBattleRecoilDamageBlockMessage,
  getBattleStatStageDropBlockMessage,
  processBattleAbilityTerrainSet,
  processBattleAbilityWeatherSet,
  processBattleAbilityEntryCopiesForState,
  processBattleAbilityWeatherTypeChangesForState,
  processBattleAbilitySuppressionForState,
  resolveBattleAbilityBeforeMove,
  suppressesBattleMoveAddedEffectsByAbility,
  suppressesBattleCounterPreventionByAbility,
  usesBattleAbilityMaxMultiHitDamage,
} from '@/utilities/battle/abilities'
import { applyBattleFormChange } from '@/utilities/battle/stats-calc'
import {
  processBattleAbilityLowHpSelfSwitch,
  processBattleAbilitySwitchOut,
} from '@/utilities/battle/switching'
import { getTerrainMoveBlockMessage } from '@/utilities/battle/terrain-effects'
import { applyRepeatedHitDamage } from '@/utilities/battle/multi-hit'
import { recordPokemonSuperEffectiveHit } from '@/utilities/battle/pokemon-metrics'

type MoveSecondaryStatus = NonNullable<MoveConfig['secondaryStatuses']>[number]

function splitSecondaryStatusesForDamageTiming(move?: MoveConfig): {
  preDamage: MoveSecondaryStatus[]
  postDamage: MoveSecondaryStatus[]
} {
  const statuses = move?.secondaryStatuses || []
  return {
    preDamage: statuses.filter(isPreDamageDefensiveSecondaryStatus),
    postDamage: statuses.filter(
      (status) => !isPreDamageDefensiveSecondaryStatus(status),
    ),
  }
}

function applyMoveRandomStatuses(params: {
  move: Pick<MoveConfig, 'randomStatuses'>
  attacker: BattlePokemon
  defender: BattlePokemon
  random: () => number
  weather?: WeatherType
  state?: BattleState
  terrain?: BattleState['terrain']
  chanceMultiplier?: number
}): string[] {
  const { move, attacker, defender, random } = params
  const randomStatuses = move.randomStatuses
  if (!randomStatuses?.options.length) return []

  const chance = randomStatuses.chance * (params.chanceMultiplier ?? 1)
  if (random() * 100 >= Math.max(0, Math.min(100, chance))) return []

  const totalChance = randomStatuses.options.reduce(
    (sum, option) => sum + (option.chance ?? 1),
    0,
  )
  if (totalChance <= 0) return []

  let threshold = random() * totalChance
  const chosen = randomStatuses.options.find((option) => {
    threshold -= option.chance ?? 1
    return threshold <= 0
  })
  if (!chosen) return []

  const chosenTarget =
    chosen.target === 'random'
      ? random() < 0.5
        ? 'self'
        : 'enemy'
      : (chosen.target ?? 'enemy')

  const target = chosenTarget === 'self' ? attacker : defender
  const result = applyStatus(target, chosen.id, params.weather, {
    terrain: params.terrain?.terrain,
    sourcePokemon: attacker,
  })
  if (!result.applied) return []
  return [
    result.message,
    ...applyBattleAbilityStatusReflection({
      pokemon: target,
      source: attacker,
      statusId: chosen.id,
      weather: params.weather,
      state: params.state,
    }),
  ]
}

export type BattleTurnResult = 'win' | 'loss' | 'tie'

export interface PvpQueuedMovePowerFlags {
  zMove?: boolean
  zMoveCharge?: boolean
}

export interface PvpQueuedMoveForPowerUse {
  stance?: BattleStance
  attackType?: string
  specialMoveId?: string
  calledByMetronome?: boolean
  powers?: PvpQueuedMovePowerFlags
}

/**
 * Resolve the type for a queued action from the authored move first.
 *
 * Basic attacks carry their selected type in the queue. Authored moves must
 * instead use their own type (including dynamic types); otherwise a queued
 * Pokémon type can make a move such as Heat Wave render and calculate as
 * Normal.
 */
export function resolvePvpMoveAttackType(params: {
  move: PvpQueuedMoveForPowerUse
  attacker: BattlePokemon
  defender?: BattlePokemon
  weather?: WeatherType
  specialMove?: MoveConfig
}): string | undefined {
  const specialMove =
    params.specialMove ??
    (params.move.specialMoveId ? getMove(params.move.specialMoveId) : undefined)

  if (!specialMove) return params.move.attackType
  if (specialMove.id === 'hidden-power') {
    return resolveHiddenPower(params.attacker).attackType
  }

  return resolveDynamicMoveType({
    move: specialMove,
    attacker: params.attacker,
    defender: params.defender,
    weather: params.weather,
    fallbackType:
      specialMove.forcedType && specialMove.forcedType !== 'random'
        ? specialMove.forcedType
        : 'normal',
  })
}

export interface PvpSwapResolution {
  swapped: boolean
  name: string
  messages: string[]
}

export interface PvpCombatResolution {
  didAttack: boolean
  dmg: number
  result: BattleTurnResult
  /** Stance contest result when the action reached the combat resolver. */
  stanceResult?: BattleTurnResult
  message: string
  usedType?: string
  preventsOpponentDamage?: boolean
  reflectedDamage?: number
}

export interface PvpActionEligibility {
  canMove: boolean
  message: string
  beforeMoveStatus: ReturnType<typeof resolveBeforeMoveStatus>
  beforeMoveAbility: ReturnType<typeof resolveBattleAbilityBeforeMove>
  beforeMoveSecondaryStatus: ReturnType<
    typeof processBeforeMoveSecondaryStatuses
  >
}

export function preparePvpCombatAction(params: {
  state?: BattleState
  attacker: BattlePokemon
  attackerSide: 'player' | 'enemy'
  move: PvpQueuedMoveForPowerUse
  currentTurn?: number
  random?: () => number
}): PvpActionEligibility {
  const specialMove = params.move.specialMoveId
    ? getMove(params.move.specialMoveId)
    : undefined
  const beforeMoveStatus = resolveBeforeMoveStatus(params.attacker, specialMove)
  const beforeMoveAbility = beforeMoveStatus.canMove
    ? resolveBattleAbilityBeforeMove(params.attacker, params.currentTurn)
    : { canMove: true, message: '' }
  const resolvedMoveType = resolvePvpMoveAttackType({
    move: params.move,
    attacker: params.attacker,
    specialMove,
  })
  const beforeMoveSecondaryStatus =
    beforeMoveStatus.canMove && beforeMoveAbility.canMove
      ? processBeforeMoveSecondaryStatuses({
          state: params.state,
          pokemon: params.attacker,
          side: params.attackerSide,
          move: specialMove,
          attackType: resolvedMoveType,
          random: params.random,
        })
      : { canMove: true, message: '' }
  const blocked = !beforeMoveStatus.canMove
    ? beforeMoveStatus
    : !beforeMoveAbility.canMove
      ? beforeMoveAbility
      : beforeMoveSecondaryStatus
  return {
    canMove: blocked.canMove,
    message: blocked.message,
    beforeMoveStatus,
    beforeMoveAbility,
    beforeMoveSecondaryStatus,
  }
}

export function invertBattleResult(result: BattleTurnResult): BattleTurnResult {
  if (result === 'win') return 'loss'
  if (result === 'loss') return 'win'
  return 'tie'
}

export function consumeQueuedMovePowerUses(
  move: PvpQueuedMoveForPowerUse,
  powerState: PowersState,
  pokemon?: BattlePokemon,
): { specialMoveConsumed: boolean; zMoveConsumed: boolean } {
  let specialMoveConsumed = false
  const zMoveConsumed = false

  if (move.specialMoveId) {
    specialMoveConsumed = pokemon
      ? consumePokemonMoveUse(pokemon, powerState)
      : powerState.moveUsesRemaining > 0
    if (!pokemon && specialMoveConsumed) {
      powerState.moveUsesRemaining -= 1
    }
  }

  return { specialMoveConsumed, zMoveConsumed }
}

export function applyDimensionalChargeForResult(
  powerState: PowersState,
  result: BattleTurnResult,
): void {
  if (result === 'win') powerState.dimensionalShift.charges.wins += 1
  else if (result === 'loss') powerState.dimensionalShift.charges.losses += 1
  else powerState.dimensionalShift.charges.draws += 1
}

export function advancePvpPowerStateForTurn(
  mon: BattlePokemon,
  powerState: PowersState,
  currentTurn?: number,
): void {
  powerState.turnsPlayedThisBattle = (powerState.turnsPlayedThisBattle ?? 0) + 1

  if (
    powerState.turnsPlayedThisBattle >= DYNAMAX_UNLOCK_TURNS &&
    !powerState.dynamaxAvailable
  ) {
    powerState.dynamaxAvailable = true
  }

  if (mon.isDynamaxed && typeof mon.dynamaxTurnsRemaining === 'number') {
    mon.dynamaxTurnsRemaining -= 1
    powerState.dynamaxTurnsRemaining = Math.max(0, mon.dynamaxTurnsRemaining)

    if (mon.dynamaxTurnsRemaining <= 0) {
      powerState.dynamaxActive = false
      powerState.dynamaxTurnsRemaining = 0
      clearDynamaxState(mon)
    }
  }

  advanceTeraDuration(mon, currentTurn)
  advanceBattleTypeChangeDuration(mon)
  tickDisabledStance(mon, currentTurn)
}

export function resolvePvpSwap(params: {
  state: BattleState
  team: BattlePokemon[]
  move: Pick<PvpQueuedMoveForPowerUse, 'attackType'>
  side: 'player' | 'enemy'
  playerPowers: PowersState
  enemyPowers: PowersState
}): PvpSwapResolution {
  const { state, team, move, side, playerPowers, enemyPowers } = params

  if (
    !move.attackType?.startsWith('swap:') &&
    !move.attackType?.startsWith('victory-swap:')
  ) {
    return { swapped: false, name: '', messages: [] }
  }

  const newIndex = Number.parseInt(move.attackType.split(':')[1], 10)
  if (Number.isNaN(newIndex) || !team[newIndex])
    return { swapped: false, name: '', messages: [] }
  const victoryPowers = side === 'player' ? playerPowers : enemyPowers
  if (move.attackType.startsWith('victory-swap:') && (victoryPowers.victoryUsesRemaining <= 0 || getStanceWinCharges(victoryPowers) < POWER_STANCE_WIN_COST))
    return { swapped: false, name: '', messages: [] }

  const oldIndex =
    side === 'player' ? state.activePlayerIndex : state.activeEnemyIndex
  const oldMon = team[oldIndex]
  if (
    move.attackType.startsWith('swap:') &&
    oldMon &&
    getSecondaryStatusSwitchPreventionMessage({ state, pokemon: oldMon, side })
  ) {
    return {
      swapped: false,
      name: '',
      messages: [
        getSecondaryStatusSwitchPreventionMessage({
          state,
          pokemon: oldMon,
          side,
        })!,
      ],
    }
  }
  const opposingTeam = side === 'player' ? state.enemyTeam : state.playerTeam
  const opposingIndex =
    side === 'player' ? state.activeEnemyIndex : state.activePlayerIndex
  const opposingMon = opposingTeam[opposingIndex]
  const abilitySwitchPreventionMessage =
    move.attackType.startsWith('swap:') &&
    oldMon &&
    opposingMon &&
    getBattleAbilitySwitchPreventionMessage({
      trapper: opposingMon,
      switchingPokemon: oldMon,
    })
  if (abilitySwitchPreventionMessage) {
    return {
      swapped: false,
      name: '',
      messages: [abilitySwitchPreventionMessage],
    }
  }
  if (oldMon?.status?.id === 'vanished') {
    oldMon.status = undefined
  }
  if (oldMon) {
    recordSwitchingOutThisTurn({ state, side, pokemon: oldMon })
  }

  const chaosActive =
    playerPowers.dimensionalShift.activeEffect?.type === 'chaos' ||
    enemyPowers.dimensionalShift.activeEffect?.type === 'chaos'

  if (chaosActive) {
    playerPowers.dimensionalShift.activeEffect = undefined
    enemyPowers.dimensionalShift.activeEffect = undefined

    const oldIndex =
      side === 'player' ? state.activePlayerIndex : state.activeEnemyIndex
    const oldMon = team[oldIndex]
    if (oldMon) oldMon.stats = recalculateBattlePokemonStats(oldMon)

    const otherTeam = side === 'player' ? state.enemyTeam : state.playerTeam
    const chaosOpposingMon = otherTeam[opposingIndex]
    if (chaosOpposingMon)
      chaosOpposingMon.stats =
        recalculateBattlePokemonStats(chaosOpposingMon)
  }

  clearSourceLinkedTrapSecondaryStatuses({
    state,
    sourceSide: side,
    sourcePokemon: team[oldIndex],
  })
  clearPokemonSecondaryStatuses(team[oldIndex])
  clearZMoveCharge(team[oldIndex])
  resetBattleTypeChange(team[oldIndex])
  const abilitySwitchOutMessages = processBattleAbilitySwitchOut(team[oldIndex])
  if (side === 'player') state.activePlayerIndex = newIndex
  else state.activeEnemyIndex = newIndex
  team[newIndex].activeTurnStarted = state.turn + 1

  if (move.attackType.startsWith('victory-swap:')) {
    spendPowerCharge(victoryPowers)
    victoryPowers.victoryUsesRemaining -= 1
    team[newIndex].status = { id: 'victory', counter: 0 }
  }
  const suppressionMessages = processBattleAbilitySuppressionForState(state)
  const messages = [
    ...abilitySwitchOutMessages,
    ...processSecondaryStatusesForSwitch(state, side),
    ...suppressionMessages,
    ...processBattleAbilityWeatherSet({
      state,
      pokemon: team[newIndex],
      ownerName: side === 'player' ? state.playerName : state.enemyName,
    }),
    ...processBattleAbilityTerrainSet({
      state,
      pokemon: team[newIndex],
      ownerName: side === 'player' ? state.playerName : state.enemyName,
    }),
  ]

  return { swapped: true, name: team[newIndex].name, messages }
}

export function resolvePvpCombat(params: {
  state?: BattleState
  attacker: BattlePokemon
  defender: BattlePokemon
  move: PvpQueuedMoveForPowerUse
  attackerName: string
  attackerSide: 'player' | 'enemy'
  playerMove: PvpQueuedMoveForPowerUse
  enemyMove: PvpQueuedMoveForPowerUse
  skipped?: boolean
  currentTurn?: number
  random?: () => number
  /** Include the resolved target in the action text for multi-lane battles. */
  targetName?: string
  weather?: WeatherType
  eligibility?: PvpActionEligibility
  primaryHealingApplied?: number
  onDirectDamageDealt?: (damage: number) => void
  doublesDamageModifier?: (damage:number,attackType:string,stance:BattleStance)=>number
  doublesAccuracyMultiplier?: number
}): PvpCombatResolution {
  const {
    state,
    attacker,
    defender,
    move,
    attackerName,
    attackerSide,
    playerMove,
    enemyMove,
    skipped,
    currentTurn,
    random,
    weather,
    eligibility,
    primaryHealingApplied,
  } = params
  const chanceRandom = random ?? Math.random

  if (skipped) {
    return { didAttack: false, dmg: 0, result: 'tie', message: '' }
  }

  const specialMove = move.specialMoveId
    ? getMove(move.specialMoveId)
    : undefined
  const hiddenPower =
    specialMove?.id === 'hidden-power'
      ? resolveHiddenPower(attacker)
      : undefined
  const resolvedMoveType = resolvePvpMoveAttackType({
    move,
    attacker,
    defender,
    weather,
    specialMove,
  })
  const prepared =
    eligibility ??
    preparePvpCombatAction({
      state,
      attacker,
      attackerSide,
      move,
      currentTurn,
      random: chanceRandom,
    })
  const {
    beforeMoveStatus,
    beforeMoveAbility,
    beforeMoveSecondaryStatus,
  } = prepared
  const beforeMoveCheck = prepared
  if (!beforeMoveCheck.canMove) {
    return {
      didAttack: false,
      dmg: 0,
      result: 'tie',
      message: beforeMoveCheck.message,
    }
  }

  const moveStance = move.stance ?? 'speed'
  const playerStance = playerMove.stance ?? 'speed'
  const enemyStance = enemyMove.stance ?? 'speed'
  const contest = resolveMoveContest({
    move: specialMove,
    attacker,
    defender,
    attackType: resolvedMoveType,
    terrain: state?.terrain?.terrain,
    opposingStance:
      attackerSide === 'player' ? enemyMove.stance : playerMove.stance,
    random: chanceRandom,
  })
  const outcome = contest.configured
    ? {
        result: contest.result,
        damageMultiplier: contest.damageMultiplier ?? 1.0,
      }
    : attackerSide === 'player'
      ? resolveStance(playerStance, enemyStance)
      : resolveStance(enemyStance, playerStance)

  const moveFailedFromStance = shouldFailMoveFromStance({
    failOnStance: specialMove?.failOnStance,
    result: outcome.result,
  })
  const battleConditionFailed = specialMove
    ? checkMoveBattleCondition({
        move: specialMove,
        state,
        side: attackerSide,
        attacker,
        defender,
      })
    : undefined
  let moveFailed =
    Boolean(battleConditionFailed) || contest.failMove || moveFailedFromStance
  const baseAccuracy = specialMove
    ? getEffectiveMoveAccuracy({
        move: specialMove,
        state,
        attacker,
        defender,
        attackerSide,
        weather,
        consumeBerryAccuracy: state?.format !== 'double',
      })
    : getEffectiveStanceAccuracy({
        attacker,
        defender,
        state,
        attackerSide,
        weather,
        stance: moveStance,
      })
  const accuracy=Math.min(100,baseAccuracy*(params.doublesAccuracyMultiplier??1))
  const moveMissed = !doesBattleMoveHit(accuracy, chanceRandom)
  if (moveMissed) {
    moveFailed = true
  }
  const abilityMoveBlockMessage = !moveFailed
    ? getBattleAbilityMoveBlockMessage(defender, specialMove, attacker) ||
      getTerrainMoveBlockMessage({
        terrain: state?.terrain?.terrain,
        move: specialMove,
        defender,
      })
    : undefined
  if (abilityMoveBlockMessage) {
    moveFailed = true
  }
  if (moveFailed && specialMove && state) {
    recordFailedMoveUse({
      state,
      side: attackerSide,
      pokemon: attacker,
      move: specialMove,
    })
  }

  const isZMove = !specialMove && !!move.powers?.zMove && !!attacker.zMoveReady
  const multiplier = outcome.damageMultiplier
  const addedEffectMoveDamageMultiplier = specialMove
    ? getBattleAbilityAddedEffectMoveDamageMultiplier(attacker, specialMove)
    : 1
  const suppressesAddedEffects =
    specialMove &&
    suppressesBattleMoveAddedEffectsByAbility(attacker, specialMove)
  const secondaryEffectChanceMultiplier = specialMove
    ? getBattleAbilitySecondaryEffectChance(attacker, specialMove, 100) / 100
    : 1
  const resolvedMoveDamage =
    specialMove && !hiddenPower && !specialMove.delayedDamage
      ? resolveMoveDamageMultiplier(
          specialMove,
          getEffectiveBattleTypes(defender),
          chanceRandom,
          weather,
          {
            forceMaxDamageRange: usesBattleAbilityMaxMultiHitDamage(
              attacker,
              specialMove,
            ),
          },
        )
      : undefined
  const movePower = specialMove
    ? specialMove.damage === 0 && !specialMove.delayedDamage
      ? 0
      : Math.max(
          1,
          Math.round(
            BASE_BATTLE_POWER *
              (hiddenPower?.damageMultiplier ??
                specialMove.delayedDamage?.damage ??
                resolvedMoveDamage?.damageMultiplier ??
                specialMove.damage),
          ),
        )
    : getStanceBasePower(attacker, isZMove)
  const moveHitCount =
    specialMove && !hiddenPower && !specialMove.delayedDamage
      ? (resolvedMoveDamage?.hitCount ?? 1)
      : 1
  const typeEffectivenessOverride = specialMove?.ignoreTypeEffectiveness
    ? 1
    : undefined
  const defenderSide = attackerSide === 'player' ? 'enemy' : 'player'
  const recoilMoveDamageMultiplier = specialMove
    ? getBattleAbilityRecoilMoveDamageMultiplier(attacker, specialMove)
    : 1
  const entryMessages = state
    ? processBattleAbilityEntryCopiesForState(state)
    : []
  const weatherTypeMessages = state
    ? processBattleAbilityWeatherTypeChangesForState(state)
    : []
  const beforeAttack = getBattleAbilityBeforeAttackFormChange({
    pokemon: attacker,
    damage: moveFailed
      ? 0
      : multiplier *
        recoilMoveDamageMultiplier *
        addedEffectMoveDamageMultiplier *
        movePower,
  })
  const beforeAttackFormChanged = applyBattleFormChange(
    attacker,
    beforeAttack.formId,
  )
  const beforeAttackTypeMessages = applyBattleAbilityBeforeAttackTypeChange({
    pokemon: attacker,
    attackType: resolvedMoveType,
    damage: moveFailed
      ? 0
      : multiplier *
        recoilMoveDamageMultiplier *
        addedEffectMoveDamageMultiplier *
        movePower,
  })
  const damageResult =
    moveFailed ||
    (specialMove?.damage === 0 &&
      !specialMove?.damageRule &&
      !specialMove?.delayedDamage)
      ? {
          damage: 0,
          typeEffectiveness: 1,
          isSuperEffective: false,
          isNotVeryEffective: false,
          isImmune: false,
          usedType:
            resolvedMoveType ||
            attacker.types?.[0] ||
            'normal',
          isCrit: false,
          isRadiantBoost: false,
          weatherMultiplier: 1,
          weatherMessage: '',
          terrainMultiplier: 1,
        }
      : calculateDamage(
          attacker,
          defender,
          moveStance,
          multiplier *
            recoilMoveDamageMultiplier *
            addedEffectMoveDamageMultiplier,
          resolvedMoveType,
          movePower,
          typeEffectivenessOverride,
          specialMove?.critChance,
          weather,
          getSecondaryStatusTypeImmunityBypassAttackTypes({
            state,
            defender,
            defenderSide,
          }),
          {
            ignoreDefenderStatStages: specialMove?.ignoreDefenderStatStages,
            damageStatSource: specialMove?.damageStatSource,
            moveId: specialMove?.id,
            currentTurn,
            terrain: state?.terrain?.terrain,
          },
        )

  const damageRule =
    !moveFailed && specialMove?.damageRule
      ? resolveDamageRuleDamage({
          rule: specialMove.damageRule,
          attacker,
          defender,
          state,
          side: attackerSide,
          attackerTeam: state
            ? attackerSide === 'player'
              ? state.playerTeam
              : state.enemyTeam
            : undefined,
          applyAverage: true,
        })
      : {}
  if (damageRule.failed) {
    moveFailed = true
    if (specialMove && state) {
      recordFailedMoveUse({
        state,
        side: attackerSide,
        pokemon: attacker,
        move: specialMove,
      })
    }
  }
  const timedSecondaryStatuses =
    splitSecondaryStatusesForDamageTiming(specialMove)
  const preDamageSecondaryMessages =
    !moveFailed && timedSecondaryStatuses.preDamage.length
      ? applySecondaryStatusesFromMove({
          move: { secondaryStatuses: timedSecondaryStatuses.preDamage },
          state,
          attacker,
          defender,
          sourceSide: attackerSide,
          random: chanceRandom,
          chanceMultiplier: secondaryEffectChanceMultiplier,
        })
      : []
  const reductionResult = applySecondaryStatusDamageModifiers({
    state,
    attacker,
    defender,
    attackerSide,
    defenderSide,
    damage: damageRule.failed
      ? 0
      : (damageRule.damage ??
        Math.floor(
          damageResult.damage *
            (specialMove
              ? getConditionalDamageMultiplier({
                  move: specialMove,
                  attacker,
                  defender,
                  state,
                  side: attackerSide,
                  attackType: damageResult.usedType,
                  weather,
                })
              : 1),
        )),
    attackStance: moveStance,
    attackType: damageResult.usedType,
  })
  const nextDamage = applyNextDamageModifier(attacker, reductionResult.damage)
  if (
    params.doublesDamageModifier &&
    nextDamage.damage > 0 &&
    specialMove?.damageRule?.type !== 'ohko'
  ) {
    nextDamage.damage = Math.max(
      0,
      Math.floor(
        params.doublesDamageModifier(
          nextDamage.damage,
          damageResult.usedType,
          moveStance,
        ),
      ),
    )
  }
  const typeImmunityBypassAttackTypes =
    getSecondaryStatusTypeImmunityBypassAttackTypes({
      state,
      defender,
      defenderSide,
    })
  const delayedAbilityResult = specialMove?.delayedDamage
    ? applyBattleAbilityDamageModifiers({
        attacker,
        defender,
        damage: nextDamage.damage,
        attackStance: moveStance,
        attackType: damageResult.usedType,
        typeEffectiveness: damageResult.typeEffectiveness,
        typeImmunityBypassAttackTypes,
      })
    : undefined
  if (delayedAbilityResult) {
    applyBattleFormChange(defender, delayedAbilityResult.formChangeId)
  }
  const delayedDamageMessage =
    !moveFailed && specialMove?.delayedDamage
      ? queueDelayedMoveDamage({
          state,
          move: specialMove,
          sourceSide: attackerSide,
          targetSide: defenderSide,
          attacker,
          damage: delayedAbilityResult?.damage ?? nextDamage.damage,
          attackType: damageResult.usedType,
          isSuperEffective: damageResult.isSuperEffective,
        })
      : undefined
  const repeatedHitResult = delayedDamageMessage
    ? {
        damage: 0,
        messages: delayedAbilityResult?.messages ?? [],
        previousHp: defender.currentHp,
        firstHitDamage: 0,
        attemptedHits: 0,
        reflected: false,
        reflectedDamage: undefined,
        blockedByHeldItem: false,
      }
    : applyRepeatedHitDamage({
        state,
        attacker,
        attackerSide,
        defender,
        defenderSide,
        baseDamage: nextDamage.damage,
        hitCount: moveHitCount,
        attackStance: moveStance,
        attackType: damageResult.usedType,
        typeEffectiveness: damageResult.typeEffectiveness,
        typeImmunityBypassAttackTypes,
        criticalHit: damageResult.isCrit,
        random,
      })
  const defenderPreviousHp = repeatedHitResult.previousHp
  const reflected = repeatedHitResult.reflected === true
  let totalDamage = repeatedHitResult.damage
  const extraHitMessages: string[] = []
  const extraHitMultiplier = getBattleAbilityExtraHitDamageMultiplier(
    attacker,
    specialMove,
  )
  if (
    !delayedDamageMessage &&
    extraHitMultiplier > 0 &&
    repeatedHitResult.firstHitDamage > 0 &&
    attacker.currentHp > 0 && defender.currentHp > 0
  ) {
    const extraBaseDamage = Math.max(
      1,
      Math.floor(nextDamage.damage * extraHitMultiplier),
    )
    const extraAbilityResult = applyBattleAbilityDamageModifiers({
      attacker,
      defender,
      damage: extraBaseDamage,
      attackStance: moveStance,
      attackType: damageResult.usedType,
      typeEffectiveness: damageResult.typeEffectiveness,
      typeImmunityBypassAttackTypes:
        getSecondaryStatusTypeImmunityBypassAttackTypes({
          state,
          defender,
          defenderSide,
        }),
    })
    if (extraAbilityResult.messages.length) {
      extraHitMessages.push(...extraAbilityResult.messages)
    }
    applyBattleFormChange(defender, extraAbilityResult.formChangeId)
    const extraBlockResult = applyHeldDamageBlock(
      defender,
      extraAbilityResult.damage,
      random,
      { attackType: damageResult.usedType, typeEffectiveness: damageResult.typeEffectiveness },
    )
    if (extraBlockResult.message)
      extraHitMessages.push(extraBlockResult.message)
    const extraEndureResult = applyPokemonResearchEndure(
      defender,
      extraBlockResult.damage,
      random,
      canApplyPokemonResearchEndure(state, defenderSide),
    )
    const extraPreviousHp = defender.currentHp
    defender.currentHp = Math.max(
      0,
      defender.currentHp - extraEndureResult.damage,
    )
    if (extraEndureResult.damage > 0) {
      totalDamage += extraEndureResult.damage
      extraHitMessages.push(
        `${attacker.name}'s Parental Bond struck again! [icon:damage:${extraEndureResult.damage}]`,
      )
    }
    if (extraEndureResult.message)
      extraHitMessages.push(extraEndureResult.message)
    const durability = applyHeldItemDurabilityOnHit({
      pokemon: defender, defenderSide, damage: extraEndureResult.damage, state,
    })
    if (durability.message) extraHitMessages.push(durability.message)
    totalDamage += durability.disqualificationDamage
    extraHitMessages.push(...applyHeldBerryAfterDamage({
      defender, attacker, damage: extraEndureResult.damage, attackStance: moveStance,
      typeEffectiveness: damageResult.typeEffectiveness, berryConsumed: extraBlockResult.berryConsumed,
    }))
    extraHitMessages.push(
      ...applyBattleAbilityOnDamagedStatStages({
        defender,
        attacker,
        damage: extraEndureResult.damage,
        previousHp: extraPreviousHp,
        attackStance: moveStance,
        attackType: damageResult.usedType,
        criticalHit: damageResult.isCrit,
        weather: state?.weather?.weather,
        state,
        defenderSide,
        random,
      }),
    )
  }
  const defenderLowHpSwitch = state
    ? processBattleAbilityLowHpSelfSwitch({
        state,
        side: defenderSide,
        pokemon: defender,
        previousHp: defenderPreviousHp,
        damage: totalDamage,
        playerMode: 'auto',
      })
    : { switched: false, messages: [] }
  const defenderHpForm = getBattleAbilityHpThresholdFormChange(defender)
  const defenderHpFormChanged = applyBattleFormChange(
    defender,
    defenderHpForm.formId,
  )
  const attackerKoForm =
    defender.currentHp <= 0 && totalDamage > 0
      ? getBattleAbilityAfterKoFormChange(attacker)
      : { messages: [] }
  const attackerKoStatStages =
    defender.currentHp <= 0 && totalDamage > 0
      ? applyBattleAbilityAfterKoStatStages(attacker)
      : []
  const attackerKoFormChanged = applyBattleFormChange(
    attacker,
    attackerKoForm.formId,
  )
  recordBattleDamage({
    state,
    sourceSide: attackerSide,
    targetSide: defenderSide,
    sourcePokemon: attacker,
    targetPokemon: defender,
    move: specialMove,
    damage: totalDamage,
    attackType: damageResult.usedType,
  })
  const chargeResult = applyHeldItemChargeOnHit({
    state,
    pokemon: defender,
    attackType: damageResult.usedType,
    damage: totalDamage,
  })
  const faintBondMessages = processSecondaryStatusFaintEffects({
    state,
    faintedPokemon: defender,
    faintedSide: defenderSide,
    attackerPokemon: attacker,
    attackerSide,
    damage: totalDamage,
  })

  let effectMessage = ''
  if (preDamageSecondaryMessages.length) {
    effectMessage += ` ${preDamageSecondaryMessages.join(' ')}`
  }
  if (entryMessages.length || weatherTypeMessages.length) {
    effectMessage += ` ${[...entryMessages, ...weatherTypeMessages].join(' ')}`
  }
  if (beforeAttackFormChanged) {
    effectMessage += ` ${beforeAttack.messages.join(' ')}`
  }
  if (beforeAttackTypeMessages.length) {
    effectMessage += ` ${beforeAttackTypeMessages.join(' ')}`
  }
  if (defenderHpFormChanged) {
    effectMessage += ` ${defenderHpForm.messages.join(' ')}`
  }
  if (repeatedHitResult.messages.length) {
    effectMessage += reflected
      ? `\n${repeatedHitResult.messages.join('\n')}\n`
      : ` ${repeatedHitResult.messages.join(' ')}`
  }
  if (extraHitMessages.length) {
    effectMessage += ` ${extraHitMessages.join(' ')}`
  }
  if (defenderLowHpSwitch.messages.length) {
    effectMessage += ` ${defenderLowHpSwitch.messages.join(' ')}`
  }
  if (attackerKoFormChanged) {
    effectMessage += ` ${attackerKoForm.messages.join(' ')}`
  }
  if (attackerKoStatStages.length) {
    effectMessage += ` ${attackerKoStatStages.join(' ')}`
  }
  if (reductionResult.messages.length) {
    effectMessage += ` ${reductionResult.messages.join(' ')}`
  }
  if (nextDamage.message) {
    effectMessage += ` ${nextDamage.message}`
  }
  if (chargeResult.message) {
    effectMessage += ` ${chargeResult.message}`
  }
  if (delayedDamageMessage) {
    effectMessage += ` ${delayedDamageMessage}`
  }
  if (battleConditionFailed) {
    effectMessage += ` ${battleConditionFailed}`
  }
  if (abilityMoveBlockMessage) {
    effectMessage += ` ${abilityMoveBlockMessage}`
  }
  if (damageRule.failed) {
    effectMessage += ` ${damageRule.failed}`
  }
  if (faintBondMessages.length) {
    effectMessage += ` ${faintBondMessages.join(' ')}`
  }
  if (!moveFailed && specialMove?.absorb) {
    const absorbResult = applyMoveAbsorbHealing(
      attacker,
      totalDamage,
      specialMove.absorb,
    )
    if (absorbResult.applied) {
      effectMessage += ` ${absorbResult.message}`
    }
  }
  const dealt = Math.min(totalDamage, defenderPreviousHp)
  if (params.onDirectDamageDealt) {
    params.onDirectDamageDealt(dealt)
  } else {
    const bell = healHeldItemFromDamage(attacker, dealt)
    if (bell) effectMessage += ` ${bell.message}`
  }
  const heldStatusResult =
    !reflected && !repeatedHitResult.blockedByHeldItem && defender.currentHp > 0
      ? attemptHeldAttackStatus(
          attacker,
          defender,
          damageResult.usedType,
          random,
        )
      : { applied: false, message: '' }
  if (heldStatusResult.applied) {
    effectMessage += ` ${heldStatusResult.message}`
  }

  const attackBreakResult = applyHeldAttackBreak(
    attacker,
    damageResult.usedType,
    random,
  )
  if (attackBreakResult.applied) {
    effectMessage += ` ${attackBreakResult.message}`
  }

  if (beforeMoveStatus.message) {
    effectMessage += ` ${beforeMoveStatus.message}`
  }
  if (beforeMoveAbility.message) {
    effectMessage += ` ${beforeMoveAbility.message}`
  }

  if (!moveFailed && specialMove?.heal && !primaryHealingApplied) {
    const healAmount = getMoveHealAmount({
      move: specialMove,
      pokemon: attacker,
      target: defender,
      weather,
    })
    attacker.currentHp = Math.min(
      attacker.maxHp,
      attacker.currentHp + healAmount,
    )
    effectMessage += ` ${attacker.name} healed ${healAmount} HP!`
  } else if (!moveFailed && primaryHealingApplied) {
    effectMessage += ` ${attacker.name} healed ${primaryHealingApplied} HP! [icon:heal:${primaryHealingApplied}]`
  }

  if (!moveFailed && specialMove?.buffs) {
    for (const buff of specialMove.buffs) {
      const chance = buff.chance ?? 100
      if (chanceRandom() * 100 >= chance) {
        continue
      }

      const target = (buff.target ?? 'self') === 'self' ? attacker : defender
      if (reflected && target === defender) continue
      const targetSide =
        (buff.target ?? 'self') === 'self' ? attackerSide : defenderSide
      const opposingPokemon = target === attacker ? defender : attacker
      const opposingSide = target === attacker ? defenderSide : attackerSide
      if (buff.stages < 0) {
        const reflection = applyBattleAbilityStatStageDropReflection({
          pokemon: target,
          opponent: opposingPokemon,
          stat: buff.stat,
          stages: buff.stages,
          source: target === attacker ? 'self' : 'opponent',
          sourcePokemon: attacker,
        })
        if (reflection.reflected) {
          effectMessage += ` ${reflection.messages.join(' ')}`
          if (reflection.changed) {
            recordStatLoweredThisTurn({
              state,
              side: opposingSide,
              pokemon: opposingPokemon,
            })
          }
          continue
        }
      }
      if (
        buff.stages < 0 &&
        blocksBattleStatStageDropByAbility({
          pokemon: target,
          stat: buff.stat,
          source: target === attacker ? 'self' : 'opponent',
          sourcePokemon: attacker,
        })
      ) {
        effectMessage += ` ${getBattleStatStageDropBlockMessage(target)}`
        continue
      }
      if (!target.statStages) {
        target.statStages = { ...DEFAULT_STAT_STAGES }
      }
      const statKey = buff.stat
      target.statStages[statKey] = clampStatStage(
        target.statStages[statKey] + buff.stages,
        statKey,
      )
      if (buff.stages < 0) {
        recordStatLoweredThisTurn({ state, side: targetSide, pokemon: target })
        const triggerMessages = applyBattleAbilityStatStageDropTriggers({
          pokemon: target,
          source: target === attacker ? 'self' : 'opponent',
        })
        if (triggerMessages.length) {
          effectMessage += ` ${triggerMessages.join(' ')}`
        }
      }
      const direction = buff.stages >= 0 ? 'rose' : 'fell'
      effectMessage += ` ${target.name}'s ${formatBattleStatName(statKey)} ${direction}!`
      if (buff.stages > 0) {
        const copyMessages = applyBattleAbilityOpponentStatStageBoostCopy({
          pokemon: opposingPokemon,
          boostedPokemon: target,
          stat: statKey,
          stages: buff.stages,
        })
        if (copyMessages.length) {
          effectMessage += ` ${copyMessages.join(' ')}`
        }
      }
    }
  }

  const secondaryEffectBlockMessage =
    !moveFailed && specialMove
      ? getBattleSecondaryEffectBlockMessage({
          defender,
          move: specialMove,
          damageDealt: totalDamage,
        })
      : undefined
  if (secondaryEffectBlockMessage)
    effectMessage += ` ${secondaryEffectBlockMessage}`
  const skipTargetAddedEffects = Boolean(
    reflected || repeatedHitResult.blockedByHeldItem || secondaryEffectBlockMessage || suppressesAddedEffects,
  )

  if (!moveFailed && specialMove?.debuffs) {
    for (const debuff of specialMove.debuffs) {
      const chance = getBattleAbilitySecondaryEffectChance(
        attacker,
        specialMove,
        debuff.chance,
      )
      if (chanceRandom() * 100 >= chance) {
        continue
      }

      const target =
        (debuff.target ?? 'enemy') === 'enemy' ? defender : attacker
      if (skipTargetAddedEffects && target === defender) continue
      const targetSide =
        (debuff.target ?? 'enemy') === 'enemy' ? defenderSide : attackerSide
      const opposingPokemon = target === attacker ? defender : attacker
      const opposingSide = target === attacker ? defenderSide : attackerSide
      if (debuff.stages < 0) {
        const reflection = applyBattleAbilityStatStageDropReflection({
          pokemon: target,
          opponent: opposingPokemon,
          stat: debuff.stat,
          stages: debuff.stages,
          source: target === attacker ? 'self' : 'opponent',
          sourcePokemon: attacker,
        })
        if (reflection.reflected) {
          effectMessage += ` ${reflection.messages.join(' ')}`
          if (reflection.changed) {
            recordStatLoweredThisTurn({
              state,
              side: opposingSide,
              pokemon: opposingPokemon,
            })
          }
          continue
        }
      }
      if (
        debuff.stages < 0 &&
        blocksBattleStatStageDropByAbility({
          pokemon: target,
          stat: debuff.stat,
          source: target === attacker ? 'self' : 'opponent',
          sourcePokemon: attacker,
        })
      ) {
        effectMessage += ` ${getBattleStatStageDropBlockMessage(target)}`
        continue
      }
      if (!target.statStages) {
        target.statStages = { ...DEFAULT_STAT_STAGES }
      }
      const statKey = debuff.stat
      target.statStages[statKey] = clampStatStage(
        target.statStages[statKey] + debuff.stages,
        statKey,
      )
      if (debuff.stages < 0) {
        recordStatLoweredThisTurn({ state, side: targetSide, pokemon: target })
        const triggerMessages = applyBattleAbilityStatStageDropTriggers({
          pokemon: target,
          source: target === attacker ? 'self' : 'opponent',
        })
        if (triggerMessages.length) {
          effectMessage += ` ${triggerMessages.join(' ')}`
        }
      }
      const direction = debuff.stages >= 0 ? 'rose' : 'fell'
      effectMessage += ` ${target.name}'s ${formatBattleStatName(statKey)} ${direction}!`
      if (debuff.stages > 0) {
        const copyMessages = applyBattleAbilityOpponentStatStageBoostCopy({
          pokemon: opposingPokemon,
          boostedPokemon: target,
          stat: statKey,
          stages: debuff.stages,
        })
        if (copyMessages.length) {
          effectMessage += ` ${copyMessages.join(' ')}`
        }
      }
    }
  }

  if (!moveFailed && specialMove?.status) {
    if (
      chanceRandom() * 100 <
        getBattleAbilitySecondaryEffectChance(
          attacker,
          specialMove,
          specialMove.status.chance,
        )
    ) {
      const statusTarget =
        specialMove.status.target ?? specialMove.target ?? 'enemy'
      const statusTargetPokemon = statusTarget === 'self' ? attacker : defender
      if (!skipTargetAddedEffects || statusTargetPokemon !== defender) {
        const statusTargetSide =
          statusTarget === 'self' ? attackerSide : defenderSide
        const prevention = getSecondaryStatusStatusPreventionMessage({
          state,
          pokemon: statusTargetPokemon,
          side: statusTargetSide,
          statusId: specialMove.status.id,
        })
        const statusResult = prevention
          ? { applied: false, message: prevention }
          : applyStatus(statusTargetPokemon, specialMove.status.id, weather, {
              force: specialMove.status.forceStatus,
              terrain: state?.terrain?.terrain,
              sourcePokemon: attacker,
            })
        if (statusResult.message) {
          effectMessage += ` ${statusResult.message}`
        }
        if (statusResult.applied) {
          const reflectionMessages = applyBattleAbilityStatusReflection({
            pokemon: statusTargetPokemon,
            source: attacker,
            statusId: specialMove.status.id,
            weather,
            state,
          })
          if (reflectionMessages.length) {
            effectMessage += ` ${reflectionMessages.join(' ')}`
          }
        }
      }
    }
  }

  if (!moveFailed && specialMove?.additionalStatuses) {
    for (const status of specialMove.additionalStatuses) {
      if (
        chanceRandom() * 100 <
          getBattleAbilitySecondaryEffectChance(
            attacker,
            specialMove,
            status.chance,
          )
      ) {
        const statusTarget =
          status.target ?? (specialMove.target === 'self' ? 'self' : 'enemy')
        const statusTargetPokemon =
          statusTarget === 'self' ? attacker : defender
        if (skipTargetAddedEffects && statusTargetPokemon === defender) continue
        const statusTargetSide =
          statusTarget === 'self' ? attackerSide : defenderSide
        const prevention = getSecondaryStatusStatusPreventionMessage({
          state,
          pokemon: statusTargetPokemon,
          side: statusTargetSide,
          statusId: status.id,
        })
        const statusResult = prevention
          ? { applied: false, message: prevention }
          : applyStatus(statusTargetPokemon, status.id, weather, {
              terrain: state?.terrain?.terrain,
              sourcePokemon: attacker,
            })
        if (statusResult.message) {
          effectMessage += ` ${statusResult.message}`
        }
        if (statusResult.applied) {
          const reflectionMessages = applyBattleAbilityStatusReflection({
            pokemon: statusTargetPokemon,
            source: attacker,
            statusId: status.id,
            weather,
            state,
          })
          if (reflectionMessages.length) {
            effectMessage += ` ${reflectionMessages.join(' ')}`
          }
        }
      }
    }
  }

  if (!moveFailed && specialMove?.randomStatuses && !skipTargetAddedEffects) {
    const randomStatusMessages = applyMoveRandomStatuses({
      move: specialMove,
      attacker,
      defender: defender,
      random: chanceRandom,
      weather,
      state,
      terrain: state?.terrain,
      chanceMultiplier: secondaryEffectChanceMultiplier,
    })
    if (randomStatusMessages.length) {
      effectMessage += ` ${randomStatusMessages.join(' ')}`
    }
  }

  if (
    !moveFailed &&
    timedSecondaryStatuses.postDamage.length &&
    !skipTargetAddedEffects
  ) {
    const secondaryMessages = applySecondaryStatusesFromMove({
      move: { secondaryStatuses: timedSecondaryStatuses.postDamage },
      state,
      attacker,
      defender,
      sourceSide: attackerSide,
      random: chanceRandom,
      chanceMultiplier: secondaryEffectChanceMultiplier,
    })
    if (secondaryMessages.length) {
      effectMessage += ` ${secondaryMessages.join(' ')}`
    }
  }

  if (
    specialMove?.selfDamage &&
    (!moveFailed || moveMissed) &&
    shouldApplyMoveSelfDamage(
      specialMove.selfDamage,
      moveMissed ? 'miss' : 'hit',
    )
  ) {
    const recoilBlockMessage = getBattleRecoilDamageBlockMessage(
      attacker,
      specialMove,
    )
    if (recoilBlockMessage) {
      effectMessage += ` ${recoilBlockMessage}`
    } else {
      const selfDamageResult = applyMoveSelfDamage(
        attacker,
        specialMove.selfDamage,
        chanceRandom,
      )
      if (selfDamageResult.applied) {
        effectMessage += ` ${selfDamageResult.message}`
      }
    }
  }

  if (!moveFailed && specialMove?.disableStance) {
    if (!skipTargetAddedEffects) {
      effectMessage += blocksBattleMentalEffectByAbility(defender, 'disable')
        ? ` ${getBattleMentalEffectBlockMessage(defender, specialMove.name)}`
        : ` ${applyStanceDisable({
            pokemon: defender,
            stance: specialMove.disableStance.stance,
            turns: specialMove.disableStance.turns,
            currentTurn,
          })}`
    }
  }

  if (!moveFailed && !reflected && specialMove && state) {
    const runtimeEffects = applyMoveRuntimeEffects({
      move: specialMove,
      state,
      side: attackerSide,
      attacker,
      defender,
      damageDealt: totalDamage,
    })
    if (runtimeEffects.failed) effectMessage += ` ${runtimeEffects.failed}`
    if (runtimeEffects.failed) {
      recordFailedMoveUse({
        state,
        side: attackerSide,
        pokemon: attacker,
        move: specialMove,
      })
    }
    if (runtimeEffects.messages.length) {
      effectMessage += ` ${runtimeEffects.messages.join(' ')}`
    }
  }

  const label = moveStance.charAt(0).toUpperCase() + moveStance.slice(1)
  const attackLabel = specialMove?.name || getStanceAttackName(resolvedMoveType || attacker.types[0] || 'normal', moveStance, attacker, isZMove)
  const metronomeMessage =
    move.calledByMetronome && specialMove
      ? `${attacker.name}'s Metronome called ${specialMove.name}! `
      : ''
  if (contest.message && !moveMissed) {
    effectMessage += ` ${contest.message}`
  }
  const radiantMessage = damageResult.isRadiantBoost
    ? `\n${attacker.name}'s aura burns bright.`
    : ''
  if (attacker.status?.id === 'vanished') {
    attacker.status = undefined
    effectMessage += `\n${attacker.name} resurfaced!`
  }
  if (!moveFailed && !reflected) {
    const rarityMessages = processBattleRarityAttackAttempt({
      attacker,
      defender,
      random,
    })
    if (rarityMessages.length) effectMessage += ` ${rarityMessages.join(' ')}`
  }
  const endureMessage = ''
  const weatherMessage = damageResult.weatherMessage
    ? ` ${damageResult.weatherMessage}`
    : ''
  const effectivenessMessage = reflected || repeatedHitResult.blockedByHeldItem ? '' : formatTypeEffectivenessMessage(damageResult)
  if (isZMove && !moveFailed && !moveMissed) consumeZMoveCharge(attacker)
  const finalDamage = moveMissed ? 0 : totalDamage
  if (state && finalDamage > 0 && damageResult.isSuperEffective) {
    recordPokemonSuperEffectiveHit(state, attacker)
  }
  const targetSuffix = params.targetName ? ` on ${params.targetName}` : ''
  const baseMessage = `${metronomeMessage}${attackerName}: ${attacker.name} uses ${attackLabel}${targetSuffix}! [icon:stance:${moveStance}] [icon:type:${damageResult.usedType}]`
  return {
    didAttack: !moveFailed,
    dmg: finalDamage,
    result: outcome.result,
    stanceResult: outcome.result,
    usedType: moveMissed ? undefined : damageResult.usedType,
    ...(reflected ? { reflectedDamage: repeatedHitResult.reflectedDamage } : {}),
    message: moveMissed
      ? `${baseMessage} missed!${effectMessage}`
      : `${baseMessage} Dealt ${finalDamage}.${effectivenessMessage}${weatherMessage}${effectMessage}${endureMessage}${radiantMessage}`,
    preventsOpponentDamage:
      !moveFailed &&
      !reflected &&
      !suppressesBattleCounterPreventionByAbility(attacker) &&
      (contest.preventCounter ||
        defenderLowHpSwitch.switched ||
        (specialMove?.preventCounterOnStanceWin === true &&
          outcome.result === 'win')),
  }
}

export function resolvePvpFaint(
  state: Pick<
    BattleState,
    | 'activePlayerIndex'
    | 'activeEnemyIndex'
    | 'playerName'
    | 'enemyName'
    | 'status'
    | 'turn'
    | 'weather'
  >,
  team: BattlePokemon[],
  side: 'player' | 'enemy',
): string[] {
  const messages: string[] = []
  const activeIndex =
    side === 'player' ? state.activePlayerIndex : state.activeEnemyIndex
  const activeMon = team[activeIndex]

  if (!activeMon || activeMon.currentHp > 0) return messages

  clearZMoveCharge(activeMon)
  resetBattleStatStages(activeMon)
  messages.push(`${activeMon.name} fainted!`)

  const nextIndex = team.findIndex(
    (pokemon, index) => index !== activeIndex && pokemon.currentHp > 0,
  )
  if (nextIndex !== -1) {
    if ('playerTeam' in state && 'enemyTeam' in state) {
      clearSourceLinkedTrapSecondaryStatuses({
        state: state as BattleState,
        sourceSide: side,
        sourcePokemon: activeMon,
      })
    }
    clearPokemonSecondaryStatuses(activeMon)
    if (side === 'player') state.activePlayerIndex = nextIndex
    else state.activeEnemyIndex = nextIndex
    team[nextIndex].activeTurnStarted = state.turn + 1
    const rarityMessages = applyBattleRarityEntryEffects(
      team[nextIndex],
      Math.random,
      state,
    )
    const suppressionMessages = processBattleAbilitySuppressionForState(
      state as BattleState,
    )

    messages.push(
      `${side === 'player' ? state.playerName : state.enemyName} sent out ${team[nextIndex].name}!`,
    )
    messages.push(
      ...suppressionMessages,
      ...rarityMessages,
      ...processBattleAbilityWeatherSet({
        state: state as BattleState,
        pokemon: team[nextIndex],
        ownerName: side === 'player' ? state.playerName : state.enemyName,
      }),
      ...processBattleAbilityTerrainSet({
        state: state as BattleState,
        pokemon: team[nextIndex],
        ownerName: side === 'player' ? state.playerName : state.enemyName,
      }),
    )
    return messages
  }

  state.status = side === 'player' ? 'lost' : 'won'
  messages.push(
    `${side === 'player' ? state.playerName : state.enemyName} has no more Pokemon! ${
      side === 'player' ? state.enemyName : state.playerName
    } wins!`,
  )

  return messages
}
