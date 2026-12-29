import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import {
  applyTcgBattleEnergyDiscards,
  getTcgBattleAvailableAttacks,
  applyTcgBattleStatusConditions,
  clearTcgBattleControlStatus,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  doesTcgBattleAttackIgnoreTargetDamageModifiers,
  getAllowedTcgBattleAttackCost,
  getEffectiveTcgBattleAttackCost,
  getTcgBattleAttackEffect,
  getTcgBattleAttackUsageKey,
  hasTcgBattleExtraPrizeForAttackKnockout,
  hasTcgBattleWonderKiss,
  getTcgBattleKnockoutPrizeReduction,
  hasTcgBattleCoinFlipKnockoutPrizeReduction,
  hasTcgBattleShuffleIntoDeckOnKnockout,
  getTcgBattleAbilityHealingAmount,
  isTcgBattleHealingPrevented,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleBenchDamageCounterBlockedByAbility,
  getNextTcgBattleTurnNumber,
  normalizeTcgBattleAbilityText,
  resolveTcgBattleAttack,
  resolveTcgBattleStatusAttackCheck,
  TCG_BATTLE_FORMATS,
  validateTcgBattleAttackChoice,
  isTcgBattleAttackDisabled,
  isTcgBattleSideAttackLocked,
  isTcgBattleAbilityAttackAllowed,
  isTcgBattleAttackEffectBlockedByAbility,
  type TcgBattleAttackChoice,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  syncTcgBattleDittoTransform,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  applyAttackDamageToCard,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  recordStatusEvents,
  recordEffectEvent,
  getTemporaryEffects,
  recordTcgBattleAttackHit,
  redirectTcgBattleBenchGuardDamage,
  clearSourceLinkedControlsForInactiveSources,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import { swapTcgBattleCards } from './energy-abilities'
import { applyTcgBattleReactiveAbilities } from './attack-damage'
import {
  applyTcgBattleSpecialEffects,
  formatEnergyDiscardSummary,
  formatStatusNames,
} from './attack-effects'
import { promoteOpponentIfNeeded, requirePlayerPromotionIfNeeded } from './turn-effects'

export function applyAttack(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  attacker: TcgBattleCardState,
  attackIndex: number,
  target: TcgBattleCardState,
  choice?: TcgBattleAttackChoice,
) {
  syncTcgBattleDittoTransform(state)
  const side = state[sideKey]
  const attack = getTcgBattleAvailableAttacks(state, sideKey, attacker)[attackIndex]
  if (!attack) throw new Error('Invalid attack.')
  if (isTcgBattleSideAttackLocked(state, sideKey)) {
    throw new Error(`${attacker.name} cannot attack during this turn.`)
  }
  if (isTcgBattleAttackDisabled(attacker, attackIndex)) {
    throw new Error(`${attack.name} is disabled this turn.`)
  }
  if (!isTcgBattleAbilityAttackAllowed(state, sideKey, attacker)) {
    throw new Error(`${attacker.name} cannot attack until its Ability requirement is met.`)
  }

  const energyCost = getEffectiveTcgBattleAttackCost(state, attack, attacker, sideKey)
  if (energyCost > side.energy) throw new Error('Not enough energy.')
  if (energyCost > getAllowedTcgBattleAttackCost(state.turnNumber)) {
    throw new Error('That attack costs too much energy for this turn.')
  }
  const choiceError = validateTcgBattleAttackChoice({
    state,
    sideKey,
    attacker,
    attack,
    target,
    choice,
    paidAttackCost: energyCost,
  })
  if (choiceError) throw new Error(choiceError)

  const defendingSide = sideKey === 'player' ? 'opponent' : 'player'
  const invisibleTentaclesText = "whenever your opponent's pokemon tries to attack, your opponent discards 1 card from his or her hand. (if your opponent can't discard 1 card, your opponent's pokemon can't attack.) you can't use more than 1 invisible tentacles poke-body each turn."
  const defendingBoard = [...state[defendingSide].front, ...state[defendingSide].back]
  const invisibleTentaclesUsed = defendingBoard.some((provider) => provider.abilityUses?.['shared:invisible tentacles'] === state.turnNumber)
  const invisibleTentacles = invisibleTentaclesUsed ? undefined : defendingBoard
    .filter((provider) => provider.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent]))
    .flatMap((provider) => (provider.abilities || []).map((ability, abilityIndex) => ({ provider, ability, abilityIndex })))
    .find(({ provider, ability, abilityIndex }) => normalizeTcgBattleAbilityCardName(provider.name) === 'giratinalvx' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === invisibleTentaclesText && provider.abilityUses?.[`shared:invisible tentacles`] !== state.turnNumber && provider.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber)
  if (invisibleTentacles) {
    if (side.hand.length === 0) throw new Error("Giratina LV.X's Invisible Tentacles prevents this attack because you have no card to discard.")
    const discardIndex = randomInt(0, side.hand.length)
    side.discard.push(...side.hand.splice(discardIndex, 1))
    invisibleTentacles.provider.abilityUses = { ...invisibleTentacles.provider.abilityUses, 'shared:invisible tentacles': state.turnNumber, [`${invisibleTentacles.abilityIndex}:${invisibleTentacles.ability.name}`]: state.turnNumber }
    state.log.unshift(`${sideKey === 'player' ? 'Player' : 'Opponent'} discarded a card to ${invisibleTentacles.provider.name}'s Invisible Tentacles.`)
  }

  const defendingSideTurnNumber = getNextTcgBattleTurnNumber(
    state.turnNumber,
    sideKey,
    defendingSide,
  )
  const damageEventStartIndex = state.lastDamageEvents?.length || 0
  const statusEventStartIndex = state.lastStatusEvents?.length || 0
  const existingDefenderTurnKnockout = state.lastOpponentAttackKnockout?.[defendingSide]
  const existingKnockoutIsSameTurn = existingDefenderTurnKnockout?.turnNumber === defendingSideTurnNumber
  state.lastOpponentAttackKnockout = {
    ...state.lastOpponentAttackKnockout,
    [defendingSide]: existingKnockoutIsSameTurn ? existingDefenderTurnKnockout : { turnNumber: defendingSideTurnNumber, knockedOut: false, knockedOutNames: [], knockedOutTypes: [], knockedOutRuleBox: false, knockedOutGrassPokemon: false },
  }
  state.lastAction = {
    id: randomUUID(),
    side: sideKey,
    kind: 'attack',
    attackerId: attacker.instanceId,
    attackIndex,
    targetId: target.instanceId,
  }
  const attackerTemporaryEffects = getTemporaryEffects(attacker)
  attackerTemporaryEffects.lastAttackTurnNumber = state.turnNumber
  const sideAttackHistory = state.attackHistoryBySide?.[sideKey] || []
  const currentTurnHistory = sideAttackHistory.find((entry) => entry.turnNumber === state.turnNumber)
  const attackHistoryEntry = {
    attackerId: attacker.instanceId,
    cardName: attacker.name,
    subtypes: [...attacker.subtypes],
    attackName: attack.name,
    attack: { ...attack, cost: [...attack.cost] },
  }
  const updatedSideAttackHistory = currentTurnHistory
    ? sideAttackHistory.map((entry) => entry.turnNumber === state.turnNumber
      ? { ...entry, attacks: [...entry.attacks, attackHistoryEntry] }
      : entry)
    : [...sideAttackHistory, { turnNumber: state.turnNumber, attacks: [attackHistoryEntry] }]
  state.attackHistoryBySide = {
    ...state.attackHistoryBySide,
    [sideKey]: updatedSideAttackHistory.slice(-2),
  }
  const onceWhilePokemonInPlay = getTcgBattleAttackEffect(attack)?.onceWhilePokemonInPlay
  if (onceWhilePokemonInPlay) {
    const requiredPokemon = normalizeTcgBattleAbilityText(onceWhilePokemonInPlay).replace(/[^a-z0-9]/g, '')
    const sourceRemainsInPlay = normalizeTcgBattleAbilityText(attacker.name).replace(/[^a-z0-9]/g, '') === requiredPokemon ||
      (attacker.evolutionStack || []).some((stage) => normalizeTcgBattleAbilityText(stage.name).replace(/[^a-z0-9]/g, '') === requiredPokemon)
    if (sourceRemainsInPlay) {
      const usedAttack = getTcgBattleAttackUsageKey(attack)
      attacker.attacksUsedWhileInPlay = [...new Set([...(attacker.attacksUsedWhileInPlay || []), usedAttack])]
    }
  }

  const statusCheck = resolveTcgBattleStatusAttackCheck(
    attacker,
    state[sideKey].temporaryCoinFlipOverride?.turnNumber === state.turnNumber ? () => 0 : Math.random,
    getTcgBattleAttackEffect(attack)?.allowWhileAsleep,
  )
  if (statusCheck.coinFlips) {
    recordCoinFlipEvent(state, {
      sourceId: attacker.instanceId,
      side: sideKey,
      results: statusCheck.coinFlips.results,
      heads: statusCheck.coinFlips.heads,
      tails: statusCheck.coinFlips.tails,
      purpose: 'status-check',
    })
  }
  if (statusCheck.clearedStatus) {
    clearTcgBattleControlStatus(attacker, statusCheck.clearedStatus)
    state.log.unshift(
      `${attacker.name} shook off ${statusCheck.clearedStatus}.`,
    )
  }
  const mistyGyaradosRebellion = attacker.name.replace(/[’]/g, "'").toLowerCase() === "misty's gyarados" &&
    !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent]) &&
    (attacker.abilities || []).some((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      return text === "whenever misty's gyarados attacks, flip 2 coins. if both of them are tails, that attack does nothing. instead, shuffle misty's gyarados and all cards attached to it into your deck. (this power works even if misty's gyarados is confused.)"
    })
  if (mistyGyaradosRebellion) {
    const results = [0, 1].map(() => flipTcgBattleCoinForSide(state, state.activeSide))
    recordCoinFlipEvent(state, {
      sourceId: attacker.instanceId,
      side: sideKey,
      results,
      heads: results.filter((result) => result === 'heads').length,
      tails: results.filter((result) => result === 'tails').length,
      purpose: 'effect',
    })
    if (results.every((result) => result === 'tails')) {
      side.energy = Math.max(0, side.energy - energyCost)
      const frontIndex = side.front.findIndex((card) => card.instanceId === attacker.instanceId)
      const backIndex = side.back.findIndex((card) => card.instanceId === attacker.instanceId)
      if (frontIndex >= 0) side.front.splice(frontIndex, 1)
      else if (backIndex >= 0) side.back.splice(backIndex, 1)
      else return
      side.deck.push(...(attacker.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(attacker))
      shuffleTcgBattleDeck(side)
      compactTcgBattleBoard(side)
      state.consecutivePasses = 0
      state.log.unshift(`${attacker.name}'s Rebellion flipped two tails, so the attack did nothing and ${attacker.name} and its evolution cards were shuffled into its owner's deck.`)
      return
    }
  }
  if (!statusCheck.canAttack) {
    const confusionDamageBonus = statusCheck.selfDamage > 0 && attacker.statusConditions?.includes('confused') &&
      !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent]) &&
      (attacker.abilities || []).some((ability) => {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
        return /^if dark primeape does any damage while it's confused \(even to itself\), it does 30 more\.$/.test(text)
      }) ? 30 : 0
    const confusionDamage = statusCheck.selfDamage + confusionDamageBonus
    if (confusionDamage > 0) {
      attacker.currentHp = Math.max(
        0,
        attacker.currentHp - confusionDamage,
      )
      recordDamageEvent(state, {
        sourceId: attacker.instanceId,
        targetId: attacker.instanceId,
        targetSide: sideKey,
        damage: confusionDamage,
        reason: 'confusion',
      })
      if (attacker.currentHp <= 0) {
        compactTcgBattleBoard(side)
        if (sideKey === 'opponent') promoteOpponentIfNeeded(state)
        else requirePlayerPromotionIfNeeded(state)
      }
    }
    state.consecutivePasses = 0
    const damageSummary =
      confusionDamage > 0
        ? ` ${attacker.name} took ${confusionDamage} confusion damage.`
        : ''
    state.log.unshift(
      `${sideKey === 'player' ? 'Your' : "Opponent's"} ${attacker.name} could not attack while ${statusCheck.blockedStatus}.${damageSummary}`,
    )
    return
  }

  if (getTcgBattleAttackEffect(attack)?.oncePerGameVstar) {
    if (side.usedVstarPower) throw new Error('You have already used a VSTAR Power this game.')
    side.usedVstarPower = true
  }
  if (getTcgBattleAttackEffect(attack)?.oncePerGameGx) {
    if (side.usedGxAttack || side.gxAttacksLocked) throw new Error('A GX attack has already been used or locked this game.')
    side.usedGxAttack = true
  }

  if (attacker.temporaryEffects?.attackFailsOnTails) {
    const flippingSide = sideKey === 'player' ? 'opponent' : 'player'
    const result = flipTcgBattleCoinForSide(state, flippingSide)
    recordCoinFlipEvent(state, {
      sourceId: attacker.instanceId,
      side: flippingSide,
      results: [result],
      heads: result === 'heads' ? 1 : 0,
      tails: result === 'tails' ? 1 : 0,
      purpose: 'attack-failure',
    })
    if (result === 'tails') {
      state.consecutivePasses = 0
      state.log.unshift(`${attacker.name}'s attack did nothing after a tails flip.`)
      return
    }
  }

  const attackIgnoresTargetEffects = doesTcgBattleAttackIgnoreTargetDamageModifiers(state, sideKey, attacker, target, attack, energyCost)
  const incomingEffectsBlocked = (pokemon: TcgBattleCardState) => pokemon.incomingAttackModifier?.kind === 'preventAllEffects' &&
    (!pokemon.incomingAttackModifier.activeOnly || state[sideKey === 'player' ? 'opponent' : 'player'].front.some((card) => card.instanceId === pokemon.instanceId))
  let blockTargetEffects =
    incomingEffectsBlocked(target) ||
    isTcgBattleAttackEffectBlockedByAbility(target, attacker, state, sideKey, attack.name, attackIgnoresTargetEffects)
  const beforeDamageSwitch = getTcgBattleAttackEffect(attack)?.special?.find(
    (rule) => rule.kind === 'switch' && rule.beforeDamage,
  )
  if (
    beforeDamageSwitch?.kind === 'switch' &&
    !blockTargetEffects &&
    choice?.kind === 'benchSwitch'
  ) {
    const switchSide = beforeDamageSwitch.target === 'self' ? sideKey : sideKey === 'player' ? 'opponent' : 'player'
    const switched = swapTcgBattleCards(state, switchSide, target, choice.cardId)
    if (switched) {
      const replacement = state[switchSide].front.find((card) => card.instanceId === choice.cardId)
      if (replacement) target = replacement
    }
  }
  blockTargetEffects = incomingEffectsBlocked(target) ||
    isTcgBattleAttackEffectBlockedByAbility(target, attacker, state, sideKey, attack.name, attackIgnoresTargetEffects)
  const normalizedHaunterText = (text: string) => text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  const hasTransparency = !target.statusConditions?.length &&
    !isTcgBattleAbilitySuppressedByShadyTail(target, [state.player, state.opponent]) &&
    (target.abilities || []).some((ability) => ["whenever an attack does anything to haunter, flip a coin. if heads, prevent all effects of that attack, including damage, done to haunter. this power stops working while haunter is affected by a special condition.", "whenever an attack does anything to haunter, flip a coin. if heads, prevent all effects of that attack, including damage, done to haunter. this power stops working while haunter is asleep."].includes(normalizedHaunterText(ability.text)))
  let transparencyBlocked = false
  if (hasTransparency) {
    const targetSide = [...side.front, ...side.back].some((card) => card.instanceId === target.instanceId)
      ? sideKey
      : sideKey === 'player' ? 'opponent' : 'player'
    const result = flipTcgBattleCoinForSide(state, targetSide)
    recordCoinFlipEvent(state, {
      sourceId: target.instanceId,
      side: targetSide,
      results: [result],
      heads: result === 'heads' ? 1 : 0,
      tails: result === 'tails' ? 1 : 0,
      purpose: 'effect',
    })
    transparencyBlocked = result === 'heads'
    if (transparencyBlocked) {
      blockTargetEffects = true
      state.log.unshift(`${target.name}'s Transparency flipped heads and prevented the attack's effects, including damage.`)
    }
  }
  const targetHadDestinyBond = Boolean(target.temporaryEffects?.destinyBond)
  const targetReflectDamage = target.temporaryEffects?.reflectDamage
  const resolution = resolveTcgBattleAttack({
    state,
    sideKey,
    attacker,
    attack,
    target,
    paidAttackCost: energyCost,
    choice,
  })
  if (transparencyBlocked) {
    resolution.targetDamage = 0
    resolution.benchDamage = resolution.benchDamage?.filter((hit) => hit.targetId !== target.instanceId)
    resolution.counterDamage = resolution.counterDamage?.filter((hit) => hit.targetId !== target.instanceId)
    resolution.healing = resolution.healing?.filter((hit) => hit.targetId !== target.instanceId)
    resolution.protection = resolution.protection?.filter((hit) => hit.targetId !== target.instanceId)
    resolution.statusConditions = resolution.statusConditions?.filter((effect) => effect.target !== 'opponent')
  }
  side.energy -= energyCost
  const applicableEnergyDiscards = blockTargetEffects
    ? resolution.energyDiscards?.filter((discard) => discard.target === 'self')
    : resolution.energyDiscards
  applyTcgBattleEnergyDiscards(state, sideKey, applicableEnergyDiscards)
  resolution.statusConditions = resolution.statusConditions?.filter((status) =>
    status.requiresExtraEnergy === undefined || side.energy >= status.requiresExtraEnergy,
  )
  for (const gain of resolution.energyGains || []) {
    if (
      gain.requiresSourceSurvival &&
      (resolution.selfKnockOut || attacker.currentHp - resolution.selfDamage <= 0)
    ) continue
    const targetSide =
      gain.target === 'self'
        ? sideKey
        : sideKey === 'player'
          ? 'opponent'
          : 'player'
    const before = state[targetSide].energy
    state[targetSide].energy = Math.min(
      TCG_BATTLE_FORMATS[state.format].energyCap,
      before + gain.amount,
    )
    const added = state[targetSide].energy - before
    if (added > 0) {
      recordEffectEvent(state, {
        kind: 'energy',
        side: targetSide,
        sourceId: attacker.instanceId,
        amount: added,
      })
    }
  }
  if (resolution.coinFlips) {
    recordCoinFlipEvent(state, {
      sourceId: attacker.instanceId,
      side: sideKey,
      results: resolution.coinFlips.results,
      heads: resolution.coinFlips.heads,
      tails: resolution.coinFlips.tails,
      purpose: 'attack',
    })
  }
  if (resolution.abilityCoinFlips && resolution.unownXProviderIds?.length) {
    const sharedUsageKey = 'shared:xxxxx'
    for (const provider of [...side.front, ...side.back]) {
      if (!resolution.unownXProviderIds.includes(provider.instanceId)) continue
      provider.abilityUses = { ...provider.abilityUses, [sharedUsageKey]: state.turnNumber }
    }
    recordCoinFlipEvent(state, {
      sourceId: attacker.instanceId,
      side: sideKey,
      results: resolution.abilityCoinFlips.results,
      heads: resolution.abilityCoinFlips.heads,
      tails: resolution.abilityCoinFlips.tails,
      purpose: 'effect',
    })
  }
  const opponentSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const targetSideKey = [...side.front, ...side.back].some((card) => card.instanceId === target.instanceId)
    ? sideKey
    : opponentSideKey
  const redirectedTargetDamage = redirectTcgBattleBenchGuardDamage(state, sideKey, targetSideKey, target, resolution.targetDamage, attacker.instanceId)
  const targetDamageApplied = Math.max(0, resolution.targetDamage - redirectedTargetDamage)
  const targetWasActive = state[targetSideKey].front.some((card) => card.instanceId === target.instanceId)
  applyAttackDamageToCard(state, sideKey, attacker.instanceId, targetSideKey, target, targetDamageApplied)
  if (
    resolution.targetDamage > 0 &&
    target.incomingAttackModifier?.kind === 'coinPreventDamage' &&
    target.incomingAttackModifier.persistent
  ) {
    target.incomingAttackModifier = undefined
  }
  getTemporaryEffects(target).lastIncomingAttackDamage = targetDamageApplied
  if (targetDamageApplied > 0 && targetWasActive) {
    getTemporaryEffects(target).wasDamagedByAttackAsActiveLastTurn = true
  }
  if (attack.name.toLowerCase() === 'night eyes') {
    const history = getTemporaryEffects(target).lastNightEyesAttackBySide || {}
    history[sideKey] = 2
    getTemporaryEffects(target).lastNightEyesAttackBySide = history
  }
  if (targetDamageApplied > 0 || attack.name.toLowerCase() === 'midnight eyes') {
    recordTcgBattleAttackHit(target, sideKey)
  }
  const enteiBurningRoar = targetSideKey !== sideKey && target.currentHp <= 0 && targetDamageApplied > 0 &&
    normalizeTcgBattleAbilityCardName(attacker.name) === 'entei' &&
    !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent]) &&
    (attacker.abilities || []).find((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "whenever 1 of your opponent's pokemon is knocked out by damage from entei's attacks, discard the top 3 cards from your opponent's deck.")
  if (enteiBurningRoar) {
    const discarded = side.deck.splice(0, 3)
    side.discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
    state.log.unshift(`${attacker.name}'s ${enteiBurningRoar.name} discarded ${discarded.length} cards from the opponent's deck after Knocking Out ${target.name}.`)
  }
  const zoroarkAfterKnockout = targetSideKey !== sideKey && target.currentHp <= 0 && targetDamageApplied > 0 && !resolution.targetShuffledOnSurvival &&
    !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent]) &&
    (attacker.abilities || []).find((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "if your opponent's pokemon is knocked out by damage from this pokemon's attacks, during your opponent's next turn, prevent all damage from—and effects of—attacks done to this pokemon.")
  if (zoroarkAfterKnockout) {
    attacker.incomingAttackModifier = { kind: 'preventAllEffects', remainingOpponentTurns: 1 }
    state.log.unshift(`${attacker.name}'s ${zoroarkAfterKnockout.name} prevents damage and effects from attacks during the opponent's next turn.`)
  }
  if (resolution.targetShuffledOnSurvival && target.currentHp <= 0) {
    const owner = state[targetSideKey]
    owner.front = owner.front.filter((card) => card.instanceId !== target.instanceId)
    owner.back = owner.back.filter((card) => card.instanceId !== target.instanceId)
    owner.deck.push(...(target.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(target))
    shuffleTcgBattleDeck(owner)
    compactTcgBattleBoard(owner)
    blockTargetEffects = true
    state.log.unshift(`${target.name}'s Time Travel flipped heads and shuffled it and its Evolution cards into its owner's deck instead of being Knocked Out.`)
  }
  const fleeAbilityUsed = resolution.targetDamage > 0 && target.currentHp > 0 &&
    state[targetSideKey].front.some((card) => card.instanceId === target.instanceId) &&
    !isTcgBattleAbilitySuppressedByShadyTail(target, [state.player, state.opponent]) &&
    !target.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) &&
    (target.abilities || []).some((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      return text === "if an attack does damage to misty's tentacruel while it's your active pokemon, you may switch it with 1 of your benched pokemon, which prevents all other effects of that attack on misty's tentacruel. this power can't be used if misty's tentacruel is already asleep, confused, or paralyzed."
    })
  if (fleeAbilityUsed) {
    const replacement = state[targetSideKey].back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp || b.hp - a.hp)[0]
    if (replacement && swapTcgBattleCards(state, targetSideKey, target, replacement.instanceId, true)) {
      blockTargetEffects = true
      state.log.unshift(`${target.name}'s Flee switched it with ${replacement.name}, preventing the attack's other effects on ${target.name}.`)
    }
  }
  if (resolution.benchDamage && resolution.benchDamage.length > 0) {
    for (const benchHit of resolution.benchDamage) {
      if (blockTargetEffects && benchHit.targetSide !== sideKey && benchHit.targetId === target.instanceId) continue
      const hitCard = [...state[benchHit.targetSide].front, ...state[benchHit.targetSide].back].find(
        (card) => card.instanceId === benchHit.targetId && card.currentHp > 0,
      )
      if (!hitCard) continue
      const redirectedDamage = redirectTcgBattleBenchGuardDamage(state, sideKey, benchHit.targetSide, hitCard, benchHit.damage, attacker.instanceId)
      const targetDamage = Math.max(0, benchHit.damage - redirectedDamage)
      applyAttackDamageToCard(state, sideKey, attacker.instanceId, benchHit.targetSide, hitCard, targetDamage)
      if (targetDamage > 0) recordTcgBattleAttackHit(hitCard, sideKey)
    }
  }
  if (resolution.counterDamage && resolution.counterDamage.length > 0) {
    for (const counterHit of resolution.counterDamage) {
      if (blockTargetEffects && counterHit.targetSide !== sideKey && counterHit.targetId === target.instanceId) continue
      const sideState = state[counterHit.targetSide]
      const allCards = [...sideState.front, ...sideState.back]
      const hitCard = allCards.find(
        (card) => card.instanceId === counterHit.targetId && card.currentHp > 0,
      )
      if (!hitCard) continue
      if (counterHit.targetSide !== sideKey && isTcgBattleBenchDamageCounterBlockedByAbility(hitCard, counterHit.targetSide, state, attacker)) continue
      applyAttackDamageToCard(state, sideKey, attacker.instanceId, counterHit.targetSide, hitCard, counterHit.damage)
      if (counterHit.damage > 0) recordTcgBattleAttackHit(hitCard, sideKey)
    }
  }
  let healedByAttack = false
  if (resolution.healing && resolution.healing.length > 0) {
    for (const heal of resolution.healing) {
      if (blockTargetEffects && heal.targetSide !== sideKey && heal.targetId === target.instanceId) continue
      const sideState = state[heal.targetSide]
      const allCards = [...sideState.front, ...sideState.back]
      const healCard = allCards.find(
        (card) => card.instanceId === heal.targetId && card.currentHp > 0,
      )
      if (!healCard) continue
      const previousHp = healCard.currentHp
      if (!isTcgBattleHealingPrevented(state)) {
      if (!isTcgBattleHealingPrevented(state)) {
        healCard.currentHp = Math.min(
          healCard.hp,
          healCard.currentHp + getTcgBattleAbilityHealingAmount(healCard, heal.amount),
        )
      }
      }
      if (healCard.currentHp > previousHp) {
        healedByAttack = true
        getTemporaryEffects(healCard).healedTurnNumber = state.turnNumber
        getTemporaryEffects(healCard).healedBySide = sideKey
      }
    }
  }

  let selfDamage = resolution.selfDamage
  if (resolution.selfKnockOut && attacker.currentHp - selfDamage > 0) {
    selfDamage += attacker.currentHp - selfDamage
  }
  if (selfDamage > 0) {
    attacker.currentHp = Math.max(0, attacker.currentHp - selfDamage)
    recordDamageEvent(state, {
      sourceId: attacker.instanceId,
      targetId: attacker.instanceId,
      targetSide: sideKey,
      damage: selfDamage,
      reason: 'self',
    })
  }
  if (resolution.incomingReflectedDamage && attacker.currentHp > 0) {
    const reflected = Math.min(attacker.currentHp, resolution.incomingReflectedDamage)
    attacker.currentHp -= reflected
    recordDamageEvent(state, {
      sourceId: target.instanceId,
      targetId: attacker.instanceId,
      targetSide: sideKey,
      damage: reflected,
      reason: 'self',
    })
  }
  if (
    targetReflectDamage &&
    resolution.targetDamage > 0 &&
    attacker.currentHp > 0
  ) {
    let reflectDamage = true
    if (targetReflectDamage.coinGate) {
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, {
        sourceId: target.instanceId,
        side: sideKey,
        results: [result],
        heads: result === 'heads' ? 1 : 0,
        tails: result === 'tails' ? 1 : 0,
        purpose: 'effect',
      })
      reflectDamage = typeof targetReflectDamage.coinGate === 'string'
        ? result === targetReflectDamage.coinGate
        : result === targetReflectDamage.coinGate.result && targetReflectDamage.coinGate.minimum <= 1
    }
    if (reflectDamage) {
      const reflected = Math.min(
        attacker.currentHp,
        targetReflectDamage.reflectFixedDamage ??
          resolution.targetDamage * (targetReflectDamage.damageMultiplier || 1),
      )
      attacker.currentHp -= reflected
      recordDamageEvent(state, {
        sourceId: target.instanceId,
        targetId: attacker.instanceId,
        targetSide: sideKey,
        damage: reflected,
        reason: 'self',
      })
    }
  }
  if (targetHadDestinyBond && target.currentHp <= 0 && attacker.currentHp > 0) {
    const bondedDamage = attacker.currentHp
    attacker.currentHp = 0
    recordDamageEvent(state, {
      sourceId: target.instanceId,
      targetId: attacker.instanceId,
      targetSide: sideKey,
      damage: bondedDamage,
      reason: 'self',
    })
  }
  const statusEvents = applyTcgBattleStatusConditions(
    state,
    sideKey,
    attacker.instanceId,
    target.instanceId,
    blockTargetEffects
      ? resolution.statusConditions?.filter(
          (status) => status.target === 'self',
        )
      : resolution.statusConditions,
  )
  recordStatusEvents(
    state,
    statusEvents.map(({ id: _id, ...event }) => event),
  )
  if (resolution.protection && resolution.protection.length > 0) {
    for (const protection of resolution.protection) {
      if (blockTargetEffects && protection.targetSide !== sideKey && protection.targetId === target.instanceId) continue
      const sideState = state[protection.targetSide]
      const allCards = [...sideState.front, ...sideState.back]
      const protectedCard = allCards.find(
        (card) => card.instanceId === protection.targetId && card.currentHp > 0,
      )
      if (!protectedCard) continue
      protectedCard.incomingAttackModifier = protection.modifier
    }
  }
  const specialEffectKnockoutIds = applyTcgBattleSpecialEffects({
    state,
    sideKey,
    attacker,
    target,
    paidAttackCost: energyCost,
    attackName: attack.name,
    attackIgnoresTargetEffects,
    choice,
    resolution,
    blockTargetEffects,
    healedByAttack,
  })
  const attackDamageEvents = (state.lastDamageEvents || []).slice(damageEventStartIndex)
  const attackStatusEvents = (state.lastStatusEvents || []).slice(statusEventStartIndex)
  applyTcgBattleReactiveAbilities(state, defendingSide, attackDamageEvents, attackStatusEvents)
  const grudgeKnockoutIds = new Set(
    attackDamageEvents
      .filter((event) => event.targetSide === defendingSide && event.reason === 'attack')
      .map((event) => event.targetId),
  )
  for (const grudgeCard of [...state[defendingSide].front, ...state[defendingSide].back]) {
    if (
      !grudgeKnockoutIds.has(grudgeCard.instanceId) ||
      grudgeCard.currentHp > 0 ||
      !grudgeCard.temporaryEffects?.discardEnergyOnKnockout
    ) continue
    delete grudgeCard.temporaryEffects.discardEnergyOnKnockout
    if (side.energy > 0) {
      side.energy -= 1
      state.log.unshift(`${grudgeCard.name}'s Little Grudge discarded 1 Energy from the attacking side.`)
    }
  }
  const defendingCards = [...state[defendingSide].front, ...state[defendingSide].back]
  const knockedOutByAttack = (state.lastDamageEvents || [])
    .slice(damageEventStartIndex)
    .some((event) =>
      event.targetSide === defendingSide &&
      event.reason === 'attack' &&
      defendingCards.some((card) => card.instanceId === event.targetId && card.currentHp <= 0),
    ) || specialEffectKnockoutIds.size > 0 || (
      resolution.specialEffects?.some((rule) => rule.kind === 'knockOutTarget') === true &&
      defendingCards.some((card) => card.instanceId === target.instanceId && card.currentHp <= 0)
    )
  const knockedOutByAttackIds = new Set(
    (state.lastDamageEvents || [])
      .slice(damageEventStartIndex)
      .filter((event) => event.targetSide === defendingSide && event.reason === 'attack')
      .map((event) => event.targetId),
  )
  for (const id of specialEffectKnockoutIds) knockedOutByAttackIds.add(id)
  if (resolution.specialEffects?.some((rule) => rule.kind === 'knockOutTarget') && target.currentHp <= 0) {
    knockedOutByAttackIds.add(target.instanceId)
  }
  const knockedOutByDamageIds = new Set((state.lastDamageEvents || []).slice(damageEventStartIndex)
    .filter((event) => event.targetSide === defendingSide && event.reason === 'attack' && event.damage > 0)
    .map((event) => event.targetId))
  const extraPrizeAbilityActive = !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent])
  for (const card of defendingCards) {
    const extraPrizeFromAbility = extraPrizeAbilityActive && hasTcgBattleExtraPrizeForAttackKnockout(attacker, card)
    if (!knockedOutByDamageIds.has(card.instanceId) || card.currentHp > 0 || !(extraPrizeFromAbility || state[sideKey].extraPrizeForDamageKnockout)) continue
    card.temporaryEffects = { ...card.temporaryEffects, extraKnockoutCountOnFaint: 1 }
  }
  const wonderKissTargetIsActiveKnockout = knockedOutByAttackIds.has(target.instanceId) && target.currentHp <= 0 && state[defendingSide].front.some((card) => card.instanceId === target.instanceId)
  if (wonderKissTargetIsActiveKnockout) {
    const wonderKissSource = [...state[sideKey].front, ...state[sideKey].back].find((card) =>
      card.currentHp > 0 && hasTcgBattleWonderKiss(card) && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]),
    )
    if (wonderKissSource) {
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: wonderKissSource.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      if (result === 'heads') {
        target.temporaryEffects = { ...target.temporaryEffects, extraKnockoutCountOnFaint: (target.temporaryEffects?.extraKnockoutCountOnFaint || 0) + 1 }
        state.log.unshift(`${wonderKissSource.name}'s Wonder Kiss flipped heads; the Knock Out awards 1 extra Prize equivalent.`)
      } else {
        state.log.unshift(`${wonderKissSource.name}'s Wonder Kiss flipped tails; no extra Prize was awarded.`)
      }
    }
  }
  for (const card of defendingCards) {
    if (!knockedOutByDamageIds.has(card.instanceId) || card.currentHp > 0) continue
    const allSides = [state.player, state.opponent]
    let coinPrizeReduction = 0
    if (hasTcgBattleCoinFlipKnockoutPrizeReduction(card) && !isTcgBattleAbilitySuppressedByShadyTail(card, allSides)) {
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: card.instanceId, side: defendingSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      if (result === 'heads') {
        coinPrizeReduction = 1
        if (hasTcgBattleShuffleIntoDeckOnKnockout(card)) card.temporaryEffects = { ...card.temporaryEffects, returnToDeckOnKnockout: true }
      }
      state.log.unshift(`${card.name}'s Knockout Ability flipped ${result}${result === 'heads' ? '; the opponent takes no Prize equivalent.' : '; the opponent takes the normal Prize equivalent.'}`)
    }
    const prizeReduction = Math.max(getTcgBattleKnockoutPrizeReduction(attacker, card, state[defendingSide], allSides), coinPrizeReduction)
    if (prizeReduction > 0) card.temporaryEffects = { ...card.temporaryEffects, knockoutPrizeReductionOnFaint: prizeReduction }
  }
  const hasLostZoneKnockoutAbility = !isTcgBattleAbilitySuppressedByShadyTail(attacker, [state.player, state.opponent]) && (attacker.abilities || []).some((ability) =>
    ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "if your opponent's pokemon is knocked out by damage from this pokemon's attacks, put that pokemon and all cards attached to it in the lost zone instead of the discard pile.",
  )
  if (hasLostZoneKnockoutAbility) {
    const damageKnockoutIds = new Set((state.lastDamageEvents || []).slice(damageEventStartIndex)
      .filter((event) => event.targetSide === defendingSide && event.reason === 'attack' && defendingCards.some((card) => card.instanceId === event.targetId && card.currentHp <= 0))
      .map((event) => event.targetId))
    for (const card of defendingCards) {
      if (!damageKnockoutIds.has(card.instanceId)) continue
      card.temporaryEffects = { ...card.temporaryEffects, lostZoneOnKnockout: true }
    }
  }
  const hasActiveGengarLostZoneAbility = state[sideKey].front.some((provider) =>
    provider.currentHp > 0 && normalizeTcgBattleAbilityCardName(provider.name) === 'gengar' &&
    !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent]) &&
    (provider.abilities || []).some((ability) =>
      ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() ===
        "as long as gengar is your active pokemon, if any of your opponent's pokemon would be knocked out, put that pokemon in the lost zone instead of discarding. (discard all cards attached to that pokemon.)",
    ),
  )
  if (hasActiveGengarLostZoneAbility) {
    for (const card of defendingCards) {
      if (!knockedOutByAttackIds.has(card.instanceId) || card.currentHp > 0) continue
      card.temporaryEffects = { ...card.temporaryEffects, lostZoneOnKnockout: true }
    }
  }
  for (const card of defendingCards) {
    const knockedOutByDamage = knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0 &&
      (state.lastDamageEvents || []).slice(damageEventStartIndex).some((event) =>
        event.targetSide === defendingSide && event.targetId === card.instanceId && event.reason === 'attack' && event.damage > 0,
      )
    const knockedOutByAttack = knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0
    if (!knockedOutByAttack || isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent])) continue
    const waterRescueProvider = [...state[defendingSide].front, ...state[defendingSide].back].find((provider) =>
      provider.currentHp > 0 && normalizeTcgBattleAbilityCardName(provider.name) === 'floatzel gl lv.x' && !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent]) &&
      (provider.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "whenever any of your water pokemon (excluding any floatzel gl) is knocked out by damage from your opponent's attack, you may put that pokemon and all cards that were attached to it from your discard pile into your hand."),
    )
    if (knockedOutByDamage && card.types.some((type) => normalizeTcgBattleAbilityCardName(type) === 'water') && !normalizeTcgBattleAbilityCardName(card.name).startsWith('floatzel gl') && waterRescueProvider) {
      card.temporaryEffects = { ...card.temporaryEffects, rescueEvolutionStackToHandOnKnockout: true }
      state.log.unshift(`${waterRescueProvider.name}'s Water Rescue returned ${card.name} and its evolution stack to its owner's hand.`)
      continue
    }
    const returnsToHand = (card.abilities || []).some((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const rocketMoltresRebirth = text === "when rocket's moltres is knocked out, you may return it to your hand after discarding it. this power can't be used if rocket's moltres is asleep, confused, or paralyzed when it is knocked out."
      const rebirthBlocked = card.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))
      const standardReturn = knockedOutByDamage && /^if this pokemon is knocked out by damage from (?:an attack from your opponent's pokemon|an opponent's attack), put it into your hand instead of the discard pile\. \(discard (?:all cards attached to it|all attached cards)\.\)$/.test(text)
      return standardReturn || rocketMoltresRebirth && !rebirthBlocked && normalizeTcgBattleAbilityCardName(card.name) === 'rocketsmoltres'
    })
    if (returnsToHand) card.temporaryEffects = { ...card.temporaryEffects, returnToHandOnKnockout: true }
  }
  const knockedOutNames = defendingCards
    .filter((card) => knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0)
    .map((card) => card.name)
  const knockedOutTypes = [...new Set(defendingCards
    .filter((card) => knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0 &&
      (state.lastDamageEvents || []).slice(damageEventStartIndex).some((event) => event.targetId === card.instanceId && event.targetSide === defendingSide && event.reason === 'attack' && event.damage > 0))
    .flatMap((card) => card.types))]
  const knockedOutRuleBox = defendingCards.some((card) => knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0 && card.subtypes.some((subtype) => ['ex', 'gx'].includes(subtype.toLowerCase())))
  const knockedOutGrassPokemon = defendingCards.some((card) => card.types.some((type) => normalizeTcgBattleAbilityText(type) === 'grass') && knockedOutByAttackIds.has(card.instanceId) && card.currentHp <= 0 &&
    (state.lastDamageEvents || []).slice(damageEventStartIndex).some((event) => event.targetId === card.instanceId && event.targetSide === defendingSide && event.reason === 'attack' && event.damage > 0))
  const previousTurnKnockout = state.lastOpponentAttackKnockout?.[defendingSide]
  state.lastOpponentAttackKnockout = {
    ...state.lastOpponentAttackKnockout,
    [defendingSide]: {
      turnNumber: defendingSideTurnNumber,
      knockedOut: Boolean(previousTurnKnockout?.knockedOut || knockedOutByAttack),
      knockedOutNames: [...new Set([...(previousTurnKnockout?.knockedOutNames || []), ...knockedOutNames])],
      knockedOutTypes: [...new Set([...(previousTurnKnockout?.knockedOutTypes || []), ...knockedOutTypes])],
      knockedOutRuleBox: Boolean(previousTurnKnockout?.knockedOutRuleBox || knockedOutRuleBox),
      knockedOutGrassPokemon: Boolean(previousTurnKnockout?.knockedOutGrassPokemon || knockedOutGrassPokemon),
    },
  }
  clearSourceLinkedControlsForInactiveSources(state)

  if (
    attacker.temporaryEffects?.nextAttackBuff?.attackName === '*' ||
    attacker.temporaryEffects?.nextAttackBuff?.attackName.toLowerCase() === attack.name.toLowerCase() ||
    attacker.temporaryEffects?.nextAttackBuff?.attackNames?.some((name) => name.toLowerCase() === attack.name.toLowerCase())
  ) {
    delete attacker.temporaryEffects.nextAttackBuff
  }
  if (attacker.temporaryEffects?.attackCoinCountOverride?.attackName.toLowerCase() === attack.name.toLowerCase()) {
    delete attacker.temporaryEffects.attackCoinCountOverride
  }
  if (attacker.temporaryEffects?.lastIncomingAttackDamage !== undefined) {
    delete attacker.temporaryEffects.lastIncomingAttackDamage
  }

  syncTcgBattleDittoTransform(state)
  state.consecutivePasses = 0
  const coinSummary = resolution.coinFlips
    ? ` after ${resolution.coinFlips.heads} heads and ${resolution.coinFlips.tails} tails`
    : ''
  const selfSummary =
    selfDamage > 0 ? ` ${attacker.name} took ${selfDamage} recoil.` : ''
  const energyDiscardSummary =
    applicableEnergyDiscards && applicableEnergyDiscards.length > 0
      ? ` ${formatEnergyDiscardSummary(sideKey, applicableEnergyDiscards)}`
      : ''
  const statusSummary =
    resolution.statusConditions && resolution.statusConditions.length > 0
      ? ` ${resolution.statusConditions
          .map((status) => {
            const label =
              status.target === 'self'
                ? sideKey === 'player'
                  ? 'Your active Pokemon'
                  : "Opponent's active Pokemon"
                : sideKey === 'player'
                  ? "Opponent's active Pokemon"
                  : 'Your active Pokemon'
            return `${label} is now ${formatStatusNames(status.statuses)}.`
          })
          .join(' ')}`
      : ''
  const healingSummary =
    resolution.healing && resolution.healing.length > 0
      ? ` Healed ${resolution.healing.reduce((sum, heal) => sum + heal.amount, 0)} total HP.`
      : ''
  state.log.unshift(
    `${sideKey === 'player' ? 'You' : 'Opponent'} used ${attacker.name}'s ${attack.name} for ${resolution.targetDamage} damage${coinSummary}.${selfSummary}${energyDiscardSummary}${statusSummary}${healingSummary}`,
  )
}
