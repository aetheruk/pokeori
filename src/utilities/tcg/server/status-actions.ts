import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import {
  getTcgBattleCoinFlipStatusPower,
  isTcgBattleCradilySelectiveSlime,
  isTcgBattleVileplumeChoiceStatus,
  isTcgBattleDarkCrobatPoison,
  isTcgBattleDarkHoundoomFireBreath,
  isTcgBattleVenusaurMiracleAroma,
  isTcgBattleXatuPsychicShift,
  applyTcgBattleStatusConditions,
  createTcgBattleCardState,
  getTcgBattleAbilityHealingAmount,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import {
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import { hasTcgBattleUnownHealBench } from './turn-effects'
import { hasTcgBattleMegaGrassEx, getTcgBattleAbilityHealEffect } from './ability-effects'
import { getTcgPvpSideName, settleTcgPvpAction } from './pvp-turns'
import { afterPlayerAction } from './opponent-turn'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleHealActiveAbility(
  sourceId: string,
  abilityIndex: number,
  targetId: string,
  expectedRevision?: number,
  discardPokemonIds?: string[],
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const opposingSide = state[viewerSide === 'player' ? 'opponent' : 'player']
        const source = [...side.front, ...side.back, ...side.hand].find((card) => card.instanceId === sourceId && card.currentHp > 0)
        if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
        const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
        const ability = source?.abilities?.[abilityIndex]
        const abilityText = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const healEffect = getTcgBattleAbilityHealEffect(abilityText, source?.name)
        if (!source || (!target && !healEffect?.each && !healEffect?.bothActive) || !ability || !healEffect || healEffect.handSource !== side.hand.some((card) => card.instanceId === source.instanceId) || healEffect.inPlayOnly && ![...side.front, ...side.back].some((card) => card.instanceId === source.instanceId) || (!healEffect.each && !healEffect.any && !healEffect.selfOnly && !healEffect.bothActive && target && !side.front.some((card) => card.instanceId === target.instanceId)) || healEffect.selfOnly && target?.instanceId !== source.instanceId || healEffect.excludedTargetName && target && normalizeTcgBattleAbilityCardName(target.name) === normalizeTcgBattleAbilityCardName(healEffect.excludedTargetName) || healEffect.benchSourceName && !side.back.some((card) => card.instanceId === source.instanceId && normalizeTcgBattleAbilityCardName(card.name) === healEffect.benchSourceName) || healEffect.specialConditionRecovery && (!target || !side.front.some((card) => card.instanceId === target.instanceId))) return 'That healing ability cannot be used here.'
        if (healEffect.vstarPower && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (healEffect.requiredBenchNames && !hasTcgBattleUnownHealBench(side)) return 'Unown H needs Unown H, E, A, and L on your Bench to use HEAL.'
        if (healEffect.requiredMegaGrassEx && !hasTcgBattleMegaGrassEx(side)) return 'Ludicolo needs a Grass Mega Evolution Pokémon ex in play to use Cheerful Voice.'
        if (healEffect.amount > 0 && isTcgBattleHealingPrevented(state)) return 'Healing is prevented while Abomasnow is in play.'
        const discardPokemon = healEffect.discardPokemon ? side.hand.filter((card) => discardPokemonIds?.includes(card.instanceId)) : []
        const discardEnergyFromHand = healEffect.discardEnergyFromHand ? side.hand.find((card) => card.subtypes.some((subtype) => ['basic', 'special'].includes(subtype.toLowerCase()))) : undefined
        const fightingEnergyFromDiscard = healEffect.energyFromDiscard ? side.discard.find((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes('fighting energy')) : undefined
        if (healEffect.discardPokemon && (discardPokemon.length !== healEffect.discardPokemonCount || new Set(discardPokemonIds).size !== healEffect.discardPokemonCount)) return `Choose ${healEffect.discardPokemonCount} card${healEffect.discardPokemonCount === 1 ? '' : 's'} from your hand to discard.`
        if (healEffect.discardEnergyFromHand && !discardEnergyFromHand) return 'Discard an Energy card from your hand to use Hustle Step.'
        if (healEffect.energyFromDiscard && (!fightingEnergyFromDiscard || side.selectedEnergy?.toLowerCase() !== 'fighting' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return 'Choose Fighting Energy and ensure a Basic Fighting Energy remains in the discard pile and shared pool has capacity.'
        if (healEffect.discardPokemonType && discardPokemon.some((card) => !card.types.some((type) => type.toLowerCase() === healEffect.discardPokemonType))) return `Discard a ${healEffect.discardPokemonType} Pokémon for this Ability.`
        const usageKey = healEffect.shared ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
        const alreadyUsed = !healEffect.repeatable && (healEffect.shared
          ? [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
          : source.abilityUses?.[usageKey] === state.turnNumber)
        if (alreadyUsed) return 'That ability has already been used this turn.'
        if (healEffect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) return 'That Pokémon must be Active to use this healing Ability.'
        if (healEffect.opposingEnergyRequired && (opposingSide.energy < 1 || opposingSide.selectedEnergy?.toLowerCase() !== healEffect.energyType)) return `The opponent's Active Pokémon must have ${healEffect.energyType} Energy attached.`
        if (healEffect.energyRequired && (side.energy < 1 || healEffect.energyType && side.selectedEnergy?.toLowerCase() !== healEffect.energyType)) return normalizeTcgBattleAbilityCardName(source.name) === 'shuckle' ? 'Select Grass Energy and keep at least 1 Energy in the shared pool.' : `The chosen Pokémon must have ${healEffect.energyType ? `${healEffect.energyType} ` : ''}Energy attached.`
        if (healEffect.specialConditionGate && source.statusConditions?.length) return 'That Pokémon cannot use this healing ability while affected by a Special Condition.'
        if (healEffect.basicStatusGate && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'That Pokémon cannot use this healing ability while Asleep, Confused, or Paralyzed.'
        const eligibleTargets = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleHealingPreventedForTarget(state, viewerSide, card) && (!healEffect.activeTargetOnly || side.front.some((active) => active.instanceId === card.instanceId)) && (!healEffect.activeEvolutionOnly || Boolean(card.evolutionStack?.length)) && (!healEffect.benchTargetOnly || side.back.some((benched) => benched.instanceId === card.instanceId)) && (!healEffect.basicTargetOnly || card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) && (!healEffect.type || card.types.some((type) => type.toLowerCase() === healEffect.type)) && (!healEffect.excludedTargetName || normalizeTcgBattleAbilityCardName(card.name) !== normalizeTcgBattleAbilityCardName(healEffect.excludedTargetName)) && (!healEffect.deltaSpeciesOnly || card.name.includes('δ')))
        const isArbolivaExTarget = (card: TcgBattleCardState) => normalizeTcgBattleAbilityCardName(source.name) !== 'arboliva' || card.subtypes.some((subtype) => subtype.toLowerCase().replace(/[^a-z0-9]/g, '') === 'ex')
        const bothActiveTargets = healEffect.bothActive ? [...side.front.map((card) => ({ card, side: viewerSide })), ...opposingSide.front.map((card) => ({ card, side: viewerSide === 'player' ? 'opponent' as const : 'player' as const }))].filter(({ card, side: targetSide }) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleHealingPreventedForTarget(state, targetSide, card)).map(({ card }) => card) : []
        const targets = (healEffect.bothActive ? bothActiveTargets : healEffect.each ? eligibleTargets : target && !isTcgBattleHealingPreventedForTarget(state, viewerSide, target) && (!healEffect.activeTargetOnly || side.front.some((active) => active.instanceId === target.instanceId)) && (!healEffect.activeEvolutionOnly || Boolean(target.evolutionStack?.length)) && (!healEffect.benchTargetOnly || side.back.some((benched) => benched.instanceId === target.instanceId)) && (!healEffect.basicTargetOnly || target.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) && (!healEffect.type || target.types.some((type) => type.toLowerCase() === healEffect.type)) && isArbolivaExTarget(target) ? [target] : []).filter((card) => card.currentHp < card.hp || healEffect.specialConditionRecovery && card.statusConditions?.length || healEffect.energyFromDiscard)
        if (!targets.length) return healEffect.specialConditionRecovery ? 'The chosen Active Pokémon has no Special Condition to remove.' : 'There is no damage to heal.'
        if (healEffect.coin) {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'tails') {
            source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
            state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; the coin landed tails, so it healed no damage.`)
            state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: healEffect.bothActive ? targets[0]?.instanceId : targetId, abilityName: ability.name, abilityEffect: 'heal' }
            if (healEffect.endsTurn) settleTcgPvpAction(state, viewerSide)
            return undefined
          }
        }
        if (discardPokemon.length) {
          const discardedIds = new Set(discardPokemon.map((card) => card.instanceId))
          side.hand = side.hand.filter((card) => !discardedIds.has(card.instanceId))
          side.discard.push(...discardPokemon)
        }
        if (discardEnergyFromHand) {
          side.hand = side.hand.filter((card) => card.instanceId !== discardEnergyFromHand.instanceId)
          side.discard.push(createTcgBattleCardState(discardEnergyFromHand, side.discard.length))
        }
        if (fightingEnergyFromDiscard) {
          const energyIndex = side.discard.findIndex((card) => card.instanceId === fightingEnergyFromDiscard.instanceId)
          if (energyIndex >= 0) side.discard.splice(energyIndex, 1)
          side.energy += 1
        }
        if (healEffect.discardEnergy) side.energy -= 1
        let healedTotal = 0
        for (const card of targets) {
          const baseAmount = healEffect.energyScaled ? side.energy * 10 : healEffect.amount
          const healed = Math.min(getTcgBattleAbilityHealingAmount(card, baseAmount), card.hp - card.currentHp)
          card.currentHp += healed
          healedTotal += healed
        }
        if (healEffect.sleepAfterHeal) targets[0].statusConditions = [...(targets[0].statusConditions || []), 'asleep']
        const recoveredConditions = healEffect.specialConditionRecovery ? (healEffect.recoverAllConditions ? [...(targets[0].statusConditions || [])] : [targets[0].statusConditions?.[0]].filter(Boolean)) : []
        if (recoveredConditions.length) targets[0].statusConditions = (targets[0].statusConditions || []).filter((condition) => !recoveredConditions.includes(condition))
        if (healEffect.handSource) {
          const sourceIndex = side.hand.findIndex((card) => card.instanceId === source.instanceId)
          if (sourceIndex < 0) return 'Audino is no longer in your hand.'
          side.discard.push(...side.hand.splice(sourceIndex, 1))
        }
        if (!healEffect.repeatable) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        if (healEffect.vstarPower) side.usedVstarPower = true
        if (healEffect.bothActive) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and healed ${healedTotal} damage across the Active Pokémon in both front rows.`)
        else if (healEffect.handSource) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} revealed ${source.name}, healed ${healedTotal} damage${recoveredConditions.length ? ` and removed ${recoveredConditions[0]}` : ''} from ${targets[0].name}, then discarded ${source.name}.`)
        else state.log.unshift(recoveredConditions.length
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}${healedTotal ? ` to heal ${healedTotal} damage and` : ' to'} remove ${healEffect.recoverAllConditions ? 'all Special Conditions' : recoveredConditions[0]} from ${targets[0].name}.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}${fightingEnergyFromDiscard ? ', attaching a Basic Fighting Energy from discard to the shared pool,' : discardPokemon.length ? `, discarding ${discardPokemon.map((card) => card.name).join(' and ')},` : discardEnergyFromHand ? `, discarding ${discardEnergyFromHand.name} from hand,` : healEffect.discardEnergy ? ', discarding 1 shared Energy,' : ''} to heal ${healedTotal} damage${healEffect.each ? ' across eligible Pokémon' : ` from ${targets[0].name}`}.`)
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: healEffect.bothActive ? targets[0]?.instanceId : targetId, abilityName: ability.name }
        if (healEffect.endsTurn) settleTcgPvpAction(state, viewerSide)
      })
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
        const source = [...state.player.front, ...state.player.back, ...state.player.hand].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const target = [...state.player.front, ...state.player.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
      const ability = source?.abilities?.[abilityIndex]
      const abilityText = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const healEffect = getTcgBattleAbilityHealEffect(abilityText, source?.name)
      if (!source || (!target && !healEffect?.each && !healEffect?.bothActive) || !ability || !healEffect || healEffect.handSource !== state.player.hand.some((card) => card.instanceId === source.instanceId) || healEffect.inPlayOnly && ![...state.player.front, ...state.player.back].some((card) => card.instanceId === source.instanceId) || (!healEffect.each && !healEffect.any && !healEffect.selfOnly && !healEffect.bothActive && target && !state.player.front.some((card) => card.instanceId === target.instanceId)) || healEffect.selfOnly && target?.instanceId !== source.instanceId || healEffect.excludedTargetName && target && normalizeTcgBattleAbilityCardName(target.name) === normalizeTcgBattleAbilityCardName(healEffect.excludedTargetName) || healEffect.benchSourceName && !state.player.back.some((card) => card.instanceId === source.instanceId && normalizeTcgBattleAbilityCardName(card.name) === healEffect.benchSourceName) || healEffect.specialConditionRecovery && (!target || !state.player.front.some((card) => card.instanceId === target.instanceId))) {
        return { success: false, error: 'That healing ability cannot be used here.' }
      }
      if (healEffect.vstarPower && state.player.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (healEffect.requiredBenchNames && !hasTcgBattleUnownHealBench(state.player)) return { success: false, error: 'Unown H needs Unown H, E, A, and L on your Bench to use HEAL.' }
      if (healEffect.requiredMegaGrassEx && !hasTcgBattleMegaGrassEx(state.player)) return { success: false, error: 'Ludicolo needs a Grass Mega Evolution Pokémon ex in play to use Cheerful Voice.' }
      if (healEffect.amount > 0 && isTcgBattleHealingPrevented(state)) return { success: false, error: 'Healing is prevented while Abomasnow is in play.' }
      const discardPokemon = healEffect.discardPokemon ? state.player.hand.filter((card) => discardPokemonIds?.includes(card.instanceId)) : []
      const discardEnergyFromHand = healEffect.discardEnergyFromHand ? state.player.hand.find((card) => card.subtypes.some((subtype) => ['basic', 'special'].includes(subtype.toLowerCase()))) : undefined
      const fightingEnergyFromDiscard = healEffect.energyFromDiscard ? state.player.discard.find((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes('fighting energy')) : undefined
      if (healEffect.discardPokemon && (discardPokemon.length !== healEffect.discardPokemonCount || new Set(discardPokemonIds).size !== healEffect.discardPokemonCount)) return { success: false, error: `Choose ${healEffect.discardPokemonCount} card${healEffect.discardPokemonCount === 1 ? '' : 's'} from your hand to discard.` }
      if (healEffect.discardEnergyFromHand && !discardEnergyFromHand) return { success: false, error: 'Discard an Energy card from your hand to use Hustle Step.' }
      if (healEffect.energyFromDiscard && (!fightingEnergyFromDiscard || state.player.selectedEnergy?.toLowerCase() !== 'fighting' || state.player.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return { success: false, error: 'Choose Fighting Energy and ensure a Basic Fighting Energy remains in the discard pile and shared pool has capacity.' }
      if (healEffect.energyFromHand && (state.player.selectedEnergy?.toLowerCase() !== 'grass' || state.player.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return { success: false, error: 'Select Grass Energy and leave room in your shared Energy pool.' }
      if (healEffect.discardPokemonType && discardPokemon.some((card) => !card.types.some((type) => type.toLowerCase() === healEffect.discardPokemonType))) return { success: false, error: `Discard a ${healEffect.discardPokemonType} Pokémon for this Ability.` }
      const usageKey = healEffect.shared ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      const alreadyUsed = !healEffect.repeatable && (healEffect.shared
        ? [...state.player.front, ...state.player.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
        : source.abilityUses?.[usageKey] === state.turnNumber)
      if (alreadyUsed) return { success: false, error: 'That ability has already been used this turn.' }
      if (healEffect.activeOnly && !state.player.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'That Pokémon must be Active to use this healing Ability.' }
      if (healEffect.opposingEnergyRequired && (state.opponent.energy < 1 || state.opponent.selectedEnergy?.toLowerCase() !== healEffect.energyType)) return { success: false, error: `The opponent's Active Pokémon must have ${healEffect.energyType} Energy attached.` }
      if (healEffect.energyRequired && (state.player.energy < 1 || healEffect.energyType && state.player.selectedEnergy?.toLowerCase() !== healEffect.energyType)) return { success: false, error: normalizeTcgBattleAbilityCardName(source.name) === 'shuckle' ? 'Select Grass Energy and keep at least 1 Energy in the shared pool.' : `The chosen Pokémon must have ${healEffect.energyType ? `${healEffect.energyType} ` : ''}Energy attached.` }
      if (healEffect.specialConditionGate && source.statusConditions?.length) return { success: false, error: 'That Pokémon cannot use this healing ability while affected by a Special Condition.' }
      if (healEffect.basicStatusGate && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return { success: false, error: 'That Pokémon cannot use this healing ability while Asleep, Confused, or Paralyzed.' }
      const eligibleTargets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0 && !isTcgBattleHealingPreventedForTarget(state, 'player', card) && (!healEffect.activeTargetOnly || state.player.front.some((active) => active.instanceId === card.instanceId)) && (!healEffect.activeEvolutionOnly || Boolean(card.evolutionStack?.length)) && (!healEffect.benchTargetOnly || state.player.back.some((benched) => benched.instanceId === card.instanceId)) && (!healEffect.basicTargetOnly || card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) && (!healEffect.type || card.types.some((type) => type.toLowerCase() === healEffect.type)) && (!healEffect.excludedTargetName || normalizeTcgBattleAbilityCardName(card.name) !== normalizeTcgBattleAbilityCardName(healEffect.excludedTargetName)) && (!healEffect.deltaSpeciesOnly || card.name.includes('δ')))
      const bothActiveTargets = healEffect.bothActive ? [...state.player.front.map((card) => ({ card, side: 'player' as const })), ...state.opponent.front.map((card) => ({ card, side: 'opponent' as const }))].filter(({ card, side }) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleHealingPreventedForTarget(state, side, card)).map(({ card }) => card) : []
      const targets = (healEffect.bothActive ? bothActiveTargets : healEffect.each ? eligibleTargets : target && !isTcgBattleHealingPreventedForTarget(state, 'player', target) && (!healEffect.activeTargetOnly || state.player.front.some((active) => active.instanceId === target.instanceId)) && (!healEffect.activeEvolutionOnly || Boolean(target.evolutionStack?.length)) && (!healEffect.benchTargetOnly || state.player.back.some((benched) => benched.instanceId === target.instanceId)) && (!healEffect.type || target.types.some((type) => type.toLowerCase() === healEffect.type)) ? [target] : []).filter((card) => card.currentHp < card.hp || healEffect.specialConditionRecovery && card.statusConditions?.length || healEffect.energyFromDiscard)
      if (!targets.length) return { success: false, error: healEffect.specialConditionRecovery ? 'The chosen Active Pokémon has no Special Condition to remove.' : 'There is no damage to heal.' }
      if (healEffect.coin) {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'tails') {
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`You used ${source.name}'s ${ability.name}; the coin landed tails, so it healed no damage.`)
          state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: healEffect.bothActive ? targets[0]?.instanceId : targetId, abilityName: ability.name, abilityEffect: 'heal' }
          if (healEffect.endsTurn) afterPlayerAction(state)
          await saveState(state)
          return { success: true, state }
        }
      }
      if (discardPokemon.length) {
        const discardedIds = new Set(discardPokemon.map((card) => card.instanceId))
        state.player.hand = state.player.hand.filter((card) => !discardedIds.has(card.instanceId))
        state.player.discard.push(...discardPokemon)
      }
      if (discardEnergyFromHand) {
        state.player.hand = state.player.hand.filter((card) => card.instanceId !== discardEnergyFromHand.instanceId)
        state.player.discard.push(createTcgBattleCardState(discardEnergyFromHand, state.player.discard.length))
      }
      if (fightingEnergyFromDiscard) {
        const energyIndex = state.player.discard.findIndex((card) => card.instanceId === fightingEnergyFromDiscard.instanceId)
        if (energyIndex >= 0) state.player.discard.splice(energyIndex, 1)
        state.player.energy += 1
      }
      if (healEffect.energyFromHand) {
        state.player.energy += 1
      }
      if (healEffect.discardEnergy) state.player.energy -= 1
      let healedTotal = 0
      for (const card of targets) {
        const baseAmount = healEffect.energyScaled ? state.player.energy * 10 : healEffect.amount
        const healed = Math.min(getTcgBattleAbilityHealingAmount(card, baseAmount), card.hp - card.currentHp)
        card.currentHp += healed
        healedTotal += healed
      }
      if (healEffect.sleepAfterHeal) targets[0].statusConditions = [...(targets[0].statusConditions || []), 'asleep']
      const recoveredConditions = healEffect.specialConditionRecovery ? (healEffect.recoverAllConditions ? [...(targets[0].statusConditions || [])] : [targets[0].statusConditions?.[0]].filter(Boolean)) : []
      if (recoveredConditions.length) targets[0].statusConditions = (targets[0].statusConditions || []).filter((condition) => !recoveredConditions.includes(condition))
      if (healEffect.handSource) {
        const sourceIndex = state.player.hand.findIndex((card) => card.instanceId === source.instanceId)
        if (sourceIndex < 0) return { success: false, error: 'Audino is no longer in your hand.' }
        state.player.discard.push(...state.player.hand.splice(sourceIndex, 1))
      }
      if (!healEffect.repeatable) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      if (healEffect.vstarPower) state.player.usedVstarPower = true
      if (healEffect.bothActive) state.log.unshift(`${source.name}'s ${ability.name} healed ${healedTotal} damage across the Active Pokémon in both front rows.`)
      else if (healEffect.handSource) state.log.unshift(`You revealed ${source.name}, healed ${healedTotal} damage${recoveredConditions.length ? ` and removed ${recoveredConditions[0]}` : ''} from ${targets[0].name}, then discarded ${source.name}.`)
      else state.log.unshift(recoveredConditions.length
        ? `${source.name}'s ${ability.name}${healedTotal ? ` healed ${healedTotal} damage and` : ''} removed ${healEffect.recoverAllConditions ? 'all Special Conditions' : recoveredConditions[0]} from ${targets[0].name}.`
        : `${source.name}'s ${ability.name}${fightingEnergyFromDiscard ? ' attached a Basic Fighting Energy from discard to the shared pool and' : healEffect.energyFromHand ? ' added 1 Grass Energy to the shared pool and' : discardEnergyFromHand ? ` discarded ${discardEnergyFromHand.name} from hand and` : healEffect.discardEnergy ? ' discarded 1 shared Energy and' : ''} healed ${healedTotal} damage${healEffect.each ? ' across eligible Pokémon' : ` from ${targets[0].name}`}.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: healEffect.bothActive ? targets[0]?.instanceId : targetId, abilityName: ability.name }
      if (healEffect.endsTurn) afterPlayerAction(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that healing ability.' }
  }
}

export async function executeTcgBattleUseActiveStatusAbility(
  sourceId: string,
  abilityIndex: number,
  status: TcgBattleStatusCondition,
  expectedRevision?: number,
  transferSourceId?: string,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const source = [...state[viewerSide].front, ...state[viewerSide].back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
        if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
        const ability = source?.abilities?.[abilityIndex]
        const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const headTrip = ability?.name === 'Head Trip' && text === 'once during your turn (before your attack), if haunter is on your bench, you may use this power. one of your active pokemon is now confused.'
        const poliwagSecondTurn = source?.name.toLowerCase() === 'poliwag' && text === 'you can use this ability only if you go second. once during your first turn (before your attack), you may leave your opponent’s active pokemon confused.'.replace('’', "'")
        const darkCrobatPoison = Boolean(ability && isTcgBattleDarkCrobatPoison(ability.text))
        const darkHoundoomFireBreath = Boolean(ability && isTcgBattleDarkHoundoomFireBreath(ability.text))
        const delphoxMysticalTorch = source?.name.toLowerCase() === 'delphox' && text === "once during your turn (before your attack), you may leave your opponent's active pokemon burned." || source?.name.toLowerCase() === 'typhlosion' && text === "once during your turn, you may make your opponent's active pokemon burned."
        const hisuianTyphlosionHex = source?.name.toLowerCase() === 'hisuian typhlosion' && text === "you must discard a psychic energy card from your hand in order to use this ability. once during your turn, you may make your opponent's active pokemon burned and confused."
        const mareepFluffyPillow = source?.name.toLowerCase() === 'mareep' && text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may leave your opponent's active pokemon asleep."
        const blazikenFireBreath = source?.name.toLowerCase() === 'blaziken' && text === "once during your turn (before your attack), you may choose 1 of the defending pokemon. that pokemon is now burned. this power can't be used if blaziken is affected by a special condition."
        const torridWave = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'magmortarlvx' && text === "once during your turn (before your attack), if magmortar is your active pokemon, you may choose 1 of the defending pokemon. that pokemon is now burned. put 3 damage counters instead of 2 on that pokemon between turns. this power can't be used if magmortar is affected by a special condition."
        const miracleAroma = Boolean(ability && isTcgBattleVenusaurMiracleAroma(ability.text))
        const selectiveSlime = Boolean(ability && isTcgBattleCradilySelectiveSlime(ability.text))
        const vileplumeChoiceStatus = Boolean(ability && isTcgBattleVileplumeChoiceStatus(ability.text))
        const xatuPsychicShift = Boolean(ability && isTcgBattleXatuPsychicShift(ability.text))
        const unownYRecovery = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unowny' && text === 'once during your turn (before your attack), if unown y is on your bench, you may remove 1 damage counter from 1 of your active unown and that unown is now asleep.'
        const bothActiveSleep = ability?.name === 'Goodnight, Babies' && normalizeTcgBattleAbilityCardName(source?.name || '') === 'hypno' && text === 'once during your turn (before your attack), you may leave both active pokemon asleep.' || normalizeTcgBattleAbilityCardName(source?.name || '') === 'wigglytuff' && text === 'once during your turn (before your attack), you may use this power. each active pokemon (both yours and your opponent\'s) is now asleep. this power can\'t be used if wigglytuff is affected by a special condition.'
        const hypnoSleepPendulum = normalizeTcgBattleAbilityCardName(source?.name || '') === 'hypno' && text === "once during your turn (before your attack), if hypno is your active pokemon, you may make the defending pokemon asleep. this power can't be used if hypno is affected by a special condition."
        const ariadosPoison = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ariados' && text === 'once during your turn (before your attack), you may use this ability. both active pokemon (except for grass pokemon) are now poisoned.'
        const victreebelConfusingPoison = normalizeTcgBattleAbilityCardName(source?.name || '') === 'victreebel' && text === "once during your turn (before your attack), you may discard a grass energy attached to this pokemon. if you do, your opponent's active pokemon is now confused and poisoned."
        const venusaurPureBody = normalizeTcgBattleAbilityCardName(source?.name || '') === 'venusaur' && text === "once during your turn (before your attack), you may use this power. your active pokemon and the defending pokemon are no longer asleep, confused, paralyzed, or poisoned. this power can't be used if venusaur is asleep, confused, or paralyzed."
        const drapionPoisonClaws = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'drapionlvx' && Boolean(text?.includes('put 3 damage counters instead of 1 on that pokemon between turns'))
        const drapionVstarVenomousVortex = normalizeTcgBattleAbilityCardName(source?.name || '') === 'drapion vstar' && text === "during your turn, you may make your opponent's active pokemon paralyzed and poisoned. during pokemon checkup, put 3 damage counters on that pokemon instead of 1. (you can't use more than 1 vstar power in a game.)"
        const targetSide: TcgBattleSide = headTrip || unownYRecovery ? viewerSide : viewerSide === 'player' ? 'opponent' : 'player'
        const target = (torridWave || drapionPoisonClaws || drapionVstarVenomousVortex) && transferSourceId
          ? state[targetSide].front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0)
          : unownYRecovery && transferSourceId
          ? state[viewerSide].front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0)
          : state[targetSide].front.find((card) => card.currentHp > 0)
        const coinFlipStatus = ability ? getTcgBattleCoinFlipStatusPower(ability.text) : null
        const igglybuffDreamDance = normalizeTcgBattleAbilityCardName(source?.name || '') === 'igglybuff' && coinFlipStatus === 'asleep' && text === "once during your turn (before your attack), you may flip a coin. if heads, your opponent's active pokemon is now asleep. if you use this ability, your turn ends."
        const vanilluxeBitterCold = normalizeTcgBattleAbilityCardName(source?.name || '') === 'vanilluxe' && coinFlipStatus === 'paralyzed'
        const golduckPsyduckStep = normalizeTcgBattleAbilityCardName(source?.name || '') === 'golduck' && coinFlipStatus === 'confused' && Boolean(text?.includes('if golduck is your active pokemon'))
        const poisonPollen = ability?.name === 'Poison Pollen' && coinFlipStatus === 'poisoned'
        const sourceIsActive = state[viewerSide].front.some((card) => card.instanceId === sourceId)
        const sourceIsBenched = state[viewerSide].back.some((card) => card.instanceId === sourceId)
        const supported = Boolean(text && (drapionVstarVenomousVortex ? status === 'poisoned' : hisuianTyphlosionHex ? status === 'burned' : venusaurPureBody ? status === 'asleep' : victreebelConfusingPoison ? status === 'confused' : poliwagSecondTurn ? status === 'confused' && state.turnNumber === 1 && (viewerSide === 'player' ? state.playerGoesSecond === true : state.playerGoesSecond === false) : unownYRecovery ? sourceIsBenched && status === 'asleep' : bothActiveSleep ? status === 'asleep' : hypnoSleepPendulum ? sourceIsActive && status === 'asleep' : ariadosPoison ? status === 'poisoned' : golduckPsyduckStep ? sourceIsActive && status === 'confused' : vanilluxeBitterCold ? sourceIsActive && status === 'paralyzed' : coinFlipStatus ? status === coinFlipStatus : miracleAroma ? ['asleep', 'burned', 'poisoned'].includes(status) : selectiveSlime ? ['burned', 'confused', 'poisoned'].includes(status) : vileplumeChoiceStatus ? ['asleep', 'burned', 'confused', 'poisoned'].includes(status) : xatuPsychicShift ? ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned'].includes(status) : delphoxMysticalTorch ? status === 'burned' : mareepFluffyPillow ? sourceIsActive && status === 'asleep' : torridWave ? sourceIsActive && status === 'burned' : blazikenFireBreath ? status === 'burned' : darkHoundoomFireBreath ? sourceIsActive && status === 'burned' : darkCrobatPoison ? sourceIsActive && status === 'poisoned' : headTrip ? sourceIsBenched && status === 'confused' : sourceIsActive && /^once during your turn(?: \(before your attack\))?, if this pokemon is (?:in the active spot|your active pokemon), you may make your opponent's active pokemon (?:now )?(?:asleep|confused|paralyzed|poisoned|burned)\.$/.test(text) && text.includes(status)))
        if (!source || !target || !ability || !supported) return 'That status ability cannot be used here.'
        if (drapionVstarVenomousVortex && state[viewerSide].usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (ariadosPoison && (!state[viewerSide].front.some((card) => card.currentHp > 0) || !state[viewerSide === 'player' ? 'opponent' : 'player'].front.some((card) => card.currentHp > 0))) return 'Poisonous Nest requires both Active Pokémon.'
        const usageKey = `${abilityIndex}:${ability.name}`
        if (source.abilityUses?.[usageKey] === state.turnNumber) return 'That ability has already been used this turn.'
        if (venusaurPureBody) {
          const statusSet = ['asleep', 'confused', 'paralyzed', 'poisoned']
          if (source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)) || !state[viewerSide].front.some((card) => card.currentHp > 0) || !state[viewerSide === 'player' ? 'opponent' : 'player'].front.some((card) => card.currentHp > 0)) return 'Venusaur requires both Active Pokémon and no Special Condition on itself.'
          for (const active of [...state[viewerSide].front, ...state[viewerSide === 'player' ? 'opponent' : 'player'].front]) active.statusConditions = (active.statusConditions || []).filter((condition) => !statusSet.includes(condition))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Venusaur's ${ability.name} to clear Special Conditions from both Active Pokémon.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
          return
        }
        if (victreebelConfusingPoison) {
          const side = state[viewerSide]
          if (!sourceIsActive && !sourceIsBenched || side.energy < 1 || side.selectedEnergy?.toLowerCase() !== 'grass') return 'Victreebel needs Grass Energy available to discard.'
          side.energy -= 1
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: ['confused', 'poisoned'] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} discarded a Grass Energy for Victreebel's ${ability.name}, Confusing and Poisoning ${target.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'confused' }
          return
        }
        if (hisuianTyphlosionHex) {
          const side = state[viewerSide]
          const energyIndex = side.hand.findIndex((card) => card.name.toLowerCase().includes('psychic energy'))
          if (energyIndex < 0 || !target || target.statusConditions?.includes('burned') && target.statusConditions.includes('confused')) return 'Supernatural Orb needs a Psychic Energy in hand and an opposing Active Pokémon that can receive both conditions.'
          const [discardedEnergy] = side.hand.splice(energyIndex, 1)
          side.discard.push(discardedEnergy)
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: ['burned', 'confused'] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} discarded a Psychic Energy for Hisuian Typhlosion's ${ability.name}, Burning and Confusing ${target.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
          return
        }
        if (xatuPsychicShift) {
          const transferSource = transferSourceId ? state[viewerSide].front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0 && card.statusConditions?.includes(status)) : undefined
          if (sourceIsActive || !sourceIsBenched || source.name.toLowerCase() !== 'xatu' || !transferSource || !target) return 'Psychic Shift needs Xatu on your Bench, a selected Active Pokémon condition, and an opposing Active Pokémon.'
          transferSource.statusConditions = (transferSource.statusConditions || []).filter((condition) => condition !== status)
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: [status] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Xatu's ${ability.name} to transfer ${status} from ${transferSource.name} to ${target.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
          return
        }
        if (unownYRecovery) {
          if (!sourceIsBenched || !target || !normalizeTcgBattleAbilityCardName(target.name).includes('unown') || target.currentHp >= target.hp || target.statusConditions?.includes('asleep')) return 'Unown Y needs a damaged Active Unown that is not already Asleep.'
          if (!isTcgBattleHealingPreventedForTarget(state, viewerSide, target)) target.currentHp = Math.min(target.hp, target.currentHp + 10)
          const statusEvents = applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'ownActive', statuses: ['asleep'] }], true)
          state.lastStatusEvents = statusEvents.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} on ${target.name}, removing 1 damage counter and making it Asleep.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
          return
        }
        if (drapionVstarVenomousVortex) {
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed', 'poisoned'] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          if (target.statusConditions?.includes('poisoned')) target.temporaryEffects = { ...target.temporaryEffects, poisonCheckupBonus: 20 }
          state[viewerSide].usedVstarPower = true
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Drapion VSTAR's Venomous Vortex on ${target.name}, making it Paralyzed and Poisoned.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'poisoned' }
          return
        }
      if (coinFlipStatus || darkHoundoomFireBreath || miracleAroma || selectiveSlime || vileplumeChoiceStatus) {
          if ((drapionPoisonClaws && source.statusConditions?.length) || (golduckPsyduckStep && source.statusConditions?.length) || ((miracleAroma || poisonPollen || text?.includes('affected by a special condition')) ? source.statusConditions?.length : !selectiveSlime && !vileplumeChoiceStatus && !igglybuffDreamDance && source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)))) return `${source.name} cannot use ${ability.name} while affected by a Special Condition.`
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          const affectsStatus = drapionPoisonClaws || poisonPollen || selectiveSlime || vileplumeChoiceStatus || vanilluxeBitterCold || golduckPsyduckStep ? result === 'heads' : !darkHoundoomFireBreath && !miracleAroma || result === 'heads'
          const affectedSide = miracleAroma || poisonPollen || selectiveSlime || result === 'heads' ? targetSide : viewerSide
          const affectedTarget = affectsStatus ? drapionPoisonClaws ? target : state[affectedSide].front.find((card) => card.currentHp > 0) : undefined
          if (affectsStatus && !affectedTarget) return 'The required Active Pokémon is unavailable.'
          if (drapionPoisonClaws && result === 'heads' && affectedTarget?.statusConditions?.includes('poisoned')) affectedTarget.temporaryEffects = { ...affectedTarget.temporaryEffects, poisonCheckupBonus: 20 }
          const events = affectedTarget ? applyTcgBattleStatusConditions(state, viewerSide, sourceId, affectedTarget.instanceId, [{ target: miracleAroma || poisonPollen || result === 'heads' ? 'opponent' : 'self', statuses: [coinFlipStatus || status] }], true) : []
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; ${result}${affectedTarget ? ` made ${affectedTarget.name} ${coinFlipStatus || status}` : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: affectedTarget?.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: coinFlipStatus || status }
          if (igglybuffDreamDance) settleTcgPvpAction(state, viewerSide)
          return
        }
        if ((blazikenFireBreath || hypnoSleepPendulum || bothActiveSleep || torridWave) && source.statusConditions?.length) return `${source.name} cannot use ${ability.name} while affected by a Special Condition.`
        if ((torridWave || drapionPoisonClaws) && !state[targetSide].front.some((card) => card.instanceId === transferSourceId && card.currentHp > 0)) return 'Choose an opposing Active Pokémon to Burn.'
        if (darkCrobatPoison && source.statusConditions?.length) return `${source.name} cannot use ${ability.name} while affected by a Special Condition.`
        const statusEvents = ariadosPoison
          ? [
              ...(!state[viewerSide].front[0].types.some((type) => normalizeTcgBattleAbilityCardName(type) === 'grass') ? applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'ownActive', statuses: ['poisoned'] }], true) : []),
              ...(!state[viewerSide === 'player' ? 'opponent' : 'player'].front[0].types.some((type) => normalizeTcgBattleAbilityCardName(type) === 'grass') ? applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true) : []),
            ]
          : bothActiveSleep
          ? [
              ...applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'self', statuses: ['asleep'] }], true),
              ...applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true),
            ]
          : applyTcgBattleStatusConditions(state, viewerSide, sourceId, target.instanceId, [{ target: headTrip ? 'ownActive' : 'opponent', statuses: [status] }], true)
        state.lastStatusEvents = statusEvents.map((event) => ({ ...event, id: randomUUID() }))
        if (torridWave && target.statusConditions?.includes('burned')) target.temporaryEffects = { ...target.temporaryEffects, burnCheckupBonus: 10 }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(ariadosPoison ? `${getTcgPvpSideName(state, viewerSide)} used Ariados's Poisonous Nest to Poison each non-Grass Active Pokémon.` : bothActiveSleep ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to make both Active Pokémon Asleep.` : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to make ${target.name} ${status}.`)
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
      })
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const source = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const ability = source?.abilities?.[abilityIndex]
      const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const headTrip = ability?.name === 'Head Trip' && text === 'once during your turn (before your attack), if haunter is on your bench, you may use this power. one of your active pokemon is now confused.'
      const poliwagSecondTurn = source?.name.toLowerCase() === 'poliwag' && text === "you can use this ability only if you go second. once during your first turn (before your attack), you may leave your opponent's active pokemon confused."
      const darkCrobatPoison = Boolean(ability && isTcgBattleDarkCrobatPoison(ability.text))
        const darkHoundoomFireBreath = Boolean(ability && isTcgBattleDarkHoundoomFireBreath(ability.text))
      const delphoxMysticalTorch = source?.name.toLowerCase() === 'delphox' && text === "once during your turn (before your attack), you may leave your opponent's active pokemon burned." || source?.name.toLowerCase() === 'typhlosion' && text === "once during your turn, you may make your opponent's active pokemon burned."
      const hisuianTyphlosionHex = source?.name.toLowerCase() === 'hisuian typhlosion' && text === "you must discard a psychic energy card from your hand in order to use this ability. once during your turn, you may make your opponent's active pokemon burned and confused."
      const blazikenFireBreath = source?.name.toLowerCase() === 'blaziken' && text === "once during your turn (before your attack), you may choose 1 of the defending pokemon. that pokemon is now burned. this power can't be used if blaziken is affected by a special condition."
      const torridWave = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'magmortarlvx' && text === "once during your turn (before your attack), if magmortar is your active pokemon, you may choose 1 of the defending pokemon. that pokemon is now burned. put 3 damage counters instead of 2 on that pokemon between turns. this power can't be used if magmortar is affected by a special condition."
      const miracleAroma = Boolean(ability && isTcgBattleVenusaurMiracleAroma(ability.text))
      const selectiveSlime = Boolean(ability && isTcgBattleCradilySelectiveSlime(ability.text))
      const vileplumeChoiceStatus = Boolean(ability && isTcgBattleVileplumeChoiceStatus(ability.text))
      const xatuPsychicShift = Boolean(ability && isTcgBattleXatuPsychicShift(ability.text))
      const unownYRecovery = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unowny' && text === 'once during your turn (before your attack), if unown y is on your bench, you may remove 1 damage counter from 1 of your active unown and that unown is now asleep.'
      const bothActiveSleep = ability?.name === 'Goodnight, Babies' && normalizeTcgBattleAbilityCardName(source?.name || '') === 'hypno' && text === 'once during your turn (before your attack), you may leave both active pokemon asleep.' || normalizeTcgBattleAbilityCardName(source?.name || '') === 'wigglytuff' && text === 'once during your turn (before your attack), you may use this power. each active pokemon (both yours and your opponent\'s) is now asleep. this power can\'t be used if wigglytuff is affected by a special condition.'
      const hypnoSleepPendulum = normalizeTcgBattleAbilityCardName(source?.name || '') === 'hypno' && text === "once during your turn (before your attack), if hypno is your active pokemon, you may make the defending pokemon asleep. this power can't be used if hypno is affected by a special condition."
      const ariadosPoison = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ariados' && text === 'once during your turn (before your attack), you may use this ability. both active pokemon (except for grass pokemon) are now poisoned.'
      const victreebelConfusingPoison = normalizeTcgBattleAbilityCardName(source?.name || '') === 'victreebel' && text === "once during your turn (before your attack), you may discard a grass energy attached to this pokemon. if you do, your opponent's active pokemon is now confused and poisoned."
      const venusaurPureBody = normalizeTcgBattleAbilityCardName(source?.name || '') === 'venusaur' && text === "once during your turn (before your attack), you may use this power. your active pokemon and the defending pokemon are no longer asleep, confused, paralyzed, or poisoned. this power can't be used if venusaur is asleep, confused, or paralyzed."
      const drapionPoisonClaws = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'drapionlvx' && Boolean(text?.includes('put 3 damage counters instead of 1 on that pokemon between turns'))
        const drapionVstarVenomousVortex = normalizeTcgBattleAbilityCardName(source?.name || '') === 'drapion vstar' && text === "during your turn, you may make your opponent's active pokemon paralyzed and poisoned. during pokemon checkup, put 3 damage counters on that pokemon instead of 1. (you can't use more than 1 vstar power in a game.)"
        const target = (torridWave || drapionPoisonClaws || drapionVstarVenomousVortex) && transferSourceId
        ? state.opponent.front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0)
        : unownYRecovery && transferSourceId
        ? state.player.front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0)
        : (headTrip ? state.player.front : state.opponent.front).find((card) => card.currentHp > 0)
      const coinFlipStatus = ability ? getTcgBattleCoinFlipStatusPower(ability.text) : null
      const igglybuffDreamDance = normalizeTcgBattleAbilityCardName(source?.name || '') === 'igglybuff' && coinFlipStatus === 'asleep' && text === "once during your turn (before your attack), you may flip a coin. if heads, your opponent's active pokemon is now asleep. if you use this ability, your turn ends."
      const vanilluxeBitterCold = normalizeTcgBattleAbilityCardName(source?.name || '') === 'vanilluxe' && coinFlipStatus === 'paralyzed'
      const golduckPsyduckStep = normalizeTcgBattleAbilityCardName(source?.name || '') === 'golduck' && coinFlipStatus === 'confused' && Boolean(text?.includes('if golduck is your active pokemon'))
      const houndoomFireBreath = source?.name.toLowerCase() === 'houndoom' && coinFlipStatus === 'burned' && text?.includes('this power can\'t be used if houndoom is affected by a special condition')
      const poisonPollen = ability?.name === 'Poison Pollen' && coinFlipStatus === 'poisoned'
      const sourceIsActive = state.player.front.some((card) => card.instanceId === sourceId)
      const sourceIsBenched = state.player.back.some((card) => card.instanceId === sourceId)
      const supported = Boolean(text && (drapionVstarVenomousVortex ? status === 'poisoned' : hisuianTyphlosionHex ? status === 'burned' : venusaurPureBody ? status === 'asleep' : victreebelConfusingPoison ? status === 'confused' : poliwagSecondTurn ? status === 'confused' && state.turnNumber === 1 && state.playerGoesSecond === true : unownYRecovery ? sourceIsBenched && status === 'asleep' : bothActiveSleep ? status === 'asleep' : hypnoSleepPendulum ? sourceIsActive && status === 'asleep' : ariadosPoison ? status === 'poisoned' : houndoomFireBreath ? status === 'burned' : golduckPsyduckStep ? sourceIsActive && status === 'confused' : vanilluxeBitterCold ? sourceIsActive && status === 'paralyzed' : coinFlipStatus ? status === coinFlipStatus : miracleAroma ? ['asleep', 'burned', 'poisoned'].includes(status) : selectiveSlime ? ['burned', 'confused', 'poisoned'].includes(status) : vileplumeChoiceStatus ? ['asleep', 'burned', 'confused', 'poisoned'].includes(status) : xatuPsychicShift ? ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned'].includes(status) : delphoxMysticalTorch ? status === 'burned' : torridWave ? sourceIsActive && status === 'burned' : blazikenFireBreath ? status === 'burned' : darkHoundoomFireBreath ? sourceIsActive && status === 'burned' : darkCrobatPoison ? sourceIsActive && status === 'poisoned' : headTrip ? sourceIsBenched && status === 'confused' : sourceIsActive && /^once during your turn(?: \(before your attack\))?, if this pokemon is (?:in the active spot|your active pokemon), you may make your opponent's active pokemon (?:now )?(?:asleep|confused|paralyzed|poisoned|burned)\.$/.test(text) && text.includes(status)))
      if (!source || !target || !ability || !supported) return { success: false, error: 'That status ability cannot be used here.' }
      if (drapionVstarVenomousVortex && state.player.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'That ability has already been used this turn.' }
      if (venusaurPureBody) {
        const statusSet = ['asleep', 'confused', 'paralyzed', 'poisoned']
        if (source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)) || !state.player.front.some((card) => card.currentHp > 0) || !state.opponent.front.some((card) => card.currentHp > 0)) return { success: false, error: 'Venusaur requires both Active Pokémon and no Special Condition on itself.' }
        for (const active of [...state.player.front, ...state.opponent.front]) active.statusConditions = (active.statusConditions || []).filter((condition) => !statusSet.includes(condition))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Venusaur's ${ability.name} cleared Special Conditions from both Active Pokémon.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
        await saveState(state)
        return { success: true, state }
      }
      if (victreebelConfusingPoison) {
        if ((!sourceIsActive && !sourceIsBenched) || state.player.energy < 1 || state.player.selectedEnergy?.toLowerCase() !== 'grass') return { success: false, error: 'Victreebel needs Grass Energy available to discard.' }
        state.player.energy -= 1
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: ['confused', 'poisoned'] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Discarded a Grass Energy for Victreebel's ${ability.name}, Confusing and Poisoning ${target.name}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'confused' }
        await saveState(state)
        return { success: true, state }
      }
      if (hisuianTyphlosionHex) {
        const energyIndex = state.player.hand.findIndex((card) => card.name.toLowerCase().includes('psychic energy'))
        if (energyIndex < 0 || !target || target.statusConditions?.includes('burned') && target.statusConditions.includes('confused')) return { success: false, error: 'Supernatural Orb needs a Psychic Energy in hand and an opposing Active Pokémon that can receive both conditions.' }
        const [discardedEnergy] = state.player.hand.splice(energyIndex, 1)
        state.player.discard.push(discardedEnergy)
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: ['burned', 'confused'] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Discarded a Psychic Energy for Hisuian Typhlosion's ${ability.name}, Burning and Confusing ${target.name}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
        await saveState(state)
        return { success: true, state }
      }
      if (xatuPsychicShift) {
        const transferSource = transferSourceId ? state.player.front.find((card) => card.instanceId === transferSourceId && card.currentHp > 0 && card.statusConditions?.includes(status)) : undefined
        if (sourceIsActive || !sourceIsBenched || source.name.toLowerCase() !== 'xatu' || !transferSource || !target) return { success: false, error: 'Psychic Shift needs Xatu on your Bench, a selected Active Pokémon condition, and an opposing Active Pokémon.' }
        transferSource.statusConditions = (transferSource.statusConditions || []).filter((condition) => condition !== status)
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: [status] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Xatu's ${ability.name} transferred ${status} from ${transferSource.name} to ${target.name}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
        await saveState(state)
        return { success: true, state }
      }
      if (unownYRecovery) {
        if (!sourceIsBenched || !target || !normalizeTcgBattleAbilityCardName(target.name).includes('unown') || target.currentHp >= target.hp || target.statusConditions?.includes('asleep')) return { success: false, error: 'Unown Y needs a damaged Active Unown that is not already Asleep.' }
        if (!isTcgBattleHealingPreventedForTarget(state, 'player', target)) target.currentHp = Math.min(target.hp, target.currentHp + 10)
        const statusEvents = applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'ownActive', statuses: ['asleep'] }], true)
        state.lastStatusEvents = statusEvents.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} removed 1 damage counter from ${target.name} and made it Asleep.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
        await saveState(state)
        return { success: true, state }
      }
      if (drapionVstarVenomousVortex) {
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed', 'poisoned'] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        if (target.statusConditions?.includes('poisoned')) target.temporaryEffects = { ...target.temporaryEffects, poisonCheckupBonus: 20 }
        state.player.usedVstarPower = true
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Drapion VSTAR's Venomous Vortex made ${target.name} Paralyzed and Poisoned.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'poisoned' }
        await saveState(state)
        return { success: true, state }
      }
      if (coinFlipStatus || darkHoundoomFireBreath || miracleAroma || selectiveSlime || vileplumeChoiceStatus) {
        if ((drapionPoisonClaws && source.statusConditions?.length) || (golduckPsyduckStep && source.statusConditions?.length) || ((miracleAroma || poisonPollen) ? source.statusConditions?.length : !selectiveSlime && !vileplumeChoiceStatus && !igglybuffDreamDance && source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)))) return { success: false, error: `${source.name} cannot use ${ability.name} while affected by a Special Condition.` }
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const affectsStatus = drapionPoisonClaws || houndoomFireBreath || poisonPollen || selectiveSlime || vileplumeChoiceStatus || vanilluxeBitterCold || golduckPsyduckStep ? result === 'heads' : !darkHoundoomFireBreath && !miracleAroma || result === 'heads'
        const affectedTarget = affectsStatus ? drapionPoisonClaws ? target : (houndoomFireBreath || poisonPollen || selectiveSlime || result === 'heads' ? state.opponent.front : state.player.front).find((card) => card.currentHp > 0) : undefined
        if (affectsStatus && !affectedTarget) return { success: false, error: 'The required Active Pokémon is unavailable.' }
        if (drapionPoisonClaws && result === 'heads' && affectedTarget?.statusConditions?.includes('poisoned')) affectedTarget.temporaryEffects = { ...affectedTarget.temporaryEffects, poisonCheckupBonus: 20 }
        const events = affectedTarget ? applyTcgBattleStatusConditions(state, 'player', sourceId, affectedTarget.instanceId, [{ target: houndoomFireBreath || miracleAroma || poisonPollen || result === 'heads' ? 'opponent' : 'self', statuses: [coinFlipStatus || status] }], true) : []
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} flipped ${result}${affectedTarget ? `; ${affectedTarget.name} became ${coinFlipStatus || status}` : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: affectedTarget?.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: coinFlipStatus || status }
        if (igglybuffDreamDance) afterPlayerAction(state)
        await saveState(state)
        return { success: true, state }
      }
      if ((blazikenFireBreath || hypnoSleepPendulum || bothActiveSleep || torridWave) && source.statusConditions?.length) return { success: false, error: `${source.name} cannot use ${ability.name} while affected by a Special Condition.` }
      if ((torridWave || drapionPoisonClaws) && !state.opponent.front.some((card) => card.instanceId === transferSourceId && card.currentHp > 0)) return { success: false, error: 'Choose an opposing Active Pokémon to Burn.' }
      if (darkCrobatPoison && source.statusConditions?.length) return { success: false, error: `${source.name} cannot use ${ability.name} while affected by a Special Condition.` }
      if (ariadosPoison && (!state.player.front.some((card) => card.currentHp > 0) || !state.opponent.front.some((card) => card.currentHp > 0))) return { success: false, error: 'Poisonous Nest requires both Active Pokémon.' }
      const statusEvents = ariadosPoison
        ? [
            ...(!state.player.front[0].types.some((type) => normalizeTcgBattleAbilityCardName(type) === 'grass') ? applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'ownActive', statuses: ['poisoned'] }], true) : []),
            ...(!state.opponent.front[0].types.some((type) => normalizeTcgBattleAbilityCardName(type) === 'grass') ? applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true) : []),
          ]
        : bothActiveSleep
        ? [
            ...applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'self', statuses: ['asleep'] }], true),
            ...applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true),
          ]
        : applyTcgBattleStatusConditions(state, 'player', sourceId, target.instanceId, [{ target: headTrip ? 'ownActive' : 'opponent', statuses: [status] }], true)
      state.lastStatusEvents = statusEvents.map((event) => ({ ...event, id: randomUUID() }))
      if (torridWave && target.statusConditions?.includes('burned')) target.temporaryEffects = { ...target.temporaryEffects, burnCheckupBonus: 10 }
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(ariadosPoison ? `Ariados's Poisonous Nest Poisoned each non-Grass Active Pokémon.` : bothActiveSleep ? `${source.name}'s ${ability.name} made both Active Pokémon Asleep.` : `${source.name}'s ${ability.name} made ${target.name} ${status}.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that status ability.' }
  }
}
