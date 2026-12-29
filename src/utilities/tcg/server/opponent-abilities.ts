import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  canTcgBattlePokemonAttack,
  getTcgBattleEvolutionOptions,
  getTcgBattleEffectiveTypes,
  getTcgBattleAbilityDamageCounterEffect,
  getTcgBattleAbilityDamageCounterMoveEffect,
  getTcgBattleRemainingPrizeCount,
  getTcgBattleCoinFlipStatusPower,
  isTcgBattleTentacoolCowardice,
  applyTcgBattleStatusConditions,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  getTcgBattleAbilityHealingAmount,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleDamageCounterMovementBlocked,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleEnergyType,
  normalizeTcgBattleAbilityText,
  getTcgBattleWinner,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  shuffleHandIntoDeckAndDrawFour,
  shuffleHandToDeckBottomAndDrawFour,
  clearDamageEvents,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
  getLastCardBenchDrawAbilityIndex,
  isTcgBattleUnownTell,
  isTcgBattleUnownLaugh,
  isTcgBattleUnownHelp,
  isTcgBattleUnownQuicken,
  isTcgBattleUnownGive,
  isTcgBattleDarkSlowkingCunning,
  isTcgBattleDarkSlowkingCunningNoFlip,
  isTcgBattleMankeyPeek,
  isTcgBattleUnownVanish,
  isTcgBattleUnownObserve,
  isTcgBattleUnownXray,
  isTcgBattleUnownIncrease,
  hasTcgBattleUnownGiveBench,
} from './card-events'
import {
  isTcgBattlePsychicDiscardEnergyAbility,
  applyTcgBattlePsychicDiscardEnergyAbility,
  applyTcgBattleIonoEnergyAbility,
  isTcgBattleFrosmothEnergyAbility,
  applyTcgBattleFrosmothEnergyAbility,
  isTcgBattleBaxcaliburEnergyAbility,
  getTcgBattleEnergyZoneAbilityConfig,
  applyTcgBattleBaxcaliburEnergyAbility,
  isTcgBattleEmboarEnergyAbility,
  applyTcgBattleEmboarEnergyAbility,
  isTcgBattleGardevoirGxEnergyAbility,
  getTcgBattleLegendaryBirdEnergyAbility,
  applyTcgBattleGardevoirGxEnergyAbility,
  isTcgBattleVolcanionExDamageBoostAbility,
  applyTcgBattleVolcanionExDamageBoost,
  isTcgBattleLudicoloCheerfulVoice,
  applyTcgBattleLudicoloCheerfulVoice,
  isTcgBattlePalkiaVstarEnergyAbility,
  applyTcgBattlePalkiaVstarEnergyAbility,
  isTcgBattleElectrodeGxEnergyAbility,
  isTcgBattleElectrodeBuzzapAbility,
  applyTcgBattleElectrodeGxEnergyAbility,
  isTcgBattleDiscardRevivalEnergyAbility,
  isTcgBattlePorygonZDiscardEnergyAbility,
  applyTcgBattlePorygonZDiscardEnergyAbility,
  applyTcgBattleDiscardRevivalEnergyAbility,
  applyTcgBattleOpponentEnergyAttachmentDamage,
  applyTcgBattleBothActiveStatuses,
  applyTcgBattleFlareonStarBenchEntry,
  applyTcgBattleJolteonStarBenchEntry,
  isEspeonStarBenchPower,
  applyTcgBattleFlareonEnergyAbility,
  swapTcgBattleCards,
} from './energy-abilities'
import {
  promoteOpponentIfNeeded,
  requirePlayerPromotionIfNeeded,
  resolveTcgBattleUnownHelp,
  hasTcgBattleUnownHelpBench,
  hasTcgBattleUnownHealBench,
  applyTcgBattleUnownQuicken,
} from './turn-effects'
import {
  getTcgBattleDiscardHandDraw,
  hasTcgBattleRuleBox,
  getTcgBattleTopDeckPickCount,
  getTcgBattleDiscardEnergyAttachEffect,
  applyTcgBattleZacianPsychicEnergy,
  applyLatiasPsychicAttach,
  applyMagnezoneMetalAcceleration,
  applyZamazentaShieldStar,
} from './draw-abilities'
import {
  resolveKogaKakunaEmerge,
  resolveKarrablastShellOn,
  applyTcgBattleAmoongussSporeTrigger,
} from './evolution'
import {
  resolveTcgBattleDamageCounterAbility,
  resolveTcgBattleDamageCounterMoveAbility,
  resolveTcgBattleTentacoolCowardice,
  hasTcgBattleMegaEvolutionEx,
  getTcgBattleAbilityHealEffect,
  isTcgBattleBenchEntrySwitchAbility,
  getTcgBattleManualTypeChangePower,
} from './ability-effects'

export function tryOpponentMetalLinks(state: TcgBattleState): boolean {
  const side = state.opponent
  const text = 'once during your turn (before your attack), you may attach a metal energy card from your discard pile to 1 of your benched pokemon.'
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !side.back.some((card) => card.currentHp > 0)) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === text) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase() === 'metal energy')
    if (discardIndex < 0) return false
    side.discard.splice(discardIndex, 1)
    side.energy += 1
    side.selectedEnergy = 'Metal'
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to recover Metal Energy from the discard pile for a Benched Pokémon.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentRegidragoVstar(state: TcgBattleState): boolean {
  const side = state.opponent
  const expected = "during your turn, you may discard the top 7 cards of your deck. then, put up to 2 cards from your discard pile into your hand. (you can't use more than 1 vstar power in a game.)"
  if (side.usedVstarPower || side.deck.length === 0) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'regidrago vstar' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === expected) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const milled = side.deck.splice(0, 7)
    side.discard.push(...milled.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
    const recovered = side.discard.splice(Math.max(0, side.discard.length - 2), 2)
    side.hand.push(...recovered)
    side.usedVstarPower = true
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, discarded ${milled.length} cards from the top of the deck, and returned ${recovered.length} from discard to hand.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityIndex, abilityEffect: 'draw' }
    return true
  }
  return false
}

export function tryOpponentRotomVstar(state: TcgBattleState): boolean {
  const side = state.opponent
  const expected = "during your turn, you may use this ability. discard any number of cards from your hand. then, draw that many cards. (you can't use more than 1 vstar power in a game.)"
  if (side.usedVstarPower || side.deck.length === 0 || side.hand.length === 0) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'rotom vstar' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === expected) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const discarded = side.hand.splice(0, Math.min(side.hand.length, side.deck.length))
    side.discard.push(...discarded)
    const drawn = drawTcgBattleCards(side.deck, discarded.length)
    for (const card of drawn) {
      const index = side.deck.findIndex((deckCard) => deckCard.id === card.id)
      if (index >= 0) side.deck.splice(index, 1)
    }
    side.hand.push(...drawn)
    side.usedVstarPower = true
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${discarded.length} cards and draw ${drawn.length}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityIndex, abilityEffect: 'discardHandDraw' }
    return true
  }
  return false
}

export function tryOpponentHandDeckSwapAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (!side.deck.length || !side.hand.length) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const giftExchange = source.name.toLowerCase() === 'delibird' && text === "once during your turn (before your attack), if delibird is your active pokemon, you may shuffle 1 card from your hand into your deck. then, draw a card. this power can't be used if delibird is affected by a special condition."
      const dragoniteDrawTop = source.name.toLowerCase() === 'dragonite' && text === "once during your turn (before your attack), you may draw a card. if you do, choose a card from your hand and put it on top of your deck. this power can't be used if dragonite is asleep, confused, or paralyzed."
      const handDeckSwap = ['once during your turn, you may switch a card from your hand with the top card of your deck.', 'once during your turn, you may use this ability. switch a card from your hand with the top card of your deck.'].includes(text || '') || dragoniteDrawTop
      if (!giftExchange && !handDeckSwap || giftExchange && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length)) continue
      if (dragoniteDrawTop && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length)) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      const handIndex = side.hand.reduce((best, card, index, hand) => card.cost < hand[best].cost ? index : best, 0)
      const chosen = side.hand.splice(handIndex, 1)[0]
      let top
      if (giftExchange) {
        side.deck.push(toTcgBattleCardSummary(chosen))
        shuffleTcgBattleDeck(side)
        top = side.deck.shift()!
      } else {
        top = side.deck.shift()!
        side.deck.unshift(toTcgBattleCardSummary(chosen))
      }
      side.hand.push(createTcgBattleCardState(top, side.hand.length))
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(giftExchange ? `Opponent used ${source.name}'s ${ability.name} to shuffle a hand card into the deck and draw a card.` : `Opponent used ${source.name}'s ${ability.name} to swap a hand card with the top card of the deck.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: giftExchange ? 'draw' : 'deckSwap' }
      return true
    }
  }
  return false
}

export function tryOpponentDamagedBenchGustAbility(state: TcgBattleState): boolean {
  if (!state.player.front[0]) return false
  const damagedTarget = state.player.back.find((card) => card.currentHp > 0 && card.currentHp < card.hp)
  for (const source of state.opponent.front.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const lumineonGust = source.name.toLowerCase() === 'lumineon' && text === "once during your turn (before your attack), if lumineon is your active pokemon, you may choose 1 of your opponent's benched pokemon that has maximum hp of 100 or more and switch it with 1 of the defending pokemon. this power can't be used if lumineon is affected by a special condition."
      if (!lumineonGust && !/^once during your turn, if this pokemon is in the active spot, you may switch in 1 of your opponent's benched pokemon that has damage on it to the active spot\.$/.test(text)) continue
      if (lumineonGust && source.statusConditions?.length) continue
      const target = lumineonGust
        ? state.player.back.filter((card) => card.currentHp > 0 && card.hp >= 100).sort((a, b) => b.currentHp - a.currentHp)[0]
        : damagedTarget
      if (!target) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (!swapTcgBattleCards(state, 'player', state.player.front[0], target.instanceId, true)) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to bring ${target.name} into your Active Spot.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentFragranceTrapAbility(state: TcgBattleState): boolean {
  const target = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  const active = state.player.front[0]
  if (!target || !active) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) =>
    card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]),
  )) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const unownMGust = source.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'unownm' && text === "once during your turn (before your attack), if unown m is your active pokemon, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if unown m is affected by a special condition."
      const aquapolisVictreebel = text === "once during your turn (before your attack), you may flip a coin. if heads, choose 1 of your opponent's benched pokemon and switch the defending pokemon with it. this power can't be used if victreebel is affected by a special condition."
      const captivatingRhythm = source.name.toLowerCase() === 'ludicolo' && ability.name === 'Captivating Rhythm' && ["once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon.", "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with his or her active pokemon."].includes(text)
      const venusaurSleepPoison = source.name.toLowerCase() === 'venusaur' && text === "once during your turn, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon, and the new active pokemon is now asleep and poisoned."
      const florgesConfusionSwitch = source.name.toLowerCase() === 'florges' && text === "once during your turn, you may flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot, and the new active pokemon is now confused."
      const erikaVictreebel = text === "once during your turn (before your attack), you may flip a coin. if heads, and if your opponent has any benched pokemon, choose 1 of them and switch it with his or her active pokemon. this power can't be used if erika's victreebel is asleep, confused, or paralyzed."
      if (!unownMGust && !aquapolisVictreebel && !captivatingRhythm && !venusaurSleepPoison && !florgesConfusionSwitch && !erikaVictreebel) continue
      if (aquapolisVictreebel && source.statusConditions?.length || !aquapolisVictreebel && !unownMGust && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue
      if (unownMGust && (!state.opponent.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length)) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      clearDamageEvents(state)
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      if (result === 'tails') {
        state.log.unshift(`${source.name}'s ${ability.name} flipped tails; no Pokémon switched.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
        return true
      }
      if (!swapTcgBattleCards(state, 'player', active, target.instanceId, true)) continue
      if (venusaurSleepPoison || florgesConfusionSwitch) {
        const statuses = venusaurSleepPoison ? ['asleep', 'poisoned'] as const : ['confused'] as const
        const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: [...statuses] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to flip heads and switch ${target.name} into your Active Spot${venusaurSleepPoison ? ', leaving it Asleep and Poisoned' : florgesConfusionSwitch ? ', leaving it Confused' : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentAzumarillFrolic(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of side.back.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), if azumarill is on your bench, you may flip a coin. if heads, return azumarill and all cards attached to it to your hand.') ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || normalizeTcgBattleAbilityCardName(source.name) !== 'azumarill' || source.abilityUses?.[usageKey] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    if (result === 'heads') {
      side.back = side.back.filter((card) => card.instanceId !== source.instanceId)
      side.hand.push(...[...(source.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(source)].map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    }
    state.log.unshift(result === 'heads' ? `Opponent used ${source.name}'s ${ability.name} to return Azumarill and its Evolution cards to hand.` : `Opponent used ${source.name}'s ${ability.name}; the coin landed tails, so Azumarill stayed on the Bench.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: source.instanceId, abilityName: ability.name, abilityEffect: 'handReturn' }
    return true
  }
  return false
}

export function tryOpponentHattereneAbility(state: TcgBattleState): boolean {
  const opponentReplacement = state.opponent.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  const playerReplacement = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  if (!state.opponent.front[0] || !opponentReplacement || !state.player.front[0] || !playerReplacement) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (source.name.toLowerCase() !== 'hatterene' || text !== 'once during your turn, you may switch your active pokemon with 1 of your benched pokemon. if you do, your opponent switches their active pokemon with 1 of their benched pokemon.') continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (!swapTcgBattleCards(state, 'opponent', state.opponent.front[0], opponentReplacement.instanceId, true)) continue
      if (!swapTcgBattleCards(state, 'player', state.player.front[0], playerReplacement.instanceId, true)) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used Hatterene's ${ability.name}; both Active Pokémon switched with a Benched Pokémon.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: opponentReplacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentFeraligatrDoubleSwitch(state: TcgBattleState): boolean {
  const ownBench = state.opponent.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  const opposingBench = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  if (!state.opponent.front[0] || !state.player.front[0] || !ownBench && !opposingBench) return false
  for (const source of state.opponent.front.filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'feraligatr' && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const expected = "once during your turn (before your attack), if feraligatr is your active pokemon and if your opponent has any benched pokemon, your opponent switches his or her active pokemon with 1 of his or her benched pokemon. either way, if you have any benched pokemon, switch feraligatr with 1 of them. this power can't be used if feraligatr is affected by a special condition."
      if (text !== expected || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      if (ownBench && !swapTcgBattleCards(state, 'opponent', source, ownBench.instanceId, true)) continue
      if (opposingBench && !swapTcgBattleCards(state, 'player', state.player.front[0], opposingBench.instanceId, true)) continue
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used Feraligatr's ${ability.name}; ${ownBench ? 'both Active Pokémon switched with a Benched Pokémon.' : 'your Active Pokémon switched with a Benched Pokémon.'}`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: ownBench?.instanceId || opposingBench?.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentForcedSwitchAbility(state: TcgBattleState): boolean {
  const playerReplacement = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  if (!playerReplacement || !state.player.front[0]) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const driveOff = text === "as long as light arcanine is your active pokemon, once during your turn (before your attack), if your opponent has any benched pokemon, he or she chooses 1 of them and switches it with the defending pokemon. this power can't be used while light arcanine is asleep, confused, or paralyzed."
      const arbolivaDriveOff = source.name.toLowerCase() === 'arboliva' && text === "once during your turn, you may use this ability. switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)"
      const nidoqueenMaternalCall = source.name.toLowerCase() === 'nidoqueen' && text === "once during your turn, you may use this ability. flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot."
      const swellowBasicForcedSwitch = source.name.toLowerCase() === 'swellow' && text === "once during your turn, you may switch out your opponent's active basic pokemon to the bench. (your opponent chooses the new active pokemon.)"
      const swellowDriveOff = text === "once during your turn (before your attack), you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn (before your attack), you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn, you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch their active pokemon with 1 of their benched pokemon."
      const frozenFlow = source.name.toLowerCase() === 'suicune' && text === "if this pokemon is your active pokemon, once during your turn (before your attack), you may have your opponent switch their active pokemon with 1 of their benched pokemon."
      if (text !== "once during your turn, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)" && !driveOff && !swellowDriveOff && !arbolivaDriveOff && !nidoqueenMaternalCall && !swellowBasicForcedSwitch && !frozenFlow) continue
      if (!swellowDriveOff && !arbolivaDriveOff && !nidoqueenMaternalCall && !swellowBasicForcedSwitch && !state.opponent.front.some((card) => card.instanceId === source.instanceId) || text.includes('if this pokemon is your active pokemon') && !state.opponent.front.some((card) => card.instanceId === source.instanceId)) continue
      if (swellowBasicForcedSwitch && !state.player.front.some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber || driveOff && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue
      if (nidoqueenMaternalCall) {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        if (result === 'tails') {
          state.log.unshift(`Opponent used Nidoqueen's ${ability.name} and flipped tails; no Pokémon switched.`)
          state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
          return true
        }
      }
      if (!swapTcgBattleCards(state, 'player', state.player.front[0], playerReplacement.instanceId, true)) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; you chose ${playerReplacement.name} as your new Active Pokémon.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: playerReplacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentSalamenceDragonWind(state: TcgBattleState): boolean {
  const source = state.opponent.front.find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'salamence' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const target = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  if (!source || !target) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    if (text !== "if this pokemon is your active pokemon, once during your turn (before your attack), you may switch 1 of your opponent's benched pokemon with their active pokemon.") continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber || !swapTcgBattleCards(state, 'player', state.player.front[0], target.instanceId, true)) continue
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to switch ${target.name} into your Active Spot.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentWaterActiveSwitchAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'water'))
  if (!active || active.temporaryEffects?.cannotSwitch || canTcgBattlePokemonAttack(state, 'opponent', active)) return false
  for (const [abilityIndex, ability] of (active.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    if (text !== 'once during your turn, you may switch your active {w} pokemon with 1 of your benched pokemon.') continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (active.abilityUses?.[usageKey] === state.turnNumber) continue
    const replacement = side.back.find((card) => canTcgBattlePokemonAttack(state, 'opponent', card, true))
    if (!replacement || !swapTcgBattleCards(state, 'opponent', active, replacement.instanceId)) continue
    active.abilityUses = { ...active.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${active.name}'s ${ability.name} to switch ${replacement.name} into the Active Spot.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: active.instanceId, targetId: replacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentUltraBeastActiveSwitchAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const active of side.front.filter((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast'))) {
    if (active.temporaryEffects?.cannotSwitch || canTcgBattlePokemonAttack(state, 'opponent', active) || isTcgBattleAbilitySuppressedByShadyTail(active, [state.player, side])) continue
    const replacement = side.back.find((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast') && canTcgBattlePokemonAttack(state, 'opponent', card, true))
    if (!replacement) continue
    for (const [abilityIndex, ability] of (active.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      if (text !== 'once during your turn, you may switch your active ultra beast with 1 of your benched ultra beasts.') continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (active.abilityUses?.[usageKey] === state.turnNumber || !swapTcgBattleCards(state, 'opponent', active, replacement.instanceId)) continue
      active.abilityUses = { ...active.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${active.name}'s ${ability.name} to switch ${replacement.name} into the Active Spot.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: active.instanceId, targetId: replacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentLinooneMegaSwitchAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0)
  if (!active || active.temporaryEffects?.cannotSwitch || canTcgBattlePokemonAttack(state, 'opponent', active) || !hasTcgBattleMegaEvolutionEx(side)) return false
  const source = side.back.find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'linoone' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))
  if (!source) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    if (text !== 'once during your turn, if this pokemon is on your bench, and if you have any mega evolution pokemon ex in play, you may use this ability. switch this pokemon with your active pokemon.') continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber || !swapTcgBattleCards(state, 'opponent', active, source.instanceId)) continue
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to switch it into the Active Spot.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: active.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentDrifblimTagTeamSwitch(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'tag team'))
  if (!active || active.temporaryEffects?.cannotSwitch || canTcgBattlePokemonAttack(state, 'opponent', active) || isTcgBattleAbilitySuppressedByShadyTail(active, [state.player, side])) return false
  const replacement = side.back.find((card) => card.currentHp > 0 && canTcgBattlePokemonAttack(state, 'opponent', card, true))
  if (!replacement) return false
  for (const [abilityIndex, ability] of (active.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    if (active.name.toLowerCase() !== 'drifblim' || text !== 'once during your turn (before your attack), you may switch your active tag team pokemon with 1 of your benched pokemon.') continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (active.abilityUses?.[usageKey] === state.turnNumber || !swapTcgBattleCards(state, 'opponent', active, replacement.instanceId)) continue
    active.abilityUses = { ...active.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${active.name}'s ${ability.name} to switch ${replacement.name} into the Active Spot.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: active.instanceId, targetId: replacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentRegiMove(state: TcgBattleState): boolean {
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'regice' && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.subtypes.some((subtype) => ['stage 1', 'stage 2', 'stage 3', 'level-up'].includes(subtype.toLowerCase())))
  const replacement = state.player.back.find((card) => card.currentHp > 0)
  if (!source || !target || !replacement || state.opponent.hand.length < 2) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    if (text !== "once during your turn (before your attack), you may use this power. discard 2 cards from your hand and choose 1 of your opponent's active pokemon that isn't an evolved pokemon. then, your opponent switches that pokemon with 1 of his or her benched pokemon. this power can't be used if regice is affected by a special condition.") continue
    if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const discarded = state.opponent.hand.splice(0, 2)
    state.opponent.discard.push(...discarded)
    if (!swapTcgBattleCards(state, 'player', target, replacement.instanceId, true)) {
      state.opponent.hand.unshift(...discarded)
      state.opponent.discard.splice(-discarded.length, discarded.length)
      continue
    }
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used Regice's ${ability.name}, discarded ${discarded.map((card) => card.name).join(' and ')}, and switched your Active Pokémon.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: replacement.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentHandTrimAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (state.player.hand.length <= 4) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim()
      if (text !== 'once during your turn, you may have your opponent discard cards from their hand until they have 4 cards in their hand.') continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      const discarded = state.player.hand.splice(4)
      state.player.discard.push(...discarded)
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; you discarded ${discarded.length} Pokémon card${discarded.length === 1 ? '' : 's'} from your hand.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
      return true
    }
  }
  return false
}

export function tryOpponentKogaKakunaEmerge(state: TcgBattleState): boolean {
  for (const source of [...state.opponent.front, ...state.opponent.back]) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (text !== "once during your turn (before your attack), you may flip a coin. if heads, search your deck for an evolution card named koga's beedrill and put it on koga's kakuna. (this counts as evolving koga's kakuna.) shuffle your deck afterward. this power can't be used if koga's kakuna is asleep, confused, or paralyzed.") continue
      if (!resolveKogaKakunaEmerge(state, 'opponent', source.instanceId, abilityIndex)) return true
    }
  }
  return false
}

export function tryOpponentHandRevealAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const unownTell = isTcgBattleUnownTell(source.name, text)
      const unownLaugh = isTcgBattleUnownLaugh(source.name, text)
      const unownHelp = isTcgBattleUnownHelp(source.name, text)
      const unownQuicken = isTcgBattleUnownQuicken(source.name, text)
      const unownGive = isTcgBattleUnownGive(source.name, text)
      const unownObserve = isTcgBattleUnownObserve(source.name, text)
      const unownXray = isTcgBattleUnownXray(source.name, text)
      const darkSlowkingCunning = isTcgBattleDarkSlowkingCunning(source.name, text)
      const darkSlowkingCunningNoFlip = isTcgBattleDarkSlowkingCunningNoFlip(source.name, text)
      const mankeyPeek = isTcgBattleMankeyPeek(source.name, text)
      const malamarDualPeek = normalizeTcgBattleAbilityCardName(source.name) === 'malamar' && text === "once during your turn, you may look at the top card of your opponent's deck. if you do, look at the top card of your deck."
      const vivillonHandBottom = normalizeTcgBattleAbilityCardName(source.name) === 'vivillon' && text === 'once during your turn, you may use this ability. your opponent shuffles their hand and puts it on the bottom of their deck. if they put any cards on the bottom of their deck in this way, they draw 4 cards.'
      const metagrossDeltaTopPick = source.name.toLowerCase() === 'metagross δ' && getTcgBattleTopDeckPickCount(text) === 4 && text.includes('put the 3 other cards on the bottom of your deck in any order')
      if (metagrossDeltaTopPick && side.deck.length > 0 && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const lookedAt = side.deck.splice(0, Math.min(4, side.deck.length))
        const chosen = lookedAt.shift()
        if (chosen) side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
        side.deck.push(...lookedAt)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Metagross's ${ability.name} to add a card from the top four of its deck to its hand.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      const metagrossExHandShuffle = normalizeTcgBattleAbilityCardName(source.name) === 'metagross ex' && text === "once during your turn (before your attack), if metagross ex is your active pokemon, you may use this power. each player shuffles his or her hand into his or her deck. then, each player draws 4 cards. this power can't be used if metagross ex is affected by a special condition."
      if (metagrossExHandShuffle && side.front.some((card) => card.instanceId === source.instanceId) && !source.statusConditions?.length && (side.hand.length + side.deck.length > 0 || state.player.hand.length + state.player.deck.length > 0) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const ownDrawn = shuffleHandIntoDeckAndDrawFour(side)
        const playerDrawn = shuffleHandIntoDeckAndDrawFour(state.player)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Metagross ex's ${ability.name}; both players shuffled their hands into their decks and drew ${ownDrawn} and ${playerDrawn} cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      const kingdraHandBottom = normalizeTcgBattleAbilityCardName(source.name) === 'kingdra' && text === 'once during your turn, you may have either player shuffle their hand and put it on the bottom of their deck. if that player put any cards on the bottom of their deck in this way, they draw 4 cards.' || vivillonHandBottom
      const gothitelleDeckSift = normalizeTcgBattleAbilityCardName(source.name) === 'gothitelle' && text === "once during your turn, you may look at the top 2 cards of your opponent's deck and put 1 of them back. put the other card on the bottom of their deck."
      const chandelureDeckDiscard = normalizeTcgBattleAbilityCardName(source.name) === 'chandelure' && text === "once during your turn, you may discard the top card of your opponent's deck."
      if (gothitelleDeckSift && state.player.deck.length >= 2 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const [first, second] = state.player.deck.splice(0, 2)
        state.player.deck.unshift(first)
        state.player.deck.push(second)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Gothitelle's ${ability.name} to inspect and reorder the top two cards of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (kingdraHandBottom && (side.hand.length > 0 || state.player.hand.length > 0) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const targetSideKey = vivillonHandBottom ? 'player' : state.player.hand.length >= side.hand.length && state.player.hand.length > 0 ? 'player' : 'opponent'
        const drawnCount = shuffleHandToDeckBottomAndDrawFour(state[targetSideKey])
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to shuffle ${targetSideKey === 'player' ? 'your' : 'its'} hand to the bottom of the deck and draw ${drawnCount} cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      if (malamarDualPeek && state.player.deck.length > 0 && side.deck.length > 0 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Malamar's ${ability.name} to inspect the top card of each deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (chandelureDeckDiscard && state.player.deck.length > 0 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const discarded = state.player.deck.shift()!
        state.player.discard.push(createTcgBattleCardState(discarded, state.player.discard.length))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${discarded.name} from the top of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
        return true
      }
      if (unownHelp && !hasTcgBattleUnownHelpBench(side) || unownGive && (!hasTcgBattleUnownGiveBench(side) || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'metal', 'darkness', 'fairy', 'colorless'].includes(side.selectedEnergy?.toLowerCase() || '')) || (unownObserve || unownXray) && state.player.deck.length === 0 || unownXray && !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'unownx') || darkSlowkingCunning && (state.player.deck.length === 0 || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) || darkSlowkingCunningNoFlip && (state.player.deck.length === 0 || source.statusConditions?.length) || mankeyPeek && (state.player.deck.length === 0 || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) || !unownTell && !unownLaugh && !unownHelp && !unownQuicken && !unownGive && !unownObserve && !unownXray && !malamarDualPeek && !gothitelleDeckSift && !kingdraHandBottom && !darkSlowkingCunning && !darkSlowkingCunningNoFlip && !mankeyPeek && !/^once during your turn(?: \(before your attack\))?, you may have your opponent reveal their hand\.$/.test(text)) continue
      const usageKey = unownQuicken ? 'shared:quicken' : `${abilityIndex}:${ability.name}`
      if (unownQuicken
        ? [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
        : source.abilityUses?.[usageKey] === state.turnNumber) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      if (darkSlowkingCunningNoFlip) {
        shuffleTcgBattleDeck(state.player)
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to inspect and shuffle your deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (mankeyPeek) {
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to inspect a private card.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (unownHelp) {
        const result = resolveTcgBattleUnownHelp(side)
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to shuffle its hand into its deck and draw ${result.drawnCount} Pokémon.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      if (unownObserve) {
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name}. The top of your deck was revealed in order: ${state.player.deck.slice(0, 5).map((card) => card.name).join(', ')}.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (unownXray) {
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to inspect the top card of your deck: ${state.player.deck[0]?.name || 'no card'}.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (unownQuicken) {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const protectedNames = result === 'heads' ? applyTcgBattleUnownQuicken(side) : []
        state.log.unshift(result === 'heads'
          ? `Opponent used ${source.name}'s ${ability.name} and flipped heads. Its Unown Pokémon are protected from all attack damage and effects during your next turn: ${protectedNames.join(', ')}.`
          : `Opponent used ${source.name}'s ${ability.name} and flipped tails. No Unown Pokémon gained protection.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'reveal' }
        return true
      }
      if (unownTell || unownLaugh || unownGive || darkSlowkingCunning) {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        const cunningTopCard = darkSlowkingCunning && result === 'heads' ? state.player.deck[0]?.name : undefined
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'heads' && unownLaugh) {
          shuffleTcgBattleDeck(side)
          shuffleTcgBattleDeck(state.player)
        }
        if (result === 'heads' && unownGive) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
        if (result === 'heads' && darkSlowkingCunning) shuffleTcgBattleDeck(state.player)
        state.log.unshift(unownTell
          ? result === 'heads'
            ? `Opponent used ${source.name}'s ${ability.name} and flipped heads. Both hands were revealed: opponent's hand: ${side.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}. Your hand: ${state.player.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`
            : `Opponent used ${source.name}'s ${ability.name} and flipped tails. Neither hand was revealed.`
          : unownGive
            ? result === 'heads'
              ? `Opponent used ${source.name}'s ${ability.name}, flipped heads, and attached 1 ${side.selectedEnergy} Energy (+1 shared Energy).`
              : `Opponent used ${source.name}'s ${ability.name} and flipped tails. No Energy was attached.`
            : darkSlowkingCunning
              ? result === 'heads'
                ? `Opponent used ${source.name}'s ${ability.name}, flipped heads, saw ${cunningTopCard || 'the top card'}, and shuffled your deck.`
                : `Opponent used ${source.name}'s ${ability.name} and flipped tails. Your deck was not inspected.`
          : result === 'heads'
            ? `Opponent used ${source.name}'s ${ability.name} and flipped heads. Both Pokémon decks were shuffled.`
            : `Opponent used ${source.name}'s ${ability.name} and flipped tails. Neither deck was shuffled.`)
      } else {
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name}. Your hand was revealed: ${state.player.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`)
      }
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: unownGive ? 'energyAttach' : 'reveal' }
      return true
    }
  }
  return false
}

export function tryOpponentEnergyDiscardRefillAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.deck.length === 0) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const lightningCost = /^you must discard a basic \{l\} energy from this pokemon in order to use this ability\. once during your turn, you may draw cards until you have 6 cards in your hand\.$/.test(text)
      const anyEnergyCost = /^you must discard an energy card from your hand in order to use this ability\. once during your turn, you may draw cards until you have 6 cards in your hand\.$/.test(text)
      const activeDrawToSeven = /^once during your turn, if this pokemon is in the active spot, you may draw cards until you have 7 cards in your hand\. if you use this ability, your turn ends\.$/.test(text)
      if (!lightningCost && !anyEnergyCost && !activeDrawToSeven || lightningCost && side.selectedEnergy?.toLowerCase() !== 'lightning' || activeDrawToSeven && (!side.front.some((card) => card.instanceId === source.instanceId) || side.hand.length >= 7) || (lightningCost || anyEnergyCost) && side.hand.length >= 6) continue
      if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      if (lightningCost || anyEnergyCost) side.energy -= 1
      const targetHandSize = activeDrawToSeven ? 7 : 6
      const drawn = drawTcgBattleCards(side.deck, Math.min(targetHandSize - side.hand.length, side.deck.length))
      const drawnCounts = new Map<string, number>()
      for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
      side.deck = side.deck.filter((card) => {
        const remaining = drawnCounts.get(card.id) || 0
        if (!remaining) return true
        drawnCounts.set(card.id, remaining - 1)
        return false
      })
      side.hand.push(...drawn)
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(activeDrawToSeven ? `Opponent used ${source.name}'s ${ability.name} and drew ${drawn.length} cards.` : `Opponent used ${source.name}'s ${ability.name}, discarded 1 shared Energy, and drew ${drawn.length} cards.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'refillDraw' }
      return true
    }
  }
  return false
}

export function tryOpponentActiveEnergyDiscardAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const source = side.front.find((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))
  if (!source || state.player.energy < 1) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
    const rampardosPower = source.name.toLowerCase() === 'rampardos ex' && text === "once during your turn, if this pokemon is in the active spot, you may use this ability. flip a coin. if heads, discard an energy from your opponent's active pokemon."
    const krookodilePower = source.name.toLowerCase() === 'krookodile' && text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may flip a coin. if heads, discard an energy attached to your opponent's active pokemon."
    if (!rampardosPower && !krookodilePower || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    const discarded = result === 'heads' ? Math.min(1, state.player.energy) : 0
    if (discarded) state.player.energy -= discarded
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and flipped ${result}; ${discarded ? '1 shared Energy was discarded' : result === 'heads' ? 'no opposing shared Energy was available to discard' : 'no Energy was discarded'}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyDiscard' }
    return true
  }
  return false
}

export function tryOpponentDiscardEnergyAttachAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => getTcgBattleDiscardEnergyAttachEffect(ability.text) || /^once during your turn, you may attach a basic \{g\} energy card from your hand to this pokemon\. if you attached energy to a pokemon in this way, draw a card\.$/.test(ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim())) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const discardAttachEffect = getTcgBattleDiscardEnergyAttachEffect(ability.text)
    if (discardAttachEffect?.noAutomaticUse) continue
    if (discardAttachEffect) {
      discardAttachEffect.requiredHandEnergy = undefined
      discardAttachEffect.requiredHandBasicEnergy = undefined
      discardAttachEffect.recoverBasicEnergy = undefined
      discardAttachEffect.requiredDiscardEnergy = undefined
    }
    if (discardAttachEffect?.opponentRemainingPrizesAtMost !== undefined && getTcgBattleRemainingPrizeCount(state, 'player') > discardAttachEffect.opponentRemainingPrizesAtMost) continue
    if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap && !discardAttachEffect?.discardAttachedEnergy) continue
    const handEnergy = discardAttachEffect?.requiredHandEnergy ? side.hand.find((card) => card.name.toLowerCase().includes(`${discardAttachEffect.energyType} energy`)) : discardAttachEffect?.requiredHandBasicEnergy ? side.hand.find((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes(`${discardAttachEffect.energyType === 'any' ? side.selectedEnergy?.toLowerCase() : discardAttachEffect.energyType} energy`)) : undefined
    const handEnergyCards = discardAttachEffect?.requiredHandBasicEnergy ? side.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes(`${discardAttachEffect.energyType === 'any' ? side.selectedEnergy?.toLowerCase() : discardAttachEffect.energyType} energy`)).slice(0, Math.min(discardAttachEffect.count || 1, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)) : handEnergy ? [handEnergy] : []
    const handEnergyType = handEnergy?.name.toLowerCase().match(/grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless/)?.[0]
    const matchingBasicDiscardEnergies = discardAttachEffect?.recoverBasicEnergy ? side.discard.filter((card) => /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${discardAttachEffect.energyType === 'any' ? side.selectedEnergy?.toLowerCase() : discardAttachEffect.energyType} energy`)).slice(0, Math.min(discardAttachEffect.count || 1, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)) : []
    const basicDiscardEnergy = discardAttachEffect?.requiredDiscardBasicEnergy || discardAttachEffect?.recoverBasicEnergy ? matchingBasicDiscardEnergies[0] || side.discard.find((card) => /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && (discardAttachEffect.recoverBasicEnergy ? card.name.toLowerCase().includes(`${discardAttachEffect.energyType === 'any' ? side.selectedEnergy?.toLowerCase() : discardAttachEffect.energyType} energy`) : true)) : undefined
    const discardEnergyType = basicDiscardEnergy?.name.toLowerCase().match(/grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless/)?.[0]
    const energyType = discardAttachEffect?.requiredHandEnergy ? discardAttachEffect.energyType : discardAttachEffect?.requiredHandBasicEnergy ? handEnergyType || '' : discardAttachEffect?.requiredDiscardBasicEnergy ? discardEnergyType || '' : discardAttachEffect?.recoverBasicEnergy && discardAttachEffect.energyType !== 'any' ? discardAttachEffect.energyType : discardAttachEffect?.energyType === 'any' ? side.selectedEnergy?.toLowerCase() || '' : discardAttachEffect?.energyType || 'grass'
    const shared = Boolean(discardAttachEffect?.sharedKey)
    const usageKey = shared ? `shared:${discardAttachEffect?.sharedKey}` : `${abilityIndex}:${ability.name}`
    if (discardAttachEffect?.energyType !== 'any' && !discardAttachEffect?.requiredDiscardEnergy && !discardAttachEffect?.requiredDiscardBasicEnergy && !discardAttachEffect?.recoverBasicEnergy && !discardAttachEffect?.requiredHandBasicEnergy && !discardAttachEffect?.requiredHandEnergy && side.selectedEnergy?.toLowerCase() !== energyType || discardAttachEffect?.coinFlip && !discardAttachEffect.requiredDiscardEnergy && !discardAttachEffect.requiredDiscardBasicEnergy && !discardAttachEffect.recoverBasicEnergy && !discardAttachEffect.requiredHandBasicEnergy && !discardAttachEffect.requiredHandEnergy && !side.selectedEnergy || (discardAttachEffect?.requiredHandBasicEnergy || discardAttachEffect?.requiredHandEnergy) && !handEnergy || discardAttachEffect?.requiredHandBasicEnergy && (!handEnergyType || side.selectedEnergy?.toLowerCase() !== handEnergyType) || discardAttachEffect?.requiredDiscardBasicEnergy && (!basicDiscardEnergy || side.energy < 1 || source.statusConditions?.length) || discardAttachEffect?.recoverBasicEnergy && (!basicDiscardEnergy || !side.selectedEnergy || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || side.selectedEnergy.toLowerCase() !== energyType) || discardAttachEffect?.allowedTypes && !discardAttachEffect.allowedTypes.includes(side.selectedEnergy?.toLowerCase() || '') || discardAttachEffect?.requiredDiscardEnergy && !side.discard.some((card) => card.name.toLowerCase().includes(`${discardAttachEffect.requiredDiscardEnergy} energy`)) || discardAttachEffect?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId) || discardAttachEffect?.benchToActiveOnly && !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === 'opponent' && event.targetId === source.instanceId) || discardAttachEffect?.target === 'bench' && !side.back.some((card) => card.currentHp > 0 && (!discardAttachEffect.requiredTargetType || card.types.some((type) => type.toLowerCase() === discardAttachEffect.requiredTargetType))) || discardAttachEffect?.requiredTargetType && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === discardAttachEffect.requiredTargetType)) || discardAttachEffect?.requiredMegaFirePokemon && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ex') && card.name.toLowerCase().includes('mega') && card.types.some((type) => type.toLowerCase() === 'fire')) || discardAttachEffect?.requiredEthanBench && !side.back.some((card) => card.currentHp > 0 && card.name.toLowerCase().replace(/[’']/g, '').startsWith('ethans')) || discardAttachEffect?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(discardAttachEffect.requiredName!)) || discardAttachEffect?.noRuleBoxTarget && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && !hasTcgBattleRuleBox(card)) || discardAttachEffect?.specialConditionGate && source.statusConditions?.length || !discardAttachEffect?.repeatable && (shared && [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber) || source.abilityUses?.[usageKey] === state.turnNumber)) continue
    const before = side.energy
    const coinResult = discardAttachEffect?.coinFlip ? (flipTcgBattleCoinForSide(state, state.activeSide)) : undefined
    if (coinResult) recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [coinResult], heads: coinResult === 'heads' ? 1 : 0, tails: coinResult === 'tails' ? 1 : 0, purpose: 'effect' })
    if (!coinResult || coinResult === 'heads') {
      if (discardAttachEffect?.requiredDiscardEnergy) {
        const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase().includes(`${discardAttachEffect.requiredDiscardEnergy} energy`))
        if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
        side.selectedEnergy = energyType as NonNullable<typeof side.selectedEnergy>
      }
      if (discardAttachEffect?.requiredDiscardBasicEnergy && basicDiscardEnergy) {
        const discardIndex = side.discard.findIndex((card) => card.instanceId === basicDiscardEnergy.instanceId)
        if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
        side.selectedEnergy = energyType as NonNullable<typeof side.selectedEnergy>
      }
      if (discardAttachEffect?.recoverBasicEnergy && basicDiscardEnergy) {
        for (const energyCard of matchingBasicDiscardEnergies) {
          const discardIndex = side.discard.findIndex((card) => card.instanceId === energyCard.instanceId)
          if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
        }
        side.selectedEnergy = energyType as NonNullable<typeof side.selectedEnergy>
      }
      if (discardAttachEffect?.requiredHandBasicEnergy && handEnergyCards.length) {
        const handEnergyIds = new Set(handEnergyCards.map((card) => card.instanceId))
        side.hand = side.hand.filter((card) => !handEnergyIds.has(card.instanceId))
        side.selectedEnergy = energyType as NonNullable<typeof side.selectedEnergy>
      } else if (discardAttachEffect?.requiredHandEnergy && handEnergy) {
        side.hand = side.hand.filter((card) => card.instanceId !== handEnergy.instanceId)
        side.selectedEnergy = energyType as NonNullable<typeof side.selectedEnergy>
      }
      if (!discardAttachEffect?.discardAttachedEnergy) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + (discardAttachEffect?.requiredHandBasicEnergy ? handEnergyCards.length : discardAttachEffect?.recoverBasicEnergy ? matchingBasicDiscardEnergies.length : discardAttachEffect?.repeatable && !discardAttachEffect.requiredHandEnergy ? TCG_BATTLE_FORMATS[state.format].energyCap : discardAttachEffect?.count || 1))
    }
    if (discardAttachEffect?.selfKnockout && (!discardAttachEffect.coinFlip || coinResult === 'heads')) source.currentHp = 0
    applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', side.energy - before)
    if (!discardAttachEffect?.repeatable) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    const energyHandDraw = !discardAttachEffect && energyType === 'grass'
    const drawn = energyHandDraw ? drawTcgBattleCards(side.deck, 1) : []
    const drawnCounts = new Map<string, number>()
    for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
    side.deck = side.deck.filter((card) => {
      const remaining = drawnCounts.get(card.id) || 0
      if (!remaining) return true
      drawnCounts.set(card.id, remaining - 1)
      return false
    })
    side.hand.push(...drawn)
    const energyLabel = energyType.charAt(0).toUpperCase() + energyType.slice(1)
    state.log.unshift(coinResult ? `Opponent used ${source.name}'s ${ability.name}; the coin landed ${coinResult}${coinResult === 'heads' ? ` and added 1 ${energyLabel} Energy to the shared pool` : ', so no Energy was added'}.` : `Opponent used ${source.name}'s ${ability.name} to attach ${energyLabel} Energy (+${side.energy - before} shared Energy)${energyHandDraw ? ` and draw ${drawn.length} card` : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentPawmotEnergyAttachAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const abilityText = /^once during your turn, you may search your deck for a basic \{l\} energy card and attach it to this pokemon\. then, shuffle your deck\.$/
  if (side.selectedEnergy?.toLowerCase() !== 'lightning' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const ability = (source.abilities || []).find((entry) => abilityText.test(entry.text.replace(/[’]/g, "'").toLowerCase().replace(/pokémon/g, 'pokemon')))
    if (!ability) continue
    const abilityIndex = source.abilities?.indexOf(ability) ?? 0
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    side.energy += 1
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to attach Lightning Energy (+1 shared Energy).`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentEnergyZoneAttachAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      return source.name.toLowerCase() === 'giratina ex'
        ? text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to this pokemon. if you use this ability, your turn ends.'
        : source.name.toLowerCase() === 'gardevoir'
          ? text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to the {p} pokemon in the active spot.'
        : normalizeTcgBattleAbilityCardName(source.name) === 'magneton'
          ? text === 'once during your turn, you may take a {l} energy from your energy zone and attach it to this pokemon.'
          : normalizeTcgBattleAbilityCardName(source.name) === 'hydreigon'
            ? text === 'once during your turn, you may take 2 {d} energy from your energy zone and attach it to this pokemon. if you do, do 30 damage to this pokemon.'
          : /^once during your turn, if this pokemon is in the active spot, you may take a \{g\} energy from your energy zone and attach it to 1 of your \{g\} pokemon\.$/.test(text)
    }) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const giratinaBrokenSpaceBellow = source.name.toLowerCase() === 'giratina ex'
    const gardevoirPsyShadow = source.name.toLowerCase() === 'gardevoir'
    const magnetonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source.name) === 'magneton'
    const hydreigonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source.name) === 'hydreigon'
    const requiredType = giratinaBrokenSpaceBellow || gardevoirPsyShadow ? 'psychic' : magnetonEnergyZoneAttach ? 'lightning' : hydreigonEnergyZoneAttach ? 'darkness' : 'grass'
    const validTarget = (giratinaBrokenSpaceBellow || magnetonEnergyZoneAttach || hydreigonEnergyZoneAttach ? [...side.front, ...side.back] : side.front).some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === requiredType))
    if (side.selectedEnergy?.toLowerCase() !== requiredType || !validTarget) continue
    if (!giratinaBrokenSpaceBellow && !gardevoirPsyShadow && !magnetonEnergyZoneAttach && !hydreigonEnergyZoneAttach && !side.front.some((card) => card.instanceId === source.instanceId)) continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    const attachedEnergy = hydreigonEnergyZoneAttach ? Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy) : 1
    side.energy += attachedEnergy
    if (hydreigonEnergyZoneAttach) source.currentHp -= 30
    applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', attachedEnergy)
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to attach ${attachedEnergy} ${requiredType === 'psychic' ? 'Psychic' : requiredType === 'lightning' ? 'Lightning' : requiredType === 'darkness' ? 'Darkness' : 'Grass'} Energy to the shared pool${hydreigonEnergyZoneAttach ? ' and put 30 damage on itself' : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: giratinaBrokenSpaceBellow ? 'turnEnd' : hydreigonEnergyZoneAttach ? 'counterDamage' : 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentCoinHealAbility(state: TcgBattleState): boolean {
  if (isTcgBattleHealingPrevented(state)) return false
  const side = state.opponent
  const target = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleHealingPreventedForTarget(state, 'opponent', card)).sort((a, b) => (b.hp - b.currentHp) - (a.hp - a.currentHp))[0]
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const goodNeighborHeal = source.name.toLowerCase() === 'wigglytuff' && text === "once during your turn (before your attack), if wigglytuff is on your bench, you may flip a coin. if heads, each player removes up to 2 damage counters from his or her active pokemon. this power can't be used if you have already used another wigglytuff's good neighbor poke-power this turn."
      if (!goodNeighborHeal && (!/^once during your turn \(before your attack\), you may flip a coin\. if heads, remove 1 damage counter from 1 of your pokemon\. this power can't be used if vileplume is asleep, confused, or paralyzed\.$/.test(text) || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) continue
      if (goodNeighborHeal && !side.back.some((card) => card.instanceId === source.instanceId)) continue
      const usageKey = goodNeighborHeal ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (goodNeighborHeal && [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)) continue
      if (goodNeighborHeal) {
        const activeTargets = [...side.front.map((card) => ({ card, side: 'opponent' as const })), ...state.player.front.map((card) => ({ card, side: 'player' as const }))].filter(({ card, side: targetSide }) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleHealingPreventedForTarget(state, targetSide, card)).map(({ card }) => card)
        if (!activeTargets.length) continue
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        let healedTotal = 0
        if (result === 'heads') {
          for (const active of activeTargets) {
            const healed = Math.min(20, active.hp - active.currentHp)
            active.currentHp += healed
            healedTotal += healed
          }
        }
        state.log.unshift(`Opponent used Wigglytuff's ${ability.name}: ${result}${healedTotal ? `, healing ${healedTotal} damage across the Active Pokémon in both front rows` : ', healing no damage'}.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: activeTargets[0].instanceId, abilityName: ability.name, abilityEffect: 'heal' }
        return true
      }
      if (!target) continue
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      let healed = 0
      if (result === 'heads') {
        healed = Math.min(10, target.hp - target.currentHp)
        target.currentHp += healed
      }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}: ${result}${healed ? `, healing ${healed} damage from ${target.name}` : ', healing no damage'}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      return true
    }
  }
  return false
}

export function tryOpponentDiscardPokemonHealAbility(state: TcgBattleState): boolean {
  if (isTcgBattleHealingPrevented(state)) return false
  const side = state.opponent
  const abilityPattern = /^once during your turn(?: \(before your attack\))?, you may discard a pokemon from your hand\. if you do, heal (\d+) damage from this pokemon\.$/
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const match = text.match(abilityPattern)
      const nurseCall = source.name.toLowerCase() === 'blissey' && text === "once during your turn (before your attack), you may discard a card from your hand. if you do, remove 2 damage counters from 1 of your pokemon. you can't use more than 1 nurse call poke-power each turn. this power can't be used if blissey is affected by a special condition."
      const usageKey = `${abilityIndex}:${ability.name}`
      const target = nurseCall ? [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp).sort((a, b) => (b.hp - b.currentHp) - (a.hp - a.currentHp))[0] : source
      if ((!match && !nurseCall) || nurseCall && (!target || source.statusConditions?.length) || !side.hand.length || !target || target.currentHp >= target.hp || isTcgBattleHealingPreventedForTarget(state, 'opponent', target) || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const discarded = side.hand.shift()!
      side.discard.push(discarded)
      const healed = Math.min(getTcgBattleAbilityHealingAmount(target, Number(match?.[1] || (nurseCall ? 20 : 0))), target.hp - target.currentHp)
      target.currentHp += healed
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, discarding ${discarded.name}, to heal ${healed} damage${nurseCall ? ` from ${target.name}` : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: nurseCall ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'heal' }
      return true
    }
  }
  return false
}

export function tryOpponentNamedSelfHealAbility(state: TcgBattleState): boolean {
  if (isTcgBattleHealingPrevented(state)) return false
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const effect = getTcgBattleAbilityHealEffect(text, source.name)
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!effect?.selfOnly || effect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId) || effect.discardPokemon && side.hand.length < effect.discardPokemonCount || effect.coin || effect.each || effect.any || !effect.repeatable && source.abilityUses?.[usageKey] === state.turnNumber || effect.energyRequired && side.energy < 1 || effect.specialConditionGate && source.statusConditions?.length || effect.basicStatusGate && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) continue
      const discarded = effect.discardPokemon ? side.hand.splice(0, effect.discardPokemonCount) : []
      if (discarded.length) side.discard.push(...discarded)
      if (effect.discardEnergy) side.energy -= 1
      const healed = Math.min(getTcgBattleAbilityHealingAmount(source, effect.amount), source.hp - source.currentHp)
      source.currentHp += healed
      if (effect.sleepAfterHeal) source.statusConditions = [...(source.statusConditions || []), 'asleep']
      if (!effect.repeatable) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}${discarded.length ? `, discarding ${discarded.map((card) => card.name).join(' and ')},` : effect.discardEnergy ? ', discarding 1 shared Energy,' : ''} to heal ${healed} damage from itself.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: source.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      return true
    }
  }
  return false
}

export function tryOpponentUnownHeal(state: TcgBattleState): boolean {
  const side = state.opponent
  if (!hasTcgBattleUnownHealBench(side)) return false
  const target = side.front.find((card) => card.currentHp > 0 && card.statusConditions?.length)
  if (!target) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const index = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityCardName(source.name).replace(/[^a-z0-9]/g, '') === 'unownh' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), if you have unown h, unown e, unown a, and unown l on your bench, you may remove all special conditions from 1 of your active pokemon.') ?? -1
    const ability = source.abilities?.[index]
    const key = ability && `${index}:${ability.name}`
    if (!ability || !key || source.abilityUses?.[key] === state.turnNumber) continue
    const removed = [...target.statusConditions!]
    target.statusConditions = []
    source.abilityUses = { ...source.abilityUses, [key]: state.turnNumber }
    state.log.unshift(`Opponent used Unown H's HEAL to remove ${removed.join(', ')} from ${target.name}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status' }
    return true
  }
  return false
}

export function tryOpponentUxieLvXTradeOff(state: TcgBattleState): boolean {
  const side = state.opponent
  const textExpected = "once during your turn (before your attack), you may look at the top 2 cards of your deck, choose 1 of them, and put it into your hand. put the other card on the bottom of your deck. this power can't be used if uxie is affected by a special condition. you can't use more than 1 trade off poke-power each turn."
  if (!side.deck.length || [...side.front, ...side.back].some((card) => card.abilityUses?.['shared:trade off'] === state.turnNumber)) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === textExpected) ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (source.name.replace(/[^a-z0-9]/gi, '').toLowerCase() !== 'uxielvx' || !ability || abilityIndex < 0) continue
    const lookedAt = side.deck.splice(0, Math.min(2, side.deck.length))
    const chosenIndex = lookedAt.reduce((best, card, index, cards) => card.hp > cards[best].hp ? index : best, 0)
    const chosen = lookedAt.splice(chosenIndex, 1)[0]
    side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
    side.deck.push(...lookedAt)
    source.abilityUses = { ...source.abilityUses, 'shared:trade off': state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to add ${chosen.name} to its hand and put the other card on the bottom of its deck.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
    return true
  }
  return false
}

export function tryOpponentActiveStatusRecoveryAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const statusSet = ['asleep', 'confused', 'paralyzed', 'poisoned']
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const usageKey = `${abilityIndex}:${ability.name}`
      if (normalizeTcgBattleAbilityCardName(source.name) !== 'venusaur' || text !== "once during your turn (before your attack), you may use this power. your active pokemon and the defending pokemon are no longer asleep, confused, paralyzed, or poisoned. this power can't be used if venusaur is asleep, confused, or paralyzed." || source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)) || source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (![...side.front, ...state.player.front].some((card) => card.currentHp > 0 && card.statusConditions?.some((condition) => statusSet.includes(condition)))) continue
      for (const active of [...side.front, ...state.player.front]) active.statusConditions = (active.statusConditions || []).filter((condition) => !statusSet.includes(condition))
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used Venusaur's ${ability.name} to clear Special Conditions from both Active Pokémon.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
      return true
    }
  }
  const targets = side.front.filter((card) => card.currentHp > 0 && card.statusConditions?.length).sort((a, b) => (b.statusConditions?.length || 0) - (a.statusConditions?.length || 0))
  if (!targets.length) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const effect = getTcgBattleAbilityHealEffect(ability.text)
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!effect?.specialConditionRecovery || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const target = targets[0]
      const recovered = effect.recoverAllConditions ? [...(target.statusConditions || [])] : (target.statusConditions || []).slice(0, 1)
      target.statusConditions = (target.statusConditions || []).slice(recovered.length)
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to remove all Special Conditions from ${target.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      return recovered.length > 0
    }
  }
  return false
}

export function tryOpponentFightingEnergyAcceleration(state: TcgBattleState): boolean {
  const side = state.opponent
  const remaining = TCG_BATTLE_FORMATS[state.format].energyCap - side.energy
  if (side.selectedEnergy?.toLowerCase() !== 'fighting' || remaining <= 0 || ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'fighting'))) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const match = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().match(/^once during your turn, you may attach up to (\d+) basic \{f\} energy cards? from your discard pile to your basic \{f\} pokemon in any way you like\. if you use this ability, your turn ends\.$/)
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!match || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const amount = Math.min(Number(match[1]), remaining)
      side.energy += amount
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to attach up to ${amount} Fighting Energy (+${amount} shared Energy).`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
      return true
    }
  }
  return false
}

export function tryOpponentPsychicDiscardEnergyAbility(state: TcgBattleState): boolean {
  const energyType = state.opponent.selectedEnergy?.toLowerCase()
  if ((energyType !== 'psychic' && energyType !== 'metal') || state.opponent.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const targets = [...state.opponent.front, ...state.opponent.back]
    .filter((card) => card.currentHp > 20 && card.types.some((type) => type.toLowerCase() === 'psychic'))
  const benchedTargets = state.opponent.back.filter((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic'))
    .sort((a, b) => b.currentHp - a.currentHp)
  const active = state.opponent.front.find((card) => card.currentHp > 0)
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0)) {
    const index = source.abilities?.findIndex((ability, abilityIndex) => {
      if (!isTcgBattlePsychicDiscardEnergyAbility(ability.text)) return false
      const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const activeAttachment = /^once during your turn \(before your attack\), you may attach a psychic or metal energy card from your discard pile to your active pokemon\.$/.test(normalized)
      const benchAttachment = /^once during your turn \(before your attack\), you may attach a psychic energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized)
      if (benchAttachment) return energyType === 'psychic' && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber && benchedTargets.length > 0
      return activeAttachment
        ? Boolean(active && (energyType === 'psychic' || energyType === 'metal') && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber)
        : Boolean(energyType === 'psychic' && targets.length)
    }) ?? -1
    if (index < 0) continue
    const normalized = source.abilities?.[index]?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    const activeAttachment = /^once during your turn \(before your attack\), you may attach a psychic or metal energy card from your discard pile to your active pokemon\.$/.test(normalized || '')
    const benchAttachment = /^once during your turn \(before your attack\), you may attach a psychic energy card from your discard pile to 1 of your benched pokemon\.$/.test(normalized || '')
    const target = benchAttachment ? benchedTargets[0] : activeAttachment ? active : targets[0]
    if (!target) continue
    if (!applyTcgBattlePsychicDiscardEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, index)) return true
  }
  return false
}

export function tryOpponentIonoEnergyAbility(state: TcgBattleState): boolean {
  if (state.opponent.selectedEnergy?.toLowerCase() !== 'lightning' || state.opponent.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const target = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.name.toLowerCase().includes("iono's"))
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0)) {
    const index = source.abilities?.findIndex((ability) => {
      const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      return /^as often as you like during your turn, you may attach a basic \{l\} energy card from your hand to 1 of your iono's pokemon\.$/.test(normalized)
    }) ?? -1
    if (index < 0) continue
    if (!applyTcgBattleIonoEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, index)) return true
  }
  return false
}

export function tryOpponentHydrappleEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'grass' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const targets = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp)
    .sort((a, b) => (b.hp - b.currentHp) - (a.hp - a.currentHp))
  if (!targets.length) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, you may attach a basic {g} energy card from your hand to 1 of your pokemon. if you attached energy to a pokemon in this way, heal 30 damage from that pokemon.') ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    if (!applyTcgBattleIonoEnergyAbility(state, 'opponent', source.instanceId, targets[0].instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentHoundoomEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if ((side.selectedEnergy?.toLowerCase() !== 'darkness' && side.selectedEnergy?.toLowerCase() !== 'fighting') || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const livingCount = [...side.front, ...side.back].filter((card) => card.currentHp > 0).length
  const targets = [...side.front, ...side.back].filter((card) => card.currentHp > (livingCount > 1 ? 0 : 20) && card.subtypes.some((subtype) => subtype.toLowerCase() === 'single strike'))
    .sort((a, b) => a.currentHp - b.currentHp)
  if (!targets.length) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, you may search your deck for a single strike energy card and attach it to 1 of your single strike pokemon. then, shuffle your deck. if you attached energy to a pokemon in this way, put 2 damage counters on that pokemon.') ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    if (!applyTcgBattleIonoEnergyAbility(state, 'opponent', source.instanceId, targets[0].instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentRillaboomEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'grass' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, you may search your deck for up to 2 grass energy cards and attach them to 1 of your pokemon. then, shuffle your deck.') ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    const attached = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    side.energy += attached
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${source.abilities![abilityIndex].name}`]: state.turnNumber }
    shuffleTcgBattleDeck(side)
    state.log.unshift(`${source.name}'s ${source.abilities![abilityIndex].name} added up to ${attached} Grass Energy to the shared pool.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentRibombeeHoneyGather(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'ribombee' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text) === 'once during your turn (before your attack), you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.') ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (abilityIndex < 0 || !ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const added = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    side.energy += added
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    shuffleTcgBattleDeck(side)
    state.log.unshift(`${source.name}'s ${ability.name} added ${added} ${side.selectedEnergy || 'Colorless'} Energy to the shared pool.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energySearch' }
    return true
  }
  return false
}

export function tryOpponentGalarianBirdBenchEnergy(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of side.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const energyType = source.name.toLowerCase() === 'galarian articuno' || source.name.toLowerCase() === 'giratina ◇' ? 'psychic' : source.name.toLowerCase() === 'galarian zapdos' ? 'fighting' : source.name.toLowerCase() === 'galarian moltres' || source.name.toLowerCase() === 'darkrai ◇' ? 'darkness' : null
    const targetPhrase = ['darkrai ◇', 'giratina ◇'].includes(source.name.toLowerCase()) ? 'it' : 'this pokemon'
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === `when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 ${energyType} energy cards from your hand to ${targetPhrase}.`) ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (!energyType || abilityIndex < 0 || !ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const added = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    side.selectedEnergy = normalizeTcgBattleEnergyType(energyType) || 'Colorless'
    side.energy += added
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`${source.name}'s ${ability.name} added ${added} ${side.selectedEnergy} Energy to the shared pool.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentDelphoxFlareWitch(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const abilityText = 'once during your turn (before your attack), you may search your deck for a fire energy card and attach it to 1 of your pokemon. shuffle your deck afterward.'
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.name.toLowerCase() === 'delphox break' ? source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === abilityText) ?? -1 : -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    const energyIndex = side.deck.findIndex((card) => card.name.toLowerCase() === 'fire energy')
    if (energyIndex < 0) continue
    side.deck.splice(energyIndex, 1)
    side.energy += 1
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${source.abilities![abilityIndex].name}`]: state.turnNumber }
    shuffleTcgBattleDeck(side)
    applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', 1)
    state.log.unshift(`${source.name}'s ${source.abilities![abilityIndex].name} searched out Fire Energy and added 1 Energy to the shared pool.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentForretressEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'grass' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || [...side.front, ...side.back].filter((card) => card.currentHp > 0).length < 2) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, you may search your deck for up to 5 basic {g} energy cards and attach them to your pokemon in any way you like. then, shuffle your deck. if you searched your deck in this way, this pokemon is knocked out.') ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    const attached = Math.min(5, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    side.energy += attached
    source.currentHp = 0
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${source.abilities![abilityIndex].name}`]: state.turnNumber }
    shuffleTcgBattleDeck(side)
    state.log.unshift(`${source.name}'s ${source.abilities![abilityIndex].name} added up to ${attached} Grass Energy to the shared pool and Knocked Out ${source.name}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentFrosmothEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'water' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleFrosmothEnergyAbility(ability.text)) ?? -1
    if (abilityIndex < 0) continue
    const abilityText = source.abilities?.[abilityIndex]?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    const deluge = abilityText === 'as often as you like during your turn, you may attach a water energy card from your hand to 1 of your pokemon.'
    const target = (deluge ? [...side.front, ...side.back] : side.back).find((card) => card.currentHp > 0 && (deluge || card.types.some((type) => type.toLowerCase() === 'water')))
    if (!target) continue
    if (!applyTcgBattleFrosmothEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentBaxcaliburEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleBaxcaliburEnergyAbility(ability.text)) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities?.[abilityIndex]
    const normalized = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    const energyZoneConfig = getTcgBattleEnergyZoneAbilityConfig(normalized)
    const energyZoneAbility = Boolean(energyZoneConfig)
    if (!energyZoneConfig && side.selectedEnergy?.toLowerCase() !== 'water') continue
    if (energyZoneAbility && source.abilityUses?.[`${abilityIndex}:${ability?.name}`] === state.turnNumber) continue
    if (energyZoneConfig && side.selectedEnergy?.toLowerCase() !== energyZoneConfig.energyType) continue
    const target = (energyZoneAbility ? side.front : [...side.front, ...side.back]).find((card) => card.currentHp > 0 && (!energyZoneConfig || card.types.some((type) => type.toLowerCase() === energyZoneConfig.pokemonType)))
    if (!target) continue
    if (!applyTcgBattleBaxcaliburEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentEmboarEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  const target = [...side.front, ...side.back].find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleEmboarEnergyAbility(ability.text)) ?? -1
    if (abilityIndex < 0) continue
    if (!applyTcgBattleEmboarEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentGardevoirGxEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleGardevoirGxEnergyAbility(ability.text) || getTcgBattleLegendaryBirdEnergyAbility(source.name, ability.text)) ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    const bird = getTcgBattleLegendaryBirdEnergyAbility(source.name, source.abilities?.[abilityIndex]?.text)
    const energyType = bird?.energyType || 'fairy'
    if (side.selectedEnergy?.toLowerCase() !== energyType) continue
    if (bird && bird.requiredPokemon.some((name) => ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.instanceId !== source.instanceId && normalizeTcgBattleAbilityCardName(card.name) === name))) continue
    const target = bird ? source : [...side.front, ...side.back].find((card) => card.currentHp > 0)
    if (!target) continue
    if (!applyTcgBattleGardevoirGxEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentShadowRiderEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'psychic' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !side.back.some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic'))) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const ability = (source.abilities || []).find((entry) => /^once during your turn, you may attach a psychic energy card from your hand to 1 of your benched psychic pokemon\. if you attached energy to a pokemon in this way, draw 2 cards\.$/i.test(entry.text.replace(/[’]/g, "'")))
    if (!ability) continue
    const abilityIndex = source.abilities?.indexOf(ability) ?? 0
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
    const drawn = drawTcgBattleCards(side.deck, Math.min(2, side.deck.length))
    const drawnCounts = new Map<string, number>()
    for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
    side.deck = side.deck.filter((card) => {
      const remaining = drawnCounts.get(card.id) || 0
      if (!remaining) return true
      drawnCounts.set(card.id, remaining - 1)
      return false
    })
    side.hand.push(...drawn)
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to attach Psychic Energy (+1 shared Energy) and draw ${drawn.length} cards.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}

export function tryOpponentVolcanionExDamageBoost(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleVolcanionExDamageBoostAbility(ability.text)) ?? -1
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) continue
    const rapidashPower = normalizeTcgBattleAbilityCardName(source.name) === 'rapidash'
    const skeledirgePower = normalizeTcgBattleAbilityCardName(source.name) === 'skeledirge ex'
    const skeledirgeInfernoDance = normalizeTcgBattleAbilityCardName(source.name) === 'skeledirge'
    const feraligatrPower = normalizeTcgBattleAbilityCardName(source.name) === 'feraligatr'
    const hasFirePokemon = [...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'fire'))
    const canUse = feraligatrPower
      ? source.currentHp > 50
      : skeledirgePower
      ? side.hand.some((card) => card.name.toLowerCase().includes('fire energy') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
      : rapidashPower
        ? side.hand.some((card) => card.name.toLowerCase() === 'fire energy')
        : side.selectedEnergy?.toLowerCase() === 'fire' && side.energy > 0 && hasFirePokemon && (skeledirgeInfernoDance || [...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.types.some((type) => type.toLowerCase() === 'fire')))
    if (!canUse) continue
    if (!applyTcgBattleVolcanionExDamageBoost(state, 'opponent', source.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentLudicoloCheerfulVoice(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex(isTcgBattleLudicoloCheerfulVoice) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities?.[abilityIndex]
    if (source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] === state.turnNumber) continue
    return !applyTcgBattleLudicoloCheerfulVoice(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentPalkiaVstarEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.usedVstarPower || side.selectedEnergy?.toLowerCase() !== 'water') return false
  const target = [...side.front, ...side.back].find((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'water'))
  if (!target) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattlePalkiaVstarEnergyAbility(ability.text)) ?? -1
    if (abilityIndex < 0) continue
    const count = Math.min(3, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
    if (count < 1) return false
    if (!applyTcgBattlePalkiaVstarEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, count, abilityIndex)) return true
  }
  return false
}

export function tryOpponentElectrodeGxEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (!side.selectedEnergy) return false
  const source = [...side.front, ...side.back].find((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]) && card.abilities?.some((ability) => isTcgBattleElectrodeGxEnergyAbility(ability.text) || isTcgBattleElectrodeBuzzapAbility(ability.text)))
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleElectrodeGxEnergyAbility(ability.text) || isTcgBattleElectrodeBuzzapAbility(ability.text)) ?? -1
  const buzzap = abilityIndex >= 0 && isTcgBattleElectrodeBuzzapAbility(source?.abilities?.[abilityIndex]?.text)
  if (TCG_BATTLE_FORMATS[state.format].energyCap - side.energy < (buzzap ? 2 : 5)) return false
  if (buzzap && source?.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return false
  const target = [...side.front, ...side.back].find((card) => card.currentHp > 0 && card.instanceId !== source?.instanceId && (buzzap || !card.subtypes.some((subtype) => ['gx', 'ex'].includes(subtype.toLowerCase()))))
  if (!source || !target) return false
  if (abilityIndex < 0 || !buzzap && source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber) return false
  if (!applyTcgBattleElectrodeGxEnergyAbility(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return true
  return false
}

export function tryOpponentDiscardRevivalEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (getOpenTcgBattleBenchSlots(side) < 1) return false
  for (const source of side.discard) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattleDiscardRevivalEnergyAbility(ability.text)) ?? -1
    const abilityText = source.abilities?.[abilityIndex]?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    const energyRevival = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put it onto your bench\. then, attach a darkness energy card from your discard pile to this pokemon\.$/.test(abilityText || '')
    if (energyRevival && (side.selectedEnergy?.toLowerCase() !== 'darkness' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) continue
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber || !canTcgBattlePutPokemonOnBench(side, source)) continue
    return !applyTcgBattleDiscardRevivalEnergyAbility(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentPorygonZDiscardEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (!side.selectedEnergy) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'porygon z' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => isTcgBattlePorygonZDiscardEnergyAbility(ability.text)) ?? -1
    const matchingDiscard = side.discard.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes(`${side.selectedEnergy!.toLowerCase()} energy`))
    if (abilityIndex < 0 || source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] === state.turnNumber || !matchingDiscard && side.energy < 1) continue
    return !applyTcgBattlePorygonZDiscardEnergyAbility(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentFlareonEnergyAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'fire' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 20 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => {
      const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      return /^once during your turn, you may attach a \{r\} energy from your discard pile to this pokemon\. if you do, do 20 damage to this pokemon\.$/.test(normalized)
    }) ?? -1
    if (abilityIndex < 0) continue
    if (!applyTcgBattleFlareonEnergyAbility(state, 'opponent', source.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentDamageCounterMoveAbility(state: TcgBattleState): 'used' | 'pause' | false {
  if (isTcgBattleDamageCounterMovementBlocked(state)) return false
  const opponentCards = [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0)
  const playerCards = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0)
  for (const source of opponentCards) {
    if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const effect = getTcgBattleAbilityDamageCounterMoveEffect(ability.text)
      if (!effect || effect.activeOnly && !state.opponent.front.some((card) => card.instanceId === source.instanceId)) continue
      if (effect.opponentRemainingPrizesAtMost !== undefined && getTcgBattleRemainingPrizeCount(state, 'player') > effect.opponentRemainingPrizesAtMost) continue
      const absolCursedEyes = normalizeTcgBattleAbilityCardName(source.name) === 'absol' && ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand onto your bench, you may move 3 damage counters from 1 of your opponent's pokemon to another of his or her pokemon."
      if (absolCursedEyes && source.playedToBenchTurn !== state.turnNumber) continue
      if (effect.blockedStatuses ? source.statusConditions?.some((status) => effect.blockedStatuses!.includes(status)) : effect.blockedBySpecialCondition && source.statusConditions?.length) continue
      if (effect.requiresDarknessEnergy && (state.opponent.energy < 1 || state.opponent.selectedEnergy?.toLowerCase() !== 'darkness')) continue
      if (effect.benchPlayOnly && (source.playedToBenchTurn !== state.turnNumber || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'opponent' || state.lastAction.frontId !== source.instanceId)) continue
      if (!effect.repeatable && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      if (effect.repeatable && source.abilityUses?.[`ai:${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const fromCards = (effect.opponentToOpponent ? playerCards : opponentCards).filter((card) => card.currentHp < card.hp && (!effect.pokemonSpOnly || card.subtypes.some((subtype) => ['sp', 'pokemon sp'].includes(subtype.toLowerCase()))) && (!effect.pokemonType || card.types.some((type) => type.toLowerCase() === effect.pokemonType)) && (!effect.sourceNameContains || card.name.toLowerCase().includes(effect.sourceNameContains)) && (!effect.sourceSelf || card.instanceId === source.instanceId))
      const toCards = (effect.opponentToOpponent ? playerCards : effect.ownToOpponent ? playerCards : effect.ownToOwn ? opponentCards : playerCards).filter((card) => (!effect.targetActiveOnly || state.player.front.some((active) => active.instanceId === card.instanceId)) && (!effect.pokemonSpOnly || card.subtypes.some((subtype) => ['sp', 'pokemon sp'].includes(subtype.toLowerCase()))) && (!effect.pokemonType || card.types.some((type) => type.toLowerCase() === effect.pokemonType)) && (!effect.targetNameContains || card.name.toLowerCase().includes(effect.targetNameContains)))
      const options = fromCards.flatMap((from) => {
        const maxFromDamage = Math.min(effect.maxCounters, Math.floor((from.hp - from.currentHp) / 10))
        return toCards.filter((to) => to.instanceId !== from.instanceId && (!effect.preventKnockout || to.currentHp > 10)).map((to) => ({ from, to, count: Math.min(maxFromDamage, effect.preventKnockout ? Math.floor((to.currentHp - 1) / 10) : maxFromDamage) }))
      }).filter((option) => option.count > 0)
      options.sort((a, b) => Number(b.to.currentHp <= b.count * 10) - Number(a.to.currentHp <= a.count * 10) || a.to.currentHp - b.to.currentHp || b.count - a.count)
      const chosen = options[0]
      if (!chosen) continue
      if (resolveTcgBattleDamageCounterMoveAbility(state, 'opponent', source.instanceId, abilityIndex, chosen.from.instanceId, chosen.to.instanceId, chosen.count)) continue
      if (effect.repeatable) source.abilityUses = { ...source.abilityUses, [`ai:${abilityIndex}:${ability.name}`]: state.turnNumber }
      compactTcgBattleBoard(state.opponent)
      compactTcgBattleBoard(state.player)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
        return 'pause'
      }
      requirePlayerPromotionIfNeeded(state)
      if (state.pendingPromotion) {
        state.resumeSideAfterPromotion = 'opponent'
        state.resumeTurnAfterPromotion = true
        state.activeSide = 'player'
        return 'pause'
      }
      return 'used'
    }
  }
  return false
}

export function tryOpponentSwitchDamageCounterAbility(state: TcgBattleState): boolean {
  const switched = state.lastEffectEvents?.filter((event) => event.kind === 'switch' && event.side === 'opponent').at(-1)
  if (!switched || switched.kind !== 'switch') return false
  for (const source of state.opponent.front.filter((card) => card.instanceId === switched.targetId && card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const effect = getTcgBattleAbilityDamageCounterEffect(ability.text)
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!effect?.benchToActiveOnly || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const targets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0)
      const target = targets.find((card) => card.currentHp <= effect.count * 10) || state.player.front[0] || targets[0]
      if (!target) return false
      target.currentHp -= effect.count * 10
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} after switching into the Active Spot.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
      state.lastDamageEvent = { id: randomUUID(), sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'player', damage: effect.count * 10, reason: 'ability' }
      state.lastDamageEvents = [state.lastDamageEvent]
      if (target.currentHp <= 0) {
        requirePlayerPromotionIfNeeded(state)
        if (state.pendingPromotion) {
          state.resumeSideAfterPromotion = 'opponent'
          state.resumeTurnAfterPromotion = true
          state.activeSide = 'player'
        }
      }
      return true
    }
  }
  return false
}

export function tryOpponentRequiredSubtypeDamageCounterAbility(state: TcgBattleState): boolean {
  const sources = [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const targets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)
  for (const source of sources) for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const effect = getTcgBattleAbilityDamageCounterEffect(ability.text)
    if ((!effect?.requiredTargetSubtype && !effect?.requiredTargetMarker) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber || effect.requiredTargetMarker && !source.abilities?.[abilityIndex]?.text.toLowerCase().includes('kingdra')) continue
    for (const target of targets.filter((card) => (!effect.requiredTargetSubtype || card.subtypes.some((subtype) => subtype.toLowerCase() === effect.requiredTargetSubtype)) && (!effect.requiredTargetMarker || card.name.includes('δ') || card.name.toLowerCase().includes('delta')))) {
      const error = resolveTcgBattleDamageCounterAbility(state, 'opponent', source.instanceId, abilityIndex, target.instanceId)
      if (error) continue
      compactTcgBattleBoard(state.opponent)
      compactTcgBattleBoard(state.player)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
        return true
      }
      requirePlayerPromotionIfNeeded(state)
      return true
    }
  }
  return false
}

export function tryOpponentShuffleDamageCounterAbility(state: TcgBattleState): 'used' | 'pause' | false {
  const opposingTargets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)
  const ownTargets = [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !card.name.toLowerCase().includes('unown')).sort((a, b) => b.currentHp - a.currentHp)
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const effect = getTcgBattleAbilityDamageCounterEffect(ability.text)
      const usageKey = `${abilityIndex}:${ability.name}`
      const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' }
      if (effect?.fixedTargetCount && effect.energyType && state.opponent.energy > 0) state.opponent.selectedEnergy = normalizeTcgBattleEnergyType(energyTypes[effect.energyType]) || 'Colorless'
      if (!effect || (!effect.shuffleSource && !effect.spreadToAllOpponents && !effect.selfKnockout && !effect.energyType && !effect.coinFlip && !effect.ownTargets && !effect.damagedTargetOnly && !effect.directDamage) || effect.energyType && (state.opponent.energy < 1 || state.opponent.selectedEnergy?.toLowerCase() !== energyTypes[effect.energyType]) || effect.specialConditionGate && source.statusConditions?.length || effect.activeOnly && !state.opponent.front.some((card) => card.instanceId === source.instanceId) || effect.sourceBenchOnly && !state.opponent.back.some((card) => card.instanceId === source.instanceId) || effect.requiresOtherActiveName && !state.opponent.front.some((card) => card.instanceId !== source.instanceId && card.currentHp > 0 && card.name.toLowerCase().includes(effect.requiresOtherActiveName!)) || effect.requiresNameInPlay && ![...state.opponent.front, ...state.opponent.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(effect.requiresNameInPlay!)) || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const targets = (effect.ownTargets ? ownTargets : effect.defendingOnly ? state.player.front.filter((card) => card.currentHp > 0) : effect.benchOnly ? state.player.back.filter((card) => card.currentHp > 0) : opposingTargets).filter((target) => !effect.damagedTargetOnly || target.currentHp < target.hp)
      if (!targets.length || effect.fixedTargetCount && targets.length < effect.fixedTargetCount) continue
      const tantrumCount = effect.discardHandForSelfCounters ? Math.min(state.opponent.hand.length, Math.floor((source.currentHp - 1) / 10)) : 0
      if (effect.discardHandForSelfCounters && tantrumCount < 1) continue
      if (effect.discardSingleCardFromHand && state.opponent.hand.length === 0) continue
      const selectedDiscardIds = effect.discardHandForSelfCounters ? state.opponent.hand.slice(0, tantrumCount).map((card) => card.instanceId) : effect.discardSingleCardFromHand ? [state.opponent.hand[0].instanceId] : undefined
      const fixedTargets = effect.fixedTargetCount && effect.fixedCountersPerTarget ? targets.slice(0, effect.fixedTargetCount).flatMap((target) => Array.from({ length: effect.fixedCountersPerTarget! }, () => target.instanceId)) : undefined
      const error = resolveTcgBattleDamageCounterAbility(state, 'opponent', source.instanceId, abilityIndex, effect.discardHandForSelfCounters ? source.instanceId : targets[0].instanceId, selectedDiscardIds, fixedTargets)
      if (error) continue
      compactTcgBattleBoard(state.opponent)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
        return 'pause'
      }
      requirePlayerPromotionIfNeeded(state)
      if (state.pendingPromotion) {
        state.resumeSideAfterPromotion = 'opponent'
        state.resumeTurnAfterPromotion = true
        state.activeSide = 'player'
        return 'pause'
      }
      return 'used'
    }
  }
  return false
}

export function applyDarkMagcargoHotPlate(state: TcgBattleState, targetSideKey: TcgBattleSide, target: TcgBattleCardState) {
  if (!target.subtypes.some((subtype) => ['basic', 'baby'].includes(subtype.toLowerCase()))) return
  const abilityText = "as long as dark magcargo is your active pokemon, whenever a player puts a baby pokemon or basic pokemon onto his or her bench from his or her hand, this power does 10 damage to that pokemon. (don't apply weakness and resistance.) this power stops working if dark magcargo is asleep, confused, or paralyzed."
  for (const providerSideKey of ['player', 'opponent'] as const) {
    for (const provider of state[providerSideKey].front) {
      if (target.currentHp <= 0) break
      if (provider.currentHp <= 0 || provider.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
      const ability = provider.abilities?.find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === abilityText)
      if (!ability || !normalizeTcgBattleAbilityCardName(provider.name).includes('darkmagcargo')) continue
      target.currentHp -= 10
      recordDamageEvent(state, { sourceId: provider.instanceId, targetId: target.instanceId, targetSide: targetSideKey, damage: 10, reason: 'ability' })
      state.log.unshift(`${provider.name}'s ${ability.name} dealt 10 damage to ${target.name}.`)
    }
  }
  if (target.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && target.currentHp > 0) {
    const abilityOwnerKey: TcgBattleSide = targetSideKey === 'player' ? 'opponent' : 'player'
    const abilityText = "as long as absol is your active pokemon, whenever your opponent puts a basic pokemon from his or her hand onto his or her bench, put 2 damage counters on that pokemon."
    for (const provider of state[abilityOwnerKey].front) {
      if (target.currentHp <= 0) break
      if (provider.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(provider, [state.player, state.opponent])) continue
      const ability = normalizeTcgBattleAbilityCardName(provider.name) === 'absol'
        ? provider.abilities?.find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === abilityText)
        : undefined
      if (!ability) continue
      target.currentHp -= 20
      recordDamageEvent(state, { sourceId: provider.instanceId, targetId: target.instanceId, targetSide: targetSideKey, damage: 20, reason: 'ability' })
      state.log.unshift(`${provider.name}'s ${ability.name} placed 2 damage counters on ${target.name}.`)
    }
  }
  compactTcgBattleBoard(state.player)
  compactTcgBattleBoard(state.opponent)
}

export function playOpponentBasicToBench(state: TcgBattleState): boolean {
  const side = state.opponent
  const goesToFront = side.front.length < 3
  if (!goesToFront && getOpenTcgBattleBenchSlots(side) < 1) return false
  const basicHandIndex = side.hand.findIndex((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && canTcgBattlePutPokemonOnBench(side, card))
  const handPlayDrawIndex = side.hand.length === 1 && side.front.filter((card) => card.currentHp > 0).length === 3 && getOpenTcgBattleBenchSlots(side) > 0 && !isTcgBattleAbilitySuppressedByShadyTail(side.hand[0], [state.player, state.opponent])
    ? getLastCardBenchDrawAbilityIndex(side.hand[0])
    : -1
  const handIndex = basicHandIndex >= 0 ? basicHandIndex : handPlayDrawIndex >= 0 ? 0 : -1
  if (handIndex < 0) return false
  const [card] = side.hand.splice(handIndex, 1)
  const played = createTcgBattleCardState(card, side.front.length + side.back.length + side.discard.length + side.hand.length)
  const lastCardBenchDraw = handPlayDrawIndex >= 0
  if (goesToFront && !lastCardBenchDraw) {
    played.playedToFrontTurn = state.turnNumber
    side.front.push(played)
  }
  else {
    played.playedToBenchTurn = state.turnNumber
    if (lastCardBenchDraw) {
      const ability = played.abilities?.[handPlayDrawIndex]
      if (ability) played.abilityUses = { ...played.abilityUses, [`${handPlayDrawIndex}:${ability.name}`]: state.turnNumber }
    }
    side.back.push(played)
    applyDarkMagcargoHotPlate(state, 'opponent', played)
  }
  applyTcgBattleAmoongussSporeTrigger(state, 'opponent', played)
  applyTcgBattleFlareonStarBenchEntry(state, 'opponent', played)
  applyTcgBattleJolteonStarBenchEntry(state, 'opponent', played)
  state.consecutivePasses = 0
  state.log.unshift(`Opponent played ${played.name} from hand into the ${goesToFront && !lastCardBenchDraw ? 'front row' : 'Bench'}.`)
  if (lastCardBenchDraw) {
    const drawn = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
    for (const drawnCard of drawn) {
      const deckIndex = side.deck.findIndex((deckCard) => deckCard.id === drawnCard.id)
      if (deckIndex >= 0) side.deck.splice(deckIndex, 1)
    }
    side.hand.push(...drawn)
    state.log.unshift(`${played.name}'s ${played.abilities?.[handPlayDrawIndex]?.name || 'Ability'} drew ${drawn.length} cards.`)
  }
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'bench', frontId: played.instanceId }
  return true
}

export function tryOpponentHawluchaBenchEntry(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const source = state.opponent.back.find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber)
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'hawlucha' || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand onto your bench during your turn, you may choose 2 of your opponent's benched pokemon and put 1 damage counter on each of them.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const targets = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp).slice(0, 2)
  if (targets.length < 2) return false
  clearDamageEvents(state)
  for (const target of targets) {
    target.currentHp = Math.max(0, target.currentHp - 10)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'player', damage: 10, reason: 'ability' })
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to put 1 damage counter on each of ${targets.map((target) => target.name).join(' and ')}.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: targets[0].instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
  compactTcgBattleBoard(state.player)
  const winner = getTcgBattleWinner(state)
  if (winner) {
    state.phase = 'finished'
    state.winner = winner
    state.outcomeReason = 'knockout'
    return true
  }
  requirePlayerPromotionIfNeeded(state)
  if (state.pendingPromotion) {
    state.resumeSideAfterPromotion = 'opponent'
    state.resumeTurnAfterPromotion = true
    state.activeSide = 'player'
  }
  return true
}

export function tryOpponentSuicuneAquaRecovery(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const source = state.opponent.back.find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber)
  if (!source || source.name.toLowerCase() !== 'suicune' || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === 'once during your turn, when you put suicune from your hand onto your bench, you may search your discard pile for up to 3 water pokemon, show them to your opponent, and put them into your hand.') ?? -1
  const ability = source.abilities?.[abilityIndex]
  const usageKey = ability && `${abilityIndex}:${ability.name}`
  if (!ability || source.abilityUses?.[usageKey!] === state.turnNumber) return false
  const recovered = state.opponent.discard.filter((card) => card.types.some((type) => type.toLowerCase() === 'water')).slice(0, 3)
  if (!recovered.length) return false
  const recoveredIds = new Set(recovered.map((card) => card.instanceId))
  state.opponent.discard = state.opponent.discard.filter((card) => !recoveredIds.has(card.instanceId))
  state.opponent.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), state.opponent.hand.length)))
  source.abilityUses = { ...source.abilityUses, [usageKey!]: state.turnNumber }
  state.log.unshift(`Opponent used Suicune's ${ability.name} to return ${recovered.length} Water Pokémon from the discard pile to hand.`)
  return true
}

export function tryOpponentMawileCaptivatingWink(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && card.name.toLowerCase() === 'mawile-gx')
  if (!source || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand onto your bench during your turn, you may have your opponent reveal their hand and put any number of basic pokemon you find there onto their bench.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const selected = state.player.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')).slice(0, getOpenTcgBattleBenchSlots(state.player))
  if (!selected.length) return false
  const revealedHandNames = state.player.hand.map((card) => card.name).join(', ') || 'an empty hand'
  const selectedIds = new Set(selected.map((card) => card.instanceId))
  state.player.hand = state.player.hand.filter((card) => !selectedIds.has(card.instanceId))
  state.player.back.push(...selected.map((card, index) => ({ ...createTcgBattleCardState(toTcgBattleCardSummary(card), state.player.back.length + index), playedToBenchTurn: state.turnNumber })))
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Mawile-GX's ${ability.name}; your hand was revealed (${revealedHandNames}), and ${selected.map((card) => card.name).join(', ')} were put onto your Bench.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  return true
}

export function tryOpponentDarkInvitation(state: TcgBattleState): boolean {
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'dusknoir' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const abilityIndex = source?.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may have your opponent reveal their hand. put a basic pokemon you find there onto your opponent's bench, and put 3 damage counters on that pokemon.") ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const target = state.player.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')).sort((a, b) => a.hp - b.hp)[0]
  if (!source || !ability || !target || getOpenTcgBattleBenchSlots(state.player) < 1 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  state.player.hand = state.player.hand.filter((card) => card.instanceId !== target.instanceId)
  const benched = createTcgBattleCardState(toTcgBattleCardSummary(target), state.player.back.length)
  benched.playedToBenchTurn = state.turnNumber
  benched.currentHp -= 30
  state.player.back.push(benched)
  clearDamageEvents(state)
  recordDamageEvent(state, { sourceId: source.instanceId, targetId: benched.instanceId, targetSide: 'player', damage: 30, reason: 'ability' })
  compactTcgBattleBoard(state.player)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Dusknoir's ${ability.name}; your hand was revealed, and ${target.name} was put onto your Bench and took 30 damage.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  const winner = getTcgBattleWinner(state)
  if (winner) { state.phase = 'finished'; state.winner = winner; state.outcomeReason = 'knockout' }
  return true
}

export function tryOpponentMandibuzzHandBench(state: TcgBattleState): boolean {
  if (getOpenTcgBattleBenchSlots(state.player) < 1) return false
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'mandibuzz' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const abilityIndex = source?.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn, you may use this ability. your opponent reveals their hand, and you put a basic pokemon with 70 hp or less that you find there onto your opponent's bench.") ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const target = state.player.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.hp <= 70).sort((a, b) => a.hp - b.hp)[0]
  if (!source || !ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const revealedHandNames = state.player.hand.map((card) => card.name).join(', ') || 'an empty hand'
  state.player.hand = state.player.hand.filter((card) => card.instanceId !== target.instanceId)
  const benched = createTcgBattleCardState(toTcgBattleCardSummary(target), state.player.back.length)
  benched.playedToBenchTurn = state.turnNumber
  state.player.back.push(benched)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Mandibuzz's ${ability.name}; your hand was revealed (${revealedHandNames}), and ${target.name} was put onto your Bench.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  return true
}

export function tryOpponentGloomHandBench(state: TcgBattleState): boolean {
  if (getOpenTcgBattleBenchSlots(state.player) < 1) return false
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'gloom' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const abilityIndex = source?.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if your opponent's bench isn't full, you may flip a coin. if heads, your opponent reveals their hand. put a basic pokemon you find there onto their bench.") ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const target = state.player.hand.find((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
  if (!source || !ability || !target || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  if (result === 'heads' && target) {
    const revealedHandNames = state.player.hand.map((card) => card.name).join(', ') || 'an empty hand'
    state.player.hand = state.player.hand.filter((card) => card.instanceId !== target.instanceId)
    const benched = createTcgBattleCardState(toTcgBattleCardSummary(target), state.player.back.length)
    benched.playedToBenchTurn = state.turnNumber
    state.player.back.push(benched)
    state.log.unshift(`Opponent used Gloom's ${ability.name}; heads revealed your hand (${revealedHandNames}) and put ${target.name} onto your Bench.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  } else {
    state.log.unshift(`Opponent used Gloom's ${ability.name}; ${result === 'heads' ? 'heads, but there was no Basic Pokémon in your hand to put onto the Bench.' : 'the coin flip was tails.'}`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  }
  return true
}

export function tryOpponentCrobatGFlashBite(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const source = state.opponent.back.find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'crobatg')
  if (!source || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn, when you put crobat g from your hand onto your bench, you may put 1 damage counter on 1 of your opponent's pokemon.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  const target = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  if (!ability || !target || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  clearDamageEvents(state)
  target.currentHp = Math.max(0, target.currentHp - 10)
  recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'player', damage: 10, reason: 'ability' })
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Crobat G's ${ability.name} to put 1 damage counter on ${target.name}.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
  return true
}

export function tryOpponentTentacoolCowardice(state: TcgBattleState): boolean {
  const side = state.opponent
  const board = [...side.front, ...side.back]
  for (const source of board) {
    if (source.currentHp >= source.hp || source.playedToBenchTurn === state.turnNumber || source.playedToFrontTurn === state.turnNumber) continue
    const remainingBoard = board.filter((card) => card.currentHp > 0 && card.instanceId !== source.instanceId)
    if (remainingBoard.length === 0 && !side.hand.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))) continue
    const abilityIndex = (source.abilities || []).findIndex((ability) => isTcgBattleTentacoolCowardice(ability.text))
    if (abilityIndex < 0 || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, side])) continue
    if (!resolveTcgBattleTentacoolCowardice(state, 'opponent', source.instanceId, abilityIndex)) return true
  }
  return false
}

export function tryOpponentDedechange(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.deck.length === 0) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const candidate = (source.abilities || []).map((ability, abilityIndex) => ({ ability, abilityIndex, effect: getTcgBattleDiscardHandDraw(ability.text) })).find(({ ability, abilityIndex, effect }) => effect && (effect.benchPlayOnly
      ? source.playedToBenchTurn === state.turnNumber && ![...side.front, ...side.back].some((card) => card.abilityUses?.['shared:dedechange'] === state.turnNumber)
      : source.name.toLowerCase() === 'zebstrika' && ability.name === 'Sprint' && side.hand.length <= 2 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber))
    if (!candidate?.effect) continue
    const { ability, abilityIndex, effect } = candidate
    side.discard.push(...side.hand.splice(0))
    const drawn = drawTcgBattleCards(side.deck, Math.min(effect.count, side.deck.length))
    const drawnCounts = new Map<string, number>()
    for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
    side.deck = side.deck.filter((card) => {
      const remaining = drawnCounts.get(card.id) || 0
      if (remaining === 0) return true
      drawnCounts.set(card.id, remaining - 1)
      return false
    })
    side.hand.push(...drawn)
    const usageKey = effect.benchPlayOnly ? 'shared:dedechange' : `${abilityIndex}:${ability.name}`
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard its hand and draw ${drawn.length} cards.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'discardHandDraw' }
    return true
  }
  return false
}

export function tryOpponentVenomothShift(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition)) && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const usageKey = `${abilityIndex}:${ability.name}`
      const typeChangePower = getTcgBattleManualTypeChangePower(ability.text)
      if (!typeChangePower || source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (typeChangePower === 'ninetalesTypeCopy' && source.statusConditions?.length) continue
      const rotomType = ({ fanRotomShift: 'Colorless', frostRotomShift: 'Water', heatRotomShift: 'Fire', mowRotomShift: 'Grass', washRotomShift: 'Water' } as const)[typeChangePower as 'fanRotomShift' | 'frostRotomShift' | 'heatRotomShift' | 'mowRotomShift' | 'washRotomShift']
      const fixedType = ({ claydolExFighting: 'Fighting', rotomPsychicShift: 'Psychic', salamenceExFire: 'Fire' } as const)[typeChangePower as 'claydolExFighting' | 'rotomPsychicShift' | 'salamenceExFire']
      if (rotomType) {
        source.temporaryEffects = { ...source.temporaryEffects, typeOverride: rotomType, typeOverrideOwner: 'opponent' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to become ${rotomType} type until the end of the turn.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        return true
      }
      if (fixedType) {
        source.temporaryEffects = { ...source.temporaryEffects, typeOverride: fixedType, typeOverrideOwner: 'opponent' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to become ${fixedType} type until the end of the turn.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        return true
      }
      if (typeChangePower === 'lanturnSubmerge') {
        source.temporaryEffects = { ...source.temporaryEffects, typeOverride: 'Water', typeOverrideOwner: 'opponent' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s Submerge to become Water type.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        return true
      }
      if (typeChangePower === 'weavileDarkEngage') {
        for (const active of side.front.filter((card) => card.currentHp > 0)) {
          active.temporaryEffects = { ...active.temporaryEffects, typeOverride: 'Darkness', typeOverrides: undefined, typeOverrideOwner: 'opponent', typeOverrideActiveOnly: true }
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; its Active Pokémon became Darkness type until the end of the turn.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        return true
      }
      if (typeChangePower === 'lunatoneLunarEclipse' || typeChangePower === 'solrockSolarEclipse') {
        const requiredPartner = typeChangePower === 'lunatoneLunarEclipse' ? 'solrock' : 'lunatone'
        if (![...side.front, ...side.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === requiredPartner)) continue
        const type = typeChangePower === 'lunatoneLunarEclipse' ? 'Darkness' : 'Fire'
        source.temporaryEffects = { ...source.temporaryEffects, typeOverride: type, typeOverrideOwner: 'opponent' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to become ${type} type.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        return true
      }
      const candidates = (typeChangePower === 'ninetalesTypeCopy' ? [...state.player.front, ...state.player.back] : [...state.player.front, ...state.player.back, ...side.front, ...side.back]).filter((card) => card.instanceId !== source.instanceId && card.currentHp > 0)
      const target = candidates.find((card) => typeChangePower === 'ninetalesTypeCopy' || getTcgBattleEffectiveTypes(card, state).some((type) => type.toLowerCase() !== 'colorless'))
      const copiedTypes = target ? getTcgBattleEffectiveTypes(target, state) : []
      const type = typeChangePower === 'ninetalesTypeCopy' ? copiedTypes[0] : copiedTypes.find((candidate) => candidate.toLowerCase() !== 'colorless')
      if (!type) continue
      if (typeChangePower === 'ninetalesTypeCopy' && target) {
        source.temporaryEffects = { ...source.temporaryEffects, typeOverride: undefined, typeOverrides: copiedTypes, typeOverrideOwner: 'opponent' }
      } else source.temporaryEffects = { ...source.temporaryEffects, typeOverrides: undefined, typeOverride: type, typeOverrideOwner: 'opponent' }
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to copy ${target!.name}'s type${copiedTypes.length > 1 ? 's' : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target!.instanceId, abilityName: ability.name, abilityEffect: 'typeChange' }
      return true
    }
  }
  return false
}

export function tryOpponentBenchEntrySwitchAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0)
  if (!active) return false
  for (const source of side.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => isTcgBattleBenchEntrySwitchAbility(ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()))
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.name.toLowerCase() === 'tapu koko-gx' && (side.selectedEnergy?.toLowerCase() !== 'lightning' || side.energy < 1) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber || !swapTcgBattleCards(state, 'opponent', active, source.instanceId)) continue
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to switch it into the Active Spot.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
    return true
  }
  return false
}

export function tryOpponentBenchHealAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0)
  if (!active) return false
  for (const source of side.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      return /^when you play this pokemon from your hand onto your bench during your turn, you may heal \d+ damage from your active pokemon(?: and have it recover from a special condition)?\.$/.test(text) ||
        source.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'vaporeon' && text === "once during your turn, when you put vaporeon ☆ from your hand onto your bench, you may remove all special conditions and 3 damage counters from each active pokemon (both yours and your opponent's)."
    })
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const normalized = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    if (source.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'vaporeon' && normalized === "once during your turn, when you put vaporeon ☆ from your hand onto your bench, you may remove all special conditions and 3 damage counters from each active pokemon (both yours and your opponent's).") {
      const targets = [...side.front, ...state.player.front].filter((card) => card.currentHp > 0)
      if (targets.length < 2 || !targets.some((card) => card.currentHp < card.hp || card.statusConditions?.length)) continue
      for (const target of targets) {
        target.statusConditions = undefined
        const targetOwner = side.front.some((pokemon) => pokemon.instanceId === target.instanceId) ? 'opponent' : 'player'
        if (!isTcgBattleHealingPreventedForTarget(state, targetOwner, target)) target.currentHp = Math.min(target.hp, target.currentHp + 30)
      }
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to remove all Special Conditions and heal up to 30 damage from both Active Pokémon.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'status' }
      return true
    }
    const amount = Number(normalized.match(/heal (\d+) damage/)?.[1] || 0)
    const damageHealed = isTcgBattleHealingPreventedForTarget(state, 'opponent', active) ? 0 : Math.min(amount, active.hp - active.currentHp)
    const recovered = normalized.includes('recover from a special condition') && active.statusConditions?.length ? [...active.statusConditions] : []
    if (damageHealed <= 0 && recovered.length === 0) continue
    active.currentHp += damageHealed
    if (normalized.includes('recover from a special condition')) active.statusConditions = undefined
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}: ${active.name} healed ${damageHealed} damage${recovered.length ? ' and recovered from all Special Conditions' : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: active.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
    return true
  }
  return false
}

export function tryOpponentMantineHealAbility(state: TcgBattleState): boolean {
  if (isTcgBattleHealingPrevented(state)) return false
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [side, state.player]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may remove 1 damage counter from 1 of your pokemon (excluding mantine). this power can't be used if mantine is affected by a special condition.") ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || normalizeTcgBattleAbilityCardName(source.name) !== 'mantine' || source.abilityUses?.[usageKey] === state.turnNumber) continue
    const target = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp && card.instanceId !== source.instanceId && !isTcgBattleHealingPreventedForTarget(state, 'opponent', card)).sort((a, b) => (a.currentHp / a.hp) - (b.currentHp / b.hp))[0]
    if (!target) continue
    const healed = Math.min(getTcgBattleAbilityHealingAmount(target, 10), target.hp - target.currentHp)
    target.currentHp += healed
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to heal ${healed} damage from ${target.name}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
    return true
  }
  return false
}

export function tryOpponentWigglytuffAssistance(state: TcgBattleState): boolean {
  const side = state.opponent
  const active = side.front.find((card) => card.currentHp > 0 && card.statusConditions?.length)
  if (!active) return false
  const expectedText = 'once during your turn (before your attack), if wigglytuff is on your bench, you may choose 1 of your active pokemon and remove 1 special condition from it.'
  for (const source of side.back.filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'wigglytuff' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === expectedText)
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const [recovered] = active.statusConditions || []
    active.statusConditions = active.statusConditions?.filter((condition) => condition !== recovered)
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to remove ${recovered} from ${active.name}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: active.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
    return true
  }
  return false
}

export function tryOpponentBenchDeckDiscardAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (state.player.deck.length === 0) return false
  for (const source of side.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand onto your bench during your turn, you may discard the top card of your opponent's deck.")
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const discarded = state.player.deck.shift()!
    state.player.discard.push(createTcgBattleCardState(discarded, state.player.discard.length))
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${discarded.name} from the top of your deck.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
    return true
  }
  return false
}

export function tryOpponentNihilegoBenchAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of side.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'when you play this pokemon from your hand onto your bench during your turn, you may leave both active pokemon confused and poisoned.')
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    if (!side.front.some((card) => card.currentHp > 0) || !state.player.front.some((card) => card.currentHp > 0)) continue
    const events = applyTcgBattleBothActiveStatuses(state, 'opponent')
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to Confuse and Poison both Active Pokémon.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'status' }
    return true
  }
  return false
}

export function tryOpponentEspeonStarConfusion(state: TcgBattleState): boolean {
  const source = state.opponent.back.find((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) && card.abilities?.some((ability) => isEspeonStarBenchPower(card, ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim())))
  const ability = source?.abilities?.find((candidate) => isEspeonStarBenchPower(source, candidate.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()))
  if (!source || !ability || !state.opponent.front.some((card) => card.currentHp > 0) || !state.player.front.some((card) => card.currentHp > 0)) return false
  const events = applyTcgBattleBothActiveStatuses(state, 'opponent', ['confused'])
  source.abilityUses = { ...source.abilityUses, [`${source.abilities!.indexOf(ability)}:${ability.name}`]: state.turnNumber }
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  state.log.unshift(`Opponent used Espeon Star's ${ability.name} to Confuse both Active Pokémon.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'status' }
  return true
}

export function tryOpponentUnownVanish(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const side = state.opponent
  const source = [...side.front, ...side.back].find((card) => card.instanceId === action.frontId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleUnownVanish(source.name, ability.text)) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const target = [...side.front, ...side.back]
    .filter((card) => card.currentHp > 0 && card.instanceId !== source?.instanceId && card.name.toLowerCase().includes('unown'))
    .sort((a, b) => a.currentHp - b.currentHp)[0]
  if (!source || !ability || !target) return false
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  if (result === 'heads') {
    const returnedCards = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
    side.hand.push(...returnedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
    side.front = side.front.filter((card) => card.instanceId !== target.instanceId)
    side.back = side.back.filter((card) => card.instanceId !== target.instanceId)
    compactTcgBattleBoard(side)
  }
  state.log.unshift(result === 'heads'
    ? `Opponent used ${source.name}'s ${ability.name}, flipped heads, and returned ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to its hand.`
    : `Opponent used ${source.name}'s ${ability.name} and flipped tails. ${target.name} stayed in play.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'handReturn' }
  return true
}

export function tryOpponentUnownUndo(state: TcgBattleState): boolean {
  const side = state.opponent
  const requiredLetters = ['u', 'n', 'd', 'o']
  if (!requiredLetters.every((letter) => side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === `unown${letter}`))) return false
  const source = side.back.find((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'unownu' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))
  const abilityIndex = source?.abilities?.findIndex((ability) =>
    ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() ===
    "once during your turn (before you attack), if you have unown [u], unown [n], unown [d], and unown [o] on your bench, you may return your active pokemon and all cards attached to it to your hand."
  ) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  if (!source || !ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber || side.back.length < 4) return false
  const target = side.front.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  if (!target) return false
  const returned = [...(target.evolutionStack || []), toTcgBattleCardSummary(target)]
  side.hand.push(...returned.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  side.front = side.front.filter((card) => card.instanceId !== target.instanceId)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  compactTcgBattleBoard(side)
  promoteOpponentIfNeeded(state)
  state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to return ${target.name}${target.evolutionStack?.length ? ' and its Evolution cards' : ''} to its hand. Individual attached Energy is not tracked.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'handReturn' }
  return true
}

export function tryOpponentUnownIncrease(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const side = state.opponent
  const source = [...side.front, ...side.back].find((card) => card.instanceId === action.frontId && card.currentHp > 0)
  const ability = source?.abilities?.find((entry) => isTcgBattleUnownIncrease(source.name, entry.text))
  if (!source || !ability || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, side]) || getOpenTcgBattleBenchSlots(side) < 1) return false
  const deckIndex = side.deck.findIndex((card) => card.name.toLowerCase().includes('unown') && card.subtypes.includes('Basic') && canTcgBattlePutPokemonOnBench(side, card))
  if (deckIndex < 0) return false
  const [searched] = side.deck.splice(deckIndex, 1)
  const searchedPokemon = createTcgBattleCardState(searched, side.back.length + side.hand.length + side.discard.length)
  searchedPokemon.playedToBenchTurn = state.turnNumber
  side.back.push(searchedPokemon)
  shuffleTcgBattleDeck(side)
  state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to put ${searched.name} onto the Bench.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
  return true
}

export function tryOpponentMespritPsychicBind(state: TcgBattleState) {
  for (const source of state.opponent.back.filter((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.name === 'Psychic Bind' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn, when you put mesprit from your hand onto your bench, you may use this power. your opponent can't use any poke-powers on his or her pokemon during your opponent's next turn.") ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    for (const pokemon of [...state.player.front, ...state.player.back]) pokemon.temporaryEffects = { ...pokemon.temporaryEffects, pokemonPowerSuppression: { remainingTurns: 2 } }
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; your Pokémon cannot use Poké-Powers during your next turn.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'abilitySuppression' }
    return true
  }
  return false
}

export function tryOpponentDarkraiDarknessShade(state: TcgBattleState): boolean {
  if (state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'opponent') return false
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.statusConditions?.includes('asleep'))
  if (!target) return false
  for (const source of state.opponent.back.filter((card) => card.instanceId === state.lastAction?.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && card.name.toLowerCase() === 'darkrai' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (text !== 'once during your turn, when you put darkrai from your hand onto your bench, you may choose 1 of the defending pokemon. that pokemon is now asleep.' || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used Darkrai's ${ability.name} to make ${target.name} Asleep.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
      return true
    }
  }
  return false
}

export function tryOpponentArticunoFreezingScreech(state: TcgBattleState): boolean {
  if (state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'opponent') return false
  const source = state.opponent.back.find((card) => card.instanceId === state.lastAction?.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && card.name.toLowerCase() === 'articuno' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.statusConditions?.includes('paralyzed'))
  if (!source || !target) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, when you put articuno from your hand onto your bench, you may flip a coin. if heads, choose 1 of the defending pokemon. that pokemon is now paralyzed.') ?? -1
  const ability = source.abilities?.[abilityIndex]
  if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true) : []
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Articuno's ${ability.name}; ${result}${events.length ? ` made ${target.name} Paralyzed` : ''}.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, ...(events.length ? { targetId: target.instanceId } : {}), abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'paralyzed' }
  return true
}

export function tryOpponentZapdosSheetLightning(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent') return false
  const source = state.opponent.back.find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && card.name.toLowerCase() === 'zapdos' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  if (!source) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn, when you put zapdos from your hand onto your bench, you may flip a coin. if heads, put 1 damage counter on each of your opponent's pokemon.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  const targets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0)
  if (!ability || targets.length === 0 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  if (result === 'heads') {
    clearDamageEvents(state)
    for (const target of targets) {
      target.currentHp = Math.max(0, target.currentHp - 10)
      recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'player', damage: 10, reason: 'ability' })
    }
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Zapdos's ${ability.name}; ${result}${result === 'heads' ? ` put 1 damage counter on ${targets.length} of your Pokémon` : ''}.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
  return true
}

export function tryOpponentSpiritombCurseBreath(state: TcgBattleState): boolean {
  const action = state.lastAction
  if (action?.kind !== 'bench' || action.side !== 'opponent' || !action.frontId) return false
  const source = state.opponent.back.find((card) => card.instanceId === action.frontId && card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber)
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'spiritomb' || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn, when you put spiritomb from your hand onto your bench, you may put 1 damage counter on all pokemon that already have any damage counters on them (both yours and your opponent's). you can't use more than 1 curse breath poke-power each turn.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  if (!ability || [...state.opponent.front, ...state.opponent.back].some((card) => card.abilityUses?.['shared:curse breath'] === state.turnNumber)) return false
  const targets = [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp)
  if (!targets.length) return false
  for (const target of targets) {
    target.currentHp = Math.max(0, target.currentHp - 10)
    const targetSide = state.player.front.concat(state.player.back).some((card) => card.instanceId === target.instanceId) ? 'player' : 'opponent'
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide, damage: 10, reason: 'ability' })
  }
  source.abilityUses = { ...source.abilityUses, 'shared:curse breath': state.turnNumber }
  state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, putting 1 damage counter on ${targets.length} damaged Pokémon.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
  return true
}

export function tryOpponentGiratinaLetLoose(state: TcgBattleState): boolean {
  const source = [...state.opponent.front, ...state.opponent.back].find((card) => card.currentHp > 0 && card.playedToBenchTurn === state.turnNumber && normalizeTcgBattleAbilityCardName(card.name) === 'giratina')
  const abilityIndex = source?.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === 'once during your turn, when you put giratina from your hand onto your bench, you may use this power. each player shuffles his or her hand into his or her deck and draws up to 4 cards. (you draw your cards first).') ?? -1
  const ability = abilityIndex >= 0 ? source?.abilities?.[abilityIndex] : undefined
  if (!source || !ability || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent]) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return false
  const drawAfterShuffle = (side: TcgBattleState['player']) => {
    side.deck.push(...side.hand.map(toTcgBattleCardSummary))
    side.hand = []
    shuffleTcgBattleDeck(side)
    const drawn = drawTcgBattleCards(side.deck, Math.min(4, side.deck.length))
    for (const card of drawn) {
      const index = side.deck.findIndex((deckCard) => deckCard.id === card.id)
      if (index >= 0) side.deck.splice(index, 1)
    }
    side.hand.push(...drawn)
    return drawn.length
  }
  const opponentDrawn = drawAfterShuffle(state.opponent)
  const playerDrawn = drawAfterShuffle(state.player)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Giratina's Let Loose. Opponent drew ${opponentDrawn} cards; you drew ${playerDrawn} cards.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
  return true
}

export function tryOpponentDrapionPoisonClaws(state: TcgBattleState): boolean {
  const side = state.opponent
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.statusConditions?.includes('poisoned'))
  if (!target) return false
  for (const source of side.front.filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'drapionlvx' && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const index = source.abilities?.findIndex((ability) => getTcgBattleCoinFlipStatusPower(ability.text) === 'poisoned' && ability.text.toLowerCase().includes('put 3 damage counters instead of 1 on that pokemon between turns')) ?? -1
    const ability = source.abilities?.[index]
    const key = ability && `${index}:${ability.name}`
    if (!ability || !key || source.abilityUses?.[key] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true) : []
    if (events.length) target.temporaryEffects = { ...target.temporaryEffects, poisonCheckupBonus: 20 }
    source.abilityUses = { ...source.abilityUses, [key]: state.turnNumber }
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; it flipped ${result}${events.length ? ` and Poisoned ${target.name} (30 damage between turns)` : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: events.length ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'poisoned' }
    return true
  }
  return false
}

export function tryOpponentPoliwagFirstTurn(state: TcgBattleState): boolean {
  if (state.turnNumber !== 1 || state.playerGoesSecond === true) return false
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back]) {
    if (source.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === "you can use this ability only if you go second. once during your first turn (before your attack), you may leave your opponent's active pokemon confused.") ?? -1
    if (source.name.toLowerCase() !== 'poliwag' || abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['confused'] }], true)
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    state.log.unshift(`Opponent used Poliwag's ${ability.name} to make ${target.name} Confused.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'confused' }
    return true
  }
  return false
}

export function tryOpponentSableyeExcavation(state: TcgBattleState): boolean {
  if (!state.opponent.deck.length) return false
  for (const source of [...state.opponent.front, ...state.opponent.back]) {
      if (source.currentHp <= 0 || !['sableye', 'morpeko'].includes(normalizeTcgBattleAbilityCardName(source.name)) || normalizeTcgBattleAbilityCardName(source.name) === 'sableye' && source.statusConditions?.length || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    for (const [abilityIndex, ability] of (source.abilities ?? []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const sableyeExcavation = normalizeTcgBattleAbilityCardName(source.name) === 'sableye' && text === 'once during your turn (before your attack), you may look at the top card of your deck. you may discard that card.'
      const morpekoTopDiscard = normalizeTcgBattleAbilityCardName(source.name) === 'morpeko' && text === 'once during your turn, you may look at the top card of your deck. you may discard that card.'
      if ((!sableyeExcavation && !morpekoTopDiscard) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const discarded = state.opponent.deck.shift()
      if (!discarded) return false
      state.opponent.discard.push(createTcgBattleCardState(discarded, state.opponent.discard.length))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${discarded.name} from the top of its deck.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
      return true
    }
  }
  return false
}

export function tryOpponentKarrablastShellOn(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back]) {
    if (source.currentHp <= 0 || normalizeTcgBattleAbilityCardName(source.name) !== 'karrablast' || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    for (const [abilityIndex, ability] of (source.abilities ?? []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (text !== 'once during your turn (before your attack), you may discard a shelmet from your hand. if you do, search your deck for a card that evolves from this pokemon and put it onto this pokemon to evolve it. then, shuffle your deck.' || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const shelmet = side.hand.find((card) => normalizeTcgBattleAbilityCardName(card.name) === 'shelmet')
      if (!shelmet) continue
      const deckIndex = side.deck.findIndex((summary) => {
        const candidate = createTcgBattleCardState(summary, side.hand.length)
        side.hand.push(candidate)
        const legal = getTcgBattleEvolutionOptions(side, state.turnNumber, 'opponent', state.player, state.playerGoesSecond)
          .some((option) => option.targetId === source.instanceId && option.card.id === candidate.id)
        side.hand.pop()
        return legal
      })
      if (deckIndex < 0) continue
      if (!resolveKarrablastShellOn(state, 'opponent', source.instanceId, abilityIndex, deckIndex, shelmet.instanceId)) return true
    }
  }
  return false
}

export const opponentTurnSteps = new WeakMap<TcgBattleState, number>()

export const MAX_OPPONENT_TURN_STEPS = 48

export function tryOpponentZacianPsychicEnergy(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'psychic' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0)) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn, you may search your deck for a psychic energy card and attach it to 1 of your pokemon. then, shuffle your deck. if you use this ability, your turn ends.') ?? -1
    if (abilityIndex < 0) continue
    return !applyTcgBattleZacianPsychicEnergy(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentLatiasPsychicAttach(state: TcgBattleState): boolean {
  if (state.opponent.selectedEnergy?.toLowerCase() !== 'psychic' || state.opponent.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && card.name.toLowerCase() === 'latias' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.toLowerCase() === 'once during your turn, you may attach a psychic energy card from your hand to 1 of your latios.') ?? -1
    if (abilityIndex >= 0 && source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] !== state.turnNumber && state.opponent.hand.some((card) => card.name.toLowerCase().includes('psychic energy') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) && [...state.opponent.front, ...state.opponent.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().startsWith('latios'))) return !applyLatiasPsychicAttach(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentMagnezoneMetalAcceleration(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.selectedEnergy?.toLowerCase() !== 'metal' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.name.toLowerCase() === 'magnezone' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.toLowerCase().startsWith('once during your turn, you may look at the top 6 cards of your deck and attach any number of metal energy cards')) ?? -1
    if (abilityIndex >= 0 && source.abilityUses?.[`${abilityIndex}:${source.abilities?.[abilityIndex]?.name}`] !== state.turnNumber && side.deck.slice(0, 6).some((card) => card.name.toLowerCase().includes('metal energy') || card.types.some((type) => type.toLowerCase() === 'metal') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'energy'))) return !applyMagnezoneMetalAcceleration(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}

export function tryOpponentZamazentaShieldStar(state: TcgBattleState): boolean {
  if (state.opponent.usedVstarPower) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'zamazenta vstar' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => ability.text.toLowerCase().includes("during your opponent's next turn, all of your pokémon take 100 less damage")) ?? -1
    if (abilityIndex >= 0) return !applyZamazentaShieldStar(state, 'opponent', source.instanceId, abilityIndex)
  }
  return false
}
