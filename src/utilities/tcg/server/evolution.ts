import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  applyTcgBattleEvolution,
  getTcgBattleEvolutionOptions,
  getTcgBattleEvolutionEnergyEffect,
  getTcgBattleEvolutionCoinHealingEffect,
  applyTcgBattleStatusConditions,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  isTcgBattleHealingPrevented,
  isTcgBattleAbilitySuppressedByShadyTail,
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
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  promoteOpponentIfNeeded,
  requirePlayerPromotionIfNeeded,
  finishByStallIfNeeded,
} from './turn-effects'

export function afterPlayerFreeEvolution(state: TcgBattleState) {
  compactTcgBattleBoard(state.player)
  compactTcgBattleBoard(state.opponent)
  promoteOpponentIfNeeded(state)
  requirePlayerPromotionIfNeeded(state)
  const winner = getTcgBattleWinner(state)
  if (winner) {
    state.phase = 'finished'
    state.winner = winner
    state.outcomeReason = 'knockout'
    return
  }
  if (state.pendingPromotion) {
    state.resumeSideAfterPromotion = 'player'
    state.resumeTurnAfterPromotion = true
    state.activeSide = 'player'
    return
  }
  finishByStallIfNeeded(state)
}

export function applyTcgBattleAzumarillFroth(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState) {
  const abilityIndex = source.abilities?.findIndex((ability) => ability.name === 'Froth' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn, when you play azumarill from your hand to evolve 1 of your active pokemon, you may use this power. each defending pokemon is now paralyzed.") ?? -1
  const ability = source.abilities?.[abilityIndex]
  const usageKey = `${abilityIndex}:${ability?.name || ''}`
  if (abilityIndex < 0 || !ability || source.abilityUses?.[usageKey] === state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return false
  const opposingSide: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const targets = state[opposingSide].front.filter((card) => card.currentHp > 0)
  if (!targets.length) return false
  const events = targets.flatMap((target) => applyTcgBattleStatusConditions(state, sideKey, source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true))
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  state.log.unshift(`${source.name}'s ${ability.name} Paralyzed ${targets.map((target) => target.name).join(', ')}.`)
  return true
}

export function applyTcgBattleDarkestImpulse(state: TcgBattleState, evolvedSideKey: TcgBattleSide, evolvedTarget: TcgBattleCardState) {
  const sourceSideKey: TcgBattleSide = evolvedSideKey === 'player' ? 'opponent' : 'player'
  const sourceSide = state[sourceSideKey]
  const teamRocketAmpharosText = "whenever your opponent plays a pokemon from their hand to evolve 1 of their pokemon, put 4 damage counters on that pokemon. the effect of darkest impulse doesn't stack."
  for (const source of [...sourceSide.front, ...sourceSide.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'teamrocketsampharos' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const ability = (source.abilities || []).find((entry) => normalizeTcgBattleAbilityText(entry.text).replace(/\s+/g, ' ').trim() === teamRocketAmpharosText)
    if (!ability) continue
    const damage = Math.min(40, evolvedTarget.currentHp)
    evolvedTarget.currentHp = Math.max(0, evolvedTarget.currentHp - 40)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: evolvedTarget.instanceId, targetSide: evolvedSideKey, damage, reason: 'ability' })
    state.log.unshift(`${source.name}'s ${ability.name} put 4 damage counters on ${evolvedTarget.name} after it evolved${damage < 40 ? ', Knocking it Out' : ''}.`)
    return true
  }
  const usageKey = 'shared:darkest impulse'
  if (sourceSide.abilityUses?.[usageKey] === state.turnNumber) return false
  const expectedText = "as long as dark ampharos is in play, whenever your opponent plays an evolution card from his or her hand to evolve 1 of his or her pokemon, put 2 damage counters on that pokemon. you can't use more than 1 darkest impulse poke-body each turn."
  for (const source of [...sourceSide.front, ...sourceSide.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'dark ampharos' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const ability = (source.abilities || []).find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === expectedText)
    if (!ability) continue
    const damage = Math.min(20, evolvedTarget.currentHp)
    evolvedTarget.currentHp = Math.max(0, evolvedTarget.currentHp - 20)
    sourceSide.abilityUses = { ...sourceSide.abilityUses, [usageKey]: state.turnNumber }
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: evolvedTarget.instanceId, targetSide: evolvedSideKey, damage: 20, reason: 'ability' })
    state.log.unshift(`${source.name}'s ${ability.name} put 2 damage counters on ${evolvedTarget.name} after it evolved${damage < 20 ? ', Knocking it Out' : ''}.`)
    return true
  }
  return false
}

export function resolveKogaKakunaEmerge(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  sourceId: string,
  abilityIndex: number,
): string | null {
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().replace(/\{m\}/g, 'metal').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const sourceName = source?.name.toLowerCase() || ''
  const selfEvolutionText = `once during your turn (before your attack), if ${sourceName} is your active pokemon, you may flip a coin. if heads, search your deck for a card that evolves from ${sourceName} and put it onto ${sourceName}. (this counts as evolving ${sourceName}.) shuffle your deck afterward. this power can't be used if ${sourceName} is affected by a special condition.`
  const unbrokenBondsEvolutionText = 'once during your turn (before your attack), you may flip a coin. if heads, search your deck for a card that evolves from this pokemon and put it onto this pokemon to evolve it. then, shuffle your deck.'
  const kogaText = "once during your turn (before your attack), you may flip a coin. if heads, search your deck for an evolution card named koga's beedrill and put it on koga's kakuna. (this counts as evolving koga's kakuna.) shuffle your deck afterward. this power can't be used if koga's kakuna is asleep, confused, or paralyzed."
  const isSelfEvolution = ['caterpie', 'metapod', 'cascoon'].includes(sourceName) && text === selfEvolutionText
  const isUnbrokenBondsEvolution = ['caterpie', 'metapod'].includes(sourceName) && text === unbrokenBondsEvolutionText
  const isKogaEmerge = sourceName === "koga's kakuna" && text === kogaText
  if (!source || !ability || (!isSelfEvolution && !isUnbrokenBondsEvolution && !isKogaEmerge)) return 'That Ability is unavailable.'
  if ((isSelfEvolution || isKogaEmerge) && !side.front.some((pokemon) => pokemon.instanceId === sourceId)) return 'This Power requires the Pokémon to be Active.'
  if ((isSelfEvolution || isKogaEmerge) && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return `${source.name} cannot use this Power while affected by a Special Condition.`
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return `${source.name} already used this Power this turn.`
  const deckIndex = side.deck.findIndex((card) => isKogaEmerge ? card.name.toLowerCase() === "koga's beedrill" : card.evolvesFrom?.toLowerCase() === sourceName)
  if (deckIndex < 0) return `There is no Evolution for ${source.name} in the deck.`
  const candidate = createTcgBattleCardState(side.deck[deckIndex], side.hand.length)
  side.hand.push(candidate)
  const legalEvolution = getTcgBattleEvolutionOptions(side, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond)
    .some((option) => option.targetId === sourceId && option.card.id === candidate.id)
  side.hand.pop()
  if (!legalEvolution) return `${source.name} cannot evolve right now.`

  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  if (result === 'tails') {
    state.log.unshift(`${source.name}'s ${ability.name} flipped tails; it did not evolve.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'evolution' }
    return null
  }

  const [evolutionCard] = side.deck.splice(deckIndex, 1)
  side.hand.push(createTcgBattleCardState(evolutionCard, side.hand.length))
  const evolved = applyTcgBattleEvolution(side, sourceId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
  if (!evolved) return `${sourceName} could not evolve.`
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${sourceName}'s ${ability.name} flipped heads and evolved into ${evolved.evolution.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'evolve', frontId: evolved.target.instanceId, evolutionCardId: evolved.evolution.id }
  return null
}

export function resolveClefableMoonGuidanceFlip(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  if (state.lastAction?.abilityEffect === 'moonGuidancePending') return 'Finish choosing the Evolution for Moon Guidance first.'
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expectedText = 'once during your turn (before your attack), you may flip a coin. if heads, search your deck for a card that evolves from 1 of your pokemon and put it onto that pokemon. (this counts as evolving that pokemon.) shuffle your deck afterward.'
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'clefable' || text !== expectedText) return 'Moon Guidance is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Moon Guidance has already been used this turn.'
  const hasLegalEvolution = side.deck.some((summary) => {
    const candidate = createTcgBattleCardState(summary, side.hand.length)
    side.hand.push(candidate)
    const legal = getTcgBattleEvolutionOptions(side, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond).length > 0
    side.hand.pop()
    return legal
  })
  if (!hasLegalEvolution) return 'There is no legal Evolution card in your deck for your Pokémon in play.'

  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  if (result === 'tails') {
    state.log.unshift(`${source.name}'s ${ability.name} flipped tails; no Pokémon evolved.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'evolution' }
  } else {
    state.log.unshift(`${source.name}'s ${ability.name} flipped heads; choose an Evolution card from the deck and a Pokémon to evolve.`)
    state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'moonGuidancePending' }
  }
  return null
}

export function resolveInkayUpsideDownEvolution(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, deckIndex: number): string | null {
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expectedText = 'once during your turn (before your attack), if this pokemon is confused, you may search your deck for a card that evolves from this pokemon and put it onto this pokemon. (this counts as evolving this pokemon.) shuffle your deck afterward.'
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'inkay' || text !== expectedText) return 'Upside-Down Evolution is unavailable.'
  if (!source.statusConditions?.includes('confused')) return 'Inkay must be Confused to use Upside-Down Evolution.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Upside-Down Evolution has already been used this turn.'
  const summary = side.deck[deckIndex]
  if (!summary) return 'Choose an Evolution card from the deck.'
  const candidate = createTcgBattleCardState(summary, side.hand.length)
  side.hand.push(candidate)
  const legal = getTcgBattleEvolutionOptions(side, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond)
    .some((option) => option.targetId === sourceId && option.card.id === candidate.id)
  side.hand.pop()
  if (!legal) return 'That card cannot evolve Inkay right now.'

  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  const [evolutionCard] = side.deck.splice(deckIndex, 1)
  side.hand.push(createTcgBattleCardState(evolutionCard, side.hand.length))
  const evolved = applyTcgBattleEvolution(side, sourceId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
  if (!evolved) return 'Inkay could not evolve with the selected card.'
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${source.name}'s ${ability.name} evolved into ${evolved.evolution.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'evolve', frontId: sourceId, evolutionCardId: evolutionCard.id }
  return null
}

export function resolveKarrablastShellOn(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, deckIndex: number, shelmetId: string): string | null {
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expectedText = 'once during your turn (before your attack), you may discard a shelmet from your hand. if you do, search your deck for a card that evolves from this pokemon and put it onto this pokemon to evolve it. then, shuffle your deck.'
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'karrablast' || text !== expectedText) return 'Shell On is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Shell On has already been used this turn.'
  const shelmetIndex = side.hand.findIndex((card) => card.instanceId === shelmetId && normalizeTcgBattleAbilityCardName(card.name) === 'shelmet')
  if (shelmetIndex < 0) return 'Choose a Shelmet from your hand to discard.'
  const summary = side.deck[deckIndex]
  if (!summary) return 'Choose an Evolution card from the deck.'
  const candidate = createTcgBattleCardState(summary, side.hand.length)
  side.hand.push(candidate)
  const legal = getTcgBattleEvolutionOptions(side, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond)
    .some((option) => option.targetId === sourceId && option.card.id === candidate.id)
  side.hand.pop()
  if (!legal) return 'That card cannot evolve Karrablast right now.'

  const [shelmet] = side.hand.splice(shelmetIndex, 1)
  side.discard.push(shelmet)
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  const [evolutionCard] = side.deck.splice(deckIndex, 1)
  side.hand.push(createTcgBattleCardState(evolutionCard, side.hand.length))
  const evolved = applyTcgBattleEvolution(side, sourceId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
  if (!evolved) return 'Karrablast could not evolve with the selected card.'
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${source.name}'s ${ability.name} discarded Shelmet and evolved into ${evolved.evolution.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'evolve', frontId: sourceId, evolutionCardId: evolutionCard.id }
  return null
}

export function resolveAegislashStanceChange(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, replacementInstanceId: string): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expectedText = 'once during your turn (before your attack), you may switch this pokemon with an aegislash in your hand. (any cards attached to this pokemon, damage counters, special conditions, turns in play, and any other effects remain on the new pokemon.)'
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'aegislash' || text !== expectedText) return 'Stance Change is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  const usageKey = `${abilityIndex}:${ability.name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Stance Change has already been used this turn.'
  const handIndex = side.hand.findIndex((card) => card.instanceId === replacementInstanceId && normalizeTcgBattleAbilityCardName(card.name) === 'aegislash')
  if (handIndex < 0) return 'Choose an Aegislash from your hand.'
  const replacement = side.hand[handIndex]
  const sourceSummary = toTcgBattleCardSummary(source)
  const damageCounters = Math.max(0, source.hp - source.currentHp)
  const preserved = {
    instanceId: source.instanceId,
    currentHp: replacement.hp - damageCounters,
    statusConditions: source.statusConditions ? [...source.statusConditions] : undefined,
    incomingAttackModifier: source.incomingAttackModifier ? { ...source.incomingAttackModifier } : undefined,
    temporaryEffects: source.temporaryEffects ? { ...source.temporaryEffects } : undefined,
    markers: source.markers ? [...source.markers] : undefined,
    evolutionStack: source.evolutionStack ? source.evolutionStack.map((card) => ({ ...card })) : undefined,
    playedToBenchTurn: source.playedToBenchTurn,
    playedToFrontTurn: source.playedToFrontTurn,
    abilityUses: { ...source.abilityUses, [usageKey]: state.turnNumber },
  }
  side.hand.splice(handIndex, 1)
  const outgoingCard = createTcgBattleCardState(sourceSummary, side.hand.length)
  delete outgoingCard.abilityUses
  side.hand.push(outgoingCard)
  Object.assign(source, replacement, preserved)
  state.log.unshift(`${source.name}'s ${ability.name} changed its stance to the Aegislash from hand; damage, Special Conditions, and field effects remained.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, cardId: replacement.id, abilityName: ability.name, abilityEffect: 'pokemonSwap' }
  return null
}

export function resolveClefableMoonGuidanceEvolution(state: TcgBattleState, sideKey: TcgBattleSide, targetId: string, deckIndex: number): string | null {
  const pending = state.lastAction
  if (pending?.abilityEffect !== 'moonGuidancePending' || pending.side !== sideKey || !pending.frontId) return 'There is no Moon Guidance choice to resolve.'
  const side = state[sideKey]
  const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
  const source = [...side.front, ...side.back].find((card) => card.instanceId === pending.frontId && card.currentHp > 0)
  const abilityIndex = source?.abilities?.findIndex((ability) => ability.name === pending.abilityName) ?? -1
  const ability = source?.abilities?.[abilityIndex]
  const summary = side.deck[deckIndex]
  if (!source || !ability || abilityIndex < 0 || !summary) return 'Choose an Evolution card from the deck.'
  const candidate = createTcgBattleCardState(summary, side.hand.length)
  side.hand.push(candidate)
  const legalEvolution = getTcgBattleEvolutionOptions(side, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond)
    .some((option) => option.targetId === targetId && option.card.id === candidate.id)
  side.hand.pop()
  if (!legalEvolution) return 'That Pokémon cannot evolve with the selected card right now.'

  const [evolutionCard] = side.deck.splice(deckIndex, 1)
  side.hand.push(createTcgBattleCardState(evolutionCard, side.hand.length))
  const evolved = applyTcgBattleEvolution(side, targetId, evolutionCard.id, state.turnNumber, sideKey, opposingSide, state.playerGoesSecond, state)
  if (!evolved) return 'The selected Pokémon could not evolve.'
  shuffleTcgBattleDeck(side)
  state.log.unshift(`${source.name}'s ${ability.name} evolved ${evolved.previousName} into ${evolved.evolution.name}.`)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'evolve', frontId: targetId, evolutionCardId: evolutionCard.id }
  return null
}

export function applyTcgBattleMeganiumHerbalScent(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const abilityIndex = evolvedCard.abilities?.findIndex((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return text === 'when you play meganium from your hand, you may flip a coin. if heads, remove all damage counters from all grass pokemon in play.'
  }) ?? -1
  if (abilityIndex < 0) return false
  if (isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return true
  const ability = evolvedCard.abilities![abilityIndex]
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  const healingPrevented = isTcgBattleHealingPrevented(state)
  if (result === 'heads' && !healingPrevented) {
    for (const owner of [state.player, state.opponent]) {
      for (const pokemon of [...owner.front, ...owner.back]) {
        if (pokemon.currentHp > 0 && pokemon.types.some((type) => type.toLowerCase() === 'grass')) pokemon.currentHp = pokemon.hp
      }
    }
  }
  state.log.unshift(result === 'heads'
    ? healingPrevented ? `${evolvedCard.name}'s ${ability.name} flipped heads, but healing was prevented.` : `${evolvedCard.name}'s ${ability.name} flipped heads and healed all Grass Pokémon in play.`
    : `${evolvedCard.name}'s ${ability.name} flipped tails; no Pokémon were healed.`)
  return true
}

export function applyTcgBattleFeraligatrBerserk(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const ability = evolvedCard.abilities?.find((entry) => {
    const text = entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return text === "when you play feraligatr from your hand, flip a coin. if heads, discard the top 5 cards from your opponent's deck. if tails, discard the top 5 cards from your deck."
  })
  if (!ability) return false
  if (isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return true
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  const discardSideKey = result === 'heads' ? sideKey === 'player' ? 'opponent' : 'player' : sideKey
  const discardSide = state[discardSideKey]
  const discarded = discardSide.deck.splice(0, 5)
  discardSide.discard.push(...discarded.map((card, index) => createTcgBattleCardState(card, discardSide.discard.length + index)))
  const deckOwner = discardSideKey === sideKey ? "its owner's" : "the opponent's"
  state.log.unshift(`${evolvedCard.name}'s ${ability.name} flipped ${result} and discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from ${deckOwner} deck.`)
  return true
}

export function applyTcgBattleEvolutionEnergyEffect(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionEnergyEffect(evolvedCard)
  if (!effect) return false
  const ability = evolvedCard.abilities?.find((entry) => {
    const text = entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return text.includes('search your deck for up to') && (text.includes('energy cards and attach them to typhlosion') || text.includes('attach them to your pokemon in any way you like') || text.includes("attach them to your marnie's pokemon in any way you like") || text.includes("attach them to marnie's pokemon in any way you like")) || text.includes('look at the top') && text.includes('energy cards') && text.includes('shuffle the other cards back into your deck') || text.includes('discard an energy attached to your opponent\'s active pokemon') || text.includes('discard an energy from your opponent\'s active pokemon') || text.includes('attach a water energy card from your discard pile to 1 of your pokemon') || text.includes('attach a grass energy card from your discard pile to 1 of your pokemon') || text.includes('basic {m} energy cards from your discard pile') || text.includes('for each prize card your opponent has taken') && text.includes('darkness energy from your discard pile')
  })
  if (!ability || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return true

  const side = state[sideKey]
  if (effect.discardPile) {
    const cap = TCG_BATTLE_FORMATS[state.format].energyCap
    if (side.energy >= cap) return true
    const energyName = ({ g: 'Grass', r: 'Fire', w: 'Water', l: 'Lightning', p: 'Psychic', m: 'Fighting', d: 'Darkness', y: 'Metal', c: 'Colorless', f: 'Fairy' } as Record<string, string>)[effect.energyType]
    if (side.energy > 0 && side.selectedEnergy?.toLowerCase() !== energyName.toLowerCase()) return true
    const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
    const requestedEnergy = effect.opponentPrizeScaling ? opposingSide.knockoutCount || 0 : effect.count
    const gained = Math.min(requestedEnergy, cap - side.energy)
    side.energy += gained
    side.selectedEnergy = energyName as NonNullable<typeof side.selectedEnergy>
    state.log.unshift(`${evolvedCard.name}'s ${ability.name} added ${gained} ${energyName} Energy to the shared pool.`)
    return true
  }
  if (effect.discardOpponentActive) {
    const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
    const opposingActive = opposingSide.front.find((card) => card.currentHp > 0)
    if (!opposingActive) return true
    if (effect.coinFlipDiscard) {
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      if (result === 'heads' && opposingSide.energy > 0) {
        opposingSide.energy -= 1
        state.log.unshift(`${evolvedCard.name}'s ${ability.name} flipped heads and discarded 1 shared Energy from the opponent's pool, representing Energy attached to ${opposingActive.name}.`)
      } else if (result === 'heads') state.log.unshift(`${evolvedCard.name}'s ${ability.name} flipped heads, but the opponent had no shared Energy to discard.`)
      else state.log.unshift(`${evolvedCard.name}'s ${ability.name} flipped tails; no Energy was discarded.`)
      return true
    }
    if (opposingSide.energy > 0) {
      opposingSide.energy -= 1
      state.log.unshift(`${evolvedCard.name}'s ${ability.name} discarded 1 shared Energy from the opponent's pool, representing an Energy attached to ${opposingActive.name}.`)
    } else state.log.unshift(`${evolvedCard.name}'s ${ability.name} had no opposing shared Energy to discard.`)
    return true
  }
  const energyName = effect.energyType === 'any'
    ? side.selectedEnergy?.toLowerCase() || ''
    : ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' } as Record<string, string>)[effect.energyType]
  if (effect.searchDeck || effect.topDeckCount || effect.discardPile) {
    if (side.energy > 0 && side.selectedEnergy?.toLowerCase() !== energyName) return true
  } else if (side.selectedEnergy?.toLowerCase() !== energyName) return true

  let result: 'heads' | 'tails' | undefined
  if (effect.coinFlip) {
    result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  }
  if (!result || result === 'heads') {
    const cap = TCG_BATTLE_FORMATS[state.format].energyCap
    if (effect.searchDeck || effect.topDeckCount || effect.discardPile) {
      const gained = Math.min(effect.count, cap - side.energy)
      side.energy += gained
      side.selectedEnergy = energyName as NonNullable<typeof side.selectedEnergy>
      state.log.unshift(`${evolvedCard.name}'s ${ability.name} added ${gained} ${energyName || 'Basic'} Energy to the shared pool.`)
      return true
    }
    const gained = Math.min(effect.count, cap - side.energy)
    side.energy += gained
    shuffleTcgBattleDeck(side)
    state.log.unshift(result
      ? `${evolvedCard.name}'s ${ability.name} flipped heads and added ${gained} Fire Energy to the shared pool.`
      : `${evolvedCard.name}'s ${ability.name} added ${gained} ${energyName} Energy to the shared pool.`)
  } else if (result === 'tails') {
    state.log.unshift(`${evolvedCard.name}'s ${ability.name} flipped tails; no Energy was added.`)
  } else {
    state.log.unshift(`${evolvedCard.name}'s ${ability.name} found no ${energyName} Energy to add.`)
  }
  return true
}

export function canApplyTcgBattleEvolutionEnergyEffect(state: TcgBattleState, sideKey: TcgBattleSide, effect: NonNullable<ReturnType<typeof getTcgBattleEvolutionEnergyEffect>>): boolean {
  const side = state[sideKey]
  if (effect.discardOpponentActive) return effect.coinFlipDiscard || state[sideKey === 'player' ? 'opponent' : 'player'].energy > 0
  const requestedEnergy = effect.opponentPrizeScaling ? state[sideKey === 'player' ? 'opponent' : 'player'].knockoutCount || 0 : effect.count
  const energyName = effect.energyType === 'any'
    ? side.selectedEnergy ? side.selectedEnergy.charAt(0).toUpperCase() + side.selectedEnergy.slice(1) : ''
    : ({ g: 'Grass', r: 'Fire', w: 'Water', l: 'Lightning', p: 'Psychic', m: 'Fighting', d: 'Darkness', y: 'Metal', c: 'Colorless', f: 'Fairy' } as Record<string, string>)[effect.energyType]
  if (effect.discardPile || effect.searchDeck || effect.topDeckCount) return requestedEnergy > 0 && Boolean(energyName) && side.energy < TCG_BATTLE_FORMATS[state.format].energyCap && (side.energy === 0 || !side.selectedEnergy || side.selectedEnergy.toLowerCase() === energyName.toLowerCase())
  return side.selectedEnergy?.toLowerCase() === energyName.toLowerCase()
}

export function applyTcgBattleBlisseySoftboiled(state: TcgBattleState, sideKey: TcgBattleSide, evolvedCard: TcgBattleCardState): boolean {
  const effect = getTcgBattleEvolutionCoinHealingEffect(evolvedCard)
  if (!effect) return false
  const ability = evolvedCard.abilities?.find((entry) => entry.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim().startsWith('when you play blissey from your hand, you may flip a coin.'))
  if (!ability || evolvedCard.currentHp >= evolvedCard.hp || isTcgBattleAbilitySuppressedByShadyTail(evolvedCard, [state.player, state.opponent])) return true

  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: evolvedCard.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  const requestedHealing = (result === 'heads' ? effect.headsCounters : effect.tailsCounters) * 10
  const actualHealing = isTcgBattleHealingPrevented(state) ? 0 : Math.min(evolvedCard.hp - evolvedCard.currentHp, requestedHealing)
  evolvedCard.currentHp += actualHealing
  state.log.unshift(isTcgBattleHealingPrevented(state)
    ? `${evolvedCard.name}'s ${ability.name} flipped ${result}, but healing was prevented.`
    : `${evolvedCard.name}'s ${ability.name} flipped ${result} and healed ${actualHealing} damage.`)
  return true
}

export function applyTcgBattleAmoongussSporprise(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState) {
  const ability = source.abilities?.find(({ text }) => normalizeTcgBattleAbilityText(text).replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand to evolve 1 of your pokemon, you may use this ability. if you do, your opponent's active pokemon is now confused and poisoned.")
  if (!ability || source.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return
  const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const target = state[opposingSideKey].front.find((card) => card.currentHp > 0)
  if (!target) return
  const statusEvents = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['confused', 'poisoned'] }], true)
  state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
  if (statusEvents.length) state.log.unshift(`${source.name}'s Sporprise Confused and Poisoned ${target.name}.`)
}

export function applyTcgBattleAmoongussSporeTrigger(state: TcgBattleState, sideKey: TcgBattleSide, playedPokemon: TcgBattleCardState) {
  if (!(playedPokemon.attacks || []).some((attack) => normalizeTcgBattleAbilityCardName(attack.name) === 'spore')) return
  const providers = [...state[sideKey].front, ...state[sideKey].back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'amoonguss' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const provider = providers.find((card) => card.abilities?.some(({ text }) => normalizeTcgBattleAbilityText(text).replace(/\s+/g, ' ').trim() === "whenever you play a pokemon that has the spore attack from your hand during your turn, you may leave your opponent's active pokemon asleep and poisoned."))
  const ability = provider?.abilities?.find(({ text }) => normalizeTcgBattleAbilityText(text).replace(/\s+/g, ' ').trim() === "whenever you play a pokemon that has the spore attack from your hand during your turn, you may leave your opponent's active pokemon asleep and poisoned.")
  const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const target = state[opposingSideKey].front.find((card) => card.currentHp > 0)
  if (!provider || !ability || !target) return
  const statusEvents = applyTcgBattleStatusConditions(state, sideKey, provider.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep', 'poisoned'] }], true)
  state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
  if (statusEvents.length) state.log.unshift(`${provider.name}'s ${ability.name} made ${target.name} Asleep and Poisoned after ${playedPokemon.name} was played.`)
}

export function applyTcgBattleServineSerpentineStrangle(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState) {
  const ability = source.abilities?.find(({ text }) => normalizeTcgBattleAbilityText(text).replace(/\s+/g, ' ').trim() === "when you play this pokemon from your hand to evolve 1 of your pokemon, you may flip a coin. if heads, your opponent's active pokemon is now paralyzed.")
  if (!ability || source.currentHp <= 0 || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return
  const opposingSideKey: TcgBattleSide = sideKey === 'player' ? 'opponent' : 'player'
  const target = state[opposingSideKey].front.find((card) => card.currentHp > 0)
  if (!target) return
  const result = flipTcgBattleCoinForSide(state, state.activeSide)
  recordCoinFlipEvent(state, { sourceId: source.instanceId, side: sideKey, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
  if (result === 'heads') {
    const statusEvents = applyTcgBattleStatusConditions(state, sideKey, source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true)
    state.lastStatusEvents = statusEvents.map((statusEvent) => ({ ...statusEvent, id: randomUUID() }))
    state.log.unshift(statusEvents.length ? `${source.name}'s Serpentine Strangle flipped heads and Paralyzed ${target.name}.` : `${source.name}'s Serpentine Strangle flipped heads, but ${target.name} was protected from Paralysis.`)
  } else state.log.unshift(`${source.name}'s Serpentine Strangle flipped tails. Nothing happened.`)
}
