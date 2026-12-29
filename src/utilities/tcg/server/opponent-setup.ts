import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  applyTcgWeaknessAndResistance,
  getTcgBattlePokemonSwapPower,
  getTcgBattleCoinFlipStatusPower,
  isTcgBattleVileplumeChoiceStatus,
  isTcgBattleDarkCrobatPoison,
  isTcgBattleDarkHoundoomFireBreath,
  isTcgBattleVenusaurMiracleAroma,
  isTcgBattleXatuPsychicShift,
  applyTcgBattleStatusConditions,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleAbilityText,
  TCG_BATTLE_FORMATS,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
  isTcgBattleKabutoReviveFriends,
  isTcgBattleOmanyteFossil,
  isTcgBattleBeldumMagneticCall,
  isTcgBattleIgglybuffGaze,
  isTcgBattleGardevoirImprison,
  isTcgBattleElekidPlayfulPunch,
  hasOnlyTcgBattlePokemonPower,
} from './card-events'
import { swapTcgBattleCards } from './energy-abilities'
import { isTcgBattleLugiaVstarBenchPower, isTcgBattleGentleFin, hasTcgBattleRuleBox } from './draw-abilities'
import {
  resolveTcgBattlePokemonSwapPower,
  isTcgBattleDiscardToHandPrevented,
  resolveTcgBattleBenchShuffleAbility,
} from './ability-effects'

export function tryOpponentPokemonSwapPower(state: TcgBattleState): boolean {
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0)) {
    if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) continue
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const power = getTcgBattlePokemonSwapPower(ability.text)
      if (!power) continue
      const usageKey = power.sharedUse === false ? `${abilityIndex}:${ability.name}` : `shared:${power.powerName}`
      if (power.sharedUse !== false && [...state.opponent.front, ...state.opponent.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber) || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const normalizeName = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
      if (!normalizeName(source.name).includes(normalizeName(power.pokemonName))) continue
      if (power.sourceName ? normalizeName(source.name) !== normalizeName(power.sourceName) : !normalizeName(source.name).includes(normalizeName(power.pokemonName))) continue
      if (power.activeOnly && !state.opponent.front.some((card) => card.instanceId === source.instanceId) || power.firstTurnOnly && state.turnNumber !== 1) continue
      const inheritedDamage = Math.max(0, source.hp - source.currentHp)
      const replacementZone = power.replacementZone || 'deck'
      const replacementPool = state.opponent[replacementZone]
      const replacement = replacementPool.find((card) => card.hp > inheritedDamage && (power.allowedNames ? power.allowedNames.some((name) => normalizeName(name) === normalizeName(card.name)) : normalizeName(card.name).includes(normalizeName(power.pokemonName))) && !power.excludedNames?.some((name) => normalizeName(name) === normalizeName(card.name)) && (!power.basicOnly || card.subtypes.some((subtype) => normalizeName(subtype) === 'basic')) && (!power.pokemonVOnly || card.subtypes.some((subtype) => ['v', 'pokemonv'].includes(normalizeName(subtype)))) && (!power.excludePokemonEx || !card.subtypes.some((subtype) => ['ex', 'pokemonex'].includes(normalizeName(subtype)))))
      if (!replacement) continue
      if (!resolveTcgBattlePokemonSwapPower(state, 'opponent', source.instanceId, abilityIndex, replacement.id)) return true
    }
  }
  return false
}

export function tryOpponentMetagrossMagneticReversal(state: TcgBattleState): boolean {
  const textExpected = "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if metagross is affected by a special condition."
  const activeTarget = state.player.front.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  const benchTarget = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  if (!activeTarget || !benchTarget) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    if (source.name.replace(/[^a-z0-9]/gi, '').toLowerCase() !== 'metagross') continue
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (text !== textExpected) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      if (result === 'heads' && !swapTcgBattleCards(state, 'player', activeTarget, benchTarget.instanceId, true)) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used Metagross's Magnetic Reversal and flipped ${result}${result === 'heads' ? `, switching ${benchTarget.name} with ${activeTarget.name}` : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, ...(result === 'heads' ? { targetId: benchTarget.instanceId } : {}), abilityName: ability.name, abilityEffect: 'switch' }
      return true
    }
  }
  return false
}

export function tryOpponentBenchSearchAbility(state: TcgBattleState): boolean {
  const energyTypeNames: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' }
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const match = text.match(/^once during your turn, you may search your deck for up to (\d+) basic \{([grwlpmdycf])\} pokemon and put them onto your bench\. then, shuffle your deck\.$/)
      if (!match) continue
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) continue
      const type = energyTypeNames[match[2]]
      const capacity = Math.min(Number(match[1]), getOpenTcgBattleBenchSlots(state.opponent))
      const indices = state.opponent.deck.map((card, index) => ({ card, index })).filter(({ card }) => card.subtypes.includes('Basic') && card.types.some((cardType) => cardType.toLowerCase() === type) && canTcgBattlePutPokemonOnBench(state.opponent, card)).slice(0, capacity).map(({ index }) => index)
      if (!indices.length) continue
      const selected = [...indices].sort((a, b) => b - a).map((index) => state.opponent.deck.splice(index, 1)[0]).reverse()
      state.opponent.back.push(...selected.map((card, index) => createTcgBattleCardState(card, state.opponent.back.length + index)))
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      shuffleTcgBattleDeck(state.opponent)
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to put ${selected.length} Pokémon on the Bench.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
      return true
    }
  }
  return false
}

export function tryOpponentKabutoReviveFriends(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((entry) => isTcgBattleKabutoReviveFriends(source.name, entry.text)) ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || source.abilityUses?.[usageKey] === state.turnNumber || getOpenTcgBattleBenchSlots(side) < 1) continue
    const deckIndex = side.deck.findIndex((card) => card.name.toLowerCase() === 'kabuto' && canTcgBattlePutPokemonOnBench(side, card))
    if (deckIndex < 0) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    if (result === 'heads') {
      const [searched] = side.deck.splice(deckIndex, 1)
      const played = createTcgBattleCardState(searched, side.back.length + side.hand.length + side.discard.length)
      played.subtypes = [...new Set([...played.subtypes, 'Basic'])]
      played.playedToBenchTurn = state.turnNumber
      side.back.push(played)
      shuffleTcgBattleDeck(side)
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped heads, and put Kabuto onto the Bench as a Basic Pokémon.`)
    } else {
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and flipped tails.`)
    }
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: result === 'heads' ? side.back.at(-1)?.instanceId : undefined, abilityName: ability.name, abilityEffect: 'benchSearch' }
    return true
  }
  return false
}

export function tryOpponentOmanyteFossil(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((entry) => isTcgBattleOmanyteFossil(source.name, entry.text)) ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || source.abilityUses?.[usageKey] === state.turnNumber || getOpenTcgBattleBenchSlots(side) < 1) continue
    const deckIndex = side.deck.findIndex((card) => normalizeTcgBattleAbilityCardName(card.evolvesFrom || '').replace(/[^a-z0-9]/g, '') === 'mysteriousfossil' && canTcgBattlePutPokemonOnBench(side, card))
    if (deckIndex < 0) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    let targetId: string | undefined
    if (result === 'heads') {
      const [searched] = side.deck.splice(deckIndex, 1)
      const played = createTcgBattleCardState(searched, side.back.length + side.hand.length + side.discard.length)
      played.subtypes = [...new Set([...played.subtypes, 'Basic'])]
      played.playedToBenchTurn = state.turnNumber
      side.back.push(played)
      targetId = played.instanceId
      shuffleTcgBattleDeck(side)
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped heads, and put ${played.name} onto the Bench as a Basic Pokémon.`)
    } else {
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and flipped tails.`)
    }
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId, abilityName: ability.name, abilityEffect: 'benchSearch' }
    return true
  }
  return false
}

export function tryOpponentBeldumMagneticCall(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((entry) => isTcgBattleBeldumMagneticCall(source.name, entry.text)) ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || source.statusConditions?.length || source.abilityUses?.[usageKey] === state.turnNumber || getOpenTcgBattleBenchSlots(side) < 1) continue
    const deckIndex = side.deck.findIndex((card) => card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'metal') && canTcgBattlePutPokemonOnBench(side, card))
    if (deckIndex < 0) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    let targetId: string | undefined
    if (result === 'heads') {
      const [searched] = side.deck.splice(deckIndex, 1)
      const played = createTcgBattleCardState(searched, side.back.length + side.hand.length + side.discard.length)
      played.playedToBenchTurn = state.turnNumber
      side.back.push(played)
      targetId = played.instanceId
      shuffleTcgBattleDeck(side)
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped heads, and put ${played.name} onto the Bench.`)
    } else state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and flipped tails.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId, abilityName: ability.name, abilityEffect: 'benchSearch' }
    return true
  }
  return false
}

export function tryOpponentIgglybuffGaze(state: TcgBattleState): boolean {
  const side = state.opponent
  const powerTargets = state.player.back.filter((card) => card.currentHp > 0 && hasOnlyTcgBattlePokemonPower(card))
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const abilityIndex = source.abilities?.findIndex((entry) => isTcgBattleIgglybuffGaze(source.name, entry.text) || isTcgBattleGardevoirImprison(source.name, entry.text)) ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const imprison = isTcgBattleGardevoirImprison(source.name, ability.text)
    if (imprison && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length)) continue
    const targets = imprison ? [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0 && card.abilities?.length && !card.temporaryEffects?.imprisonMarker) : powerTargets
    const target = imprison ? targets.sort((a, b) => (b.abilities?.length || 0) - (a.abilities?.length || 0))[0] : targets[0]
    if (!target) continue
    target.temporaryEffects = imprison ? { ...target.temporaryEffects, imprisonMarker: true } : { ...target.temporaryEffects, pokemonPowerSuppression: { remainingTurns: 1 } }
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(imprison ? `Opponent used ${source.name}'s ${ability.name} to put an Imprison marker on ${target.name}.` : `Opponent used ${source.name}'s ${ability.name} to stop ${target.name}'s Pokémon Power until the end of its turn.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'abilitySuppression' }
    return true
  }
  return false
}

export function tryOpponentIgglybuffDreamDance(state: TcgBattleState): boolean {
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityCardName(source.name) === 'igglybuff' && getTcgBattleCoinFlipStatusPower(ability.text) === 'asleep' && ability.text.toLowerCase().includes('if you use this ability, your turn ends')) ?? -1
    const ability = source.abilities?.[abilityIndex]
    if (!ability || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true) : []
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped ${result}${events.length ? `, and put ${target.name} to sleep` : ''}. The Ability ends the turn.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, ...(events.length ? { targetId: target.instanceId } : {}), abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
    return true
  }
  return false
}

export function tryOpponentElekidPlayfulPunch(state: TcgBattleState): boolean {
  const side = state.opponent
  const targetSide = state.player
  const target = targetSide.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && !isTcgBattleAbilitySuppressedByShadyTail(card, [side, targetSide]))) {
    const abilityIndex = source.abilities?.findIndex((entry) => isTcgBattleElekidPlayfulPunch(source.name, entry.text)) ?? -1
    const ability = source.abilities?.[abilityIndex]
    const usageKey = `${abilityIndex}:${ability?.name || ''}`
    if (!ability || source.abilityUses?.[usageKey] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    let damage = 0
    if (result === 'heads') {
      damage = applyTcgWeaknessAndResistance(source, target, 20, { targetIsActive: true, state, targetSide: 'player' })
      target.currentHp -= damage
      recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'player', damage, reason: 'ability' })
    }
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped ${result}${result === 'heads' ? `, and did ${damage} damage to ${target.name}` : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: result === 'heads' ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'directDamage' }
    return true
  }
  return false
}

export function tryOpponentDarkCrobatBlackBeam(state: TcgBattleState): boolean {
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of state.opponent.front.filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      if (!isTcgBattleDarkCrobatPoison(ability.text) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['poisoned'] }], true)
      if (!events.length) continue
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to Poison ${target.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'poisoned' }
      return true
    }
  }
  return false
}

export function tryOpponentDarkHoundoomFireBreath(state: TcgBattleState): boolean {
  const source = state.opponent.front.find((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]) && card.abilities?.some((ability) => isTcgBattleDarkHoundoomFireBreath(ability.text)))
  if (!source) return false
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    if (!isTcgBattleDarkHoundoomFireBreath(ability.text) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    if (result === 'heads') {
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['burned'] }], true)
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    }
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and flipped ${result}${result === 'heads' ? `, burning ${target.name}` : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: result === 'heads' ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
    return true
  }
  return false
}

export function tryOpponentBlazikenFireBreath(state: TcgBattleState): boolean {
  const text = "once during your turn (before your attack), you may choose 1 of the defending pokemon. that pokemon is now burned. this power can't be used if blaziken is affected by a special condition."
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      if (source.name.toLowerCase() !== 'blaziken' || ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() !== text || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['burned'] }], true)
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used Blaziken's ${ability.name} to Burn ${target.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
      return true
    }
  }
  return false
}

export function tryOpponentHisuianTyphlosionHex(state: TcgBattleState): boolean {
  const text = "you must discard a psychic energy card from your hand in order to use this ability. once during your turn, you may make your opponent's active pokemon burned and confused."
  const target = state.player.front.find((card) => card.currentHp > 0 && (!card.statusConditions?.includes('burned') || !card.statusConditions?.includes('confused')))
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const abilityText = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      if (source.name.toLowerCase() !== 'hisuian typhlosion' || abilityText !== text || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const energyIndex = state.opponent.hand.findIndex((card) => card.name.toLowerCase().includes('psychic energy'))
      if (energyIndex < 0) continue
      const [energy] = state.opponent.hand.splice(energyIndex, 1)
      state.opponent.discard.push(energy)
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['burned', 'confused'] }], true)
      if (!events.length) {
        state.opponent.hand.splice(energyIndex, 0, energy)
        state.opponent.discard = state.opponent.discard.filter((card) => card.instanceId !== energy.instanceId)
        continue
      }
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent discarded a Psychic Energy for Hisuian Typhlosion's ${ability.name}, Burning and Confusing ${target.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
      return true
    }
  }
  return false
}

export function tryOpponentDelphoxMysticalTorch(state: TcgBattleState): boolean {
  const text = "once during your turn (before your attack), you may leave your opponent's active pokemon burned."
  const typhlosionText = "once during your turn, you may make your opponent's active pokemon burned."
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.statusConditions?.includes('burned'))
  if (!target) return false
  for (const source of [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const abilityText = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\{m\}/g, 'metal').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (!(source.name.toLowerCase() === 'delphox' && abilityText === text || source.name.toLowerCase() === 'typhlosion' && abilityText === typhlosionText) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['burned'] }], true)
      if (!events.length) continue
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to Burn ${target.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
      return true
    }
  }
  return false
}

export function tryOpponentMareepFluffyPillow(state: TcgBattleState): boolean {
  const target = state.player.front.find((card) => card.currentHp > 0 && !card.statusConditions?.includes('asleep'))
  const source = state.opponent.front.find((card) => card.currentHp > 0 && card.name.toLowerCase() === 'mareep' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))
  if (!source || !target) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    if (text !== "once during your turn (before your attack), if this pokemon is your active pokemon, you may leave your opponent's active pokemon asleep.") continue
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
    if (!events.length) continue
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used Mareep's ${ability.name} to put ${target.name} to sleep.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
    return true
  }
  return false
}

export function tryOpponentVanilluxeBitterCold(state: TcgBattleState): boolean {
  const source = state.opponent.front.find((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'vanilluxe' && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!source || !target) return false
  for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
    if (getTcgBattleCoinFlipStatusPower(ability.text) !== 'paralyzed' || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
    const result = flipTcgBattleCoinForSide(state, state.activeSide)
    recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
    const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true) : []
    state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
    source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name}; ${result}${events.length ? ` Paralyzed ${target.name}` : ''}.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, ...(events.length ? { targetId: target.instanceId } : {}), abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'paralyzed' }
    return true
  }
  return false
}

export function tryOpponentVenusaurMiracleAroma(state: TcgBattleState): boolean {
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  for (const source of state.opponent.front.filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.opponent, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      if (!isTcgBattleVenusaurMiracleAroma(ability.text) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      const status: TcgBattleStatusCondition = target.statusConditions?.includes('asleep') ? target.statusConditions.includes('burned') ? 'poisoned' : 'burned' : 'asleep'
      if (result === 'heads') {
        const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: [status] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      }
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped ${result}${result === 'heads' ? `, and tried to make ${target.name} ${status}` : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: result === 'heads' ? target.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
      return true
    }
  }
  return false
}

export function tryOpponentVileplumeChoiceStatus(state: TcgBattleState): boolean {
  const target = state.player.front.find((card) => card.currentHp > 0)
  if (!target) return false
  const choices: TcgBattleStatusCondition[] = ['asleep', 'burned', 'confused', 'poisoned']
  const status = choices.find((candidate) => !target.statusConditions?.includes(candidate))
  if (!status) return false
  const sourceSide = state.opponent
  for (const source of [...sourceSide.front, ...sourceSide.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [sourceSide, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!isTcgBattleVileplumeChoiceStatus(ability.text) || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const result = flipTcgBattleCoinForSide(state, state.activeSide)
      recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
      const events = result === 'heads'
        ? applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, target.instanceId, [{ target: 'opponent', statuses: [status] }], true)
        : []
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, flipped ${result}${result === 'heads' ? `, and made ${target.name} ${status}` : ''}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, ...(events.length ? { targetId: target.instanceId } : {}), abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
      return true
    }
  }
  return false
}

export function tryOpponentXatuPsychicShift(state: TcgBattleState): boolean {
  const recipient = state.player.front.find((card) => card.currentHp > 0)
  if (!recipient) return false
  const sourceSide = state.opponent
  const statuses: TcgBattleStatusCondition[] = ['asleep', 'burned', 'confused', 'paralyzed', 'poisoned']
  for (const source of sourceSide.back.filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [sourceSide, state.player]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const usageKey = `${abilityIndex}:${ability.name}`
      if (!isTcgBattleXatuPsychicShift(ability.text) || source.name.toLowerCase() !== 'xatu' || source.abilityUses?.[usageKey] === state.turnNumber) continue
      const transferSource = sourceSide.front.find((card) => card.currentHp > 0 && statuses.some((status) => card.statusConditions?.includes(status)))
      const status = statuses.find((candidate) => transferSource?.statusConditions?.includes(candidate))
      if (!transferSource || !status) continue
      transferSource.statusConditions = (transferSource.statusConditions || []).filter((condition) => condition !== status)
      const events = applyTcgBattleStatusConditions(state, 'opponent', source.instanceId, recipient.instanceId, [{ target: 'opponent', statuses: [status] }], true)
      state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used Xatu's ${ability.name} to transfer ${status} from ${transferSource.name} to ${recipient.name}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: recipient.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: status }
      return true
    }
  }
  return false
}

export function tryOpponentBenchShuffleAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  const normalize = (value: string) => value.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = normalize(ability.text)
      const pidgeotPower = /^once during your turn \(before your attack\), if pidgeot is your active pokemon, you may shuffle 1 of your benched pokemon and all cards attached to it into your deck\. this power can't be used if pidgeot is affected by a special condition\.$/.test(text)
        && normalize(source.name) === 'pidgeot'
        && side.front.some((card) => card.instanceId === source.instanceId)
        && !source.statusConditions?.length
      const gengarDevolution = normalize(source.name) === 'gengar lv.x' && text === "once during your turn (before your attack), you may choose 1 of your opponent's pokemon lv.x. remove the level-up card from that pokemon and have your opponent shuffle that card into his or her deck. the power can't be used if gengar is affected by a special condition." && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const dusknoirPower = normalize(source.name) === 'dusknoir' && text === "once during your turn (before your attack), if your opponent has 4 or more benched pokemon, you may choose 1 of them and shuffle that pokemon and all cards attached to it into his or her deck. this power can't be used if dusknoir is affected by a special condition." && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber && state.player.back.filter((card) => card.currentHp > 0).length >= 4
      const crawdauntExReturn = normalize(source.name) === 'crawdaunt ex' && text === "once during your turn (before your attack), if your opponent has 4 or more benched pokemon, you may choose 1 of them and return that pokemon and all cards attached to it to his or her hand. this power can't be used if crawdaunt ex is affected by a special condition." && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber && state.player.back.filter((card) => card.currentHp > 0).length >= 4
      const aipomSnappyMove = normalize(source.name) === 'aipom' && text === "once during your turn (before your attack), if aipom is on your bench, you may draw a card. then, discard all cards attached to aipom and put aipom on the bottom of your deck. you can't use more than 1 snappy move poké-power each turn." && side.back.some((card) => card.instanceId === source.instanceId) && side.deck.length > 0 && ![...side.front, ...side.back].some((card) => card.abilityUses?.['shared:snappy move'] === state.turnNumber)
      const suicunePower = /^once during your turn \(before your attack\), if this pokemon is on your bench, you may shuffle it and all cards attached to it into your deck\.$/.test(text)
        && normalize(source.name).startsWith('suicune')
        && side.back.some((card) => card.instanceId === source.instanceId)
      const pidgeotVBenchShuffle = text === 'once during your turn, if this pokemon is on your bench, you may shuffle it and all attached cards into your deck.'
        && normalize(source.name) === 'pidgeot v'
        && side.back.some((card) => card.instanceId === source.instanceId)
        && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const toxicroakGReturn = normalize(source.name).replace(/[^a-z0-9]/g, '') === 'toxicroakg' && text === "once during your turn (before your attack), if toxicroak is your active pokemon, you may flip a coin. if heads, return toxicroak and all cards attached to it to your hand. this power can't be used if toxicroak is affected by a special condition."
      const umbreonActiveReturn = normalize(source.name) === 'umbreon' && text === "once during your turn (before your attack), if umbreon is your active pokemon, you may flip a coin. if heads, return umbreon and all cards attached to it to your hand. this power can't be used if umbreon is affected by a special condition."
      const activeCoinReturn = (toxicroakGReturn || umbreonActiveReturn) && side.front.some((card) => card.instanceId === source.instanceId) && !source.statusConditions?.length && source.currentHp <= 30 && [...side.front, ...side.back].some((card) => card.instanceId !== source.instanceId && card.currentHp > 0) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const wishiwashiCowardice = normalize(source.name) === 'wishiwashi'
        && text === "once during your turn (before your attack), you may discard all cards attached to this pokemon and return it to your hand. you can't use this ability during your first turn or on the turn this pokemon was put into play."
        && source.playedToBenchTurn !== state.turnNumber
        && state.turnNumber !== (state.playerGoesSecond ? 1 : 2)
        && [...side.front, ...side.back].some((card) => card.instanceId !== source.instanceId && card.currentHp > 0)
      const starmiePower = text === 'once during your turn (before your attack), you may shuffle this pokemon and all cards attached to it into your deck.' && normalize(source.name) === 'starmie'
      const unownRDraw = text === "once during your turn, if unown r is on your bench, you may discard unown r and all cards attached to it. (this doesn't count as a knocked out pokemon.) then, draw a card."
        && normalize(source.name).replace(/[^a-z0-9]/g, '') === 'unownr'
        && side.back.some((card) => card.instanceId === source.instanceId)
        && side.deck.length > 0
        && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const unownFarewellLetter = normalize(source.name).replace(/[^a-z0-9]/g, '') === 'unown' && text === 'once during your turn (before your attack), if this pokemon is on your bench, you may discard this pokemon and all cards attached to it (this does not count as a knocked out pokemon). if you do, draw a card.'
        && side.back.some((card) => card.instanceId === source.instanceId)
        && side.deck.length > 0
        && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const unownZTopDeck = normalize(source.name).replace(/[^a-z0-9]/g, '') === 'unownz' && text === 'once during your turn (before your attack), if unown z is on your bench and you have no cards in your deck, you may discard all cards attached to unown z and put unown z on top of your deck.'
        && side.back.some((card) => card.instanceId === source.instanceId)
        && side.deck.length === 0
        && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber
      const mistysPsyduckReturn = normalize(source.name) === "misty's psyduck" && text === 'once during your turn, if this pokemon is on your bench, you may discard the bottom card of your deck. if you do, discard all cards from this pokemon and put this pokemon on top of your deck.'
        && side.back.some((card) => card.instanceId === source.instanceId)
        && source.currentHp < source.hp
        && side.deck.length > 0
        && side.abilityUses?.[`flustered leap:${source.id}`] !== state.turnNumber
      if (gengarDevolution) {
        const target = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0 && card.name.toLowerCase().includes('lv.x') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'level-up') && card.evolutionStack?.length).sort((a, b) => a.currentHp / a.hp - b.currentHp / b.hp)[0]
        if (target && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, target.instanceId)) return true
      }
      if (dusknoirPower) {
        const target = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp / a.hp - b.currentHp / b.hp)[0]
        if (target && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, target.instanceId)) return true
      }
      if (crawdauntExReturn) {
        const target = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp / a.hp - b.currentHp / b.hp)[0]
        if (target && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, target.instanceId)) return true
      }
      if (pidgeotPower) {
        const target = side.back.filter((card) => card.currentHp > 0 && card.currentHp < card.hp).sort((a, b) => a.currentHp / a.hp - b.currentHp / b.hp)[0]
        if (target && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, target.instanceId)) return true
      }
      if (suicunePower && (source.currentHp < source.hp || side.back.length >= 5) && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (pidgeotVBenchShuffle && (source.currentHp < source.hp || side.back.length >= 5) && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (activeCoinReturn && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (wishiwashiCowardice && (source.currentHp < source.hp || side.back.length >= 5) && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (starmiePower && source.currentHp <= 30 && [...side.front, ...side.back].some((card) => card.instanceId !== source.instanceId && card.currentHp > 0) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (unownRDraw && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (unownFarewellLetter && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (unownZTopDeck && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (mistysPsyduckReturn && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
      if (aipomSnappyMove && !resolveTcgBattleBenchShuffleAbility(state, 'opponent', source.instanceId, abilityIndex, source.instanceId)) return true
    }
  }
  return false
}

export function tryOpponentDiscardRecoveryAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'starmie' && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    const index = source.abilities?.findIndex((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may search your discard pile for a water energy card, show it to your opponent, and put it into your hand. this power can't be used if starmie is affected by a special condition.") ?? -1
    const ability = source.abilities?.[index]
    const key = ability && `${index}:${ability.name}`
    const energyIndex = side.discard.findIndex((card) => card.name.toLowerCase() === 'water energy' && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
    if (!ability || !key || energyIndex < 0 || source.abilityUses?.[key] === state.turnNumber || isTcgBattleDiscardToHandPrevented(state, 'opponent')) continue
    const [energy] = side.discard.splice(energyIndex, 1)
    side.hand.push(createTcgBattleCardState(toTcgBattleCardSummary(energy), side.hand.length))
    source.abilityUses = { ...source.abilityUses, [key]: state.turnNumber }
    state.log.unshift(`Opponent used Starmie's ${ability.name} to return Water Energy from the discard pile to hand.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
    return true
  }
  for (const source of side.discard) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const empoleonRecall = normalizeTcgBattleAbilityCardName(source.name) === 'empoleon' && text === 'once during your turn, if this pokemon is in your discard pile and you have no cards in your hand, you may put this pokemon onto your bench. if you do, draw 3 cards.'
      if (isTcgBattleDiscardToHandPrevented(state, 'opponent') && (text === 'once during your turn, when you put suicune from your hand onto your bench, you may search your discard pile for up to 3 water pokemon, show them to your opponent, and put them into your hand.' || /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon into your hand\.$/.test(text))) continue
      if (empoleonRecall) {
        const usageKey = `discard:${source.id}:${abilityIndex}:${ability.name}`
        if (side.hand.length || side.back.length >= 5 || side.abilityUses?.[usageKey] === state.turnNumber) continue
        side.discard.splice(side.discard.findIndex((card) => card.instanceId === source.instanceId), 1)
        const empoleon = createTcgBattleCardState(toTcgBattleCardSummary(source), side.back.length)
        empoleon.playedToBenchTurn = state.turnNumber
        side.back.push(empoleon)
        const drawn = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
        for (const card of drawn) {
          const deckIndex = side.deck.findIndex((deckCard) => deckCard.id === card.id)
          if (deckIndex >= 0) side.deck.splice(deckIndex, 1)
        }
        side.hand.push(...drawn)
        side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Empoleon's ${ability.name} to return it from the discard pile to the Bench and draw ${drawn.length} cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: empoleon.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      const returnToHand = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon into your hand\.$/.test(text)
      const putOnBottom = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon on the bottom of your deck\.$/.test(text)
      if (!returnToHand && !putOnBottom) continue
      const usageKey = `discard:${source.id}:${abilityIndex}:${ability.name}`
      if (side.abilityUses?.[usageKey] === state.turnNumber) continue
      side.discard.splice(side.discard.findIndex((card) => card.instanceId === source.instanceId), 1)
      if (returnToHand) side.hand.push(createTcgBattleCardState(toTcgBattleCardSummary(source), side.hand.length))
      else side.deck.push(toTcgBattleCardSummary(source))
      side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to ${returnToHand ? 'return it to hand' : 'put it on the bottom of its deck'}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: source.instanceId, abilityName: ability.name, abilityEffect: returnToHand ? 'handReturn' : 'deckBottom' }
      return true
    }
  }
  return false
}

export function tryOpponentLugiaVstarAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.usedVstarPower || getOpenTcgBattleBenchSlots(side) < 1) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = (source.abilities || []).findIndex((ability) => isTcgBattleLugiaVstarBenchPower(ability.text))
    if (abilityIndex < 0) continue
    const indices = side.discard.map((card, index) => ({ card, index }))
      .filter(({ card }) => card.types.some((type) => type.toLowerCase() === 'colorless') && !hasTcgBattleRuleBox(card))
      .slice(0, Math.min(2, getOpenTcgBattleBenchSlots(side)))
      .map(({ index }) => index)
    if (!indices.length) continue
    const selected = [...indices].sort((a, b) => b - a).map((index) => side.discard.splice(index, 1)[0]).reverse()
    side.back.push(...selected.map((card, index) => createTcgBattleCardState(card, side.back.length + index)))
    side.usedVstarPower = true
    state.log.unshift(`Opponent used ${source.name}'s ${source.abilities![abilityIndex].name} to put ${selected.length} Colorless Pokémon from the discard pile onto the Bench.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'benchSearch' }
    return true
  }
  return false
}

export function tryOpponentAlomomolaGentleFin(state: TcgBattleState): boolean {
  const side = state.opponent
  if (getOpenTcgBattleBenchSlots(side) < 1) return false
  const source = side.front.find((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))
  const abilityIndex = source?.abilities?.findIndex((ability) => isTcgBattleGentleFin(ability.text)) ?? -1
  if (!source || abilityIndex < 0) return false
  const usageKey = `${abilityIndex}:${source.abilities![abilityIndex].name}`
  if (source.abilityUses?.[usageKey] === state.turnNumber) return false
  const targetIndex = side.discard
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.hp <= 70)
    .sort((a, b) => b.card.hp - a.card.hp)[0]?.index
  if (targetIndex === undefined) return false
  const [benchCard] = side.discard.splice(targetIndex, 1)
  const benchCardState = createTcgBattleCardState(benchCard, side.back.length)
  side.back.push(benchCardState)
  source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
  state.log.unshift(`Opponent used Alomomola's Gentle Fin to put ${benchCard.name} onto the Bench.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: benchCardState.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'benchSearch' }
  return true
}

export function tryOpponentLeafeonVstarSwitch(state: TcgBattleState): boolean {
  const side = state.opponent
  if (side.usedVstarPower) return false
  const source = [...side.front, ...side.back].find((card) => card.currentHp > 0 &&
    !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) &&
    card.abilities?.some((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      return text === "during your turn, you may switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
    }))
  const target = [...state.player.back].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  if (!source || !target || !state.player.front[0]) return false
  const abilityIndex = source.abilities!.findIndex((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
    return text === "during your turn, you may switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
  })
  if (!swapTcgBattleCards(state, 'player', state.player.front[0], target.instanceId, true)) return false
  side.usedVstarPower = true
  state.log.unshift(`Opponent used ${source.name}'s ${source.abilities![abilityIndex].name} to bring ${target.name} into the Active Spot.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'switch' }
  return true
}

export function tryOpponentMawileStarRondo(state: TcgBattleState): boolean {
  const side = state.opponent
  const text = "during your turn, if this pokemon is on your bench, you may switch it with your active pokemon. if you do, switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
  if (side.usedVstarPower) return false
  const source = side.back.find((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'mawile vstar' &&
    !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) &&
    card.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === text))
  const target = state.player.back.filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
  const ownActive = side.front.find((card) => card.currentHp > 0)
  const playerActive = state.player.front.find((card) => card.currentHp > 0)
  if (!source || !target || !ownActive || !playerActive) return false
  const abilityIndex = source.abilities!.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === text)
  if (!swapTcgBattleCards(state, 'opponent', ownActive, source.instanceId) || !swapTcgBattleCards(state, 'player', playerActive, target.instanceId, true)) return false
  side.usedVstarPower = true
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${source.abilities![abilityIndex].name}`]: state.turnNumber }
  state.log.unshift(`Opponent used Mawile VSTAR's ${source.abilities![abilityIndex].name} to switch Mawile into the Active Spot and bring ${target.name} into your Active Spot.`)
  state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: target.instanceId, abilityName: source.abilities![abilityIndex].name, abilityEffect: 'switch' }
  return true
}

export function tryOpponentDynamotor(state: TcgBattleState): boolean {
  const side = state.opponent
  const text = 'once during your turn (before your attack), you may attach a lightning energy card from your discard pile to 1 of your benched pokemon.'
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !side.back.some((card) => card.currentHp > 0)) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const abilityIndex = source.abilities?.findIndex((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === text) ?? -1
    if (abilityIndex < 0) continue
    const ability = source.abilities![abilityIndex]
    const usageKey = `${abilityIndex}:${ability.name}`
    if (source.abilityUses?.[usageKey] === state.turnNumber) continue
    const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase().includes('lightning energy'))
    if (discardIndex < 0) return false
    side.discard.splice(discardIndex, 1)
    side.energy += 1
    side.selectedEnergy = 'Lightning'
    source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
    state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to recover Lightning Energy from the discard pile.`)
    state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
    return true
  }
  return false
}
