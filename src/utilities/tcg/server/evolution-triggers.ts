import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import {
  getTcgBattleEvolutionDamageEffect,
  getTcgBattleEvolutionStatusEffect,
  getTcgBattleEvolutionAttackProtectionEffect,
  getTcgBattleEvolutionDevolutionEffect,
  getTcgBattleEvolutionShuffleEffect,
  getTcgBattleEvolutionDiscardEffect,
  getTcgBattleEvolutionDrawCount,
  getTcgBattleEvolutionDiscardRecoveryCount,
  getTcgBattleEvolutionBenchSearchCount,
  hasTcgBattleEvolutionOpponentDiscardBenchSearch,
  getTcgBattleEvolutionNamedBenchSearchNames,
  hasTcgBattleEvolutionShedinjaSearch,
  hasTcgBattleEvolutionShedinjaHandDiscard,
  hasTcgBattleEvolutionShedinjaDiscardSearch,
  hasTcgBattleEvolutionFullHealEffect,
  hasTcgBattleEvolutionMassHealEffect,
  hasTcgBattleEvolutionTargetedFullHealEffect,
  hasTcgBattleEvolutionCardSearchEffect,
  getTcgBattleEvolutionAttackBoost,
  hasTcgBattleEvolutionSwitchEffect,
  hasTcgBattleEvolutionReturnPokemonEffect,
  hasTcgBattleEvolutionOnlySwitchEffect,
  getTcgBattleEvolutionSwitchMaxRemainingHp,
  hasTcgBattleEvolutionExSwitchEffect,
  hasTcgBattleEvolutionSelfSwitchEffect,
  applyTcgWeaknessAndResistance,
  applyTcgBattleStatusConditions,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  getNextTcgBattleTurnNumber,
  normalizeTcgBattleAbilityText,
  type TcgBattleCardState,
  type TcgBattleCardSummary,
  type TcgBattleSide,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import { swapTcgBattleCards } from './energy-abilities'
import { promoteOpponentIfNeeded, requirePlayerPromotionIfNeeded } from './turn-effects'
import { isTcgBattleDiscardToHandPrevented } from './ability-effects'

export function hasTcgBattleAttackTwiceAbility(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  attacker: TcgBattleCardState,
) {
  if (isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent])) return false
  const raichuLinkLightning = normalizeTcgBattleAbilityCardName(attacker.name).replace(/[^a-z0-9]/g, '') === 'raichulvx' && !attacker.statusConditions?.length && (attacker.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn, when you put raichu lv.x onto raichu and use voltage shoot, you may use another attack of raichu afterward. this power can't be used if raichu is affected by a special condition.")
  return (attacker.abilities || []).some((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return /^this pokemon may attack twice a turn\./.test(text) || text === "this pokemon may attack twice each turn. if the first attack knocks out your opponent's active pokemon, you may attack again after your opponent chooses a new active pokemon."
  }) || raichuLinkLightning
    ? state[sideKey].front.some((card) => card.instanceId === attacker.instanceId)
    : false
}

export function hasTcgBattleRaichuLinkLightning(attacker: TcgBattleCardState) {
  return normalizeTcgBattleAbilityCardName(attacker.name).replace(/[^a-z0-9]/g, '') === 'raichulvx' && !attacker.statusConditions?.length && (attacker.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn, when you put raichu lv.x onto raichu and use voltage shoot, you may use another attack of raichu afterward. this power can't be used if raichu is affected by a special condition.")
}

export function hasTcgBattleKnockoutGatedAttackTwiceAbility(attacker: TcgBattleCardState): boolean {
  return (attacker.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "this pokemon may attack twice each turn. if the first attack knocks out your opponent's active pokemon, you may attack again after your opponent chooses a new active pokemon.")
}

export function applyTcgBattleEmperorAura(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState) {
  const expected = "once during your turn (before your attack), when you play empoleon from your hand to evolve 1 of your active pokemon, you may use this power. your opponent can't attach any energy cards from his or her hand to his or her pokemon during your opponent's next turn."
  const ability = evolvedCard.abilities?.find((candidate) => candidate.name === 'Emperor Aura' && candidate.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === expected)
  if (!ability || !state[sideKey].front.some((card) => card.instanceId === evolvedCard.instanceId) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return
  const blockedSide = sideKey === 'player' ? 'opponent' : 'player'
  state.energyChargeBlocked = { side: blockedSide, turnNumber: getNextTcgBattleTurnNumber(state.turnNumber, sideKey, blockedSide) }
  state.log.unshift(`${evolvedCard.name}'s ${ability.name} prevents ${blockedSide === 'player' ? 'you' : 'the opponent'} from charging Energy on their next turn.`)
}

export function applyTcgBattleEvolutionaryGas(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState) {
  const expected = "once during your turn (before your attack), when you play skuntank from your hand to evolve 1 of your active pokemon, you may choose 1 of the defending pokemon. if that pokemon tries to attack during your opponent's next turn, that attack does nothing."
  const ability = evolvedCard.abilities?.find((candidate) => candidate.name === 'Evolutionary Gas' && candidate.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === expected)
  const opposingSide = sideKey === 'player' ? 'opponent' : 'player'
  const target = state[opposingSide].front.find((card) => card.currentHp > 0)
  if (!ability || !state[sideKey].front.some((card) => card.instanceId === evolvedCard.instanceId) || !target || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return
  target.temporaryEffects = { ...target.temporaryEffects, cannotAttack: { remainingTurns: 2 } }
  state.log.unshift(`${evolvedCard.name}'s ${ability.name} prevents ${target.name} from attacking next turn.`)
}

export function applyTcgBattleEvolutionStatusEffect(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, targetId?: string): boolean {
  const effect = getTcgBattleEvolutionStatusEffect(evolvedCard)
  if (!effect || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  if (effect.coinFlip) {
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    if (result === 'tails') {
      state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} flipped tails.`)
      return true
    }
  }
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  if (effect.bothActive) {
    const ownTarget = state[sideKey].front.find((card) => card.currentHp > 0)
    const opposingTarget = state[opposingSideKey].front.find((card) => card.currentHp > 0)
    if (!ownTarget || !opposingTarget) return false
    const ownEvents = applyTcgBattleStatusConditions(state, sideKey, evolvedCard.instanceId, ownTarget.instanceId, [{ target: 'self', statuses: effect.statuses }], true)
    const opposingEvents = applyTcgBattleStatusConditions(state, sideKey, evolvedCard.instanceId, opposingTarget.instanceId, [{ target: 'opponent', statuses: effect.statuses }], true)
    state.lastStatusEvents = [...ownEvents, ...opposingEvents].map((event) => ({ ...event, id: randomUUID() }))
    state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} made both Active Pokémon ${effect.statuses.join(' and ')}.`)
    return true
  }
  const target = state[opposingSideKey].front.find((card) => card.currentHp > 0 && (!effect.chooseDefending || !targetId || card.instanceId === targetId))
  if (!target) return false
  const events = applyTcgBattleStatusConditions(state, sideKey, evolvedCard.instanceId, target.instanceId, [{ target: 'opponent', statuses: effect.statuses }], true)
  if (effect.poisonBonus && target.statusConditions?.includes('poisoned')) {
    target.temporaryEffects = { ...target.temporaryEffects, poisonCheckupBonus: effect.poisonBonus }
  }
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  state.log.unshift(events.length
    ? `${evolvedCard.name}'s ${effect.abilityName}${effect.coinFlip ? ' flipped heads and' : ''} made ${target.name} ${effect.statuses.join(' and ')}.`
    : `${evolvedCard.name}'s ${effect.abilityName}${effect.coinFlip ? ' flipped heads but' : ''} could not affect ${target.name}.`)
  return true
}

export function applyTcgBattleEvolutionAttackProtection(state: TcgBattleState, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionAttackProtectionEffect(evolvedCard)
  if (!effect || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  evolvedCard.incomingAttackModifier = { kind: 'preventAllEffects', remainingOpponentTurns: 1, activeOnly: effect.activeOnly }
  state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} prevents all effects, including damage, from the opponent's attacks until the end of their next turn.`)
  return true
}

export function applyTcgBattleEvolutionDevolution(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionDevolutionEffect(evolvedCard)
  if (!effect || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opposingSide = state[opposingSideKey]
  const devolved: string[] = []
  for (const target of [...opposingSide.front, ...opposingSide.back]) {
    const previousStage = target.evolutionStack?.at(-1)
    if (!previousStage || target.currentHp <= 0) continue
    const returnedCard = toTcgBattleCardSummary(target)
    const damage = target.hp - target.currentHp
    const restoredStack = target.evolutionStack!.slice(0, -1)
    const preserved = {
      instanceId: target.instanceId,
      currentHp: Math.max(0, previousStage.hp - damage),
      playedToBenchTurn: target.playedToBenchTurn,
      playedToFrontTurn: target.playedToFrontTurn,
      evolvedTurn: target.evolvedTurn,
      statusConditions: target.statusConditions,
      incomingAttackModifier: target.incomingAttackModifier,
      temporaryEffects: target.temporaryEffects,
      markers: target.markers,
      evolutionStack: restoredStack,
      abilityUses: target.abilityUses,
    }
    Object.assign(target, previousStage, preserved)
    opposingSide.hand.push(createTcgBattleCardState(returnedCard, opposingSide.hand.length))
    devolved.push(target.name)
  }
  state.log.unshift(devolved.length
    ? `${evolvedCard.name}'s ${effect.abilityName} devolved ${devolved.join(', ')} and returned their highest Evolution cards to the opponent's hand.`
    : `${evolvedCard.name}'s ${effect.abilityName} had no opposing evolved Pokémon to devolve.`)
  return true
}

export function applyTcgBattleEvolutionShuffle(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, targetId: string): boolean {
  const effect = getTcgBattleEvolutionShuffleEffect(evolvedCard)
  if (!effect || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opposingSide = state[opposingSideKey]
  const target = [...opposingSide.front, ...opposingSide.back].find((card) => card.instanceId === targetId && card.currentHp > 0)
  if (!target) return false
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  if (result === 'tails') {
    state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} flipped tails; ${target.name} stayed in play.`)
    return true
  }
  opposingSide.front = opposingSide.front.filter((card) => card.instanceId !== targetId)
  opposingSide.back = opposingSide.back.filter((card) => card.instanceId !== targetId)
  opposingSide.deck.push(...(target.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(target))
  shuffleTcgBattleDeck(opposingSide)
  compactTcgBattleBoard(opposingSide)
  if (opposingSideKey === 'opponent') promoteOpponentIfNeeded(state)
  else requirePlayerPromotionIfNeeded(state)
  state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} flipped heads and shuffled ${target.name} and its Evolution cards into the opponent's deck. Individual attached cards are not tracked.`)
  return true
}

export function applyTcgBattleEvolutionDiscard(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionDiscardEffect(evolvedCard)
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opposingSide = state[opposingSideKey]
  const target = opposingSide.front.find((card) => card.currentHp > 0)
  if (!effect || !target || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const results: ('heads' | 'tails')[] = [flipTcgBattleCoinForSide(state, state.activeSide), flipTcgBattleCoinForSide(state, state.activeSide)]
  recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results, heads: results.filter((result) => result === 'heads').length, tails: results.filter((result) => result === 'tails').length, purpose: 'effect' })
  if (results.every((result) => result === 'heads')) {
    opposingSide.front = opposingSide.front.filter((card) => card.instanceId !== target.instanceId)
    opposingSide.back = opposingSide.back.filter((card) => card.instanceId !== target.instanceId)
    const discardedCards = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
    opposingSide.discard.push(...discardedCards.map((card, index) => {
      const discarded = createTcgBattleCardState(card, opposingSide.discard.length + index)
      discarded.currentHp = 0
      return discarded
    }))
    compactTcgBattleBoard(opposingSide)
    if (opposingSideKey === 'opponent') promoteOpponentIfNeeded(state)
    else requirePlayerPromotionIfNeeded(state)
    state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} flipped two heads and discarded the Defending Pokémon and its Evolution cards. It was not Knocked Out.`)
  } else {
    state.log.unshift(`${evolvedCard.name}'s ${effect.abilityName} did not flip two heads; the Defending Pokémon stayed in play.`)
  }
  return true
}

export function applyTcgBattleEvolutionDamageAbility(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  evolvedCard: TcgBattleCardState,
  targetIds: string | string[],
): boolean {
  const effect = getTcgBattleEvolutionDamageEffect(evolvedCard)
  const requiredTargetCount = effect?.targetCount || 0
  const opposingSide = sideKey === 'player' ? 'opponent' : 'player'
  if (effect?.coinSpreadCount) {
    if (isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
    const results = Array.from({ length: effect.coinSpreadCount }, () => flipTcgBattleCoinForSide(state, state.activeSide))
    recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results, heads: results.filter((result) => result === 'heads').length, tails: results.filter((result) => result === 'tails').length, purpose: 'effect' })
    const heads = results.filter((result) => result === 'heads').length
    const targets = state[opposingSide].back.filter((card) => card.currentHp > 0)
    for (const target of targets) target.currentHp -= heads * effect.amount
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities?.find((ability) => getTcgBattleEvolutionDamageEffect({ ...evolvedCard, abilities: [ability] }))?.name || 'Ability'} flipped ${results.join(', ')}; ${heads ? `it put ${heads} damage counter${heads === 1 ? '' : 's'} on each of ${targets.length} opposing Benched Pokémon` : 'it put no damage counters on the opposing Bench'}.`)
    return true
  }
  const selectedIds = effect?.allOpposing
    ? [...state[opposingSide].front, ...state[opposingSide].back].filter((card) => card.currentHp > 0).map((card) => card.instanceId)
    : Array.isArray(targetIds) ? targetIds : [targetIds]
  if (!effect || (!effect.allOpposing && selectedIds.length !== requiredTargetCount) || new Set(selectedIds).size !== selectedIds.length || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const targets = selectedIds.map((targetId) => [...state[opposingSide].front, ...state[opposingSide].back].find((card) => card.instanceId === targetId && card.currentHp > 0 && (effect.targetRule !== 'pokemonExOrGx' || card.subtypes.some((subtype) => /(?:pokemon[- ]?)?(?:ex|gx)/i.test(subtype)))))
  if (targets.some((target) => !target)) return false
  if (effect.activeAmount !== undefined && effect.benchAmount !== undefined) {
    const activeTarget = (targets as TcgBattleCardState[]).find((target) => state[opposingSide].front.some((card) => card.instanceId === target.instanceId))
    const benchTarget = (targets as TcgBattleCardState[]).find((target) => state[opposingSide].back.some((card) => card.instanceId === target.instanceId))
    if (targets.length !== 2 || !activeTarget || !benchTarget) return false
    activeTarget.currentHp -= effect.activeAmount
    benchTarget.currentHp -= effect.benchAmount
    state.log.unshift(`${evolvedCard.name}'s Ability put ${effect.activeAmount / 10} damage counters on ${activeTarget.name} and ${effect.benchAmount / 10} damage counters on ${benchTarget.name}.`)
    return true
  }
  for (const target of targets as TcgBattleCardState[]) {
    const targetIsActive = state[opposingSide].front.some((card) => card.instanceId === target.instanceId)
    const damage = effect.applyWeaknessResistance
      ? applyTcgWeaknessAndResistance(evolvedCard, target, effect.amount, { targetIsActive, state, targetSide: opposingSide })
      : effect.amount
    target.currentHp -= damage
  }
  state.log.unshift(effect.counters
    ? `${evolvedCard.name}'s Ability put ${effect.amount / 10} damage counter${effect.amount === 10 ? '' : 's'} on ${targets.map((target) => target!.name).join(' and ')}.`
    : `${evolvedCard.name}'s ${evolvedCard.abilities?.find((ability) => getTcgBattleEvolutionDamageEffect({ ...evolvedCard, abilities: [ability] }))?.name || 'Ability'} dealt ${effect.amount} damage to ${targets.map((target) => target!.name).join(' and ')}, applying Weakness and Resistance.`)
  return true
}

export function getTcgBattleEvolutionDeckDiscardAbilityIndex(card: Pick<TcgBattleCardState, 'abilities'>) {
  return card.abilities?.findIndex((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return /^once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may use this ability\. you may also use this ability if this pokemon is in the active spot and is knocked out by damage from an attack from your opponent's pokemon\. discard the top 2 cards of your opponent's deck\.$/.test(text) ||
      /^(?:once during your turn, )?when you play (?:this pokemon|[a-z0-9 .'-]+) from your hand to evolve 1 of your pokemon(?: during your turn)?, you may discard the top \d+ cards (?:of|from) your opponent's deck\.$/.test(text)
      || /^when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you must flip a coin\. if heads, discard the top (\d+) cards (?:of|from) your opponent's deck\. if tails, discard the top (\d+) cards (?:of|from) your deck\.$/.test(text)
      || /^when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you must discard the top (\d+) cards of your deck\.$/.test(text)
  }) ?? -1
}

export function applyTcgBattleEvolutionDeckDiscardAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState) {
  const abilityIndex = getTcgBattleEvolutionDeckDiscardAbilityIndex(evolvedCard)
  if (abilityIndex < 0 || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const opponentKey = sideKey === 'player' ? 'opponent' : 'player'
  const abilityText = evolvedCard.abilities![abilityIndex].text.toLowerCase()
  const ownDeckDiscard = abilityText.match(/must discard the top (\d+) cards of your deck\./)
  if (ownDeckDiscard) {
    const discarded = state[sideKey].deck.splice(0, Number(ownDeckDiscard[1]))
    state[sideKey].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[sideKey].discard.length + index)))
    evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [`${abilityIndex}:${evolvedCard.abilities![abilityIndex].name}`]: state.turnNumber }
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities![abilityIndex].name} discarded ${discarded.length} cards from the top of its controller's deck.`)
    return true
  }
  const coinDiscard = abilityText.match(/must flip a coin\. if heads, discard the top (\d+) cards (?:of|from) your opponent's deck\. if tails, discard the top (\d+) cards (?:of|from) your deck\./)
  if (coinDiscard) {
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    const deckSideKey = result === 'heads' ? opponentKey : sideKey
    const discarded = state[deckSideKey].deck.splice(0, Number(coinDiscard[result === 'heads' ? 1 : 2]))
    state[deckSideKey].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[deckSideKey].discard.length + index)))
    evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [`${abilityIndex}:${evolvedCard.abilities![abilityIndex].name}`]: state.turnNumber }
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities![abilityIndex].name} flipped ${result} and discarded ${discarded.length} cards from the ${deckSideKey} deck.`)
    return true
  }
  const discardCount = Number(abilityText.match(/discard the top (\d+) cards (?:of|from) your opponent's deck/)?.[1] || 2)
  const discarded = state[opponentKey].deck.splice(0, discardCount)
  state[opponentKey].discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, state[opponentKey].discard.length + index)))
  evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [`${abilityIndex}:${evolvedCard.abilities![abilityIndex].name}`]: state.turnNumber }
  state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities![abilityIndex].name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from the ${opponentKey === 'player' ? 'player' : 'opponent'} deck.`)
  return true
}

export function getTcgBattleEvolutionRandomHandDiscardAbilityIndex(card: Pick<TcgBattleCardState, 'abilities'>) {
  return card.abilities?.findIndex((ability) => {
    const text = normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim()
    return text === "when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you may discard a random card from your opponent's hand. if this pokemon is your active pokemon and is knocked out by damage from an opponent's attack, you may discard a random card from your opponent's hand." ||
      /^when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you may choose (?:a|2) random cards? from your opponent's hand\. your opponent reveals? (?:that card|those cards) and shuffles? (?:it|them) into (?:their|his or her) deck\.$/.test(text)
  }) ?? -1
}

export function applyTcgBattleEvolutionRandomHandDiscard(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState) {
  const abilityIndex = getTcgBattleEvolutionRandomHandDiscardAbilityIndex(evolvedCard)
  if (abilityIndex < 0) return false
  if (isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return true
  const opponentKey = sideKey === 'player' ? 'opponent' : 'player'
  const opponent = state[opponentKey]
  const abilityText = normalizeTcgBattleAbilityText(evolvedCard.abilities?.[abilityIndex]?.text || '').replace(/\s+/g, ' ').trim()
  const shufflesHandCards = /shuffles? (?:them|it|that card) into (?:their|his or her) deck/.test(abilityText)
  const requestedCount = /choose 2 random cards/.test(abilityText) ? 2 : 1
  if (!opponent.hand.length) {
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities?.[abilityIndex]?.name || 'Ability'} had no card to discard from the opponent's hand.`)
    return true
  }
  const affected = []
  for (let index = 0; index < Math.min(requestedCount, opponent.hand.length); index += 1) {
    affected.push(opponent.hand.splice(Math.floor(Math.random() * opponent.hand.length), 1)[0])
  }
  if (shufflesHandCards) {
    opponent.deck.push(...affected.map(toTcgBattleCardSummary))
    shuffleTcgBattleDeck(opponent)
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities?.[abilityIndex]?.name || 'Ability'} revealed ${affected.map((card) => card.name).join(' and ')} from the opponent's hand and shuffled ${affected.length} card${affected.length === 1 ? '' : 's'} into their deck.`)
  } else {
    opponent.discard.push(...affected)
    state.log.unshift(`${evolvedCard.name}'s ${evolvedCard.abilities?.[abilityIndex]?.name || 'Ability'} discarded a random card from the opponent's hand.`)
  }
  return true
}

export function applyTcgBattleEvolutionDiscardRecovery(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  evolvedCard: TcgBattleCardState,
  selectedIds: string[],
): boolean {
  const count = getTcgBattleEvolutionDiscardRecoveryCount(evolvedCard)
  if (!count || selectedIds.length < 1 || selectedIds.length > count || new Set(selectedIds).size !== selectedIds.length || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent]) || isTcgBattleDiscardToHandPrevented(state, sideKey)) return false
  const side = state[sideKey]
  const recovered = selectedIds.map((id) => side.discard.find((card) => card.instanceId === id))
  if (recovered.some((card) => !card)) return false
  const recoveredIds = new Set(selectedIds)
  side.discard = side.discard.filter((card) => !recoveredIds.has(card.instanceId))
  side.hand.push(...(recovered as TcgBattleCardState[]))
  state.log.unshift(`${evolvedCard.name}'s Ability returned ${recovered.length} Pokémon from the discard pile to the hand.`)
  return true
}

export function applyTcgBattleEvolutionBenchSearch(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  evolvedCard: TcgBattleCardState,
  selectedIndices: string[],
): boolean {
  const count = getTcgBattleEvolutionBenchSearchCount(evolvedCard)
  const shedinjaSearch = hasTcgBattleEvolutionShedinjaSearch(evolvedCard)
  const shedinjaHandDiscard = hasTcgBattleEvolutionShedinjaHandDiscard(evolvedCard)
  const shedinjaDiscardSearch = hasTcgBattleEvolutionShedinjaDiscardSearch(evolvedCard)
  const namedSearchNames = getTcgBattleEvolutionNamedBenchSearchNames(evolvedCard)
  const side = state[sideKey]
  if (count < 1 || selectedIndices.length > count || new Set(selectedIndices).size !== selectedIndices.length || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  if (hasTcgBattleEvolutionOpponentDiscardBenchSearch(evolvedCard)) {
    if (!selectedIndices.length) return true
    const targetSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
    const targetSide = state[targetSideKey]
    const instanceId = selectedIndices[0]?.replace(/^opponent-discard:/, '')
    const index = targetSide.discard.findIndex((card) => card.instanceId === instanceId && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
    if (selectedIndices.length !== 1 || !instanceId || !selectedIndices[0]?.startsWith('opponent-discard:') || index < 0 || getOpenTcgBattleBenchSlots(targetSide) < 1) return false
    const [card] = targetSide.discard.splice(index, 1)
    const benched = createTcgBattleCardState(toTcgBattleCardSummary(card), targetSide.back.length)
    targetSide.back.push(benched)
    const abilityIndex = evolvedCard.abilities?.findIndex((ability) => hasTcgBattleEvolutionOpponentDiscardBenchSearch({ ...evolvedCard, abilities: [ability] })) ?? -1
    const ability = evolvedCard.abilities?.[abilityIndex]
    if (ability && abilityIndex >= 0) evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`${evolvedCard.name}'s ${ability?.name || 'Ability'} put ${benched.name} from the opponent's discard pile onto their Bench.`)
    return true
  }
  if (shedinjaHandDiscard) {
    if (!selectedIndices.length) return true
    if (selectedIndices.length !== 1 || getOpenTcgBattleBenchSlots(side) < 1) return false
    const abilityIndex = evolvedCard.abilities?.findIndex((ability) => hasTcgBattleEvolutionShedinjaHandDiscard({ ...evolvedCard, abilities: [ability] })) ?? -1
    const ability = evolvedCard.abilities?.[abilityIndex]
    if (!ability || abilityIndex < 0) return false
    const usageKey = `${abilityIndex}:${ability.name}`
    if (evolvedCard.abilityUses?.[usageKey] === state.turnNumber) return false
    const [zoneName, instanceId] = selectedIndices[0].split(':', 2)
    const zone = zoneName === 'hand' ? side.hand : zoneName === 'discard' ? side.discard : undefined
    const index = zone?.findIndex((card) => card.instanceId === instanceId) ?? -1
    if (!zone || index < 0 || normalizeTcgBattleAbilityCardName(zone[index].name).replace(/[^a-z0-9]/g, '') !== 'shedinja' || !canTcgBattlePutPokemonOnBench(side, zone[index])) return false
    const [card] = zone.splice(index, 1)
    const played = createTcgBattleCardState(toTcgBattleCardSummary(card), side.back.length)
    played.subtypes = ['Basic']
    side.back.push(played)
    evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`${evolvedCard.name}'s Ability put Shedinja from the ${zoneName} onto the Bench as a Basic Pokémon.`)
    return true
  }
  if (shedinjaDiscardSearch) {
    if (!selectedIndices.length) return true
    if (selectedIndices.length !== 1 || getOpenTcgBattleBenchSlots(side) < 1) return false
    const abilityIndex = evolvedCard.abilities?.findIndex((ability) => hasTcgBattleEvolutionShedinjaDiscardSearch({ ...evolvedCard, abilities: [ability] })) ?? -1
    const ability = evolvedCard.abilities?.[abilityIndex]
    if (!ability || abilityIndex < 0) return false
    const usageKey = `${abilityIndex}:${ability.name}`
    if (evolvedCard.abilityUses?.[usageKey] === state.turnNumber) return false
    const [zoneName, instanceId] = selectedIndices[0].split(':', 2)
    const index = zoneName === 'discard' ? side.discard.findIndex((card) => card.instanceId === instanceId) : -1
    if (index < 0 || normalizeTcgBattleAbilityCardName(side.discard[index].name).replace(/[^a-z0-9]/g, '') !== 'shedinja' || !canTcgBattlePutPokemonOnBench(side, side.discard[index])) return false
    const [card] = side.discard.splice(index, 1)
    const played = createTcgBattleCardState(toTcgBattleCardSummary(card), side.back.length)
    played.subtypes = ['Basic']
    side.back.push(played)
    evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`${evolvedCard.name}'s Ability put Shedinja from the discard pile onto the Bench as a Basic Pokémon.`)
    return true
  }
  const indices = selectedIndices.map(Number)
  if (indices.some((index) => !Number.isInteger(index) || index < 0 || index >= side.deck.length)) return false
  const cards = indices.map((index) => side.deck[index])
  if (cards.some((card) => namedSearchNames.length
    ? !namedSearchNames.includes(normalizeTcgBattleAbilityCardName(card.name)) || !canTcgBattlePutPokemonOnBench(side, card)
    : shedinjaSearch
    ? normalizeTcgBattleAbilityCardName(card.name) !== 'shedinja' || !canTcgBattlePutPokemonOnBench(side, card)
    : !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') || !canTcgBattlePutPokemonOnBench(side, card))) return false
  if (cards.length > getOpenTcgBattleBenchSlots(side)) return false

  for (const index of [...indices].sort((a, b) => b - a)) side.deck.splice(index, 1)
  side.back.push(...cards.map((card, index) => {
    const played = createTcgBattleCardState(card, side.back.length + index)
    if (shedinjaSearch) played.subtypes = ['Basic']
    return played
  }))
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${evolvedCard.name}'s Ability put ${cards.length} Basic Pokémon onto the Bench.`)
  return true
}

export function hasTcgBattleMiloticDiscardBenchAbility(card: TcgBattleCardSummary): boolean {
  return normalizeTcgBattleAbilityCardName(card.name) === 'milotic' && Boolean(card.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may use this ability. each player puts a basic pokemon from their discard pile onto their bench. (your opponent puts a basic pokemon onto their bench first.)'))
}

export function applyTcgBattleMiloticDiscardBench(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  if (!hasTcgBattleMiloticDiscardBenchAbility(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const abilityIndex = evolvedCard.abilities?.findIndex((ability) => hasTcgBattleMiloticDiscardBenchAbility({ ...evolvedCard, abilities: [ability] })) ?? -1
  const ability = evolvedCard.abilities?.[abilityIndex]
  if (!ability || abilityIndex < 0 || evolvedCard.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const firstSide: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const nextSide: TcgBattleSide = sideKey
  const putBasicOnBench = (ownerKey: TcgBattleSide) => {
    const owner = state[ownerKey]
    if (getOpenTcgBattleBenchSlots(owner) < 1) return undefined
    const index = owner.discard
      .map((card, cardIndex) => ({ card, cardIndex }))
      .filter(({ card }) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && canTcgBattlePutPokemonOnBench(owner, card))
      .sort((a, b) => b.card.hp - a.card.hp)[0]?.cardIndex
    if (index === undefined) return undefined
    const [card] = owner.discard.splice(index, 1)
    const benched = createTcgBattleCardState(toTcgBattleCardSummary(card), owner.back.length)
    owner.back.push(benched)
    return benched
  }
  const first = putBasicOnBench(firstSide)
  const second = putBasicOnBench(nextSide)
  if (!first && !second) return false
  evolvedCard.abilityUses = { ...evolvedCard.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`${evolvedCard.name}'s ${ability.name} put ${first ? `${first.name} onto ${firstSide === 'player' ? 'your' : "the opponent's"} Bench` : 'no Basic Pokémon onto the first Bench'} and ${second ? `${second.name} onto ${nextSide === 'player' ? 'your' : "the opponent's"} Bench` : 'no Basic Pokémon onto the second Bench'}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: evolvedCard.instanceId, abilityName: ability.name, abilityIndex, abilityEffect: 'benchSearch' }
  return true
}

export function applyTcgBattleEvolutionDrawAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const count = getTcgBattleEvolutionDrawCount(evolvedCard)
  if (!count || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const thievulAbility = evolvedCard.name.toLowerCase() === 'thievul' && evolvedCard.abilities?.some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you may have each player shuffle their hand and put it on the bottom of their deck. if either player put any cards on the bottom of their deck in this way, each player draws 4 cards.")
  const vaporeonExAbility = normalizeTcgBattleAbilityCardName(evolvedCard.name) === 'vaporeonex' && evolvedCard.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'once during your turn, when you play vaporeon ex from your hand to evolve 1 of your pokemon, you may have your opponent shuffle his or her hand into his or her deck. then, your opponent draws up to 4 cards.')
  const alcremieAbility = normalizeTcgBattleAbilityCardName(evolvedCard.name) === 'alcremie' && evolvedCard.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you may have each player draw a card.')
  const side = state[sideKey]
  if (alcremieAbility) {
    const drawCounts = new Map<TcgBattleSide, number>()
    for (const ownerKey of ['player', 'opponent'] as const) {
      const owner = state[ownerKey]
      const drawn = drawTcgBattleCards(owner.deck, 1)
      const drawnIds = new Set(drawn.map((card) => card.id))
      owner.deck = owner.deck.filter((card) => !drawnIds.has(card.id))
      owner.hand.push(...drawn)
      drawCounts.set(ownerKey, drawn.length)
    }
    state.log.unshift(`${evolvedCard.name}'s Ability made each player draw a card (${drawCounts.get('player')} player, ${drawCounts.get('opponent')} opponent).`)
    return true
  }
  if (thievulAbility) {
    const shouldDraw = state.player.hand.length > 0 || state.opponent.hand.length > 0
    for (const owner of [state.player, state.opponent]) {
      const hand = owner.hand.splice(0)
      for (let index = hand.length - 1; index > 0; index -= 1) {
        const swapIndex = randomInt(0, index + 1)
        ;[hand[index], hand[swapIndex]] = [hand[swapIndex], hand[index]]
      }
      owner.deck.push(...hand.map(toTcgBattleCardSummary))
    }
    const drawnBySide: Array<{ side: TcgBattleSide; count: number }> = []
    if (shouldDraw) {
      for (const ownerKey of ['player', 'opponent'] as const) {
        const owner = state[ownerKey]
        const drawn = drawTcgBattleCards(owner.deck, Math.min(4, owner.deck.length))
        const drawnIds = new Set(drawn.map((card) => card.id))
        owner.deck = owner.deck.filter((card) => !drawnIds.has(card.id))
        owner.hand.push(...drawn)
        drawnBySide.push({ side: ownerKey, count: drawn.length })
      }
    }
    state.log.unshift(`${evolvedCard.name}'s Ability shuffled both hands to the bottoms of their owners' decks${shouldDraw ? `; each player drew up to 4 cards (${drawnBySide.map((entry) => `${entry.count} ${entry.side} cards`).join(', ')})` : '; neither hand contained cards, so neither player drew'}.`)
    return true
  }
  if (vaporeonExAbility) {
    const opponent = state[sideKey === 'player' ? 'opponent' : 'player']
    const shuffledCount = opponent.hand.length
    opponent.deck.push(...opponent.hand.splice(0).map(toTcgBattleCardSummary))
    shuffleTcgBattleDeck(opponent)
    const drawn = drawTcgBattleCards(opponent.deck, Math.min(4, opponent.deck.length))
    const drawnIds = new Set(drawn.map((card) => card.id))
    opponent.deck = opponent.deck.filter((card) => !drawnIds.has(card.id))
    opponent.hand.push(...drawn)
    state.log.unshift(`${evolvedCard.name}'s Ability made the opponent shuffle ${shuffledCount} card${shuffledCount === 1 ? '' : 's'} into their deck and draw ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`)
    return true
  }
  const drawn = drawTcgBattleCards(side.deck, Math.min(count, side.deck.length))
  const drawnIds = new Set(drawn.map((card) => card.id))
  side.deck = side.deck.filter((card) => !drawnIds.has(card.id))
  side.hand.push(...drawn)
  state.log.unshift(`${evolvedCard.name}'s Ability drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`)
  return true
}

export function applyTcgBattleEvolutionAttackBoost(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionAttackBoost(evolvedCard)
  if (!effect || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  state[sideKey].temporaryAttackDamageBoosts = [
    ...(state[sideKey].temporaryAttackDamageBoosts || []),
    { subtype: effect.subtype, damageBonus: effect.damageBonus, targetActiveOnly: effect.targetActiveOnly, turnNumber: state.turnNumber },
  ]
  const ability = evolvedCard.abilities?.find((entry) => getTcgBattleEvolutionAttackBoost({ ...evolvedCard, abilities: [entry] }))
  state.log.unshift(`${evolvedCard.name}'s ${ability?.name || 'Ability'} boosted Basic Pokémon's attacks by ${effect.damageBonus} damage against the opponent's Active Pokémon this turn.`)
  return true
}

export function isTcgBattleSlakingLazyBlowAbility(card: TcgBattleCardState, abilityIndex: number) {
  const ability = card.abilities?.[abilityIndex]
  return normalizeTcgBattleAbilityCardName(card.name) === 'slaking' && normalizeTcgBattleAbilityText(ability?.text || '').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if slaking is your active pokemon, you may flip a coin. if heads, slaking's lazy blow attack's base damage is 130 during this turn. if tails, slaking can't attack or retreat during this turn. (if slaking is no longer your active pokemon, this effect ends)."
}

export function applyTcgBattleSlakingLazyBlow(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState, abilityIndex: number, abilityName: string) {
  const heads = flipTcgBattleCoinForSide(state, state.activeSide) === 'heads'
  if (heads) {
    source.temporaryEffects = {
      ...source.temporaryEffects,
      attackBaseDamageOverrides: [
        ...(source.temporaryEffects?.attackBaseDamageOverrides || []).filter((entry) => entry.attackName.toLowerCase() !== 'lazy blow'),
        { attackName: 'Lazy Blow', baseDamage: 130, turnNumber: state.turnNumber },
      ],
    }
  } else {
    source.temporaryEffects = {
      ...source.temporaryEffects,
      cannotAttack: { remainingTurns: 1 },
      cannotRetreat: { remainingTurns: 1 },
    }
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${abilityName}`]: state.turnNumber }
  state.log.unshift(heads
    ? `${source.name}'s ${abilityName} flipped heads. Lazy Blow's base damage is 130 this turn.`
    : `${source.name}'s ${abilityName} flipped tails. It cannot attack or retreat this turn.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, abilityName, abilityEffect: 'damageBoost' }
  return heads
}

export function isTcgBattleBlisseyKindEggAbility(source: TcgBattleCardState, abilityIndex: number) {
  const text = normalizeTcgBattleAbilityText(source.abilities?.[abilityIndex]?.text || '').replace(/\s+/g, ' ').trim()
  return normalizeTcgBattleAbilityCardName(source.name) === 'blissey' && text === "once during your turn (before your attack), if happiny is anywhere under blissey, you may choose a number of cards in your hand up to the amount of energy attached to blissey and put those cards on top of your deck. shuffle your deck afterward. then, draw that many cards. this power can't be used if blissey is affected by a special condition."
}

export function applyTcgBattleBlisseyKindEgg(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState, abilityIndex: number, abilityName: string, selectedCardIds: string[]) {
  const side = state[sideKey]
  const selectedCards = selectedCardIds.map((instanceId) => side.hand.find((card) => card.instanceId === instanceId)!)
  const returnedCards = selectedCards.map((card) => {
    const { instanceId: _instanceId, currentHp: _currentHp, ...summary } = card
    return summary
  })
  side.hand = side.hand.filter((card) => !selectedCardIds.includes(card.instanceId))
  side.deck.unshift(...returnedCards)
  shuffleTcgBattleDeck(side)
  const drawn = drawTcgBattleCards(side.deck, selectedCards.length)
  const drawnIds = new Set(drawn.map((card) => card.id))
  side.deck = side.deck.filter((card) => !drawnIds.has(card.id))
  side.hand.push(...drawn.map((card) => createTcgBattleCardState(card, side.hand.length)))
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${abilityName}`]: state.turnNumber }
  state.log.unshift(`${source.name}'s ${abilityName} shuffled ${selectedCards.length} card${selectedCards.length === 1 ? '' : 's'} from hand into the deck, then drew ${drawn.length}. The Energy limit uses the shared Energy pool.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, abilityName, abilityEffect: 'deckSwap' }
}

export function applyTcgBattleEvolutionFullHealAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  if (isTcgBattleHealingPreventedForTarget(state, sideKey, evolvedCard) || !hasTcgBattleEvolutionFullHealEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  evolvedCard.currentHp = evolvedCard.hp
  state.log.unshift(`${evolvedCard.name}'s Ability healed all damage during evolution.`)
  return true
}

export function applyTcgBattleEvolutionTargetedFullHealAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, targetId: string): boolean {
  if (!hasTcgBattleEvolutionTargetedFullHealEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const side = state[sideKey]
  const isWhimsicott = evolvedCard.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'whimsicott'
  const isMiloticHealingRipples = evolvedCard.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may heal 60 damage from 1 of your {w} pokemon.')
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && card.currentHp < card.hp && (!isWhimsicott || side.front.some((active) => active.instanceId === card.instanceId) && card.types.some((type) => type.toLowerCase() === 'grass')) && (!isMiloticHealingRipples || card.types.some((type) => type.toLowerCase() === 'water')))
  if (!target || isTcgBattleHealingPreventedForTarget(state, sideKey, target)) return false
  target.currentHp = isMiloticHealingRipples ? Math.min(target.hp, target.currentHp + 60) : target.hp
  if (isWhimsicott) side.energy = 0
  const abilityName = evolvedCard.abilities?.find((ability) => hasTcgBattleEvolutionTargetedFullHealEffect({ ...evolvedCard, abilities: [ability] }))?.name || 'Ability'
  state.log.unshift(isMiloticHealingRipples
    ? `${evolvedCard.name}'s ${abilityName} healed 60 damage from ${target.name}.`
    : isWhimsicott
    ? `${evolvedCard.name}'s ${abilityName} healed all damage from ${target.name} and discarded all Energy from the shared pool.`
    : `${evolvedCard.name}'s ${abilityName} healed all damage from ${target.name}.`)
  return true
}

export function applyTcgBattleMiloticHealingShower(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  if (isTcgBattleHealingPrevented(state) || !hasTcgBattleEvolutionMassHealEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const normalizedName = evolvedCard.name.toLowerCase().replace(/[^a-z0-9]/g, '')
  const isDachsbunEx = normalizedName === 'dachsbunex'
  const isGarchompC = normalizedName === 'garchompclvx'
  const isBlissey = normalizedName === 'blissey' || normalizedName === 'blisseyex'
  let healedCount = 0
  for (const targetSide of (isGarchompC || isDachsbunEx || isBlissey ? [sideKey] : ['player', 'opponent'] as const)) {
    const side = state[targetSide]
    for (const card of [...side.front, ...side.back]) {
      const isPokemonEx = card.subtypes.some((subtype) => subtype.toLowerCase().replace(/[^a-z0-9]/g, '') === 'ex')
      const isPokemonSP = card.subtypes.some((subtype) => subtype.toLowerCase() === 'sp') || card.name.toLowerCase().includes(' sp')
      const isEvolution = Boolean(card.evolutionStack?.length) || card.subtypes.some((subtype) => /^stage [12]$/i.test(subtype))
      if ((!isBlissey && (isDachsbunEx ? !isEvolution : isGarchompC ? !isPokemonSP : isPokemonEx)) || card.currentHp >= card.hp || isTcgBattleHealingPreventedForTarget(state, targetSide, card)) continue
      card.currentHp = card.hp
      healedCount += 1
    }
  }
  if ((isDachsbunEx || isBlissey) && healedCount > 0) state[sideKey].energy = 0
  state.log.unshift(isDachsbunEx
    ? `${evolvedCard.name}'s Ability healed ${healedCount} of your Evolution Pokémon${healedCount > 0 ? ' and discarded all Energy from the shared pool' : ''}.`
    : isBlissey ? `${evolvedCard.name}'s Ability healed all damage from ${healedCount} of your Pokémon${healedCount > 0 ? ' and discarded all Energy from the shared pool' : ''}.`
    : isGarchompC ? `${evolvedCard.name}'s Healing Breath healed ${healedCount} of your Pokémon SP.` : `${evolvedCard.name}'s Healing Shower healed ${healedCount} Pokémon.`)
  return true
}

export function applyTcgBattleEvolutionSwitchAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, benchId: string): boolean {
  if (!hasTcgBattleEvolutionSwitchEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const opponentSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opponent = state[opponentSideKey]
  const active = opponent.front[0]
  const maxRemainingHp = getTcgBattleEvolutionSwitchMaxRemainingHp(evolvedCard)
  const benchTarget = opponent.back.find((card) => card.instanceId === benchId && card.currentHp > 0 && (!hasTcgBattleEvolutionOnlySwitchEffect(evolvedCard) || Boolean(card.evolvesFrom)) && (maxRemainingHp === undefined || card.currentHp <= maxRemainingHp) && (!hasTcgBattleEvolutionExSwitchEffect(evolvedCard) || card.subtypes.some((subtype) => ['ex', 'pokemon-ex'].includes(subtype.toLowerCase()))))
  if (!active || !benchTarget) return false
  const switched = swapTcgBattleCards(state, opponentSideKey, active, benchTarget.instanceId, true)
  if (switched) state.log.unshift(`${evolvedCard.name}'s Ability switched ${benchTarget.name} into the opposing Active Spot.`)
  return switched
}

export function applyTcgBattleEvolutionReturnPokemon(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, targetId: string): boolean {
  if (!hasTcgBattleEvolutionReturnPokemonEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const side = state[sideKey]
  const target = [...side.front, ...side.back].find((card) => card.instanceId === targetId && card.currentHp > 0 && !normalizeTcgBattleAbilityCardName(card.name).startsWith('corviknight'))
  if (!target) return false
  const isActive = side.front.some((card) => card.instanceId === target.instanceId)
  if (isActive && !side.back.some((card) => card.currentHp > 0)) return false
  const returned = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
  side.front = side.front.filter((card) => card.instanceId !== targetId)
  side.back = side.back.filter((card) => card.instanceId !== targetId)
  side.hand.push(...returned.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  compactTcgBattleBoard(side)
  if (isActive) {
    if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
    else {
      state.pendingPromotion = sideKey
      state.resumeSideAfterPromotion = sideKey
      state.resumeTurnAfterPromotion = true
      state.phase = 'promotion'
    }
  }
  state.log.unshift(`${evolvedCard.name}'s Ability returned ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to the hand. Individual attached cards are not tracked by this battle format.`)
  return true
}

export function applyTcgBattleEvolutionCardSearch(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, deckIndex: number): boolean {
  if (!hasTcgBattleEvolutionCardSearchEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const side = state[sideKey]
  if (!Number.isInteger(deckIndex) || deckIndex < 0 || deckIndex >= side.deck.length) return false
  const [card] = side.deck.splice(deckIndex, 1)
  side.hand.push(createTcgBattleCardState(card, side.hand.length))
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${evolvedCard.name}'s Ability searched for ${card.name} and shuffled the deck.`)
  return true
}

export function applyTcgBattleEvolutionSelfSwitchAbility(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState, activeId: string): boolean {
  if (!hasTcgBattleEvolutionSelfSwitchEffect(evolvedCard) || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const side = state[sideKey]
  const active = side.front.find((card) => card.instanceId === activeId && card.currentHp > 0)
  const evolvedIndex = side.back.findIndex((card) => card.instanceId === evolvedCard.instanceId && card.currentHp > 0)
  if (!active || evolvedIndex < 0) return false
  const switched = swapTcgBattleCards(state, sideKey, active, evolvedCard.instanceId)
  if (switched) state.log.unshift(`${evolvedCard.name}'s Flame Dash switched it with ${active.name}. Individual attached Energy cannot be moved in this battle format.`)
  return switched
}

export function applyTcgBattleLightMachampTagTeam(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  if (normalizeTcgBattleAbilityCardName(evolvedCard.name) !== 'lightmachamp' || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return false
  const hasTagTeam = (evolvedCard.abilities || []).some((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    return text === "when you play light machamp from your hand, if is on your bench, remove 3 damage counters than that, remove all of them. then, switch light machamp with your active pokemon." ||
      text === "when you play light machamp from your hand, if it is on your bench, remove 3 damage counters from your active pokemon. if it has fewer damage counters than that, remove all of them. then, switch light machamp with your active pokemon."
  })
  const side = state[sideKey]
  const active = side.front[0]
  if (!hasTagTeam || !active || !side.back.some((card) => card.instanceId === evolvedCard.instanceId && card.currentHp > 0)) return false
  const healed = isTcgBattleHealingPreventedForTarget(state, sideKey, active) ? 0 : Math.min(30, active.hp - active.currentHp)
  active.currentHp += healed
  const switched = swapTcgBattleCards(state, sideKey, active, evolvedCard.instanceId)
  state.log.unshift(`${evolvedCard.name}'s Tag Team ${healed > 0 ? `healed ${active.name} for ${healed} damage and ` : ''}${switched ? 'switched into the Active Spot' : 'could not switch into the Active Spot'}.`)
  return true
}
