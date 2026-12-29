import 'server-only'
import {
  applyTcgBattleStatusConditions,
  canTcgBattleEndByPassStall,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  getTcgBattleAbilityHealingAmount,
  isTcgBattleHealingPrevented,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleAbilitySuppressed,
  isTcgBattleStatusBlockedByAbility,
  getNextTcgBattleTurnNumber,
  normalizeTcgBattleAbilityText,
  tickTcgBattleIncomingAttackModifiers,
  getTcgBattleTiebreakWinner,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  clearSourceLinkedControlsForInactiveSources,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import { applyTcgBattleEndFirstTurnEnergyZoneAbility } from './energy-abilities'

export function promoteOpponentIfNeeded(state: TcgBattleState) {
  compactTcgBattleBoard(state.opponent)
  while (state.opponent.front.length < 3 && state.opponent.back.length > 0) {
    const [promoted] = state.opponent.back.splice(0, 1)
    delete promoted.temporaryEffects?.pokemonPowerSuppression
    promoted.becameActiveTurn = state.turnNumber
    state.opponent.front.push(promoted)
    state.log.unshift(`${promoted.name} moved to the opponent front row.`)
  }
}

export function requirePlayerPromotionIfNeeded(state: TcgBattleState) {
  compactTcgBattleBoard(state.player)
  if (state.player.front.length < 3 && state.player.back.length > 0) {
    state.pendingPromotion = 'player'
    state.phase = 'promotion'
  }
}

export function finishByStallIfNeeded(state: TcgBattleState) {
  if (canTcgBattleEndByPassStall(state)) {
    state.phase = 'finished'
    state.winner = getTcgBattleTiebreakWinner(state)
  }
}

export function drawTcgBattleTurnStartCard(state: TcgBattleState, sideKey: TcgBattleSide) {
  const side = state[sideKey]
  delete side.turnDraw
  const card = side.deck.shift()
  if (!card) return
  const turnStartBenchAbility = (card.abilities || []).find((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim()
    return text === "once during your turn, if you drew this pokemon from your deck at the beginning of your turn and your bench isn't full, before you put it into your hand, you may put it onto your bench." ||
      text === "once during your turn, if you drew this pokemon from your deck at the beginning of your turn and your bench isn't full, before you put it into your hand, you may put it onto your bench. if you do, draw 3 cards."
  })
  const drawnCard = createTcgBattleCardState(card, side.hand.length + side.front.length + side.back.length)
  if (turnStartBenchAbility && !isTcgBattleAbilitySuppressedByShadyTail(drawnCard, [state.player, state.opponent]) && getOpenTcgBattleBenchSlots(side) > 0 && canTcgBattlePutPokemonOnBench(side, card)) {
    side.back.push(drawnCard)
    state.log.unshift(`${sideKey === 'player' ? 'Player' : 'Opponent'} drew ${card.name} and used ${turnStartBenchAbility.name} to put it onto the Bench.`)
    if (turnStartBenchAbility.text.toLowerCase().includes('if you do, draw 3 cards')) {
      const extraCards = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
      side.hand.push(...extraCards)
      if (extraCards.length) state.log.unshift(`${card.name}'s ${turnStartBenchAbility.name} drew ${extraCards.length} additional cards.`)
    }
    return
  }
  side.hand.push(drawnCard)
  side.turnDraw = { instanceId: drawnCard.instanceId, turnNumber: state.turnNumber }
  const drawnName = state.battleMode === 'pvp' ? 'a card' : card.name
  state.log.unshift(`${sideKey === 'player' ? 'Player' : 'Opponent'} drew ${drawnName} at the start of the turn.`)

  const psychicTurnStartText = 'at the beginning of your turn, if this pokemon is in the active spot, put a random {p} pokemon from your deck into your hand.'
  const psychicSearchProvider = side.front.find((active) =>
    active.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(active, [state.player, state.opponent]) &&
    (active.abilities || []).some((ability) => ability.text.toLowerCase().replace(/\s+/g, ' ').trim() === psychicTurnStartText),
  )
  if (psychicSearchProvider) {
    const psychicCardIndexes = side.deck.flatMap((candidate, index) =>
      candidate.types.some((type) => normalizeTcgBattleAbilityText(type) === 'psychic') ? [index] : [],
    )
    if (psychicCardIndexes.length > 0) {
      const selectedIndex = psychicCardIndexes[Math.floor(Math.random() * psychicCardIndexes.length)]
      const [selectedPokemon] = side.deck.splice(selectedIndex, 1)
      if (selectedPokemon) {
        side.hand.push(createTcgBattleCardState(selectedPokemon, side.hand.length + side.front.length + side.back.length))
        state.log.unshift(`${psychicSearchProvider.name} used its Ability to put a random Psychic Pokémon from the deck into the hand.`)
      }
    }
  }
}

export function advanceTurn(state: TcgBattleState, nextSide: TcgBattleSide) {
  const endingSide = state.activeSide
  if (state.opponentAttackLock?.blockedSide === endingSide) state.opponentAttackLock = undefined
  if (state.lastAction?.side === endingSide && state.lastAction.kind === 'attack') {
    const side = state[endingSide]
    for (const pokemon of [...side.front, ...side.back]) {
      if (pokemon.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(pokemon, [state.player, state.opponent])) continue
      for (const ability of pokemon.abilities || []) {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const refillTarget = text === 'once at the end of your turn (after your attack), you may use this ability. draw cards until you have 8 cards in your hand.'
          ? 8
          : text === 'once at the end of your turn (after your attack), you may use this ability. draw cards until you have 4 cards in your hand.'
            ? 4
            : undefined
        const useKey = `endTurnDraw:${ability.name}`
        if (!refillTarget || pokemon.abilityUses?.[useKey] === state.turnNumber || side.hand.length >= refillTarget || side.deck.length === 0) continue
        const drawn = drawTcgBattleCards(side.deck, Math.min(refillTarget - side.hand.length, side.deck.length))
        side.hand.push(...drawn)
        pokemon.abilityUses = { ...pokemon.abilityUses, [useKey]: state.turnNumber }
        state.log.unshift(`${pokemon.name}'s ${ability.name} drew ${drawn.length} card${drawn.length === 1 ? '' : 's'} at the end of the turn.`)
      }
    }
  }
  applyTcgBattleEndFirstTurnEnergyZoneAbility(state)
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of [...state[sideKey].front, ...state[sideKey].back]) {
      const effect = card.temporaryEffects?.attackDamageTakenBuff
      if (!effect || effect.sourceSide !== state.activeSide) continue
      effect.remainingTurns -= 1
      if (effect.remainingTurns <= 0) delete card.temporaryEffects?.attackDamageTakenBuff
    }
  }
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of [...state[sideKey].front, ...state[sideKey].back]) {
      if (card.temporaryEffects?.typeOverrideOwner !== state.activeSide) continue
      delete card.temporaryEffects.typeOverride
      delete card.temporaryEffects.typeOverrides
      delete card.temporaryEffects.typeOverrideOwner
      delete card.temporaryEffects.typeOverrideActiveOnly
    }
  }
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of [...state[sideKey].front, ...state[sideKey].back]) {
      const history = card.temporaryEffects?.lastNightEyesAttackBySide
      if (!history?.[state.activeSide]) continue
      history[state.activeSide] = (history[state.activeSide] || 0) - 1
      if ((history[state.activeSide] || 0) <= 0) delete history[state.activeSide]
      if (Object.keys(history).length === 0) delete card.temporaryEffects?.lastNightEyesAttackBySide
    }
  }
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of [...state[sideKey].front, ...state[sideKey].back]) {
      const history = card.temporaryEffects?.lastAttackHitBySide
      if (!history?.[state.activeSide]) continue
      history[state.activeSide] = (history[state.activeSide] || 0) - 1
      if ((history[state.activeSide] || 0) <= 0) delete history[state.activeSide]
      if (Object.keys(history).length === 0) delete card.temporaryEffects?.lastAttackHitBySide
    }
  }
  for (const card of [...state[state.activeSide].front, ...state[state.activeSide].back]) {
    delete card.temporaryEffects?.lastIncomingAttackDamage
    delete card.temporaryEffects?.wasDamagedByAttackAsActiveLastTurn
  }
  state.turnNumber = getNextTcgBattleTurnNumber(
    state.turnNumber,
    state.activeSide,
    nextSide,
  )
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of [...state[sideKey].front, ...state[sideKey].back]) {
      const effects = card.temporaryEffects
      if (!effects) continue
      if (effects?.weaknessOverrideExpiresAtTurn !== undefined && effects.weaknessOverrideExpiresAtTurn < state.turnNumber) {
        delete effects.weaknessType
        delete effects.weaknessValue
        delete effects.weaknessOverrideExpiresAtTurn
      }
      if (effects?.battleTypeOverrideExpiresAtTurn !== undefined && effects.battleTypeOverrideExpiresAtTurn < state.turnNumber) {
        delete effects.battleType
        delete effects.battleTypeOverrideExpiresAtTurn
      }
      if (effects?.lockOnCoinOverride && effects.lockOnCoinOverride.expiresTurn < state.turnNumber) delete effects.lockOnCoinOverride
      if (Object.keys(effects).length === 0) card.temporaryEffects = undefined
    }
  }
  for (const sideKey of ['player', 'opponent'] as const) {
    state[sideKey].temporaryAttackDamageBoosts = state[sideKey].temporaryAttackDamageBoosts?.filter((boost) => boost.turnNumber >= state.turnNumber)
    if (state[sideKey].temporaryCoinFlipOverride && state[sideKey].temporaryCoinFlipOverride.turnNumber < state.turnNumber) {
      state[sideKey].temporaryCoinFlipOverride = undefined
    }
  }
  state.activeSide = nextSide
  drawTcgBattleTurnStartCard(state, nextSide)
  tickTcgBattleIncomingAttackModifiers(state, nextSide)
}

export function resolveTcgBattleUnownHelp(side: TcgBattleState['player']) {
  const redrawCount = side.hand.length
  side.deck.push(...side.hand.map(toTcgBattleCardSummary))
  side.hand = []
  shuffleTcgBattleDeck(side)
  const drawn = side.deck.splice(0, Math.min(redrawCount, side.deck.length))
  side.hand = drawn.map((card, index) => createTcgBattleCardState(card, index))
  return { shuffledCount: redrawCount, drawnCount: side.hand.length }
}

export function hasTcgBattleUnownHelpBench(side: TcgBattleState['player']) {
  return ['h', 'e', 'l', 'p'].every((letter) => side.back.some((card) =>
    card.currentHp > 0 && card.name.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '') === `unown${letter}`,
  ))
}

export function hasTcgBattleUnownHealBench(side: TcgBattleState['player']) {
  return ['h', 'e', 'a', 'l'].every((letter) => side.back.some((card) => card.currentHp > 0 && card.name.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '') === `unown${letter}`))
}

export function applyTcgBattleUnownQuicken(side: TcgBattleState['player']) {
  const protectedCards = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && /unown/i.test(card.name))
  for (const card of protectedCards) {
    card.incomingAttackModifier = { kind: 'preventAllEffects', remainingOpponentTurns: 1 }
  }
  return protectedCards.map((card) => card.name)
}

function applyTcgBattleToxicSludge(state: TcgBattleState) {
  for (const providerSide of ['player', 'opponent'] as const) {
    const targetSide = providerSide === 'player' ? 'opponent' : 'player'
    for (const provider of [...state[providerSide].front, ...state[providerSide].back]) {
      if (provider.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
      const ability = provider.abilities?.find((entry) => normalizeTcgBattleAbilityCardName(provider.name) === 'muk' &&
        entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "at the end of each player's turn, each of your opponent's active pokemon that has any grass energy attached to it is now poisoned. if that pokemon is already poisoned, toxic sludge poke-body does nothing to that pokemon.")
      if (!ability || state[targetSide].energy <= 0 || state[targetSide].selectedEnergy?.toLowerCase() !== 'grass') continue
      for (const target of state[targetSide].front.filter((card) => card.currentHp > 0 && !card.statusConditions?.includes('poisoned'))) {
        const statusEvents = applyTcgBattleStatusConditions(state, providerSide, provider.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true)
        if (statusEvents.length > 0) state.log.unshift(`${provider.name}'s ${ability.name} Poisoned ${target.name} between turns.`)
      }
    }
  }
}

export function applyEndOfRoundStatusDamage(state: TcgBattleState) {
  applyTcgBattleToxicSludge(state)
  for (const sideKey of ['player', 'opponent'] as const) {
    for (const card of state[sideKey].front.filter(
      (frontCard) => frontCard.currentHp > 0,
    )) {
      const statusesBeforeImmunity = card.statusConditions || []
      card.statusConditions = statusesBeforeImmunity.filter((status) => {
        const eligibleRecovery = isTcgBattleStatusBlockedByAbility(
          card,
          status,
          undefined,
          state,
          sideKey,
          /recover from all special conditions|remove (?:all|any) special conditions|if those pokemon are already .* remove that special condition|if any of those pokemon are .* remove that special condition/,
        )
        return !eligibleRecovery
      })
      if (!card.statusConditions.includes('poisoned') && card.temporaryEffects) {
        delete card.temporaryEffects.poisonCheckupBonus
        delete card.temporaryEffects.poisonCheckupBonusTurns
      }
      if (!card.statusConditions.includes('burned') && card.temporaryEffects) delete card.temporaryEffects.burnCheckupBonus
      if (card.statusConditions.length < statusesBeforeImmunity.length) {
        state.log.unshift(`${card.name} recovered from a Special Condition due to an Ability.`)
      }
      const statuses = card.statusConditions || []
      const poisonBonus = statuses.includes('poisoned')
        ? getTcgBattleStatusCheckupDamageBonus(state, sideKey, card, 'poisoned')
        : 0
      const burnBonus = statuses.includes('burned')
        ? getTcgBattleStatusCheckupDamageBonus(state, sideKey, card, 'burned')
        : 0
      const damage = (statuses.includes('poisoned') ? 10 : 0) + poisonBonus +
        (statuses.includes('burned') ? 10 : 0) + burnBonus
      if (damage <= 0) continue

      card.currentHp = Math.max(0, card.currentHp - damage)
      if (card.temporaryEffects?.poisonCheckupBonusTurns) {
        delete card.temporaryEffects.poisonCheckupBonus
        delete card.temporaryEffects.poisonCheckupBonusTurns
      }
      recordDamageEvent(state, {
        sourceId: card.instanceId,
        targetId: card.instanceId,
        targetSide: sideKey,
        damage,
        reason: 'status',
      })
      state.log.unshift(`${card.name} took ${damage} poison/burn damage.`)
      if (statuses.includes('burned') && card.currentHp > 0) {
        const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
        const overheaterText = "whenever your opponent flips a coin for their burned pokemon during pokemon checkup, it doesn't recover from that special condition even if the result is heads."
        const overheater = [...state[opposingSideKey].front, ...state[opposingSideKey].back].find((provider) =>
          provider.currentHp > 0 &&
          !isTcgBattleAbilitySuppressed(provider, [state.player, state.opponent]) &&
          (provider.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === overheaterText),
        )
        const heatranBurnLockText = "your opponent can't remove the special condition burned by evolving or devolving his or her burned pokemon. (this also includes putting a pokemon level-up card onto the burned pokemon.) whenever your opponent flips a coin for the special condition burned between turns, treat it as tails."
        const heatranBurnLock = [...state[opposingSideKey].front, ...state[opposingSideKey].back].find((provider) =>
          provider.currentHp > 0 && normalizeTcgBattleAbilityCardName(provider.name).replace(/[^a-z0-9]/g, '') === 'heatranlvx' &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent]) &&
          (provider.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === heatranBurnLockText),
        )
        const result = heatranBurnLock ? 'tails' : flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: card.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'status-check' })
        if (result === 'heads' && !overheater && !heatranBurnLock) {
          card.statusConditions = card.statusConditions.filter((status) => status !== 'burned')
          if (card.temporaryEffects) delete card.temporaryEffects.burnCheckupBonus
          state.log.unshift(`${card.name} recovered from Burn after flipping heads during Pokémon Checkup.`)
        } else {
          state.log.unshift(heatranBurnLock ? `${card.name} stayed Burned because of ${heatranBurnLock.name}'s Ability treating Burn recovery flips as tails.` : overheater && result === 'heads' ? `${card.name} stayed Burned because of ${overheater.name}'s Overheater.` : `${card.name} stayed Burned after flipping tails during Pokémon Checkup.`)
        }
      }
    }
  }
  applyEndOfRoundAbilityDamage(state)
  clearSourceLinkedControlsForInactiveSources(state)
}

export function applyWishiwashiTidalWaveAtOpponentTurnEnd(state: TcgBattleState, ownerSideKey: TcgBattleSide) {
  const owner = state[ownerSideKey]
  for (const source of [...owner.front, ...owner.back]) {
    if (source.currentHp <= 0 || source.currentHp >= source.hp || normalizeTcgBattleAbilityCardName(source.name) !== 'wishiwashi' || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    const ability = source.abilities?.find((candidate) => candidate.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "at the end of your opponent's turn, if this pokemon has any damage counters on it, flip a coin. if tails, shuffle this pokemon and all cards attached to it into your deck.")
    if (!ability) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: ownerSideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    if (result === 'heads') {
      state.log.unshift(`${source.name}'s ${ability.name} flipped heads and stayed in play.`)
      continue
    }
    const frontIndex = owner.front.findIndex((card) => card.instanceId === source.instanceId)
    const benchIndex = owner.back.findIndex((card) => card.instanceId === source.instanceId)
    if (frontIndex >= 0) owner.front.splice(frontIndex, 1)
    else if (benchIndex >= 0) owner.back.splice(benchIndex, 1)
    else continue
    owner.deck.push(...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source))
    shuffleTcgBattleDeck(owner)
    state.log.unshift(`${source.name}'s ${ability.name} flipped tails and shuffled it and its Evolution cards into the deck.`)
  }
}

export function applyTcgBattleDarkGengarDeepSleep(state: TcgBattleState, sleepingSideKey: TcgBattleSide): boolean {
  const deepSleepText = "as long as any dark gengar are in play, a player flips 2 coins for each of his or her pokemon that is asleep at the end of each turn. if either of them is tails, that pokemon is still asleep. this power stops working if dark gengar is asleep, confused, or paralyzed."
  const relicanthDeepSleepText = "as long as relicanth is your active pokemon, a player flips 2 coins for each of his or her pokemon that is asleep between turns. if either coin is tails, that pokemon is still asleep."
  const misdreavusSleepText = "as long as misdreavus is your active pokemon, each player flips 2 coins for his or her pokemon that is asleep between turns. if either coin is tails, that pokemon is still asleep."
  const providers = (['player', 'opponent'] as const).flatMap((providerSide) =>
    [...state[providerSide].front, ...state[providerSide].back]
      .filter((card) => card.currentHp > 0 && !card.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
      .filter((card) => providerSide === 'player' ? state.player.front.some((active) => active.instanceId === card.instanceId) || card.name.toLowerCase() === 'dark gengar' : state.opponent.front.some((active) => active.instanceId === card.instanceId) || card.name.toLowerCase() === 'dark gengar')
      .flatMap((card) => (card.abilities || []).flatMap((ability) => {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const isDarkGengarDeepSleep = card.name.toLowerCase() === 'dark gengar' && text === deepSleepText
        const isRelicanthDeepSleep = card.name.toLowerCase() === 'relicanth' && text === relicanthDeepSleepText && (providerSide === 'player' ? state.player.front : state.opponent.front).some((active) => active.instanceId === card.instanceId)
        const isMisdreavusSleep = normalizeTcgBattleAbilityCardName(card.name) === 'misdreavus' && text === misdreavusSleepText && (providerSide === 'player' ? state.player.front : state.opponent.front).some((active) => active.instanceId === card.instanceId)
        return isDarkGengarDeepSleep || isRelicanthDeepSleep || isMisdreavusSleep ? [{ card, ability, side: providerSide }] : []
      })),
  )
  if (providers.length === 0) return false

  const source = providers[0]
  for (const sleeper of [...state[sleepingSideKey].front, ...state[sleepingSideKey].back].filter((card) => card.currentHp > 0 && card.statusConditions?.includes('asleep'))) {
    const results = [0, 1].map(() => flipTcgBattleCoinForSide(state, state.activeSide))
    const heads = results.filter((result) => result === 'heads').length
    recordCoinFlipEvent(state, {
      sourceId: source.card.instanceId,
      side: source.side,
      results,
      heads,
      tails: results.length - heads,
      purpose: 'effect',
    })
    if (heads === 2) {
      sleeper.statusConditions = (sleeper.statusConditions || []).filter((status) => status !== 'asleep')
      state.log.unshift(`${sleeper.name} recovered from Asleep after ${source.card.name}'s ${source.ability.name} flipped two heads.`)
    } else {
      state.log.unshift(`${sleeper.name} stayed Asleep after ${source.card.name}'s ${source.ability.name}.`)
    }
  }
  return true
}

export function applyTcgBattleSnorlaxStirAndSnooze(state: TcgBattleState, sleepingSideKey: TcgBattleSide, globalTwoCoinSleepActive = false) {
  if (globalTwoCoinSleepActive) return
  const twoCoinSleepText = 'if this pokemon is asleep, flip 2 coins instead of 1 between turns. if either of them is tails, this pokemon is still asleep.'
  const slakingSleepText = 'if this pokemon is asleep, flip 2 coins instead of 1 during pokemon checkup. if either of them is tails, this pokemon is still asleep.'
  for (const sleeper of state[sleepingSideKey].front.filter((card) => card.currentHp > 0 && card.statusConditions?.includes('asleep') &&
    !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) &&
    (card.abilities || []).some((ability) => [twoCoinSleepText, slakingSleepText].includes(normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim())),
  )) {
    const ability = sleeper.abilities?.find((entry) => [twoCoinSleepText, slakingSleepText].includes(normalizeTcgBattleAbilityText(entry.text).replace(/\s+/g, ' ').trim()))
    if (!ability) continue
    const results = [0, 1].map(() => flipTcgBattleCoinForSide(state, state.activeSide))
    const heads = results.filter((result) => result === 'heads').length
    recordCoinFlipEvent(state, { sourceId: sleeper.instanceId, side: sleepingSideKey, results, heads, tails: results.length - heads, purpose: 'effect' })
    if (heads === 2) {
      sleeper.statusConditions = (sleeper.statusConditions || []).filter((status) => status !== 'asleep')
      state.log.unshift(`${sleeper.name}'s ${ability.name} flipped two heads and it woke up.`)
    } else {
      state.log.unshift(`${sleeper.name}'s ${ability.name} kept it Asleep after flipping at least one tails.`)
    }
  }
}

function applyEndOfRoundAbilityDamage(state: TcgBattleState) {
  for (const providerSide of ['player', 'opponent'] as const) {
    const opponentSide: TcgBattleSide = providerSide === 'player' ? 'opponent' : 'player'
    const oncePerAbility = new Set<string>()
    for (const provider of [...state[providerSide].front, ...state[providerSide].back].filter((card) => card.currentHp > 0)) {
      if (isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
      const providerIsActive = state[providerSide].front.some((card) => card.instanceId === provider.instanceId)
      for (const ability of provider.abilities || []) {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
        const toxicSludge = normalizeTcgBattleAbilityCardName(provider.name) === 'muk' &&
          text.replace(/\s+/g, ' ').trim() === "at the end of each player's turn, each of your opponent's active pokemon that has any grass energy attached to it is now poisoned. if that pokemon is already poisoned, toxic sludge poke-body does nothing to that pokemon."
        if (toxicSludge) continue
        const checkupDamageMatch = text.match(/during pokemon checkup, if this pokemon is in the active spot, do (\d+) damage to your opponent's active pokemon/)
        const dusknoirEnergyPing = text.replace(/\s+/g, ' ').trim() === "as long as dusknoir is your active pokemon, put 1 damage counter on each of your opponent's pokemon that has any energy attached to it between turns."
        const counterDamageAbility = /between turns|during pokemon checkup/.test(text) && /put \d+ damage count(?:er)?s? on/.test(text)
        if (!counterDamageAbility && !checkupDamageMatch) continue
        if (/poisoned pokemon|burned pokemon|more damage counter|instead of|once during your turn|during your next turn|during this turn|when you play|when you attach|whenever you attach|energy attached|stadium|pokemon tool|pokemon lv\.?x as a stadium|prize cards?|flip a coin/.test(text) && !dusknoirEnergyPing) continue
        if (/as long as .*active pokemon|if this pokemon is your active pokemon|if this pokemon is in the active spot|if .* is your active pokemon/.test(text) && !providerIsActive) continue
        if (/stops working if your other active pokemon is not a victreebel/.test(text) && state[providerSide].front.some((active) =>
          active.instanceId !== provider.instanceId && active.currentHp > 0 && normalizeTcgBattleAbilityCardName(active.name) !== 'victreebel',
        )) continue
        if (/remains asleep between turns/.test(text) && !provider.statusConditions?.includes('asleep')) continue
        if (/remains affected by any special conditions/.test(text) && !provider.statusConditions?.length) continue
        if (/stops working while .*affected by a special condition|stops working if .*asleep, confused, or paralyzed/.test(text) && provider.statusConditions?.length) continue
        if (/\bif\b/.test(text) && !/if this pokemon is your active pokemon|if this pokemon is in the active spot|if .* is your active pokemon|if this pokemon remains asleep between turns|if this pokemon remains affected by any special conditions/.test(text)) continue

        const damageMatch = text.match(/put (\d+) damage count(?:er)?s? on/)
        const damage = checkupDamageMatch
          ? Number(checkupDamageMatch[1])
          : Number(damageMatch?.[1] || 0) * 10
        if (damage <= 0) continue
        const singleStack = /can't use more than 1|cannot use more than 1|doesn't stack|does not stack/.test(text)
        if (singleStack && oncePerAbility.has(ability.name)) continue

        const targets: Array<{ side: TcgBattleSide; card: TcgBattleCardState }> = []
        if (/both yours and your opponent's|both your and your opponent's/.test(text)) {
          for (const side of ['player', 'opponent'] as const) {
            const cards = /active pokemon/.test(text) ? state[side].front : [...state[side].front, ...state[side].back]
            for (const card of cards) targets.push({ side, card })
          }
        } else if (/each of your opponent's benched|each of your opponent's benched|each of your opponent's benched basic/.test(text)) {
          for (const card of state[opponentSide].back) targets.push({ side: opponentSide, card })
        } else if (/your opponent's (?:asleep|poisoned|burned|confused|paralyzed) pokemon/.test(text)) {
          for (const card of [...state[opponentSide].front, ...state[opponentSide].back]) targets.push({ side: opponentSide, card })
        } else if (/each of your opponent's|each of your opponent pokemon|each opponent's/.test(text)) {
          const cards = /active pokemon/.test(text) ? state[opponentSide].front : [...state[opponentSide].front, ...state[opponentSide].back]
          for (const card of cards) targets.push({ side: opponentSide, card })
        } else if (/each of your pokemon|each of your active pokemon/.test(text)) {
          const cards = /each of your active pokemon/.test(text) ? state[providerSide].front : [...state[providerSide].front, ...state[providerSide].back]
          for (const card of cards) targets.push({ side: providerSide, card })
        } else if (/each pokemon that remains asleep/.test(text)) {
          for (const side of ['player', 'opponent'] as const) {
            for (const card of [...state[side].front, ...state[side].back]) targets.push({ side, card })
          }
        } else if (/each pokemon that remains poisoned/.test(text)) {
          for (const side of ['player', 'opponent'] as const) {
            for (const card of [...state[side].front, ...state[side].back]) targets.push({ side, card })
          }
        } else if (/each of the defending pokemon|each defending pokemon|the defending pokemon/.test(text)) {
          for (const card of state[opponentSide].front) targets.push({ side: opponentSide, card })
        } else if (/your opponent's active pokemon/.test(text)) {
          for (const card of state[opponentSide].front) targets.push({ side: opponentSide, card })
        } else {
          targets.push({ side: providerSide, card: provider })
        }

        const requiredTypes = ['grass', 'water', 'fire', 'lightning', 'psychic', 'fighting', 'metal', 'darkness', 'dragon', 'fairy', 'colorless']
          .filter((type) => new RegExp(`\\b${type} pokemon`).test(text) && !new RegExp(`excluding ${type} pokemon`).test(text))
        const requiredSubtype = /basic pokemon (?:between turns|during pokemon checkup)/.test(text) ? 'basic' :
          /(?:each|all).*pokemon-ex between turns/.test(text) ? 'ex' :
            /pokemon lv\.?x between turns/.test(text) ? 'lv.x' : undefined
        const statusTarget = text.match(/(?:each pokemon that remains|your opponent's) (asleep|poisoned|burned|confused|paralyzed)/)?.[1]
        const needsPokemonAbility = /has any pok[eé-]?powers|has any pok[eé-]?bodies|has an ability/.test(text)
        const excludedPokemonName = text.match(/except any ([a-z][a-z '-]+)\./)?.[1]
        const excludedType = text.match(/excluding (grass|water|fire|lightning|psychic|fighting|metal|darkness|dragon|fairy|colorless) pokemon/)?.[1]
        const excludeEx = /excluding pokemon-ex/.test(text)
        let applied = false
        for (const { side, card } of targets) {
          if (card.currentHp <= 0) continue
          if (dusknoirEnergyPing && state[side].energy <= 0) continue
          if (excludedPokemonName && card.name.toLowerCase() === excludedPokemonName) continue
          if (statusTarget && !card.statusConditions?.includes(statusTarget as TcgBattleStatusCondition)) continue
          if (requiredTypes.length > 0 && !requiredTypes.some((type) => card.types.some((cardType) => cardType.toLowerCase() === type))) continue
          if (requiredSubtype && !card.subtypes.some((subtype) => {
            const normalizedSubtype = subtype.toLowerCase().replace(/[^a-z.]/g, '')
            return requiredSubtype === 'lv.x'
              ? normalizedSubtype === 'levelup' || normalizedSubtype === 'lv.x'
              : normalizedSubtype === requiredSubtype.replace(/[^a-z.]/g, '')
          })) continue
          if (excludedType && card.types.some((cardType) => cardType.toLowerCase() === excludedType)) continue
          if (excludeEx && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ex' || subtype.toLowerCase() === 'pokemon-ex')) continue
          if (needsPokemonAbility && !card.abilities?.length) continue
          card.currentHp = Math.max(0, card.currentHp - damage)
          recordDamageEvent(state, {
            sourceId: provider.instanceId,
            targetId: card.instanceId,
            targetSide: side,
            damage,
            reason: 'ability',
          })
          state.log.unshift(checkupDamageMatch
            ? `${provider.name}'s ${ability.name} dealt ${damage} damage to ${card.name} during Pokémon Checkup.`
            : `${provider.name}'s ${ability.name} placed ${damage / 10} damage counter${damage === 10 ? '' : 's'} on ${card.name}.`)
          applied = true
        }
        if (applied && singleStack) oncePerAbility.add(ability.name)
      }
    }
  }
}

export function applyEndOfTurnAbilityDraw(state: Pick<TcgBattleState, 'player' | 'opponent' | 'log'>, sideKey: TcgBattleSide) {
  const side = state[sideKey]
  const drawnByAbility = new Set<string>()
  for (const provider of side.front.filter((card) => card.currentHp > 0)) {
    for (const ability of provider.abilities || []) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
      const drawMatch = text.match(/at the end of your turn, if this pokemon (?:is in the active spot|is your active pokemon), draw (\d+|a|one) cards?/)
      if (!drawMatch || /\bmay\b/.test(text)) continue
      const usageKey = /can't use more than 1|cannot use more than 1/.test(text)
        ? `shared:${ability.name}`
        : `${provider.instanceId}:${ability.name}`
      if (drawnByAbility.has(usageKey)) continue
      const count = drawMatch[1] === 'a' || drawMatch[1] === 'one' ? 1 : Number(drawMatch[1])
      const drawn = drawTcgBattleCards(side.deck, count)
      if (drawn.length === 0) continue
      const drawnCounts = new Map<string, number>()
      for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
      side.deck = side.deck.filter((card) => {
        const remaining = drawnCounts.get(card.id) || 0
        if (remaining === 0) return true
        drawnCounts.set(card.id, remaining - 1)
        return false
      })
      side.hand.push(...drawn)
      drawnByAbility.add(usageKey)
      state.log.unshift(`${provider.name}'s ${ability.name} drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`)
    }
  }
}

export function applyEndOfTurnAbilityDiscard(state: Pick<TcgBattleState, 'player' | 'opponent' | 'log'>, sideKey: TcgBattleSide) {
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  for (const provider of side.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const windErosion = (provider.abilities || []).find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "as long as flygon is your active pokemon, discard the top card from your opponent's deck between turns.")
    if (normalizeTcgBattleAbilityCardName(provider.name) === 'flygonlvx' && windErosion) {
      const discarded = opposingSide.deck.shift()
      if (discarded) {
        opposingSide.discard.push(createTcgBattleCardState(discarded, opposingSide.discard.length))
        state.log.unshift(`${provider.name}'s ${windErosion.name} discarded ${discarded.name} from the opponent's deck between turns.`)
      }
    }
    const ability = (provider.abilities || []).find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === 'once at the end of your turn (after your attack), if this pokemon is in the active spot, you must discard the top 5 cards of your deck.')
    if (!ability) continue
    const discarded = side.deck.splice(0, 5)
    side.discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
    state.log.unshift(`${provider.name}'s ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from the top of the deck.`)
  }
}

export function applyEndOfTurnAbilityHealing(state: TcgBattleState, sideKey: TcgBattleSide) {
  if (isTcgBattleHealingPrevented(state)) return
  const side = state[sideKey]
  for (const provider of side.front.filter((card) => card.currentHp > 0)) {
    for (const ability of provider.abilities || []) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ')
      const healMatch = text.match(/at the end of your turn(?: \(after your attack\))?, if this pokemon (?:is in the active spot|is your active pokemon), heal (\d+) damage from it/)
      if (!healMatch || /\bmay\b/.test(text)) continue
      const healed = Math.min(getTcgBattleAbilityHealingAmount(provider, Number(healMatch[1])), provider.hp - provider.currentHp)
      if (healed <= 0) continue
      provider.currentHp += healed
      state.log.unshift(`${provider.name} healed ${healed} damage from its ${ability.name}.`)
    }
  }
}

function getTcgBattleStatusCheckupDamageBonus(
  state: TcgBattleState,
  targetSide: TcgBattleSide,
  target: TcgBattleCardState,
  status: TcgBattleStatusCondition,
): number {
  let bonus = 0
  if (status === 'poisoned' && target.statusConditions?.includes('poisoned')) bonus += target.temporaryEffects?.poisonCheckupBonus || 0
  if (status === 'burned' && target.statusConditions?.includes('burned')) bonus += target.temporaryEffects?.burnCheckupBonus || 0
  let fieryAuraActive = false
  let opponentBurningScalesActive = false
  const singleStackAbilities = new Set<string>()
  for (const providerSide of ['player', 'opponent'] as const) {
    const side = state[providerSide]
    for (const provider of [...side.front, ...side.back].filter((card) => card.currentHp > 0)) {
      const providerIsActive = side.front.some((card) => card.instanceId === provider.instanceId)
      for (const ability of provider.abilities || []) {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
        if (
          status === 'poisoned' &&
          providerSide !== targetSide &&
          normalizeTcgBattleAbilityCardName(provider.name).replace(/[^a-z0-9]/g, '') === 'nihilego' &&
          text.replace(/\s+/g, ' ').trim() === "your opponent's active pokemon takes +10 damage from being poisoned." &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          bonus += 10
          continue
        }
        if (
          status === 'burned' &&
          providerSide !== targetSide &&
          normalizeTcgBattleAbilityCardName(provider.name) === 'pyroar' &&
          text.replace(/\s+/g, ' ').trim() === "during pokemon checkup, put 4 damage counters on your opponent's burned pokemon instead of 2." &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          bonus += 20
          continue
        }
        if (
          status === 'burned' &&
          providerSide !== targetSide &&
          normalizeTcgBattleAbilityCardName(provider.name) === 'infernape' &&
          text.replace(/\s+/g, ' ').trim() === "put 6 damage counters instead of 2 on your opponent's burned pokemon between turns." &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          bonus += 40
          continue
        }
        if (
          status === 'burned' &&
          providerSide !== targetSide &&
          normalizeTcgBattleAbilityCardName(provider.name).replace(/[^a-z0-9]/g, '') === 'volcarona' &&
          text.replace(/\s+/g, ' ').trim() === "put 4 damage counters instead of 2 on your opponent's burned pokemon between turns." &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          opponentBurningScalesActive = true
          continue
        }
        if (
          status === 'poisoned' &&
          providerIsActive &&
          normalizeTcgBattleAbilityCardName(provider.name).replace(/[^a-z0-9]/g, '') === 'darkweezing' &&
          text.replace(/\s+/g, ' ').trim() === 'as long as dark weezing is your active pokemon, put 1 damage counter on each pokemon that remains poisoned between turns.' &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          bonus += 10
          continue
        }
        if (
          status === 'burned' &&
          providerIsActive &&
          normalizeTcgBattleAbilityCardName(provider.name).replace(/[^a-z0-9]/g, '') === 'rapidash' &&
          text.replace(/\s+/g, ' ').trim() === 'as long as rapidash is your active pokemon, put 4 damage counters instead of 2 on burned pokemon between turns.' &&
          !isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])
        ) {
          fieryAuraActive = true
          continue
        }
        const match = text.match(/(?:put|puts) (\d+) more damage counters? on (?:each |your opponent's |your )?[^.]*\b(poisoned|burned)\b/)
        if (!match || match[2] !== status) continue
        if (/as long as this pokemon is in the active spot|as long as .*active pokemon/.test(text) && !providerIsActive) continue
        if (/can't be used if .*affected by a special condition|stops working while .*affected by a special condition/.test(text) && provider.statusConditions?.length) continue
        if (/non-darkness|excluding darkness/.test(text) && target.types.some((type) => type.toLowerCase() === 'darkness')) continue

        const affectsBothSides = /each player|both yours and your opponent's|each poisoned|each burned|his or her poisoned|his or her burned/.test(text)
        const affectsOpponent = /your opponent's (?:poisoned|burned)/.test(text)
        const affectsOwnSide = /your (?:poisoned|burned)/.test(text)
        if (affectsOpponent && providerSide === targetSide) continue
        if (affectsOwnSide && providerSide !== targetSide) continue
        if (!affectsBothSides && !affectsOpponent && !affectsOwnSide) continue

        const oncePerName = /can't apply more than 1|cannot apply more than 1|doesn't stack|does not stack/.test(text)
        if (oncePerName && singleStackAbilities.has(ability.name)) continue
        if (oncePerName) singleStackAbilities.add(ability.name)
        bonus += Number(match[1]) * 10
      }
    }
  }
  return bonus + (fieryAuraActive || opponentBurningScalesActive ? 30 : 0)
}

export function applyEndOfRoundAbilityHealing(state: TcgBattleState) {
  for (const sideKey of ['player', 'opponent'] as const) {
    const side = state[sideKey]
    const oncePerAbility = new Set<string>()
    for (const provider of [...side.front, ...side.back].filter((card) => card.currentHp > 0)) {
      if (isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
      for (const ability of provider.abilities || []) {
        const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
        const rocketSnorlaxDarkHealer = normalizeTcgBattleAbilityCardName(provider.name) === "rocket's snorlax ex" &&
          text.replace(/["']+$/g, '').trim() === "as long as rocket's snorlax ex has any darkness energy attached to it, remove 1 damage counter from rocket's snorlax ex between turns."
        const usageKey = /can't use more than 1|cannot use more than 1/.test(text)
          ? `shared:${ability.name}`
          : `${provider.instanceId}:${ability.name}`
        if (oncePerAbility.has(usageKey)) continue
        if (/stops working while .*asleep, confused, or paralyzed|can't be used if .*asleep, confused, or paralyzed/.test(text) &&
          provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue
        if (/energy attached|stadium|tool attached/.test(text) && !rocketSnorlaxDarkHealer) continue
        if (rocketSnorlaxDarkHealer && (side.energy <= 0 || side.selectedEnergy?.toLowerCase() !== 'darkness')) continue
        if (/if .* is your active pokemon|if this pokemon is in the active spot/.test(text) &&
          !side.front.some((frontCard) => frontCard.instanceId === provider.instanceId)) continue
        if (/if this pokemon remains asleep between turns|if .* remains asleep between turns/.test(text) &&
          !provider.statusConditions?.includes('asleep')) continue
        if (/if .* remains affected by any special conditions between turns/.test(text) && !provider.statusConditions?.length) continue
        const requiredName = text.match(/if you have ([a-z0-9 '’-]+) in play/)
        if (requiredName && ![...side.front, ...side.back].some((card) => normalizeTcgBattleAbilityCardName(card.name).includes(normalizeTcgBattleAbilityCardName(requiredName[1].trim())))) continue

        const betweenTurns = /between turns|during pokemon checkup/.test(text)
        const amountPattern = /(?:heal (\d+) damage from|remove (\d+) damage counters? from)/
        const healMatch = betweenTurns ? text.match(amountPattern) : null
        const healAll = betweenTurns && /heal all damage from (?:this pokemon|[a-z0-9 '’-]+)/.test(text)
        if (!healMatch && !healAll) continue

        const amount = healAll ? 0 : Number(healMatch?.[1] || healMatch?.[2]) * (healMatch?.[2] ? 10 : 1)
        const scopeStart = text.indexOf(healAll ? 'heal all damage from' : healMatch![0])
        const scopeText = text.slice(scopeStart)
        let targets: TcgBattleCardState[]
        if (/each of your (?:benched )?pokemon/.test(scopeText)) {
          targets = [...side.front, ...side.back]
          if (/each of your benched pokemon/.test(scopeText)) targets = side.back
        } else if (/each pokemon .*both yours and your opponent's/.test(scopeText)) {
          targets = [
            ...state.player.front, ...state.player.back,
            ...state.opponent.front, ...state.opponent.back,
          ]
        } else {
          const namedTarget = scopeText.match(/(?:heal (?:\d+|all) damage from|remove \d+ damage counters? from) ([a-z0-9 '’-]+?)(?: between turns|\.|\s+\()/)?.[1]
          const normalizedTargetName = normalizeTcgBattleAbilityCardName(namedTarget || '')
          targets = namedTarget && normalizedTargetName !== 'this pokemon' && normalizedTargetName !== 'this card'
            ? [...side.front, ...side.back].filter((card) => normalizeTcgBattleAbilityCardName(card.name).includes(normalizedTargetName))
            : [provider]
        }
        if (/excluding pokemon-ex/.test(scopeText)) {
          targets = targets.filter((card) => !card.subtypes.some((subtype) => subtype.toLowerCase() === 'ex'))
        }
        oncePerAbility.add(usageKey)
        for (const card of targets.filter((entry) => entry.currentHp > 0)) {
          if (/remains asleep/.test(text) && !card.statusConditions?.includes('asleep')) continue
          if (/remains affected by any special conditions/.test(text) && !card.statusConditions?.length) continue
          if (/as long as .*active pokemon/.test(text) && !side.front.some((frontCard) => frontCard.instanceId === provider.instanceId)) continue
          if (isTcgBattleHealingPrevented(state)) continue
          const healingAmount = healAll ? card.hp - card.currentHp : amount
          const healed = Math.min(getTcgBattleAbilityHealingAmount(card, healingAmount), card.hp - card.currentHp)
          if (healed <= 0) continue
          card.currentHp += healed
          state.log.unshift(`${card.name} healed ${healed} damage from ${provider.name}'s ${ability.name}.`)
        }
      }
    }
  }
}
