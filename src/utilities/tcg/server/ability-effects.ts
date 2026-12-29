import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  isTcgBattleLopunnyBigJump,
  applyTcgWeaknessAndResistance,
  getTcgBattlePokemonSwapPower,
  getTcgBattleAbilityDamageCounterEffect,
  getTcgBattleAbilityDamageCounterMoveEffect,
  getTcgBattleRemainingPrizeCount,
  isTcgBattleTentacoolCowardice,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleDamageCounterMovementBlocked,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleAbilityEffectBlockedByTeamAbility,
  isTcgBattleBenchDamageCounterBlockedByAbility,
  normalizeTcgBattleAbilityText,
  getTcgBattleWinner,
  flipTcgBattleSide,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardSummary,
  type TcgBattleSide,
  type TcgBattleState,
  type TcgPvpSharedBattleState,
} from '@/utilities/tcg/tcg-battle'
import { PVP_ACTION_TIMEOUT_MS } from './battle-types'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  clearDamageEvents,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
  isTcgBattleUnownVanish,
  isTcgBattleIgglybuffGaze,
  isTcgBattleGardevoirImprison,
  isTcgBattleElekidPlayfulPunch,
  hasOnlyTcgBattlePokemonPower,
} from './card-events'
import { promoteOpponentIfNeeded, requirePlayerPromotionIfNeeded } from './turn-effects'

export function resolveTcgBattlePokemonSwapPower(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  sourceId: string,
  abilityIndex: number,
  replacementCardId: string,
): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  if (!source) return 'That Pokémon is no longer in play.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const ability = source.abilities?.[abilityIndex]
  const power = ability && getTcgBattlePokemonSwapPower(ability.text)
  if (!ability || !power) return 'That Pokémon cannot use this Power.'
  const normalizeName = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  if (power.sourceName ? normalizeName(source.name) !== normalizeName(power.sourceName) : !normalizeName(source.name).includes(normalizeName(power.pokemonName))) return 'That Pokémon does not match this Power.'
  if (power.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId) || power.firstTurnOnly && state.turnNumber !== 1) return 'Ditto can use Transform only from the Active Spot during your first turn.'
  if (power.afterRetreat && (state.lastAction?.kind !== 'retreat' || state.lastAction.side !== sideKey || state.lastAction.frontId !== source.instanceId || !side.back.some((card) => card.instanceId === source.instanceId))) return "Zero to Hero is available only after Palafin retreats from the Active Spot."
  const usageKey = power.sharedUse === false ? `${abilityIndex}:${ability.name}` : `shared:${power.powerName}`
  if (power.sharedUse !== false && [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber) || source.abilityUses?.[usageKey] === state.turnNumber) return `You already used ${power.powerName} this turn.`
  const replacementZone = power.replacementZone || 'deck'
  const replacementPool = side[replacementZone]
  const isEligibleReplacement = (card: TcgBattleCardSummary) =>
    (power.allowedNames ? power.allowedNames.some((name) => normalizeName(name) === normalizeName(card.name)) : normalizeName(card.name).includes(normalizeName(power.pokemonName))) &&
    !power.excludedNames?.some((name) => normalizeName(name) === normalizeName(card.name)) &&
    (!power.basicOnly || card.subtypes.some((subtype) => normalizeName(subtype) === 'basic')) &&
    (!power.stage1Only || card.subtypes.some((subtype) => normalizeName(subtype) === 'stage1')) &&
    (!power.pokemonVOnly || card.subtypes.some((subtype) => ['v', 'pokemonv'].includes(normalizeName(subtype)))) &&
    (!power.excludePokemonEx || !card.subtypes.some((subtype) => ['ex', 'pokemonex'].includes(normalizeName(subtype))))
  const replacementIndex = replacementPool.findIndex((card) => card.id === replacementCardId && isEligibleReplacement(card))
  if (replacementIndex < 0) return `Choose a matching Pokémon from your ${replacementZone === 'discard' ? 'discard pile' : 'deck'}.`

  const damage = power.resetReplacement ? 0 : Math.max(0, source.hp - source.currentHp)
  if (replacementPool[replacementIndex].hp <= damage) return 'That Pokémon would be Knocked Out by the damage it inherits.'
  const previousCard = toTcgBattleCardSummary(source)
  const [replacement] = replacementPool.splice(replacementIndex, 1)
  if (replacementZone === 'deck') side.deck.unshift(previousCard)
  if (replacementZone === 'hand') side.hand.push(createTcgBattleCardState(previousCard, side.hand.length))
  if (power.discardSource) side.discard.push({ ...previousCard, instanceId: randomUUID(), currentHp: source.hp, abilityUses: undefined })
  const preserved = {
    instanceId: source.instanceId,
    currentHp: Math.max(0, replacement.hp - damage),
    playedToBenchTurn: power.resetReplacement ? state.turnNumber : source.playedToBenchTurn,
    statusConditions: power.resetReplacement ? [] : source.statusConditions,
    incomingAttackModifier: power.resetReplacement ? undefined : source.incomingAttackModifier,
    temporaryEffects: power.resetReplacement ? [] : source.temporaryEffects,
    markers: power.resetReplacement ? [] : source.markers,
    evolutionStack: power.resetReplacement ? [] : source.evolutionStack,
    abilityUses: { ...source.abilityUses, [usageKey]: state.turnNumber },
  }
  Object.assign(source, replacement, preserved)
  if (replacementZone === 'deck') shuffleTcgBattleDeck(side)
  const replacementZoneLabel = replacementZone === 'discard' ? 'discard pile' : replacementZone === 'hand' ? 'hand' : 'deck'
  state.log.unshift(`${source.name}'s ${ability.name} switched it with ${replacement.name} from the ${replacementZoneLabel}${power.discardSource ? '; Ditto was discarded' : ''}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'pokemonSwap' }
  return undefined
}

export function resolveTcgBattleDamageCounterAbility(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  sourceId: string,
  abilityIndex: number,
  targetId: string,
  discardCardIds: string[] = [],
  counterTargetIds?: string[],
): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  if (!source) return 'That Pokémon is no longer in play.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const ability = source.abilities?.[abilityIndex]
  const effect = ability && getTcgBattleAbilityDamageCounterEffect(ability.text)
  if (!ability || !effect) return 'That damage-counter Ability is unavailable.'
  if (effect.vstar && side.usedVstarPower) return 'You have already used a VSTAR Power this game.'
  if (effect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) return 'That Pokémon must be Active to use this Ability.'
  if (effect.sourceBenchOnly && !side.back.some((card) => card.instanceId === source.instanceId)) return 'This Ability can only be used while its Pokémon is on the Bench.'
  if (effect.specialConditionGate && source.statusConditions?.length) return `${source.name} cannot use ${ability.name} while affected by a Special Condition.`
  if (effect.discardHandForSelfCounters && targetId !== sourceId) return 'Choose Banette as the target of Temper Tantrum.'
  if (effect.requiresOtherActiveName && !side.front.some((card) => card.instanceId !== source.instanceId && card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).includes(effect.requiresOtherActiveName!))) return `Another Active Pokémon must be ${effect.requiresOtherActiveName}.`
  if (effect.requiresNameInPlay && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).includes(effect.requiresNameInPlay!))) return `You need ${effect.requiresNameInPlay} in play to use this Ability.`
  if (effect.requiresNameInPlay && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).includes(effect.requiresNameInPlay!))) return `You need ${effect.requiresNameInPlay} in play to use this Ability.`
  if (effect.benchToActiveOnly && !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === sideKey && event.targetId === source.instanceId)) return 'That Ability can only be used when this Pokémon moves from the Bench to the Active Spot.'
  const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' }
  if (effect.energyType && (side.energy < 1 || side.selectedEnergy?.toLowerCase() !== energyTypes[effect.energyType])) return `You need a Basic ${energyTypes[effect.energyType]} Energy in the shared Energy pool.`
  const targetSideKey = effect.discardHandForSelfCounters || effect.ownTargets ? sideKey : sideKey === 'player' ? 'opponent' : 'player'
  const legalTargets = (effect.defendingOnly ? state[targetSideKey].front : effect.benchOnly ? state[targetSideKey].back : [...state[targetSideKey].front, ...state[targetSideKey].back]).filter((card) => (!effect.damagedTargetOnly || card.currentHp < card.hp) && (!effect.requiredTargetSubtype || card.subtypes.some((subtype) => subtype.toLowerCase() === effect.requiredTargetSubtype)) && (!effect.requiredTargetMarker || card.name.includes('δ') || card.name.toLowerCase().includes('delta')) && (!effect.excludedTargetName || !card.name.toLowerCase().includes(effect.excludedTargetName)))
  const assignedTargets = effect.distributeCounters ? counterTargetIds?.map((id) => legalTargets.find((card) => card.instanceId === id && card.currentHp > 0)) : undefined
  if (effect.distributeCounters && (!assignedTargets || assignedTargets.length !== effect.count || assignedTargets.some((card) => !card))) return `Choose exactly ${effect.count} opposing Pokémon targets for the damage counters.`
  if (effect.fixedTargetCount && effect.fixedCountersPerTarget && assignedTargets) {
    const counts = new Map<string, number>()
    for (const assigned of assignedTargets) if (assigned) counts.set(assigned.instanceId, (counts.get(assigned.instanceId) || 0) + 1)
    if (counts.size !== effect.fixedTargetCount || [...counts.values()].some((count) => count !== effect.fixedCountersPerTarget)) return `Choose ${effect.fixedTargetCount} different Benched Pokémon and assign ${effect.fixedCountersPerTarget} counters to each.`
  }
  const target = legalTargets.find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!effect.ownTargets && !effect.spreadToAllOpponents && !effect.distributeCounters && target && isTcgBattleAbilityEffectBlockedByTeamAbility(target, targetSideKey, state)) return `${target.name} is protected from opposing Ability effects.`
  if (!effect.ownTargets && !effect.distributeCounters && target && targetSideKey !== sideKey && isTcgBattleBenchDamageCounterBlockedByAbility(target, targetSideKey, state)) return `${target.name} is protected from opposing damage-counter Abilities.`
  const spreadTargets = effect.spreadToAllOpponents ? legalTargets.filter((card) => card.currentHp > 0 && (effect.ownTargets || !isTcgBattleAbilityEffectBlockedByTeamAbility(card, targetSideKey, state) && !(targetSideKey !== sideKey && isTcgBattleBenchDamageCounterBlockedByAbility(card, targetSideKey, state)))) : []
  if (!target && !spreadTargets.length && !effect.distributeCounters || effect.spreadToAllOpponents && !spreadTargets.length || effect.distributeCounters && !assignedTargets?.length) return `Choose a legal ${effect.ownTargets ? 'friendly' : 'opposing'} Pokémon.`
  if (effect.distributeCounters && assignedTargets?.some((assigned) => assigned && (isTcgBattleAbilityEffectBlockedByTeamAbility(assigned, targetSideKey, state) || targetSideKey !== sideKey && isTcgBattleBenchDamageCounterBlockedByAbility(assigned, targetSideKey, state)))) return 'One of those Pokémon is protected from opposing Ability effects.'
  if (effect.counterRemoval && target && isTcgBattleHealingPreventedForTarget(state, targetSideKey, target)) return `${target.name} can't be healed.`
  const discardedCards = effect.discardHandForSelfCounters ? side.hand.filter((card) => discardCardIds.includes(card.instanceId)) : []
  if (effect.discardHandForSelfCounters && (discardedCards.length !== discardCardIds.length || discardedCards.length < 1)) return 'Choose at least one card in your hand to discard for Temper Tantrum.'
  const discardedSingleCard = effect.discardSingleCardFromHand ? side.hand.filter((card) => discardCardIds.includes(card.instanceId)) : []
  if (effect.discardSingleCardFromHand && (discardedSingleCard.length !== 1 || discardCardIds.length !== 1)) return 'Choose exactly one card in your hand to discard for this Power.'
  if (effect.counterRemoval && target!.currentHp >= target!.hp) return 'Choose a damaged Defending Pokémon.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'That Ability has already been used this turn.'
  if (effect.discardSingleCardFromHand) {
    side.hand = side.hand.filter((card) => card.instanceId !== discardedSingleCard[0].instanceId)
    side.discard.push(discardedSingleCard[0])
  }
  if (effect.mysteriousPotion) {
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    if (result === 'heads') {
      const healingPrevented = isTcgBattleHealingPreventedForTarget(state, sideKey, target!)
      const healed = healingPrevented ? 0 : Math.min(90, target!.hp - target!.currentHp)
      target!.currentHp += healed
      state.log.unshift(`${source.name}'s ${ability.name} flipped heads${healingPrevented ? `, but healing was prevented for ${target!.name}` : ` and healed ${healed} damage from ${target!.name}`}.`)
      state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'heal' }
      state.lastDamageEvents = []
      state.lastDamageEvent = undefined
      return undefined
    }
    clearDamageEvents(state)
    target!.currentHp = Math.max(0, target!.currentHp - 30)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target!.instanceId, targetSide: sideKey, damage: 30, reason: 'ability' })
    state.log.unshift(`${source.name}'s ${ability.name} flipped tails and put 3 damage counters on ${target!.name}.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'counterDamage' }
    return undefined
  }
  let coinResult: 'heads' | 'tails' | undefined
  if (effect.coinFlip) {
    clearDamageEvents(state)
    coinResult = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: sideKey, results: [coinResult], heads: coinResult === 'heads' ? 1 : 0, tails: coinResult === 'tails' ? 1 : 0, purpose: 'effect' })
    if (coinResult === 'tails') {
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(effect.discardSingleCardFromHand ? `${source.name}'s ${ability.name} discarded a card, flipped tails, and placed no damage counters.` : effect.discardOpposingEnergy ? `${source.name}'s ${ability.name} flipped tails; no Energy changed hands.` : `${source.name}'s ${ability.name} flipped tails; no damage counters were placed.`)
      state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: effect.discardOpposingEnergy ? 'energyDiscard' : 'counterDamage' }
      return undefined
    }
  }
  if (effect.energyType) side.energy -= 1
  if (effect.vstar) side.usedVstarPower = true
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  const damageTargets = effect.distributeCounters ? [...new Set(assignedTargets!.filter((card): card is NonNullable<typeof card> => Boolean(card)))] : effect.spreadToAllOpponents ? spreadTargets : [target!]
  let discardedOpposingEnergy = false
  if (effect.discardOpposingEnergy) {
    const opponentSide = state[targetSideKey]
    if (opponentSide.energy > 0) {
      opponentSide.energy -= 1
      discardedOpposingEnergy = true
    }
  }
  else if (effect.counterRemoval) target!.currentHp = Math.min(target!.hp, target!.currentHp + effect.count * 10)
  else if (effect.discardHandForSelfCounters) {
    side.hand = side.hand.filter((card) => !discardCardIds.includes(card.instanceId))
    side.discard.push(...discardedCards)
    source.currentHp = Math.max(0, source.currentHp - discardedCards.length * 10)
  }
  else if (effect.distributeCounters) for (const [index, assigned] of assignedTargets!.entries()) assigned!.currentHp = Math.max(0, assigned!.currentHp - 10)
  else for (const damageTarget of damageTargets) damageTarget.currentHp = Math.max(0, damageTarget.currentHp - effect.count * 10)
  if (effect.selfKnockout) source.currentHp = 0
  if (effect.shuffleSource) {
    const activeIndex = side.front.findIndex((card) => card.instanceId === sourceId)
    const benchIndex = side.back.findIndex((card) => card.instanceId === sourceId)
    const shuffledSource = activeIndex >= 0 ? side.front.splice(activeIndex, 1)[0] : benchIndex >= 0 ? side.back.splice(benchIndex, 1)[0] : undefined
    if (shuffledSource) {
      side.deck.push(...(shuffledSource.evolutionStack || []), toTcgBattleCardSummary(shuffledSource))
      shuffleTcgBattleDeck(side)
    }
  }
  const dealt = effect.discardHandForSelfCounters ? discardedCards.length * 10 : effect.directDamage || effect.count * 10
  state.log.unshift(effect.distributeCounters && effect.selfKnockout ? `${source.name}'s ${ability.name} was Knocked Out after distributing ${effect.count} damage counters among ${damageTargets.map((card) => card.name).join(', ')}.` : effect.distributeCounters ? `${source.name}'s ${ability.name} distributed ${effect.count} damage counters among ${damageTargets.map((card) => card.name).join(', ')}.` : effect.discardSingleCardFromHand ? `${source.name}'s ${ability.name} discarded a card, flipped heads, and put ${effect.count} damage counters on ${target!.name}.` : effect.discardHandForSelfCounters ? `${source.name}'s ${ability.name} discarded ${discardedCards.length} card${discardedCards.length === 1 ? '' : 's'} and put ${discardedCards.length} damage counter${discardedCards.length === 1 ? '' : 's'} on itself.` : effect.discardOpposingEnergy ? `${source.name}'s ${ability.name} flipped heads${discardedOpposingEnergy ? effect.returnOpposingEnergy ? ', returning one Energy to hand (modeled as -1 shared Energy)' : ' and discarded 1 shared Energy from the opponent' : ', but the opponent had no Energy to move'}.` : effect.counterRemoval ? `${source.name}'s ${ability.name} removed up to ${effect.count} damage counters from ${target!.name}.` : effect.selfKnockout ? `${source.name}'s ${ability.name} put ${effect.count} damage counters on ${target!.name}; ${source.name} was Knocked Out by its own Ability.` : effect.spreadToAllOpponents ? `${source.name}'s ${ability.name} put ${effect.count} damage counter${effect.count === 1 ? '' : 's'} on each opposing Pokémon.` : effect.directDamage ? `${source.name}'s ${ability.name} did ${effect.directDamage} damage to ${target!.name}.` : `${source.name}'s ${ability.name}${coinResult ? ` flipped heads and` : ''} put ${effect.count} damage counter${effect.count === 1 ? '' : 's'} on ${effect.ownTargets ? `friendly ${target!.name}` : target!.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: effect.spreadToAllOpponents ? undefined : targetId, abilityName: ability.name, abilityEffect: effect.discardOpposingEnergy ? 'energyDiscard' : effect.counterRemoval ? 'heal' : 'counterDamage' }
  state.lastDamageEvents = effect.counterRemoval || effect.discardOpposingEnergy ? [] : effect.distributeCounters ? [...new Set(assignedTargets!.filter((card): card is NonNullable<typeof card> => Boolean(card)))].map((card) => ({ id: randomUUID(), sourceId, targetId: card.instanceId, targetSide: targetSideKey, damage: assignedTargets!.filter((assigned) => assigned?.instanceId === card.instanceId).length * 10, reason: 'ability' as const })) : [{ id: randomUUID(), sourceId, targetId: effect.discardHandForSelfCounters ? source.instanceId : effect.spreadToAllOpponents ? damageTargets[0]?.instanceId : targetId, targetSide: targetSideKey, damage: dealt, reason: 'ability' as const }]
  state.lastDamageEvent = state.lastDamageEvents[0] || null
  return undefined
}

export function resolveTcgBattleDamageCounterMoveAbility(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, fromId: string, toId: string, counterCount: number): string | undefined {
  if (isTcgBattleDamageCounterMovementBlocked(state)) return 'Damage counters cannot be moved while Patrat is in play.'
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  if (!source) return 'That Pokémon is no longer in play.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const ability = source.abilities?.[abilityIndex]
  const effect = ability && getTcgBattleAbilityDamageCounterMoveEffect(ability.text)
  if (!ability || !effect) return 'That damage-counter moving Ability is unavailable.'
  if (effect.benchPlayOnly && (source.playedToBenchTurn !== state.turnNumber || state.lastAction?.kind !== 'bench' || state.lastAction.side !== sideKey || state.lastAction.frontId !== source.instanceId)) return 'This Ability can only be used when this Pokémon is played from your hand to the Bench.'
  const absolCursedEyes = normalizeTcgBattleAbilityCardName(source.name) === 'absol' && ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand onto your bench, you may move 3 damage counters from 1 of your opponent's pokemon to another of his or her pokemon."
  if (absolCursedEyes && source.playedToBenchTurn !== state.turnNumber) return 'Cursed Eyes can only be used when Absol is played from hand onto the Bench.'
  if (effect.blockedStatuses ? source.statusConditions?.some((status) => effect.blockedStatuses!.includes(status)) : effect.blockedBySpecialCondition && source.statusConditions?.length) return 'This Pokémon cannot use this Ability while affected by a Special Condition.'
  if (effect.opponentRemainingPrizesAtMost !== undefined && getTcgBattleRemainingPrizeCount(state, sideKey === 'player' ? 'opponent' : 'player') > effect.opponentRemainingPrizesAtMost) return 'Your opponent has too many Prize cards remaining for this Ability.'
  if (effect.minimumSourceHp && source.currentHp < effect.minimumSourceHp) return 'This Pokémon needs more than 10 HP remaining to use this Ability.'
  if (effect.activeOnly && !side.front.some((card) => card.instanceId === sourceId)) return 'That Pokémon must be Active to use this Ability.'
  if (effect.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(effect.requiredName!))) return `You need ${effect.requiredName} in play to use this Ability.`
  if (effect.requiresDarknessEnergy && (side.energy < 1 || side.selectedEnergy?.toLowerCase() !== 'darkness')) return 'You need Darkness Energy in the shared Energy pool; this approximates Energy attached to Munkidori.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (!effect.repeatable && source.abilityUses?.[usageKey] === state.turnNumber) return 'That Ability has already been used this turn.'
  const allCards = [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]
  const ownCards = [...side.front, ...side.back]
  const opposingCards = [...state[sideKey === 'player' ? 'opponent' : 'player'].front, ...state[sideKey === 'player' ? 'opponent' : 'player'].back]
  const fromPool = effect.opponentToOpponent ? opposingCards : effect.ownToOpponent || effect.ownToOwn ? ownCards : allCards
  const toPool = effect.opponentToOpponent || effect.ownToOpponent ? opposingCards : effect.ownToOwn ? ownCards : allCards
  const from = fromPool.find((card) => card.instanceId === fromId && card.currentHp > 0 && card.currentHp < card.hp && (!effect.pokemonSpOnly || card.subtypes.some((subtype) => ['sp', 'pokemon sp'].includes(subtype.toLowerCase()))) && (!effect.pokemonType || card.types.some((type) => type.toLowerCase() === effect.pokemonType)) && (!effect.sourceNameContains || card.name.toLowerCase().includes(effect.sourceNameContains)) && (!effect.sourceSelf || card.instanceId === sourceId))
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const to = toPool.find((card) => card.instanceId === toId && card.currentHp > 0 && card.instanceId !== fromId && (!effect.targetActiveOnly || state[opposingSideKey].front.some((active) => active.instanceId === card.instanceId)) && (!effect.pokemonSpOnly || card.subtypes.some((subtype) => ['sp', 'pokemon sp'].includes(subtype.toLowerCase()))) && (!effect.pokemonType || card.types.some((type) => type.toLowerCase() === effect.pokemonType)) && (!effect.targetSelf || card.instanceId === sourceId) && (!effect.targetNameContains || card.name.toLowerCase().includes(effect.targetNameContains)))
  const opposingBoard = [...state[opposingSideKey].front, ...state[opposingSideKey].back]
  if (from && opposingBoard.some((card) => card.instanceId === from.instanceId && isTcgBattleAbilityEffectBlockedByTeamAbility(card, opposingSideKey, state)) || to && opposingBoard.some((card) => card.instanceId === to.instanceId && isTcgBattleAbilityEffectBlockedByTeamAbility(card, opposingSideKey, state))) return 'That Pokémon is protected from opposing Ability effects.'
  if (effect.targetSelf && toId !== sourceId) return 'This Ability moves the counter to its holder.'
  if (!from || !to || !Number.isInteger(counterCount) || Math.floor((from.hp - from.currentHp) / 10) < counterCount || counterCount < 1 || counterCount > effect.maxCounters || effect.allCounters && counterCount !== Math.floor((from.hp - from.currentHp) / 10) || effect.preventKnockout && to.currentHp <= counterCount * 10) return 'Choose a damaged Pokémon and a legal counter amount.'
  const fromOwnSide = [...side.front, ...side.back].some((card) => card.instanceId === fromId)
  const toOwnSide = [...side.front, ...side.back].some((card) => card.instanceId === toId)
  if (effect.ownToOpponent && (!fromOwnSide || toOwnSide) || effect.ownToOwn && (!fromOwnSide || !toOwnSide) || effect.opponentToOpponent && (fromOwnSide || toOwnSide)) return 'Choose Pokémon on the required sides for this Ability.'
  const toSideKey = toOwnSide ? sideKey : opposingSideKey
  if (to && toSideKey !== sideKey && isTcgBattleBenchDamageCounterBlockedByAbility(to, toSideKey, state)) return `${to.name} is protected from opposing damage-counter Abilities.`
  from.currentHp += counterCount * 10
  to.currentHp -= counterCount * 10
  if (!effect.repeatable) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${ability.name} moved ${counterCount} damage counter${counterCount === 1 ? '' : 's'} from ${from.name} to ${to.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: toId, abilityName: ability.name, abilityEffect: 'counterDamage' }
  return undefined
}

export function isTcgBattleDiscardToHandPrevented(state: TcgBattleState, recoveringSideKey: TcgBattleSide): boolean {
  const opponentSide = state[recoveringSideKey === 'player' ? 'opponent' : 'player']
  return [...opponentSide.front, ...opponentSide.back].some((card) => card.currentHp > 0
    && normalizeTcgBattleAbilityCardName(card.name) === 'toedscruel'
    && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent])
    && card.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "cards in your opponent's discard pile can't be put into their hand by an effect of your opponent's abilities or trainer cards."))
}

export function getTcgPvpPromotionQueue(
  state: TcgPvpSharedBattleState,
  actingSide: TcgBattleSide,
) {
  compactTcgBattleBoard(state.player)
  compactTcgBattleBoard(state.opponent)
  const queue: TcgBattleSide[] = []
  const defender = flipTcgBattleSide(actingSide)
  for (const sideKey of [defender, actingSide]) {
    const side = state[sideKey]
    const desiredFrontCount = Math.min(3, side.front.length + side.back.length)
    const missing = Math.max(0, desiredFrontCount - side.front.length)
    for (let index = 0; index < missing; index += 1) queue.push(sideKey)
  }
  return queue
}

export function resolveTcgBattleIgglybuffGaze(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string): string | undefined {
  const side = state[sideKey]
  const opponentSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleIgglybuffGaze(source.name, ability.text) || isTcgBattleGardevoirImprison(source.name, ability.text)) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const imprison = Boolean(source && ability && isTcgBattleGardevoirImprison(source.name, ability.text))
  const target = [...opponentSide.front, ...opponentSide.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
  const sourceActive = Boolean(source && side.front.some((card) => card.instanceId === source.instanceId))
  if (state.phase !== 'battle' || state.activeSide !== sideKey || !source || !ability || abilityIndex < 0 || !target || (imprison ? !sourceActive || source.statusConditions?.length : !opponentSide.back.some((card) => card.instanceId === targetId) || !hasOnlyTcgBattlePokemonPower(target))) return imprison ? 'Gardevoir ex must be Active and free of Special Conditions, and you must choose an opposing Pokémon.' : "Choose an opposing Benched Pokémon with a Pokémon Power."
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return "Igglybuff's Gaze has already been used this turn."
  target.temporaryEffects = imprison ? { ...target.temporaryEffects, imprisonMarker: true } : { ...target.temporaryEffects, pokemonPowerSuppression: { remainingTurns: 1 } }
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.consecutivePasses = 0
  state.log.unshift(imprison ? `${source.name}'s ${ability.name} put an Imprison marker on ${target.name}; its Poké-Powers and Poké-Bodies are suppressed.` : `${source.name}'s ${ability.name} stopped ${target.name}'s Pokémon Power until the end of this turn. The effect ends if ${target.name} leaves the Bench.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'abilitySuppression' }
  return undefined
}

export function resolveTcgBattleElekidPlayfulPunch(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string): string | undefined {
  const side = state[sideKey]
  const targetSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const targetSide = state[targetSideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleElekidPlayfulPunch(source.name, ability.text)) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const target = targetSide.front.find((card) => card.currentHp > 0)
  if (state.phase !== 'battle' || state.activeSide !== sideKey || !source || !ability || abilityIndex < 0 || !target) return 'That Power cannot be used right now.'
  if (source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return `${source.name} cannot use ${ability.name} while Asleep, Confused, or Paralyzed.`
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return `${ability.name} has already been used this turn.`
  clearDamageEvents(state)
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  let damage = 0
  if (result === 'heads') {
    damage = applyTcgWeaknessAndResistance(source, target, 20, { targetIsActive: true, state, targetSide: targetSideKey })
    target.currentHp -= damage
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: targetSideKey, damage, reason: 'ability' })
  }
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.consecutivePasses = 0
  state.log.unshift(`${sideKey === 'player' ? 'You' : 'Opponent'} used ${source.name}'s ${ability.name}, flipped ${result}${result === 'heads' ? `, and did ${damage} damage to ${target.name}` : ''}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, targetId: result === 'heads' ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'directDamage' }
  return undefined
}

export function resolveTcgBattleTentacoolCowardice(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const isTentacool = normalizeTcgBattleAbilityCardName(source?.name || '') === 'tentacool' && Boolean(ability && isTcgBattleTentacoolCowardice(ability.text))
  const isLopunny = normalizeTcgBattleAbilityCardName(source?.name || '') === 'lopunny' && Boolean(ability && isTcgBattleLopunnyBigJump(ability.text))
  if (state.phase !== 'battle' || state.activeSide !== sideKey || !source || !ability || (!isTentacool && !isLopunny)) return 'This Pokémon cannot use its return Ability right now.'
  if (isTentacool && (source.playedToBenchTurn === state.turnNumber || source.playedToFrontTurn === state.turnNumber)) return 'Tentacool cannot use Cowardice the turn it entered play.'
  if (isTentacool && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Tentacool cannot use Cowardice while Asleep, Confused, or Paralyzed.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (isLopunny && source.abilityUses?.[usageKey] === state.turnNumber) return 'Lopunny has already used Big Jump this turn.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (side.front.some((card) => card.instanceId === sourceId) && ![...side.front, ...side.back].some((card) => card.instanceId !== sourceId && card.currentHp > 0)) return 'It cannot return to hand while it is your last Pokémon in play.'
  if (isLopunny) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  const returnedCards = [...(source.evolutionStack || []), toTcgBattleCardSummary(source)]
  side.front = side.front.filter((card) => card.instanceId !== sourceId)
  side.back = side.back.filter((card) => card.instanceId !== sourceId)
  side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  compactTcgBattleBoard(side)
  if (side.front.length < 3 && side.back.length > 0) {
    if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
    else {
      state.pendingPromotion = sideKey
      state.phase = 'promotion'
    }
  }
  state.consecutivePasses = 0
  state.log.unshift(`${source.name}'s ${ability.name} returned it${source.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand. Individual attached Energy is not tracked by this battle format.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
  return undefined
}

export function resolveTcgBattleUnownVanish(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleUnownVanish(source.name, ability.text)) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  if (state.phase !== 'battle' || state.activeSide !== sideKey || !source || abilityIndex < 0 || !ability || state.lastAction?.kind !== 'bench' || state.lastAction.side !== sideKey || state.lastAction.frontId !== sourceId) return 'Unown V can only use Vanish when it is played from your hand.'
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target || target.instanceId === source.instanceId || !target.name.toLowerCase().includes('unown')) return 'Choose another living Pokémon with Unown in its name.'

  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  if (result === 'heads') {
    const returnedCards = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
    side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    side.front = side.front.filter((card) => card.instanceId !== targetId)
    side.back = side.back.filter((card) => card.instanceId !== targetId)
    compactTcgBattleBoard(side)
  }
  state.log.unshift(result === 'heads'
    ? `${source.name}'s ${ability.name} flipped heads and returned ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand. Individual attached Energy is not tracked by this battle format.`
    : `${source.name}'s ${ability.name} flipped tails. ${target.name} stayed in play.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'handReturn' }
  return undefined
}

export function resolveTcgBattleUnownUndo(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string): string | undefined {
  const side = state[sideKey]
  const source = side.back.find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) =>
    normalizeTcgBattleAbilityCardName(source.name) === 'unownu' &&
    ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() ===
    "once during your turn (before you attack), if you have unown [u], unown [n], unown [d], and unown [o] on your bench, you may return your active pokemon and all cards attached to it to your hand."
  ) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  if (state.phase !== 'battle' || state.activeSide !== sideKey || !source || !ability || abilityIndex < 0) return 'Unown U can only use Undo during its owner’s turn from the Bench.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'Unown U has no usable Abilities while an opposing Ability suppresses it.'
  if (!['u', 'n', 'd', 'o'].every((letter) => side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === `unown${letter}`))) return 'Unown U, N, D, and O must all be on your Bench to use Undo.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Unown U has already used Undo this turn.'
  const target = side.front.find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target || side.back.length === 0) return 'Choose your Active Pokémon; another Pokémon must be available on the Bench.'
  const returned = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
  side.hand.push(...returned.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  side.front = side.front.filter((card) => card.instanceId !== targetId)
  compactTcgBattleBoard(side)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.pendingPromotion = sideKey
  state.resumeSideAfterPromotion = sideKey
  state.resumeTurnAfterPromotion = true
  state.phase = 'promotion'
  state.consecutivePasses = 0
  state.log.unshift(`${source.name}'s ${ability.name} returned ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand. Individual attached Energy is not tracked by this battle format.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'handReturn' }
  return undefined
}

export function hasTcgBattleMegaEvolutionEx(side: TcgBattleState['player']): boolean {
  return [...side.front, ...side.back].some((card) => card.currentHp > 0 && /^mega\b/i.test(card.name) && /\bex\b/i.test(card.name))
}

export function hasTcgBattleMegaGrassEx(side: TcgBattleState['player']): boolean {
  return [...side.front, ...side.back].some((card) => card.currentHp > 0 && /^mega\b/i.test(card.name) && /\bex\b/i.test(card.name) && card.types.some((type) => type.toLowerCase() === 'grass'))
}

export function getTcgBattleAbilityHealEffect(text?: string, sourceName?: string) {
  if (!text) return null
  let normalized = text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').replace(/remove (\d+) damage counters? from/g, (_match, count: string) => `heal ${Number(count) * 10} damage from`)
  const vstarPower = /\(you can't use more than 1 vstar power in a game\.?\)\.?$/.test(normalized)
  if (vstarPower) normalized = normalized.replace(/\s*\(you can't use more than 1 vstar power in a game\.?\)\.?$/, '').replace(/^during your turn, /, 'once during your turn, ')
  const endsTurn = / if you use this ability, your turn ends\.$/.test(normalized)
  if (endsTurn) normalized = normalized.replace(/ if you use this ability, your turn ends\.$/, '')
  const shared = /(?:you )?can't use more than 1 [^.]+ (?:ability|power|pok[eé]-power) each turn\./.test(normalized)
  normalized = normalized.replace(/\s+(?:you )?can't use more than 1 [^.]+ (?:ability|power|pok[eé]-power) each turn\./, '')
  const specialConditionGate = /(?:this power|this ability) can't be used if [^.]+ affected by a special condition\./.test(normalized)
  const basicStatusGate = /(?:this power|this ability) can't be used if [^.]+ (?:asleep, confused, and paralyzed|asleep, confused, or paralyzed)\./.test(normalized)
  normalized = normalized.replace(/\s+(?:this power|this ability) can't be used if [^.]+ (?:affected by a special condition|asleep, confused, and paralyzed|asleep, confused, or paralyzed)\./, '')
  const restrictions = { shared, specialConditionGate, basicStatusGate, activeOnly: false, inPlayOnly: false, activeTargetOnly: false, activeEvolutionOnly: false, benchTargetOnly: false, basicTargetOnly: false, energyRequired: false, opposingEnergyRequired: false, energyScaled: false, energyType: null as string | null, energyFromHand: false, energyFromDiscard: false, discardPokemon: false, discardPokemonCount: 1, discardPokemonType: null as string | null, discardEnergy: false, discardEnergyFromHand: false, repeatable: false, selfOnly: false, coin: false, bothActive: false, specialConditionRecovery: false, recoverAllConditions: false, handSource: false, benchSourceName: null as string | null, requiredBenchNames: null as string[] | null, requiredMegaGrassEx: false, excludedTargetName: null as string | null, deltaSpeciesOnly: false, sleepAfterHeal: false, endsTurn, vstarPower }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'wigglytuff' && normalized === "once during your turn (before your attack), if wigglytuff is on your bench, you may flip a coin. if heads, each player removes up to 2 damage counters from his or her active pokemon. this power can't be used if you have already used another wigglytuff's good neighbor poke-power this turn.") {
    return { amount: 20, type: null as string | null, each: false, any: false, ...restrictions, coin: true, bothActive: true, shared: true, benchSourceName: 'wigglytuff' }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'ludicolo' && normalized === 'once during your turn, if you have any {g} mega evolution pokemon ex in play, you may use this ability. heal 60 damage from 1 of your pokemon.') {
    return { amount: 60, type: null as string | null, each: false, any: true, ...restrictions, requiredMegaGrassEx: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'snorlax' && normalized === 'once during your turn (before your attack), you may heal 10 damage from snorlax. snorlax is now asleep.') {
    return { amount: 10, type: null as string | null, each: false, any: false, ...restrictions, activeOnly: true, selfOnly: true, sleepAfterHeal: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'blissey' && normalized === 'once during your turn (before your attack), choose 1 of your benched pokemon and flip a coin. if heads, count the number of energy attached to blissey and then remove that many damage counters from the chosen benched pokemon.') {
    return { amount: 10, type: null as string | null, each: false, any: true, ...restrictions, specialConditionGate: true, benchTargetOnly: true, energyRequired: true, energyScaled: true, coin: true }
  }
  if (vstarPower && normalized === 'once during your turn, you may heal all damage from this pokemon.') return { amount: 9999, type: null as string | null, each: false, any: false, ...restrictions, selfOnly: true, inPlayOnly: true }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'sceptile' && normalized === 'once during your turn (before your attack), you may attach a grass energy card from your hand to 1 of your pokemon. if you do, heal 30 damage from that pokemon.') {
    return { amount: 30, type: null as string | null, each: false, any: true, ...restrictions, energyType: 'grass', energyFromHand: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'garganacl' && normalized === 'once during your turn, you may attach a basic {f} energy card from your discard pile to 1 of your pokemon. if you attached energy to a pokemon in this way, heal 30 damage from that pokemon.') {
    return { amount: 30, type: null as string | null, each: false, any: true, ...restrictions, energyType: 'fighting', energyFromDiscard: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'shuckle' && normalized === 'once during your turn, if this pokemon has any {g} energy attached, you may use this ability. heal 30 damage from 1 of your pokemon.') {
    return { amount: 30, type: null as string | null, each: false, any: true, ...restrictions, energyRequired: true, energyType: 'grass', inPlayOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'arboliva' && normalized === 'once during your turn, you may heal 60 damage from 1 of your pokemon ex that has any energy attached. if you do, discard a random energy from that pokemon.') {
    return { amount: 60, type: null as string | null, each: false, any: true, ...restrictions, energyRequired: true, discardEnergy: true, inPlayOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'espeon' && normalized === 'once during your turn (before your attack), you may heal 10 damage from each of your pokemon that has δ on its card.') {
    return { amount: 10, type: null as string | null, each: true, any: false, ...restrictions, shared: true, specialConditionGate: true, deltaSpeciesOnly: true, inPlayOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'shaymin-ex' && normalized === 'once during your turn (before your attack), you may heal 20 damage from each of your benched basic pokemon.') {
    return { amount: 20, type: null as string | null, each: true, any: false, ...restrictions, inPlayOnly: true, benchTargetOnly: true, basicTargetOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'quagsire' && normalized === 'once during your turn (before your attack), if quagsire is your active pokemon and the defending pokemon has any water energy attached to it, you may heal 30 damage from quagsire.') {
    return { amount: 30, type: null as string | null, each: false, any: true, ...restrictions, activeOnly: true, opposingEnergyRequired: true, energyType: 'water', selfOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'lopunny' && normalized === 'once during your turn (before your attack), you may discard an energy card from your hand. if you do, heal 10 damage from each of your pokemon.') {
    return { amount: 10, type: null as string | null, each: true, any: false, ...restrictions, specialConditionGate: true, discardEnergyFromHand: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '') === 'unownh' && normalized === 'once during your turn (before your attack), if you have unown h, unown e, unown a, and unown l on your bench, you may choose 1 of your active pokemon and remove all special conditions from it.') {
    return { amount: 0, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true, recoverAllConditions: true, requiredBenchNames: ['unownh', 'unowne', 'unowna', 'unownl'] }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'registeel' && normalized === 'once during your turn (before your attack), you may discard 2 cards from your hand. then, heal 30 damage from registeel.') {
    return { amount: 30, type: null as string | null, each: false, any: false, ...restrictions, discardPokemon: true, discardPokemonCount: 2, selfOnly: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'blissey' && normalized === 'once during your turn (before your attack), you may discard a card from your hand. if you do, remove 2 damage counters from 1 of your pokemon.') {
    return { amount: 20, type: null as string | null, each: false, any: true, ...restrictions, discardPokemon: true }
  }
  if (normalized === 'once during your turn (before your attack), you may discard a metal pokemon from your hand. if you do, heal 100 damage from this pokemon.') {
    return { amount: 100, type: null as string | null, each: false, any: false, ...restrictions, discardPokemon: true, discardPokemonType: 'metal', selfOnly: true }
  }
  if (normalized === 'as often as you like during your turn (before your attack), you may discard an energy attached to this pokemon. if you do, heal 60 damage from this pokemon.') {
    return { amount: 60, type: null as string | null, each: false, any: false, ...restrictions, energyRequired: true, discardEnergy: true, repeatable: true, selfOnly: true }
  }
  if (normalized === 'once during your turn (before your attack), if this pokemon is in your hand, you may reveal it. if you do, heal 10 damage and remove a special condition from your active pokemon. then, discard this pokemon.') {
    return { amount: 10, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true, handSource: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'xatu' && normalized === 'once during your turn (before your attack), you may heal 10 damage from each of your active pokemon.') {
    return { amount: 10, type: null as string | null, each: true, any: false, ...restrictions, activeTargetOnly: true, specialConditionGate: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'florges break' && normalized === 'once during your turn (before your attack), you may heal 30 damage and remove a special condition from your active pokemon.') {
    return { amount: 30, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'ho-oh-ex' && normalized === 'once during your turn (before your attack), if this pokemon has any basic fire energy attached to it, you may heal 50 damage from it.') {
    return { amount: 50, type: null as string | null, each: false, any: false, ...restrictions, energyRequired: true, energyType: 'fire', selfOnly: true }
  }
  if (normalized === 'once during your turn (before your attack), you may remove 1 damage counter from each of your pokemon that has δ on its card.') {
    return { amount: 10, type: null as string | null, each: true, any: false, ...restrictions, deltaSpeciesOnly: true }
  }
  if (normalized === "once during your turn, if your active pokemon has any psychic energy attached, you may heal 20 damage from it, and it recovers from a special condition.") {
    return { amount: 20, type: null as string | null, each: false, any: true, ...restrictions, activeTargetOnly: true, energyRequired: true, energyType: 'psychic', specialConditionRecovery: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '') === 'unownv' && normalized === 'once during your turn (before your attack), you may heal 20 damage from each of your pokemon. if you do, your turn ends.') {
    return { amount: 20, type: null as string | null, each: true, any: false, ...restrictions, specialConditionGate: true, selfOnly: true, endsTurn: true }
  }
  if (normalized === 'once during your turn, you may use this ability. your active pokemon recovers from all special conditions.') {
    return { amount: 0, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true, recoverAllConditions: true }
  }
  if (normalized === 'once during your turn (before your attack), you may remove all special conditions from your active pokemon.') {
    return { amount: 0, type: null as string | null, each: false, any: true, ...restrictions, specialConditionGate: true, specialConditionRecovery: true, recoverAllConditions: true }
  }
  if (normalizeTcgBattleAbilityCardName(sourceName || '') === 'blissey' && normalized === 'once during your turn (before your attack), you may remove a special condition from your active pokemon.') {
    return { amount: 0, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true }
  }
  if (normalized === 'once during your turn (before your attack), you may heal 20 damage from your active grass pokemon.') {
    return { amount: 20, type: 'grass', each: false, any: true, ...restrictions, activeTargetOnly: true }
  }
  const activeSelfHeal = normalized.match(/^once during your turn, if this pokemon is in the active spot, you may use this ability\. heal (\d+) damage from this pokemon\.$/)
  if (activeSelfHeal) return { amount: Number(activeSelfHeal[1]), type: null as string | null, each: false, any: false, ...restrictions, activeOnly: true, selfOnly: true }
  const activeTypedHeal = normalized.match(/^once during your turn \(before your attack\), you may heal (\d+) damage from your active (grass|fire|water|lightning|psychic|fighting|metal|darkness|dragon|fairy|colorless) pokemon\.$/)
  if (activeTypedHeal) return { amount: Number(activeTypedHeal[1]), type: activeTypedHeal[2], each: false, any: true, ...restrictions, activeTargetOnly: true }
  const benchedHeal = normalized.match(/^once during your turn \(before your attack\), you may heal (\d+) damage from (?:1|one|a) of your benched pokemon\.$/)
  if (benchedHeal) return { amount: Number(benchedHeal[1]), type: null as string | null, each: false, any: true, ...restrictions, benchTargetOnly: true }
  if (normalized === 'once during your turn (before your attack), you may flip a coin. if heads, remove 1 damage counter from each of your pokemon that has any.') {
    return { amount: 10, type: null as string | null, each: true, any: false, ...restrictions, specialConditionGate: true, coin: true }
  }
  if (normalized === 'once during your turn (before your attack), if wigglytuff is on your bench, you may choose 1 of your active pokemon and remove 1 special condition from it.') {
    return { amount: 0, type: null as string | null, each: false, any: true, ...restrictions, specialConditionRecovery: true, benchSourceName: 'wigglytuff' }
  }
  const benchActiveHeal = normalized.match(/^once during your turn \(before your attack\), if this pokemon is on your bench, you may heal (\d+) damage from your active pokemon\.$/)
  if (benchActiveHeal) return { amount: Number(benchActiveHeal[1]), type: null as string | null, each: false, any: false, ...restrictions, benchSourceName: 'jynx' }
  const coinHeal = normalized.match(/^once during your turn(?: \(before your attack\))?, you may flip a coin\. if heads, heal (\d+) damage from (?:1|one|a) of your pokemon\.$/)
  if (coinHeal) return { amount: Number(coinHeal[1]), type: null as string | null, each: false, any: true, ...restrictions, coin: true }
  const coinActiveHeal = normalized.match(/^once during your turn(?: \(before your attack\))?, you may flip a coin\. if heads, heal (\d+) damage from your active pokemon\.$/)
  if (coinActiveHeal) return { amount: Number(coinActiveHeal[1]), type: null as string | null, each: false, any: false, ...restrictions, coin: true }
  const discardPokemonHeal = normalized.match(/^once during your turn(?: \(before your attack\))?, you may discard a pokemon from your hand\. if you do, heal (\d+) damage from this pokemon\.$/)
  if (discardPokemonHeal) return { amount: Number(discardPokemonHeal[1]), type: null as string | null, each: false, any: false, ...restrictions, discardPokemon: true, selfOnly: true }
  const active = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:you may use this ability\. )?(?:you may )?heal (\d+) damage from your active pokemon\.$/)
  if (normalized === 'once during your turn, you may heal 20 damage from your active evolution pokemon.') return { amount: 20, type: null as string | null, each: false, any: true, ...restrictions, inPlayOnly: true, activeTargetOnly: true, activeEvolutionOnly: true }
  if (active) return { amount: Number(active[1]), type: null as string | null, each: false, any: false, ...restrictions }
  const activeAny = normalized.match(/^once during your turn(?: \(before your attack\))?, if this pokemon is (?:in the active spot|your active pokemon), you may heal (\d+) damage from (?:1|one|a) of your pokemon\.$/)
  if (activeAny) return { amount: Number(activeAny[1]), type: null as string | null, each: false, any: true, ...restrictions, activeOnly: true }
  const activeEnergy = normalized.match(/^if this pokemon is your active pokemon, once during your turn(?: \(before your attack\))?, you may heal (\d+) damage from 1 of your pokemon that has any energy attached to it\.$/)
  if (activeEnergy) return { amount: Number(activeEnergy[1]), type: null as string | null, each: false, any: true, ...restrictions, activeOnly: true, energyRequired: true }
  const attachedTypedEnergy = normalized.match(/^once during your turn \(before your attack\), you may heal (\d+) damage from 1 of your pokemon that has any (grass|water) energy attached to it\.$/)
  if (attachedTypedEnergy) return { amount: Number(attachedTypedEnergy[1]), type: null as string | null, each: false, any: true, ...restrictions, energyRequired: true, energyType: attachedTypedEnergy[2] }
  const typeName = (value?: string) => value?.startsWith('{') ? ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' } as Record<string, string>)[value.slice(1, -1)] : value || null
  const any = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:you may use this ability\. )?(?:you may )?heal (\d+) damage from (?:1|one|a) of your (?:(grass|fire|water|lightning|psychic|fighting|metal|darkness|dragon|fairy|colorless|\{[grwlpfmdyc]\}) )?pokemon(?: \(excluding ([^)]+)\))?\.$/)
  if (any) return { amount: Number(any[1]), type: typeName(any[2]), each: false, any: true, ...restrictions, excludedTargetName: any[3]?.trim() || null }
  const each = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:you may use this ability\. )?(?:you may )?heal (\d+) damage from each of your (?:(grass|fire|water|lightning|psychic|fighting|metal|darkness|dragon|fairy|colorless|\{[grwlpfmdyc]\}) )?pokemon\.$/)
  if (each) return { amount: Number(each[1]), type: typeName(each[2]), each: true, any: false, ...restrictions, inPlayOnly: vstarPower, benchTargetOnly: vstarPower }
  const namedSelfHeal = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:you may )?heal (\d+) damage from ([a-z0-9 .'-]+)\.$/)
  return namedSelfHeal ? { amount: Number(namedSelfHeal[1]), type: null as string | null, each: false, any: false, ...restrictions, selfOnly: true } : null
}

export function isTcgBattleBenchEntrySwitchAbility(text?: string) {
  return /^when you play this pokemon from your hand onto your bench during your turn, you may switch it with your active pokemon(?:\. if you do, (?:you may move any amount of energy from your other pokemon to this pokemon|move any number of (?:water|lightning) energy from your other pokemon to this pokemon))?\.$/.test(text || '') || text === 'when you play this pokemon from your hand onto your bench during your turn, you may move any number of lightning energy from your other pokemon to this pokemon. if you do, switch this pokemon with your active pokemon.'
}

export function isTcgBattleBenchToActiveAbility(text: string | undefined, sourceName: string) {
  if (!text) return false
  if (/^once during your turn(?: \(before your attack\))?, if this pokemon is on your bench, you may switch (?:it|this pokemon) with your active pokemon\.$/.test(text) ||
    /^once during your turn \(before your attack\), if this pokemon is on your bench, you may switch this pokemon with your active pokemon\.$/.test(text)) return true
  const namedSource = text.match(/^once during your turn(?: \(before (?:your|you) attack\))?,? if ([a-z0-9' -]+) is on your bench, you may switch (?:it|this pokemon) with your active pokemon\.$/)?.[1]
  if (!namedSource) return false
  const normalize = (value: string) => value.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalize(namedSource) === normalize(sourceName)
}

export function resolveTcgBattleBenchShuffleAbility(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  sourceId: string,
  abilityIndex: number,
  targetId: string,
  pvp = false,
): string | null {
  const side = state[sideKey]
  const normalize = (value: string) => value.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability ? normalize(ability.text) : ''
  const pidgeotPower = /^once during your turn \(before your attack\), if pidgeot is your active pokemon, you may shuffle 1 of your benched pokemon and all cards attached to it into your deck\. this power can't be used if pidgeot is affected by a special condition\.$/.test(text)
    && normalize(source?.name || '') === 'pidgeot'
  const suicunePower = /^once during your turn \(before your attack\), if this pokemon is on your bench, you may shuffle it and all cards attached to it into your deck\.$/.test(text)
    && normalize(source?.name || '').startsWith('suicune')
  const pidgeotVBenchShuffle = text === 'once during your turn, if this pokemon is on your bench, you may shuffle it and all attached cards into your deck.'
    && normalize(source?.name || '') === 'pidgeot v'
  const jumpluffPower = text === 'once during your turn (before your attack), you may return this pokemon and all cards attached to it to your hand.'
    && normalize(source?.name || '') === 'jumpluff'
  const azumarillReturn = normalize(source?.name || '') === 'azumarill' && text === 'once during your turn (before your attack), if azumarill is on your bench, you may flip a coin. if heads, return azumarill and all cards attached to it to your hand.'
  const toxicroakGReturn = normalize(source?.name || '').replace(/[^a-z0-9]/g, '') === 'toxicroakg' && text === "once during your turn (before your attack), if toxicroak is your active pokemon, you may flip a coin. if heads, return toxicroak and all cards attached to it to your hand. this power can't be used if toxicroak is affected by a special condition."
  const umbreonActiveReturn = normalize(source?.name || '') === 'umbreon' && text === "once during your turn (before your attack), if umbreon is your active pokemon, you may flip a coin. if heads, return umbreon and all cards attached to it to your hand. this power can't be used if umbreon is affected by a special condition."
  const activeCoinReturn = toxicroakGReturn || umbreonActiveReturn
  const wishiwashiCowardice = normalize(source?.name || '') === 'wishiwashi'
    && text === "once during your turn (before your attack), you may discard all cards attached to this pokemon and return it to your hand. you can't use this ability during your first turn or on the turn this pokemon was put into play."
      const starmiePower = text === 'once during your turn (before your attack), you may shuffle this pokemon and all cards attached to it into your deck.'
        && normalize(source?.name || '') === 'starmie'
  const gengarDevolution = normalize(source?.name || '') === 'gengar lv.x'
    && text === "once during your turn (before your attack), you may choose 1 of your opponent's pokemon lv.x. remove the level-up card from that pokemon and have your opponent shuffle that card into his or her deck. the power can't be used if gengar is affected by a special condition."
  const archeopsDevolution = normalize(source?.name || '') === 'archeops'
    && text === "once during your turn, if this pokemon is in the active spot, you may devolve 1 of your opponent's evolved pokemon by putting the highest stage evolution card on it into your opponent's hand."
  const dusknoirPower = normalize(source?.name || '') === 'dusknoir'
    && text === "once during your turn (before your attack), if your opponent has 4 or more benched pokemon, you may choose 1 of them and shuffle that pokemon and all cards attached to it into his or her deck. this power can't be used if dusknoir is affected by a special condition."
  const crawdauntExReturn = normalize(source?.name || '') === 'crawdaunt ex'
    && text === "once during your turn (before your attack), if your opponent has 4 or more benched pokemon, you may choose 1 of them and return that pokemon and all cards attached to it to his or her hand. this power can't be used if crawdaunt ex is affected by a special condition."
  const undevelop = /^once during your turn \(before your attack\), you may devolve (flareon|jolteon|vaporeon) and put \1 into your hand\. this power can't be used if \1 is affected by a special condition\.$/.test(text)
    && normalize(source?.name || '') === text.match(/you may devolve (flareon|jolteon|vaporeon)/)?.[1]
  const unownRDraw = text === "once during your turn, if unown r is on your bench, you may discard unown r and all cards attached to it. (this doesn't count as a knocked out pokemon.) then, draw a card."
    && normalize(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unownr'
  const unownFarewellLetter = normalize(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unown' && text === 'once during your turn (before your attack), if this pokemon is on your bench, you may discard this pokemon and all cards attached to it (this does not count as a knocked out pokemon). if you do, draw a card.'
  const unownZTopDeck = normalize(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unownz' && text === 'once during your turn (before your attack), if unown z is on your bench and you have no cards in your deck, you may discard all cards attached to unown z and put unown z on top of your deck.'
  const aipomSnappyMove = normalize(source?.name || '') === 'aipom' && text === "once during your turn (before your attack), if aipom is on your bench, you may draw a card. then, discard all cards attached to aipom and put aipom on the bottom of your deck. you can't use more than 1 snappy move poké-power each turn."
  const mistysPsyduckReturn = normalize(source?.name || '') === "misty's psyduck" && text === 'once during your turn, if this pokemon is on your bench, you may discard the bottom card of your deck. if you do, discard all cards from this pokemon and put this pokemon on top of your deck.'
  if (!source || !ability || (!pidgeotPower && !suicunePower && !pidgeotVBenchShuffle && !jumpluffPower && !azumarillReturn && !activeCoinReturn && !wishiwashiCowardice && !starmiePower && !undevelop && !unownRDraw && !unownFarewellLetter && !unownZTopDeck && !gengarDevolution && !archeopsDevolution && !dusknoirPower && !crawdauntExReturn && !aipomSnappyMove && !mistysPsyduckReturn)) return 'That Bench shuffle Ability is unavailable.'
  const undevelopUsageKey = `${abilityIndex}:${ability.name}`
  if (undevelop && source.abilityUses?.[undevelopUsageKey] === state.turnNumber) return 'Undevelop has already been used this turn.'
  if (gengarDevolution && source.abilityUses?.[undevelopUsageKey] === state.turnNumber) return 'Gengar LV.X has already used this Power this turn.'
  const sourceIsActive = side.front.some((card) => card.instanceId === sourceId)
  const sourceIsBenched = side.back.some((card) => card.instanceId === sourceId)
  const firstTurnNumber = sideKey === 'player' ? (state.playerGoesSecond ? 2 : 1) : (state.playerGoesSecond ? 1 : 2)
  if (mistysPsyduckReturn) {
    if (!sourceIsBenched || targetId !== sourceId) return "Misty's Psyduck must be on the Bench to use Flustered Leap."
    if (!side.deck.length) return "Misty's Psyduck needs a card at the bottom of the deck to discard."
    if (side.abilityUses?.[`flustered leap:${source.id}`] === state.turnNumber) return 'Flustered Leap has already been used this turn.'
    const benchIndex = side.back.findIndex((card) => card.instanceId === sourceId)
    const [discardedBottomCard] = side.deck.splice(side.deck.length - 1, 1)
    side.discard.push(createTcgBattleCardState(discardedBottomCard, side.discard.length))
    side.back.splice(benchIndex, 1)
    side.discard.push(...(source.evolutionStack || []).map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
    side.deck.unshift(toTcgBattleCardSummary(source))
    side.abilityUses = { ...side.abilityUses, [`flustered leap:${source.id}`]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} discarded the deck's bottom card and put Misty's Psyduck on top of the deck.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'deckBottom' }
    compactTcgBattleBoard(side)
    return null
  }
  if (pidgeotPower && (!sourceIsActive || source.statusConditions?.length)) return 'Pidgeot must be Active and free of Special Conditions to use this Ability.'
  if (suicunePower && !sourceIsBenched) return 'Suicune-GX must be on the Bench to use this Ability.'
  if (pidgeotVBenchShuffle && (!sourceIsBenched || targetId !== sourceId)) return 'Pidgeot V must be on the Bench to use this Ability.'
  if (jumpluffPower && targetId !== sourceId) return 'Jumpluff can only return itself to your hand.'
  if (azumarillReturn && (!sourceIsBenched || targetId !== sourceId)) return 'Azumarill must be on the Bench to use this Power.'
  if (activeCoinReturn && (!sourceIsActive || targetId !== sourceId || source.statusConditions?.length)) return `${source.name} must be Active and free of Special Conditions to use this Power.`
  if (wishiwashiCowardice && targetId !== sourceId) return 'Wishiwashi can only return itself to your hand.'
  if (wishiwashiCowardice && (state.turnNumber === firstTurnNumber || source.playedToBenchTurn === state.turnNumber)) return 'Wishiwashi cannot use Cowardice on its owner’s first turn or the turn it entered play.'
  if (undevelop && (targetId !== sourceId || !source.evolutionStack?.length)) return `${source.name} must be evolved to use Undevelop.`
  if (undevelop && source.statusConditions?.length) return `${source.name} cannot use Undevelop while affected by a Special Condition.`
  if (gengarDevolution && source.statusConditions?.length) return 'Gengar LV.X cannot use this Power while affected by a Special Condition.'
  if (archeopsDevolution && !sourceIsActive) return 'Archeops must be Active to use Ancient Wing.'
  if (dusknoirPower && source.statusConditions?.length) return 'Dusknoir cannot use this Power while affected by a Special Condition.'
  if (crawdauntExReturn && source.statusConditions?.length) return 'Crawdaunt ex cannot use this Power while affected by a Special Condition.'
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opposingSide = state[opposingSideKey]
  if (crawdauntExReturn && (opposingSide.back.filter((card) => card.currentHp > 0).length < 4 || source.abilityUses?.[undevelopUsageKey] === state.turnNumber)) return 'Crawdaunt ex needs an unused Power and an opponent with at least 4 Benched Pokémon.'
  if (crawdauntExReturn) {
    const target = opposingSide.back.find((card) => card.instanceId === targetId && card.currentHp > 0)
    if (!target) return 'Choose a living opposing Benched Pokémon.'
    const index = opposingSide.back.findIndex((card) => card.instanceId === target.instanceId)
    opposingSide.back.splice(index, 1)
    const returnedCards = [...(target.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(target)]
    opposingSide.hand.push(...returnedCards.map((card, cardIndex) => createTcgBattleCardState(card, opposingSide.hand.length + cardIndex)))
    source.abilityUses = { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} returned ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to the opponent's hand.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'handReturn' }
    compactTcgBattleBoard(opposingSide)
    return null
  }
  if (archeopsDevolution) {
    if (source.abilityUses?.[undevelopUsageKey] === state.turnNumber) return 'Ancient Wing has already been used this turn.'
    const target = [...opposingSide.front, ...opposingSide.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && card.evolutionStack?.length)
    if (!target) return 'Choose an opposing evolved Pokémon.'
    const previousStage = target.evolutionStack!.at(-1)!
    const damage = target.hp - target.currentHp
    const returnedCard = toTcgBattleCardSummary(target)
    const restoredStack = target.evolutionStack!.slice(0, -1)
    const preserved = {
      instanceId: target.instanceId,
      currentHp: Math.max(0, previousStage.hp - damage),
      playedToBenchTurn: target.playedToBenchTurn,
      playedToFrontTurn: target.playedToFrontTurn,
      statusConditions: target.statusConditions,
      incomingAttackModifier: target.incomingAttackModifier,
      temporaryEffects: target.temporaryEffects,
      markers: target.markers,
      evolutionStack: restoredStack,
      abilityUses: target.abilityUses,
    }
    Object.assign(target, previousStage, preserved)
    opposingSide.hand.push(createTcgBattleCardState(returnedCard, opposingSide.hand.length))
    source.abilityUses = { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} returned ${returnedCard.name} from ${target.name} to its owner's hand.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'handReturn' }
    compactTcgBattleBoard(opposingSide)
    if (opposingSideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
    }
    return null
  }
  if (dusknoirPower && (opposingSide.back.filter((card) => card.currentHp > 0).length < 4 || source.abilityUses?.[undevelopUsageKey] === state.turnNumber)) return 'Dusknoir needs an unused Power and an opponent with at least 4 Benched Pokémon.'
  if (gengarDevolution) {
    const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
    const opposingSide = state[opposingSideKey]
    const target = [...opposingSide.front, ...opposingSide.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && card.name.toLowerCase().includes('lv.x') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'level-up') && card.evolutionStack?.length)
    if (!target) return 'Choose an opposing Pokémon LV.X with its Level-Up card in play.'
    const previousStage = target.evolutionStack!.at(-1)!
    const damage = target.hp - target.currentHp
    const returnedCard = toTcgBattleCardSummary(target)
    const restoredStack = target.evolutionStack!.slice(0, -1)
    const preserved = {
      instanceId: target.instanceId,
      currentHp: Math.max(0, previousStage.hp - damage),
      playedToBenchTurn: target.playedToBenchTurn,
      playedToFrontTurn: target.playedToFrontTurn,
      statusConditions: target.statusConditions,
      incomingAttackModifier: target.incomingAttackModifier,
      temporaryEffects: target.temporaryEffects,
      markers: target.markers,
      evolutionStack: restoredStack,
      abilityUses: target.abilityUses,
    }
    Object.assign(target, previousStage, preserved)
    opposingSide.deck.push(returnedCard)
    shuffleTcgBattleDeck(opposingSide)
    source.abilityUses = { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} removed ${returnedCard.name} and shuffled it into the opponent's deck; ${target.name} returned to its previous Level.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'deckShuffle' }
    compactTcgBattleBoard(opposingSide)
    if (opposingSideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
    }
    return null
  }
  if ((unownRDraw || unownFarewellLetter) && (!sourceIsBenched || targetId !== sourceId || side.deck.length === 0)) return 'Unown must be on the Bench and your deck must contain a card to draw.'
  if (unownZTopDeck && (!sourceIsBenched || targetId !== sourceId || side.deck.length > 0)) return 'Unown Z can only use ZERO from the Bench when your deck is empty.'
  if (aipomSnappyMove && (!sourceIsBenched || targetId !== sourceId || side.deck.length === 0 || [...side.front, ...side.back].some((card) => card.abilityUses?.['shared:snappy move'] === state.turnNumber))) return 'Snappy Move needs Aipom on the Bench, a card in the deck, and an unused Snappy Move this turn.'
  if (jumpluffPower && sourceIsActive && ![...side.front, ...side.back].some((card) => card.instanceId !== sourceId && card.currentHp > 0)) return 'Jumpluff cannot return to your hand while it is your last Pokémon in play.'
  if (activeCoinReturn && ![...side.front, ...side.back].some((card) => card.instanceId !== sourceId && card.currentHp > 0)) return `${source.name} cannot return to your hand while it is your last Pokémon in play.`
  if (wishiwashiCowardice && ![...side.front, ...side.back].some((card) => card.instanceId !== sourceId && card.currentHp > 0)) return 'Wishiwashi cannot return to your hand while it is your last Pokémon in play.'
  if (azumarillReturn) {
    const usageKey = `${abilityIndex}:${ability.name}`
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    if (result === 'tails') {
      state.log.unshift(`${source.name}'s ${ability.name} flipped tails; Azumarill stayed on the Bench.`)
      state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
      return null
    }
    const benchIndex = side.back.findIndex((card) => card.instanceId === sourceId)
    if (benchIndex < 0) return 'Azumarill is no longer on the Bench.'
    side.back.splice(benchIndex, 1)
    const returnedCards = [...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source)]
    side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    state.log.unshift(`${source.name}'s ${ability.name} flipped heads and returned Azumarill and its Evolution cards to the hand.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
    compactTcgBattleBoard(side)
    return null
  }
  if (activeCoinReturn) {
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) return `${source.name}'s Power has already been used this turn.`
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    if (result === 'tails') {
      state.log.unshift(`${source.name}'s ${ability.name} flipped tails; it stayed Active.`)
      state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
      return null
    }
    const activeIndex = side.front.findIndex((card) => card.instanceId === sourceId)
    if (activeIndex < 0) return `${source.name} is no longer Active.`
    side.front.splice(activeIndex, 1)
    const returnedCards = [...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source)]
    side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    compactTcgBattleBoard(side)
    if (pvp) {
      const promotions = getTcgPvpPromotionQueue(state as TcgPvpSharedBattleState, sideKey)
      if (promotions.length) {
        state.pendingPromotions = promotions
        state.pendingPromotion = promotions[0]
        state.resumeSideAfterPromotion = sideKey
        state.resumeTurnAfterPromotion = true
        state.phase = 'promotion'
        state.activeSide = promotions[0]
        state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
      }
    } else if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    state.log.unshift(`${source.name}'s ${ability.name} flipped heads and returned it${source.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
    }
    return null
  }
      if (starmiePower && ![...side.front, ...side.back].some((card) => card.instanceId !== sourceId && card.currentHp > 0)) return 'Starmie cannot shuffle itself away as your last Pokémon in play.'
  if (jumpluffPower || wishiwashiCowardice) {
    const zone = sourceIsActive ? side.front : side.back
    const sourceIndex = zone.findIndex((card) => card.instanceId === sourceId)
    if (sourceIndex < 0) return 'Jumpluff is no longer in play.'
    zone.splice(sourceIndex, 1)
    const returnedCards = [...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source)]
    side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    if (sourceIsActive && !side.front.some((card) => card.currentHp > 0)) {
      const promoted = side.back.findIndex((card) => card.currentHp > 0)
      if (promoted >= 0) side.front.push(...side.back.splice(promoted, 1))
    }
    state.log.unshift(`${source.name}'s ${ability.name} returned it${source.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
    return null
  }
  if (undevelop) {
    const zone = sourceIsActive ? side.front : side.back
    const previousStage = source.evolutionStack!.at(-1)!
    const restoredStack = source.evolutionStack!.slice(0, -1)
    const damageCounters = Math.max(0, source.hp - source.currentHp)
    const returnedCard = toTcgBattleCardSummary(source)
    const preserved = {
      instanceId: source.instanceId,
      currentHp: Math.max(0, previousStage.hp - damageCounters),
      playedToBenchTurn: source.playedToBenchTurn,
      playedToFrontTurn: source.playedToFrontTurn,
      statusConditions: source.statusConditions,
      incomingAttackModifier: source.incomingAttackModifier,
      temporaryEffects: source.temporaryEffects,
      markers: source.markers,
      evolutionStack: restoredStack,
      abilityUses: { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber },
    }
    Object.assign(source, previousStage, preserved)
    side.hand.push(createTcgBattleCardState(returnedCard, side.hand.length))
    state.log.unshift(`${returnedCard.name}'s ${ability.name} returned it to hand and devolved it to ${source.name}.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'handReturn' }
    compactTcgBattleBoard(side)
    if (pvp) {
      const promotions = getTcgPvpPromotionQueue(state as TcgPvpSharedBattleState, sideKey)
      if (promotions.length) {
        state.pendingPromotions = promotions
        state.pendingPromotion = promotions[0]
        state.resumeSideAfterPromotion = sideKey
        state.resumeTurnAfterPromotion = true
        state.phase = 'promotion'
        state.activeSide = promotions[0]
        state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
      }
    } else if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
    }
    return null
  }
  if (unownRDraw || unownFarewellLetter) {
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Unown R has already used this Power this turn.'
    const benchIndex = side.back.findIndex((card) => card.instanceId === source.instanceId)
    if (benchIndex < 0) return 'Unown R is no longer on the Bench.'
    side.back.splice(benchIndex, 1)
    side.discard.push(source)
    const drawn = drawTcgBattleCards(side.deck, 1)
    side.hand.push(...drawn.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} discarded itself and drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'discardDraw' }
    return null
  }
  if (unownZTopDeck) {
    const benchIndex = side.back.findIndex((card) => card.instanceId === source.instanceId)
    if (benchIndex < 0) return 'Unown Z is no longer on the Bench.'
    side.back.splice(benchIndex, 1)
    side.deck.unshift(toTcgBattleCardSummary(source))
    source.abilityUses = { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} put it on top of the empty deck.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'deckBottom' }
    return null
  }
  if (aipomSnappyMove) {
    const benchIndex = side.back.findIndex((card) => card.instanceId === source.instanceId)
    if (benchIndex < 0) return 'Aipom is no longer on the Bench.'
    const drawn = drawTcgBattleCards(side.deck, 1)[0]
    if (!drawn) return 'There are no cards left to draw.'
    const deckIndex = side.deck.findIndex((card) => card.id === drawn.id)
    if (deckIndex < 0) return 'The drawn card is no longer in the deck.'
    side.deck.splice(deckIndex, 1)
    side.hand.push(drawn)
    side.back.splice(benchIndex, 1)
    side.deck.push(toTcgBattleCardSummary(source))
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber, 'shared:snappy move': state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} drew a card and put Aipom on the bottom of the deck.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: 'discardDraw' }
    compactTcgBattleBoard(side)
    return null
  }
  if (starmiePower || pidgeotVBenchShuffle) {
    if (targetId !== sourceId) return `${source.name} can only shuffle itself into the deck.`
    const zone = sourceIsActive ? side.front : side.back
    const index = zone.findIndex((card) => card.instanceId === sourceId)
    if (index < 0) return 'Starmie is no longer in play.'
    zone.splice(index, 1)
    side.deck.push(...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source))
    shuffleTcgBattleDeck(side)
    source.abilityUses = { ...source.abilityUses, [undevelopUsageKey]: state.turnNumber }
    if (sourceIsActive && !side.front.some((card) => card.currentHp > 0)) {
      const promoted = side.back.findIndex((card) => card.currentHp > 0)
      if (promoted >= 0) side.front.push(...side.back.splice(promoted, 1))
    }
    state.log.unshift(`${source.name}'s ${ability.name} shuffled it${source.evolutionStack?.length ? ' and its Evolution cards' : ''} into its owner's deck.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckShuffle' }
    compactTcgBattleBoard(side)
    if (pvp) {
      const promotions = getTcgPvpPromotionQueue(state as TcgPvpSharedBattleState, sideKey)
      if (promotions.length) {
        state.pendingPromotions = promotions
        state.pendingPromotion = promotions[0]
        state.resumeSideAfterPromotion = sideKey
        state.resumeTurnAfterPromotion = true
        state.phase = 'promotion'
        state.activeSide = promotions[0]
        state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
      }
    } else if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
    }
    return null
  }
  const target = suicunePower ? source : dusknoirPower ? opposingSide.back.find((card) => card.instanceId === targetId && card.currentHp > 0) : side.back.find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target || pidgeotPower && target.instanceId === sourceId) return 'Choose a living Benched Pokémon to shuffle into the deck.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'That Ability has already been used this turn.'
  const targetSide = dusknoirPower ? opposingSide : side
  const benchIndex = targetSide.back.findIndex((card) => card.instanceId === target.instanceId)
  if (benchIndex < 0) return 'Only a Benched Pokémon can be shuffled into the deck.'
  targetSide.back.splice(benchIndex, 1)
  targetSide.deck.push(...(target.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(target))
  shuffleTcgBattleDeck(targetSide)
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.log.unshift(dusknoirPower ? `${source.name}'s ${ability.name} shuffled ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} into the opponent's deck.` : `${source.name}'s ${ability.name} shuffled ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} into the deck.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'deckShuffle' }
  return null
}

export function resolveTcgBattleStarmieRecovery(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  const expected = "once during your turn (before your attack), you may search your discard pile for a water energy card, show it to your opponent, and put it into your hand. this power can't be used if starmie is affected by a special condition."
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'starmie' || text !== expected) return 'That discard recovery Power is unavailable.'
  if (source.statusConditions?.length) return 'Starmie cannot use this Power while affected by a Special Condition.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'Starmie has no usable Abilities while an opposing Ability suppresses it.'
  if (isTcgBattleDiscardToHandPrevented(state, sideKey)) return 'An opposing Toedscruel prevents cards from this discard pile from returning to hand.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Starmie has already used this Power this turn.'
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'There is no room in the shared Energy pool.'
  side.energy += 1
  side.selectedEnergy = 'Water'
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.log.unshift(`${sideKey === 'player' ? 'You' : 'Opponent'} used Starmie's ${ability.name} to add 1 Water Energy to the shared pool.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
  return undefined
}

export function getTcgBattleManualTypeChangePower(text?: string): 'venomothShift' | 'ninetalesTypeCopy' | 'lanturnSubmerge' | 'lunatoneLunarEclipse' | 'solrockSolarEclipse' | 'fanRotomShift' | 'frostRotomShift' | 'heatRotomShift' | 'mowRotomShift' | 'washRotomShift' | 'weavileDarkEngage' | 'claydolExFighting' | 'rotomPsychicShift' | 'salamenceExFire' | null {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  if (normalized === 'once during your turn (before your attack), you may change the type of venomoth to the type of any other pokemon in play other than colorless. this power can\'t be used if venomoth is asleep, confused, or paralyzed.') return 'venomothShift'
  if (normalized === "once during your turn (before your attack), you may choose 1 of your opponent's pokemon. ninetales is the same type as that pokemon (all if that pokemon is more than 1 type) until the end of your turn. this power can't be used if ninetales is affected by a special condition.") return 'ninetalesTypeCopy'
  if (normalized === "once during your turn (before your attack), you may use this power. lanturn's type is water until the end of your turn. this power can't be used if lanturn is affected by a special condition.") return 'lanturnSubmerge'
  if (normalized === "once during your turn (before your attack), you may change lanturn's type to water until the end of your turn. this power can't be used if lanturn is asleep, confused, or paralyzed. if lanturn becomes asleep, confused, or paralyzed after you have used this power, its type changes back to lightning.") return 'lanturnSubmerge'
  if (normalized === 'once during your turn (before your attack), if solrock is in play, you may use this power. until the end of your turn, lunatone\'s type is darkness. this power can\'t be used if lunatone is affected by a special condition.') return 'lunatoneLunarEclipse'
  if (normalized === 'once during your turn (before your attack), if lunatone is in play, you may use this power. until the end of your turn, solrock\'s type is fire. this power can\'t be used if solrock is affected by a special condition.') return 'solrockSolarEclipse'
  if (normalized === "once during your turn (before your attack), you may use this power. each of your active pokemon's type is darkness until the end of your turn. if that pokemon is no longer your active pokemon, this effect ends.") return 'weavileDarkEngage'
  if (normalized === "once during your turn (before your attack), you may use this power. claydol ex's type is fighting until the end of your turn.") return 'claydolExFighting'
  if (normalized === "once during your turn (before your attack), you may use this power. rotom's type is psychic until the end of your turn.") return 'rotomPsychicShift'
  if (normalized === "once during your turn (before your attack), you may use this power. salamence ex's type is fire until the end of your turn.") return 'salamenceExFire'
  for (const [name, type, kind] of [['fan rotom', 'colorless', 'fanRotomShift'], ['frost rotom', 'water', 'frostRotomShift'], ['heat rotom', 'fire', 'heatRotomShift'], ['mow rotom', 'grass', 'mowRotomShift'], ['wash rotom', 'water', 'washRotomShift']] as const) {
    if (normalized === `once during your turn (before your attack), you may use this power. ${name}'s type is ${type} until the end of your turn.`) return kind
  }
  return null
}
