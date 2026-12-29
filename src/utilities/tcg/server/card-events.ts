import 'server-only'
import { randomInt, randomUUID } from 'node:crypto'
import {
  getTcgBattleEffectiveTypes,
  createTcgBattleCardState,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleAbilityText,
  flipTcgBattleSide,
  type TcgBattleCardState,
  type TcgBattleCardSummary,
  type TcgBattleSide,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import { type WithoutId } from './battle-types'

export function findCard(cards: TcgBattleCardState[], instanceId: string) {
  return cards.find(
    (card) => card.instanceId === instanceId && card.currentHp > 0,
  )
}

export function toTcgBattleCardSummary(card: TcgBattleCardState): TcgBattleCardSummary {
  const {
    instanceId: _instanceId,
    currentHp: _currentHp,
    statusConditions: _statusConditions,
    incomingAttackModifier: _incomingAttackModifier,
    temporaryEffects: _temporaryEffects,
    markers: _markers,
    evolutionStack: _evolutionStack,
    transformOriginal: _transformOriginal,
    playedToBenchTurn: _playedToBenchTurn,
    playedToFrontTurn: _playedToFrontTurn,
    becameActiveTurn: _becameActiveTurn,
    evolvedTurn: _evolvedTurn,
    ...summary
  } = card
  summary.hp = Math.max(1, summary.hp - (card.temporaryEffects?.abilityHpBonus || 0))
  return summary
}

export function syncTcgBattleDittoTransform(state: TcgBattleState) {
  const transformText = "if ditto is your active pokemon, treat it as if it were the same card as the defending pokemon, including type, hit points, weakness, and so on, except ditto can't evolve, always has this pokemon power, and you may treat any energy attached to ditto as energy of any type. ditto isn't a copy of any other pokemon while ditto is asleep, confused, or paralyzed."
  const dittoDnaText = "as long as ditto is your active pokemon, its maximum hp is the same as your opponent's active pokemon. ditto can use the attacks of that pokemon as its own. (you still need the necessary energy to use each attack.) if that pokemon is no longer your opponent's active pokemon, choose 1 of your opponent's active pokemon for ditto to copy."
  for (const sideKey of ['player', 'opponent'] as const) {
    const side = state[sideKey]
    const opposingSide = state[sideKey === 'player' ? 'opponent' : 'player']
    for (const card of [...side.front, ...side.back]) {
      const abilityTexts = (card.abilities || []).map((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim())
      const isDitto = card.name.replace(/[’]/g, "'").toLowerCase() === 'ditto' &&
        (abilityTexts.includes(transformText) || abilityTexts.includes(dittoDnaText))
      const isDittoDna = abilityTexts.includes(dittoDnaText)
      const isActive = side.front.some((active) => active.instanceId === card.instanceId)
      const canTransform = isDitto && isActive && card.currentHp > 0 &&
        (isDittoDna || !card.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) &&
        !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent])
      const defending = opposingSide.front.find((active) => active.currentHp > 0)
      if (canTransform && defending) {
        const original = card.transformOriginal || {
          hp: card.hp,
          types: [...card.types],
          weaknesses: card.weaknesses.map((entry) => ({ ...entry })),
          resistances: card.resistances.map((entry) => ({ ...entry })),
          convertedRetreatCost: card.convertedRetreatCost,
          attacks: card.attacks.map((attack) => ({ ...attack, cost: [...attack.cost] })),
        }
        const damageTaken = card.transformOriginal
          ? Math.max(0, card.hp - card.currentHp)
          : Math.max(0, original.hp - card.currentHp)
        const defendingStats = defending.transformOriginal || defending
        card.transformOriginal = original
        card.hp = defendingStats.hp
        if (!isDittoDna) {
          card.types = [...getTcgBattleEffectiveTypes(defending, state)]
          card.weaknesses = defendingStats.weaknesses.map((entry) => ({ ...entry }))
          card.resistances = defendingStats.resistances.map((entry) => ({ ...entry }))
          card.convertedRetreatCost = defendingStats.convertedRetreatCost
          card.attacks = defendingStats.attacks.map((attack) => ({ ...attack, cost: [...attack.cost] }))
        }
        card.currentHp = Math.max(0, card.hp - damageTaken)
      } else if (card.transformOriginal) {
        const original = card.transformOriginal
        const wasKnockedOut = card.currentHp <= 0
        const damageTaken = Math.max(0, card.hp - card.currentHp)
        card.hp = original.hp
        card.types = [...original.types]
        card.weaknesses = original.weaknesses.map((entry) => ({ ...entry }))
        card.resistances = original.resistances.map((entry) => ({ ...entry }))
        card.convertedRetreatCost = original.convertedRetreatCost
        card.attacks = original.attacks.map((attack) => ({ ...attack, cost: [...attack.cost] }))
        card.currentHp = wasKnockedOut ? 0 : Math.max(0, card.hp - damageTaken)
        delete card.transformOriginal
      }
    }
  }
}

export function shuffleTcgBattleDeck(side: TcgBattleState['player']) {
  for (let index = side.deck.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const card = side.deck[index]
    side.deck[index] = side.deck[swapIndex]
    side.deck[swapIndex] = card
  }
}

export function shuffleHandIntoDeckAndDrawFour(side: TcgBattleState['player']): number {
  side.deck.push(...side.hand.splice(0).map(toTcgBattleCardSummary))
  shuffleTcgBattleDeck(side)
  const drawnCards = side.deck.splice(0, Math.min(4, side.deck.length))
  side.hand.push(...drawnCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  return drawnCards.length
}

export function shuffleHandToDeckBottomAndDrawFour(side: TcgBattleState['player']): number {
  const shuffledHand = side.hand.splice(0)
  for (let index = shuffledHand.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index + 1)
    ;[shuffledHand[index], shuffledHand[swapIndex]] = [shuffledHand[swapIndex], shuffledHand[index]]
  }
  if (!shuffledHand.length) return 0
  side.deck.push(...shuffledHand.map(toTcgBattleCardSummary))
  const drawnCards = side.deck.splice(0, Math.min(4, side.deck.length))
  side.hand.push(...drawnCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  return drawnCards.length
}

export function clearDamageEvents(state: TcgBattleState) {
  state.lastDamageEvent = undefined
  state.lastDamageEvents = []
  state.lastCoinFlipEvent = undefined
  state.lastCoinFlipEvents = []
  state.lastStatusEvent = undefined
  state.lastStatusEvents = []
  state.lastEffectEvents = []
}

export function recordDamageEvent(
  state: TcgBattleState,
  event: Omit<NonNullable<TcgBattleState['lastDamageEvents']>[number], 'id'>,
) {
  const damageEvent = {
    id: crypto.randomUUID(),
    ...event,
  }
  state.lastDamageEvent = damageEvent
  state.lastDamageEvents = [...(state.lastDamageEvents || []), damageEvent]
  if (event.reason === 'attack' && event.damage > 0) {
    const attackDamageEvent = {
      sourceId: event.sourceId,
      targetId: event.targetId,
      targetSide: event.targetSide,
      attackingSide: flipTcgBattleSide(event.targetSide),
      turnNumber: state.turnNumber,
      damage: event.damage,
      targetWasActive: state[event.targetSide].front.some((card) => card.instanceId === event.targetId),
    }
    const currentTurnAttackDamageEvents = state.lastAttackDamageEventsTurnNumber === state.turnNumber
      ? state.lastAttackDamageEvents || []
      : []
    state.lastAttackDamageEventsTurnNumber = state.turnNumber
    state.lastAttackDamageEvents = [...currentTurnAttackDamageEvents, attackDamageEvent]
  }
  if (event.damage <= 0) return
  const owner = state[event.targetSide]
  const target = [...owner.front, ...owner.back].find((card) => card.instanceId === event.targetId)
  if (!target || target.currentHp !== 10 || target.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || isTcgBattleAbilitySuppressedByShadyTail(target, [state.player, state.opponent])) return
  const scram = target.abilities?.find((ability) => {
    const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    return text === "if brock's primeape ever has exactly 10 hp left, shuffle it and all cards attached to it into your deck. this power stops working while brock's primeape is asleep, confused, or paralyzed."
  })
  if (!scram) return
  owner.deck.push(...(target.evolutionStack || []).map((card) => ({ ...card })), toTcgBattleCardSummary(target))
  owner.front = owner.front.filter((card) => card.instanceId !== target.instanceId)
  owner.back = owner.back.filter((card) => card.instanceId !== target.instanceId)
  shuffleTcgBattleDeck(owner)
  state.log.unshift(`${target.name}'s ${scram.name} shuffled it${target.evolutionStack?.length ? ' and its Evolution cards' : ''} into its owner's deck at 10 HP.`)
}

export function applyAttackDamageToCard(
  state: TcgBattleState,
  attackerSide: TcgBattleSide,
  sourceId: string,
  targetSide: TcgBattleSide,
  target: TcgBattleCardState,
  damage: number,
) {
  if (damage <= 0) return

  const targetHadFullHp = target.currentHp === target.hp
  let enduredKnockout = false
  const focusWallAbility = target.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'mrmime' &&
    (target.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === 'if mr. mime would be knocked out by damage from an attack that does 70 or more damage (after applying weakness and resistance), mr. mime is not knocked out and its remaining hp becomes 10.')
  if (damage >= 70 && target.currentHp - damage <= 0 && focusWallAbility && !isTcgBattleAbilitySuppressedByShadyTail(target, [state.player, state.opponent])) {
    target.currentHp = 10
    enduredKnockout = true
    state.log.unshift(`${target.name}'s Focus Wall prevented the Knock Out and left it with 10 HP.`)
  }
  if (
    !enduredKnockout &&
    targetSide !== attackerSide &&
    target.temporaryEffects?.endure &&
    target.currentHp - damage <= 0
  ) {
    const result = flipTcgBattleCoinForSide(state, targetSide)
    recordCoinFlipEvent(state, {
      sourceId: target.instanceId,
      side: targetSide,
      results: [result],
      heads: result === 'heads' ? 1 : 0,
      tails: result === 'tails' ? 1 : 0,
      purpose: 'endure',
    })
    if (result === 'heads') {
      target.currentHp = 10
      enduredKnockout = true
      state.log.unshift(`${target.name} endured the knockout and held on with 10 HP.`)
    }
    delete target.temporaryEffects.endure
  }
  if (!enduredKnockout) target.currentHp = Math.max(0, target.currentHp - damage)
  recordDamageEvent(state, {
    sourceId,
    targetId: target.instanceId,
    targetSide,
    damage,
    reason: 'attack',
    targetHadFullHp,
  })
}

export function recordCoinFlipEvent(
  state: TcgBattleState,
  event: Omit<NonNullable<TcgBattleState['lastCoinFlipEvents']>[number], 'id'>,
) {
  const coinFlipEvent = {
    id: crypto.randomUUID(),
    ...event,
  }
  state.lastCoinFlipEvent = coinFlipEvent
  state.lastCoinFlipEvents = [
    ...(state.lastCoinFlipEvents || []),
    coinFlipEvent,
  ]
}

export function flipTcgBattleCoinForSide(state: TcgBattleState, sideKey: TcgBattleSide): 'heads' | 'tails' {
  if (state[sideKey].temporaryCoinFlipOverride?.turnNumber === state.turnNumber) return 'tails'
  return Math.random() >= 0.5 ? 'heads' : 'tails'
}

function recordStatusEvent(
  state: TcgBattleState,
  event: Omit<NonNullable<TcgBattleState['lastStatusEvents']>[number], 'id'>,
) {
  const statusEvent = {
    id: crypto.randomUUID(),
    ...event,
  }
  state.lastStatusEvent = statusEvent
  state.lastStatusEvents = [...(state.lastStatusEvents || []), statusEvent]
}

export function recordStatusEvents(
  state: TcgBattleState,
  events: Omit<NonNullable<TcgBattleState['lastStatusEvents']>[number], 'id'>[],
) {
  for (const event of events) recordStatusEvent(state, event)
}

export function recordEffectEvent(
  state: TcgBattleState,
  event: WithoutId<NonNullable<TcgBattleState['lastEffectEvents']>[number]>,
) {
  state.lastEffectEvents = [
    ...(state.lastEffectEvents || []),
    { id: crypto.randomUUID(), ...event } as NonNullable<
      TcgBattleState['lastEffectEvents']
    >[number],
  ]
}

export function getTemporaryEffects(card: TcgBattleCardState) {
  card.temporaryEffects ||= {}
  return card.temporaryEffects
}

export function recordTcgBattleAttackHit(card: TcgBattleCardState, sideKey: TcgBattleSide) {
  const history = getTemporaryEffects(card).lastAttackHitBySide || {}
  history[sideKey] = 2
  getTemporaryEffects(card).lastAttackHitBySide = history
}

export function redirectTcgBattleBenchGuardDamage(
  state: TcgBattleState,
  attackerSide: TcgBattleSide,
  targetSide: TcgBattleSide,
  target: TcgBattleCardState,
  damage: number,
  sourceId: string,
): number {
  if (damage < 10 || !state[targetSide].back.some((card) => card.instanceId === target.instanceId)) return 0
  const provider = state[targetSide].back.find((card) =>
    card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) &&
    (card.abilities || []).some((ability) => {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      return text === "as long as brock's rhydon is benched, whenever 1 of your benched pokemon is damaged, you may do 10 of that damage to brock's rhydon instead. (if more than 1 of your benched pokemon is damaged at the same time, you may use this power once for each of them.)"
    }),
  )
  if (!provider || provider.instanceId === target.instanceId) return 0
  applyAttackDamageToCard(state, attackerSide, sourceId, targetSide, provider, 10)
  recordTcgBattleAttackHit(provider, attackerSide)
  state.log.unshift(`${provider.name}'s Bench Guard redirected 10 attack damage from ${target.name} to itself.`)
  return 10
}

export function clearSourceLinkedControlsForInactiveSources(state: TcgBattleState) {
  for (const sideKey of ['player', 'opponent'] as const) {
    const opponentKey = sideKey === 'player' ? 'opponent' : 'player'
    for (const affectedCard of [...state[opponentKey].front, ...state[opponentKey].back]) {
      const effects = affectedCard.temporaryEffects
      const retreatSourceId = effects?.cannotRetreat?.sourceId
      if (
        retreatSourceId &&
        !state[sideKey].front.some((card) => card.instanceId === retreatSourceId && card.currentHp > 0)
      ) delete effects?.cannotRetreat
      const attackCostSourceId = effects?.attackCostIncrease?.sourceId
      if (
        attackCostSourceId &&
        !state[sideKey].front.some((card) => card.instanceId === attackCostSourceId && card.currentHp > 0)
      ) delete effects?.attackCostIncrease
      const switchSourceId = effects?.cannotSwitch?.sourceId
      if (
        switchSourceId &&
        !state[sideKey].front.some((card) => card.instanceId === switchSourceId && card.currentHp > 0)
      ) delete effects?.cannotSwitch
    }
  }
}

export function normalizeTcgBattleAbilityCardName(value: string) {
  return normalizeTcgBattleAbilityText(value)
}

export function getLastCardBenchDrawAbilityIndex(card: TcgBattleCardState | undefined): number {
  return card?.abilities?.findIndex((ability) => /^once during your turn(?: \(before your attack\))?, if this pokemon is the last card in your hand, you may play it onto your bench\. if you do, draw 3 cards\.$/.test(normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim())) ?? -1
}

export function isTcgBattleUnownTell(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownt' && normalizedText === "once during your turn (before your attack), you may flip a coin. if heads, look at your opponent's hand and show your hand to your opponent. this power can be used even if unown t is asleep, confused, or paralyzed."
}

export function isTcgBattleUnownLaugh(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownl' && normalizedText === 'once during your turn (before your attack), you may flip a coin. if heads, each player shuffles his or her deck. this power can be used even if unown l is asleep, confused, or paralyzed.'
}

export function isTcgBattleUnownHelp(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownh' && normalizedText === 'once during your turn (before your attack), if you have unown h, unown e, unown l, and unown p on your bench, you may shuffle your hand into your deck, then draw a new hand of the same number of cards.'
}

export function isTcgBattleUnownQuicken(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownq' && normalizedText === "once during your turn (before your attack), you may flip a coin. if heads, prevent all effects of attacks, including damage, done to any of your pokemon with unown in its name during your opponent's next turn. if you have more than 1 unown q in play, use only 1 [quicken] each turn. this power can be used even if unown q is asleep, confused, or paralyzed."
}

export function isTcgBattleUnownGive(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unowng' && normalizedText === 'once during your turn (before your attack), if you have unown g, unown i, unown v, and unown e on your bench, you may flip a coin. if heads, search your deck for a basic energy card and attach it to 1 of your pokemon. shuffle your deck afterward.'
}

export function isTcgBattleDarkSlowkingCunning(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'darkslowking' && normalizedText === "once during your turn (before your attack), you may flip a coin. if heads, look at the top card of your opponent's deck. then, you may have your opponent shuffle his or her deck. this power can't be used if dark slowking is asleep, confused, or paralyzed."
}

export function isTcgBattleDarkSlowkingCunningNoFlip(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'darkslowking' && normalizedText === "once during your turn (before your attack), you may look at the top card of your opponent's deck. then, you may shuffle his or her deck. this power can't be used if dark slowking is affected by a special condition."
}

export function isTcgBattleMankeyPeek(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const normalizedText = abilityText?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'mankey' && normalizedText === "once during your turn (before your attack), you may look at one of the following: the top card of either player's deck, a random card from your opponent's hand, or one of either player's prizes. this power can't be used if mankey is asleep, confused, or paralyzed." || normalizedName === 'unown' && normalizedText === "once during your turn, you may choose either player. look at the top card of that player's deck." || normalizedName === 'porygon' && normalizedText === 'once during your turn, you may look at the top card of your deck.' || normalizedName === 'lanturn' && normalizedText === "as often as you like during your turn (before your attack), you may look at the top card of your opponent's deck."
}

export function isTcgBattleUnownVanish(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownv' && normalizedText === "when you play unown v from your hand, you may flip a coin. if heads, return 1 of your pokemon with unown in its name (other than unown v) to your hand. (discard all cards attached to that card.)"
}

export function isTcgBattleUnownObserve(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = (sourceName || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unowno' && normalizedText === "once during your turn (before you attack), you may look at 5 cards from the top of your opponent's deck and put them back in the same order."
}

export function isTcgBattleUnownXray(sourceName: string | undefined, abilityText: string | undefined) {
  const normalizedName = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const normalizedText = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return normalizedName === 'unownx' && normalizedText === "once during your turn (before your attack), if you have unown x on your bench, you may look at the top card of your opponent's deck and put it back on top of his or her deck."
}

export function isTcgBattleUnownIncrease(sourceName: string | undefined, abilityText: string | undefined) {
  return normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '') === 'unowni' &&
    (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "when you play unown [i] from your hand, you may search your deck for a card with unown in its name and put it onto your bench. shuffle your deck afterward. you can't use this power if your bench is full."
}

export function isTcgBattleUnownCSearch(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'unownc' && text === 'once during your turn (before your attack), if unown c is on your bench, you may flip a coin. if heads, search your deck for any 1 unown and put it onto your bench. shuffle your deck afterward.'
}

export function isTcgBattleKabutoReviveFriends(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'kabuto' && text === "once during your turn (before you attack), you may flip a coin. if heads, search your deck for a card named kabuto and put it on your bench. shuffle your deck afterward. treat the new kabuto as a basic pokemon. this power can't be used if kabuto is asleep, confused, or paralyzed (or if your bench is full)."
}

export function isTcgBattleOmanyteFossil(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'omanyte' && text === "once during your turn (before your attack), you may flip a coin. if heads, search your deck for a card that evolves from mysterious fossil and put it on your bench. shuffle your deck afterward. treat that card as a basic pokemon. this power can't be used if omanyte is asleep, confused, or paralyzed (or if your bench is full)."
}

export function isTcgBattleBeldumMagneticCall(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'beldum' && text === "once during your turn (before your attack), you may flip a coin. if heads, search your deck for a metal basic pokemon and put it onto your bench. shuffle your deck afterward. this power can't be used if beldum is affected by a special condition."
}

export function isTcgBattleIgglybuffGaze(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'igglybuff' && text === "once during your turn (before you attack), choose 1 of your opponent's benched pokemon that has a pokemon power. that power stops working until the end of this turn. this effect ends if that pokemon leaves the bench. (pokemon power)"
}

export function isTcgBattleGardevoirImprison(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name.startsWith('gardevoirex') && text === "once during your turn (before your attack), if gardevoir ex is your active pokemon, you may put an imprison marker on 1 of your opponent's pokemon. any pokemon that has any imprison markers on it can't use any poke-powers or poke-bodies. this power can't be used if gardevoir ex is affected by a special condition."
}

export function isTcgBattleElekidPlayfulPunch(sourceName: string | undefined, abilityText: string | undefined) {
  const name = normalizeTcgBattleAbilityCardName(sourceName || '').replace(/[^a-z0-9]/g, '')
  const text = (abilityText || '').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
  return name === 'elekid' && text === "once during your turn (before your attack), you may flip a coin. if heads, do 20 damage to your opponent's active pokemon. (apply weakness and resistance.) either way, this ends your turn. this power can't be used if elekid is asleep, confused, or paralyzed."
}

export function hasOnlyTcgBattlePokemonPower(card: TcgBattleCardState) {
  const isPokemonPower = (type: string) => ['pokepower', 'pokemonpower'].includes(type.replace(/[^a-z]/g, ''))
  return Boolean(card.abilities?.length && card.abilities.every((ability) => isPokemonPower((ability.type || '').toLowerCase().replace(/[^a-z]/g, ''))))
}

export function hasTcgBattleUnownGiveBench(side: TcgBattleState['player']) {
  return ['g', 'i', 'v', 'e'].every((letter) => side.back.some((card) =>
    card.currentHp > 0 && card.name.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]/g, '') === `unown${letter}`,
  ))
}
