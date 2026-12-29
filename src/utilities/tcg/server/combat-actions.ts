import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import {
  getTcgBattleEnergyChargeBonus,
  markTcgBattleEnergyChargeBonusUsed,
  getTcgBattleAvailableAttacks,
  clearTcgBattleStatuses,
  clearTcgBattleTemporaryEffects,
  compactTcgBattleBoard,
  getTcgBattleAbilityRetreatCost,
  isTcgBattleAbilityRetreatBlocked,
  isTcgBattleRetreatBlockedByStatus,
  isTcgBattleAbilitySuppressedByShadyTail,
  getNextTcgBattleTurnNumber,
  normalizeTcgBattleAbilityText,
  getTcgBattleWinner,
  flipTcgBattleSide,
  TCG_BATTLE_FORMATS,
  type TcgBattleAttackChoice,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult, PVP_ACTION_TIMEOUT_MS } from './battle-types'
import {
  findCard,
  clearDamageEvents,
  recordEffectEvent,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  applyTcgBattleOpponentEnergyAttachmentDamage,
  applyTcgBattleDarkraiEnergyZoneDamage,
  applyTcgBattleEnergyAttachmentAbilities,
  applyTcgBattleRadiantCharjabugEnergyAttachmentDamage,
  applyTcgBattleEnergyZoneAsleepAbility,
  applyTcgBattleForretressSpikesAfterSwitch,
  applyTcgBattleMismagiusSwitchConfusion,
} from './energy-abilities'
import {
  applyTcgBattleSinkholeAfterRetreat,
  applyTcgBattleSlimySlidingBeforeRetreat,
  applyTcgBattleUnownChaseAfterRetreat,
  applyTcgBattleMetalGravityAfterRetreat,
  applyTcgBattleToxapexToxicSpikesAfterRetreat,
} from './attack-damage'
import { promoteOpponentIfNeeded, finishByStallIfNeeded, advanceTurn } from './turn-effects'
import { applyAttack } from './attack'
import { afterPlayerFreeEvolution } from './evolution'
import { getTcgPvpSideName, settleTcgPvpAction } from './pvp-turns'
import {
  hasTcgBattleAttackTwiceAbility,
  hasTcgBattleRaichuLinkLightning,
  hasTcgBattleKnockoutGatedAttackTwiceAbility,
} from './evolution-triggers'
import { runOpponentTurn, afterPlayerAction } from './opponent-turn'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleAttack(
  attackerId: string,
  attackIndex: number,
  targetId: string,
  choice?: TcgBattleAttackChoice,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (state.phase !== 'battle' || state.activeSide !== viewerSide) {
            return 'It is not your turn.'
          }
          const pendingExtraAttack = state.extraAttackPending?.side === viewerSide ? state.extraAttackPending : undefined
          if (pendingExtraAttack && pendingExtraAttack.attackerId !== attackerId) return 'The same Pokémon must use its additional attack.'
          const attacker = findCard(state[viewerSide].front, attackerId)
          const targetSide = flipTcgBattleSide(viewerSide)
          const target = findCard(
            [...state[targetSide].front, ...state[targetSide].back],
            targetId,
          )
          if (!attacker || !target) return 'Invalid attacker or target.'
          const attack = getTcgBattleAvailableAttacks(state, viewerSide, attacker)[attackIndex]
          if (!attack) return 'Invalid attack.'

          const canAttackTwice = !pendingExtraAttack && hasTcgBattleAttackTwiceAbility(state, viewerSide, attacker)
          const targetWasActive = state[targetSide].front.some((card) => card.instanceId === target.instanceId)
          clearDamageEvents(state)
          applyAttack(state, viewerSide, attacker, attackIndex, target, choice)
          const grantsExtraAttack = attacker.currentHp > 0 && canAttackTwice && (!hasTcgBattleRaichuLinkLightning(attacker) || attack.name === 'Voltage Shoot') && (!hasTcgBattleKnockoutGatedAttackTwiceAbility(attacker) || targetWasActive && target.currentHp <= 0)
          state.log[0] = `${getTcgPvpSideName(state, viewerSide)} used ${attacker.name}'s ${attack.name}.`
          if (state.winner === viewerSide) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} won the game with a special attack.`)
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'attack',
            attackerId,
            attackIndex,
            targetId,
          }
          if (pendingExtraAttack) {
            state.extraAttackPending = undefined
          } else if (grantsExtraAttack) {
            state.extraAttackPending = { side: viewerSide, attackerId }
            state.log.unshift(`${attacker.name} can attack one more time this turn.`)
          }
          settleTcgPvpAction(state, viewerSide, grantsExtraAttack)
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') {
        return { success: false, error: 'It is not your turn.' }
      }

      const pendingExtraAttack = state.extraAttackPending?.side === 'player' ? state.extraAttackPending : undefined
      if (pendingExtraAttack && pendingExtraAttack.attackerId !== attackerId) return { success: false, error: 'The same Pokémon must use its additional attack.' }
      const attacker = findCard(state.player.front, attackerId)
      const target = findCard(
        [...state.opponent.front, ...state.opponent.back],
        targetId,
      )
      if (!attacker || !target)
        return { success: false, error: 'Invalid attacker or target.' }

      const canAttackTwice = !pendingExtraAttack && hasTcgBattleAttackTwiceAbility(state, 'player', attacker)
      const targetWasActive = state.opponent.front.some((card) => card.instanceId === target.instanceId)
      clearDamageEvents(state)
      applyAttack(state, 'player', attacker, attackIndex, target, choice)
      const grantsExtraAttack = attacker.currentHp > 0 && canAttackTwice && (!hasTcgBattleRaichuLinkLightning(attacker) || attacker.attacks[attackIndex]?.name === 'Voltage Shoot') && (!hasTcgBattleKnockoutGatedAttackTwiceAbility(attacker) || targetWasActive && target.currentHp <= 0)
      if (pendingExtraAttack) {
        state.extraAttackPending = undefined
        afterPlayerAction(state)
      } else if (grantsExtraAttack) {
        state.extraAttackPending = { side: 'player', attackerId }
        promoteOpponentIfNeeded(state)
        const winner = getTcgBattleWinner(state)
        if (winner) {
          state.phase = 'finished'
          state.winner = winner
        } else {
          state.log.unshift(`${attacker.name} can attack one more time this turn.`)
        }
      } else {
        afterPlayerAction(state)
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to attack.',
    }
  }
}

export async function executeTcgBattleRetreat(
  frontId: string,
  backId: string,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (state.phase !== 'battle' || state.activeSide !== viewerSide) {
            return 'It is not your turn.'
          }
          const side = state[viewerSide]
          const frontIndex = side.front.findIndex(
            (card) => card.instanceId === frontId && card.currentHp > 0,
          )
          const backIndex = side.back.findIndex(
            (card) => card.instanceId === backId && card.currentHp > 0,
          )
          if (frontIndex < 0 || backIndex < 0) {
            return 'Invalid retreat selection.'
          }
          const retreating = side.front[frontIndex]
          if (retreating.temporaryEffects?.cannotRetreat || isTcgBattleAbilityRetreatBlocked(state, viewerSide, retreating) || isTcgBattleRetreatBlockedByStatus(side, retreating, [state.player, state.opponent])) {
            return `${retreating.name} cannot retreat this turn.`
          }
          const cost = getTcgBattleAbilityRetreatCost(side, retreating, state[viewerSide === 'player' ? 'opponent' : 'player'], state.turnNumber)
          if (cost > side.energy) return 'Not enough energy to retreat.'
          if (applyTcgBattleSlimySlidingBeforeRetreat(state, viewerSide)) {
            state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: retreating.instanceId, abilityName: 'Slimy Sliding' }
            settleTcgPvpAction(state, viewerSide, false, true)
            return undefined
          }
          const tailwindProvider = cost === 0 && (retreating.convertedRetreatCost ?? 1) > 0
            ? side.back.find((pokemon) => pokemon.currentHp > 0 && normalizeTcgBattleAbilityCardName(pokemon.name) === 'dragonite' && !isTcgBattleAbilitySuppressedByShadyTail(pokemon, [state.player, state.opponent]) && (pokemon.abilities || []).some((candidate, candidateIndex) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if dragonite is on your bench, you may reduce your active pokemon's retreat cost to 0." && pokemon.abilityUses?.[`${candidateIndex}:${candidate.name}`] !== state.turnNumber))
            : undefined

          clearDamageEvents(state)
          side.energy -= cost
          if (tailwindProvider) {
            const tailwindIndex = (tailwindProvider.abilities || []).findIndex((candidate, candidateIndex) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if dragonite is on your bench, you may reduce your active pokemon's retreat cost to 0." && tailwindProvider.abilityUses?.[`${candidateIndex}:${candidate.name}`] !== state.turnNumber)
            if (tailwindIndex >= 0) {
              const tailwindAbility = tailwindProvider.abilities![tailwindIndex]
              tailwindProvider.abilityUses = { ...tailwindProvider.abilityUses, [`${tailwindIndex}:${tailwindAbility.name}`]: state.turnNumber }
            }
          }
          clearTcgBattleStatuses(retreating)
          clearTcgBattleTemporaryEffects(retreating, true, true)
          side.front[frontIndex] = side.back[backIndex]
          side.back[backIndex] = retreating
          applyTcgBattleMetalGravityAfterRetreat(state, viewerSide, retreating)
          applyTcgBattleSinkholeAfterRetreat(state, viewerSide, retreating)
          applyTcgBattleUnownChaseAfterRetreat(state, viewerSide, retreating)
          recordEffectEvent(state, { kind: 'switch', side: viewerSide, sourceId: retreating.instanceId, targetId: side.front[frontIndex].instanceId })
          applyTcgBattleForretressSpikesAfterSwitch(state, viewerSide, side.front[frontIndex])
          applyTcgBattleMismagiusSwitchConfusion(state, viewerSide, side.front[frontIndex])
          applyTcgBattleToxapexToxicSpikesAfterRetreat(state, viewerSide, side.front[frontIndex])
          state.consecutivePasses = 0
          state.log.unshift(
            `${getTcgPvpSideName(state, viewerSide)} retreated ${retreating.name} for ${cost} energy.`,
          )
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'retreat',
            frontId,
            backId,
          }
          settleTcgPvpAction(state, viewerSide, false, true)
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') {
        return { success: false, error: 'It is not your turn.' }
      }

      const frontIndex = state.player.front.findIndex(
        (card) => card.instanceId === frontId && card.currentHp > 0,
      )
      const backIndex = state.player.back.findIndex(
        (card) => card.instanceId === backId && card.currentHp > 0,
      )
      if (frontIndex < 0 || backIndex < 0)
        return { success: false, error: 'Invalid retreat selection.' }
      const retreating = state.player.front[frontIndex]
      if (retreating.temporaryEffects?.cannotRetreat || isTcgBattleAbilityRetreatBlocked(state, 'player', retreating) || isTcgBattleRetreatBlockedByStatus(state.player, retreating, [state.player, state.opponent])) {
        return {
          success: false,
          error: `${retreating.name} cannot retreat this turn.`,
        }
      }
      const cost = getTcgBattleAbilityRetreatCost(state.player, retreating, state.opponent, state.turnNumber)
      if (cost > state.player.energy)
        return { success: false, error: 'Not enough energy to retreat.' }
      if (applyTcgBattleSlimySlidingBeforeRetreat(state, 'player')) {
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: retreating.instanceId, abilityName: 'Slimy Sliding' }
        await saveState(state)
        return { success: true, state }
      }
      const tailwindProvider = cost === 0 && (retreating.convertedRetreatCost ?? 1) > 0
        ? state.player.back.find((pokemon) => pokemon.currentHp > 0 && normalizeTcgBattleAbilityCardName(pokemon.name) === 'dragonite' && !isTcgBattleAbilitySuppressedByShadyTail(pokemon, [state.player, state.opponent]) && (pokemon.abilities || []).some((candidate, candidateIndex) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if dragonite is on your bench, you may reduce your active pokemon's retreat cost to 0." && pokemon.abilityUses?.[`${candidateIndex}:${candidate.name}`] !== state.turnNumber))
        : undefined

      clearDamageEvents(state)
      state.player.energy -= cost
      if (tailwindProvider) {
        const tailwindIndex = (tailwindProvider.abilities || []).findIndex((candidate, candidateIndex) => normalizeTcgBattleAbilityText(candidate.text).replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if dragonite is on your bench, you may reduce your active pokemon's retreat cost to 0." && tailwindProvider.abilityUses?.[`${candidateIndex}:${candidate.name}`] !== state.turnNumber)
        if (tailwindIndex >= 0) {
          const tailwindAbility = tailwindProvider.abilities![tailwindIndex]
          tailwindProvider.abilityUses = { ...tailwindProvider.abilityUses, [`${tailwindIndex}:${tailwindAbility.name}`]: state.turnNumber }
        }
      }
      clearTcgBattleStatuses(retreating)
      clearTcgBattleTemporaryEffects(retreating, true, true)
      state.player.front[frontIndex] = state.player.back[backIndex]
      state.player.back[backIndex] = retreating
      applyTcgBattleMetalGravityAfterRetreat(state, 'player', retreating)
      applyTcgBattleSinkholeAfterRetreat(state, 'player', retreating)
      applyTcgBattleUnownChaseAfterRetreat(state, 'player', retreating)
      applyTcgBattleForretressSpikesAfterSwitch(state, 'player', state.player.front[frontIndex])
      applyTcgBattleMismagiusSwitchConfusion(state, 'player', state.player.front[frontIndex])
      applyTcgBattleToxapexToxicSpikesAfterRetreat(state, 'player', state.player.front[frontIndex])
      compactTcgBattleBoard(state.player)
      state.consecutivePasses = 0
      state.log.unshift(`${retreating.name} retreated for ${cost} energy.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'retreat', frontId, backId }
      afterPlayerFreeEvolution(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to retreat.',
    }
  }
}

export async function executeTcgBattlePromote(
  cardId: string,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (
            state.phase !== 'promotion' ||
            state.pendingPromotion !== viewerSide
          ) {
            return 'No promotion is pending for you.'
          }
          const side = state[viewerSide]
          const backIndex = side.back.findIndex(
            (card) => card.instanceId === cardId && card.currentHp > 0,
          )
          if (backIndex < 0) return 'Invalid promotion card.'
          const [promoted] = side.back.splice(backIndex, 1)
          delete promoted.temporaryEffects?.pokemonPowerSuppression
          promoted.becameActiveTurn = state.turnNumber
          side.front.push(promoted)
          clearDamageEvents(state)
          state.log.unshift(
            `${getTcgPvpSideName(state, viewerSide)} promoted ${promoted.name}.`,
          )
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'promote',
            cardId,
          }

          const remaining = [...(state.pendingPromotions || [])]
          remaining.shift()
          state.pendingPromotions = remaining.length ? remaining : undefined
          if (remaining.length > 0) {
            state.pendingPromotion = remaining[0]
            state.activeSide = remaining[0]
            state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
            return
          }

          const resumeSide =
            state.resumeSideAfterPromotion || flipTcgBattleSide(viewerSide)
          const resumeSameTurn = state.resumeTurnAfterPromotion
          state.pendingPromotion = undefined
          state.resumeSideAfterPromotion = undefined
          state.resumeTurnAfterPromotion = undefined
          state.phase = 'battle'
          if (resumeSameTurn || state.extraAttackPending?.side === resumeSide) state.activeSide = resumeSide
          else advanceTurn(state, resumeSide)
          finishByStallIfNeeded(state)
          if (state.winner) state.outcomeReason = 'stall'
          state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.pendingPromotion !== 'player')
        return { success: false, error: 'No promotion is pending.' }

      const backIndex = state.player.back.findIndex(
        (card) => card.instanceId === cardId && card.currentHp > 0,
      )
      if (backIndex < 0)
        return { success: false, error: 'Invalid promotion card.' }
      const [promoted] = state.player.back.splice(backIndex, 1)
      delete promoted.temporaryEffects?.pokemonPowerSuppression
      promoted.becameActiveTurn = state.turnNumber
      const previousActiveSide = state.activeSide
      const resumeSide = state.resumeSideAfterPromotion
      const resumeSameTurn = state.resumeTurnAfterPromotion
      state.player.front.push(promoted)
      clearDamageEvents(state)
      state.pendingPromotion = undefined
      state.resumeSideAfterPromotion = undefined
      state.resumeTurnAfterPromotion = undefined
      state.phase = 'battle'
      state.log.unshift(`${promoted.name} moved to your front row.`)
      if (resumeSameTurn && resumeSide === 'opponent') {
        state.activeSide = 'opponent'
        runOpponentTurn(state)
      } else if (resumeSameTurn) {
        state.activeSide = 'player'
      } else if (state.extraAttackPending?.side === 'opponent') {
        state.activeSide = 'opponent'
        runOpponentTurn(state)
      } else {
        state.turnNumber = getNextTcgBattleTurnNumber(
          state.turnNumber,
          previousActiveSide,
          'player',
        )
        state.activeSide = 'player'
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to promote card.',
    }
  }
}

export async function executeTcgBattleCharge(
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (state.phase !== 'battle' || state.activeSide !== viewerSide) {
            return 'It is not your turn.'
          }
          clearDamageEvents(state)
          const side = state[viewerSide]
          const formatConfig = TCG_BATTLE_FORMATS[state.format]
          const energyChargeBlocked = state.energyChargeBlocked?.side === viewerSide && state.energyChargeBlocked.turnNumber === state.turnNumber
          const atCap = side.energy >= formatConfig.energyCap
          if (energyChargeBlocked) {
            state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} could not charge Energy this turn.`)
          } else if (atCap) {
            state.log.unshift(
              `${getTcgPvpSideName(state, viewerSide)} ended the turn.`,
            )
          } else {
            const before = side.energy
            markTcgBattleEnergyChargeBonusUsed(state, viewerSide)
            side.energy = Math.min(
              formatConfig.energyCap,
              side.energy + formatConfig.chargeGain + getTcgBattleEnergyChargeBonus(state, viewerSide),
            )
            applyTcgBattleOpponentEnergyAttachmentDamage(state, viewerSide, side.energy - before)
            applyTcgBattleDarkraiEnergyZoneDamage(state, viewerSide, side.energy - before)
            applyTcgBattleEnergyAttachmentAbilities(state, viewerSide, side.energy - before, true)
            applyTcgBattleRadiantCharjabugEnergyAttachmentDamage(state, viewerSide, side.energy - before)
            applyTcgBattleEnergyZoneAsleepAbility(state, viewerSide, side.energy - before)
            state.log.unshift(
              `${getTcgPvpSideName(state, viewerSide)} charged ${side.energy - before} energy.`,
            )
          }
          state.consecutivePasses += 1
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'charge',
          }
          settleTcgPvpAction(state, viewerSide)
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') {
        return { success: false, error: 'It is not your turn.' }
      }

      clearDamageEvents(state)
      const formatConfig = TCG_BATTLE_FORMATS[state.format]
      const energyChargeBlocked = state.energyChargeBlocked?.side === 'player' && state.energyChargeBlocked.turnNumber === state.turnNumber
      const atCap = state.player.energy >= formatConfig.energyCap
      if (energyChargeBlocked) {
        state.log.unshift('You could not charge Energy this turn.')
      } else if (atCap) {
        state.log.unshift('You ended turn.')
      } else {
        const before = state.player.energy
        markTcgBattleEnergyChargeBonusUsed(state, 'player')
        state.player.energy = Math.min(
          formatConfig.energyCap,
          state.player.energy + formatConfig.chargeGain + getTcgBattleEnergyChargeBonus(state, 'player'),
        )
        applyTcgBattleOpponentEnergyAttachmentDamage(state, 'player', state.player.energy - before)
        applyTcgBattleDarkraiEnergyZoneDamage(state, 'player', state.player.energy - before)
        applyTcgBattleEnergyAttachmentAbilities(state, 'player', state.player.energy - before, true)
        applyTcgBattleRadiantCharjabugEnergyAttachmentDamage(state, 'player', state.player.energy - before)
        applyTcgBattleEnergyZoneAsleepAbility(state, 'player', state.player.energy - before)
        state.log.unshift(`You charged ${state.player.energy - before} energy.`)
      }
      state.consecutivePasses += 1
      afterPlayerAction(state)
      finishByStallIfNeeded(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to charge.',
    }
  }
}
