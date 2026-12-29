import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  applyTcgBattleStatusConditions,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleAbilityText,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  recordDamageEvent,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  applyTcgBattleOpponentEnergyAttachmentDamage,
  applyTcgBattleDarkraiEnergyZoneDamage,
  applyTcgBattleEnergyAttachmentAbilities,
  applyTcgBattleEnergyZoneAsleepAbility,
  swapTcgBattleCards,
} from './energy-abilities'

export function getTcgBattleDirectAbilityDraw(text?: string): { count: number; activeBonus: number; activeOnly: boolean; knockoutGate: boolean; specialConditionGate: boolean; shared: boolean; endsTurn: boolean; refillTarget?: number; vstarPower?: boolean; activeRefillTarget?: number; refillBySubtype?: string; energyType?: string; requiredName?: string; requiredBenchNames?: string[]; requiredHandSize?: number; maximumHandSize?: number; discardToHandSize?: number; damageCounters?: number; benchPlayOnly?: boolean; asleepAfterDraw?: boolean; knockoutAfterDraw?: boolean; shuffleSourceIntoDeckAfterDraw?: boolean; discardHandToBottom?: boolean } | null {
  if (!text) return null
  let normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (normalized === 'once during your turn, you may use this ability. draw a card. if you do, you may put a card from your hand on the bottom of your deck.') return { count: 1, activeBonus: 0, activeOnly: false, knockoutGate: false, specialConditionGate: false, shared: false, endsTurn: false }
  if (normalized === 'once during your turn, you may put 1 damage counter on this pokemon. if you do, draw a card.') return { count: 1, activeBonus: 0, activeOnly: false, knockoutGate: false, specialConditionGate: false, shared: false, endsTurn: false, damageCounters: 1 }
  if (normalized === "once during your turn (before your attack), you may draw 2 cards. if you have 7 or more cards in your hand, discard a number of cards until you have 6 cards in your hand. then, put 2 damage counters on dusknoir. this power can't be used if dusknoir is affected by a special condition.") return { count: 2, activeBonus: 0, activeOnly: false, knockoutGate: false, specialConditionGate: true, shared: false, endsTurn: false, discardToHandSize: 6, damageCounters: 2 }
  const shared = /(?:you )?can't use more than 1 [^.]+ (?:ability|power|pok[eé]-power) each turn\./.test(normalized)
  normalized = normalized.replace(/\s+(?:you )?can't use more than 1 [^.]+ (?:ability|power|pok[eé]-power) each turn\./, '')
  const specialConditionGate = /(?:this power|this ability) can't be used if [^.]+ affected by a special condition\./.test(normalized)
  normalized = normalized.replace(/\s+(?:this power|this ability) can't be used if [^.]+ affected by a special condition\./, '')
  const knockoutGate = /, if any of your pokemon were knocked out during your opponent's last turn,/.test(normalized)
  normalized = normalized.replace(/, if any of your pokemon were knocked out during your opponent's last turn,/, ',')
  const endsTurn = /if you use this ability, your turn ends\.$/.test(normalized)
  normalized = normalized.replace(/ if you use this ability, your turn ends\.$/, '')
  const vstarPower = /\(you can't use more than 1 vstar power in a game\.\)$/.test(normalized)
  normalized = normalized.replace(/\s+\(you can't use more than 1 vstar power in a game\.\)$/, '')
  if (normalized === 'once during your turn, you may draw 3 cards. if you drew any cards in this way, shuffle this pokemon and all attached cards into your deck.') return { count: 3, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, shuffleSourceIntoDeckAfterDraw: true }
  if (/^once during your turn \(before your attack\), if snorlax is your active pokemon, you may draw cards until you have 6 cards in your hand\. if you do, snorlax is now asleep\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: true, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: 6, asleepAfterDraw: true }
  const lowHandRefill = normalized.match(/^once during your turn \(before your attack\), if you have less than (\d+) cards in your hand, you may draw cards until you have (\d+) cards in your hand\.$/)
  if (lowHandRefill) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: Number(lowHandRefill[2]), maximumHandSize: Number(lowHandRefill[1]) - 1 }
  if (normalized === 'once during your turn, you may discard a basic {r} energy card from your hand in order to use this ability. draw cards until you have 7 cards in your hand.') return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: 7, energyType: 'r' }
  const handRefill = normalized.match(/^(?:once during your turn(?: \(before your attack\))?|during your turn), you may draw cards until you have (\d+) cards in your hand\.$/)
  if (handRefill) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: Number(handRefill[1]), vstarPower }
  if (normalized === 'you must put a card from your hand on the bottom of your deck in order to use this ability. once during your turn, you may draw cards until you have 5 cards in your hand.') return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: 5, discardHandToBottom: true }
  const activeRefill = normalized.match(/^once during your turn, if this pokemon is in the active spot, you may draw cards until you have (\d+) cards in your hand\.$/)
  if (activeRefill) return { count: 0, activeBonus: 0, activeOnly: true, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: Number(activeRefill[1]) }
  if (/^once during your turn \(before your attack\), you may draw cards until you have 7 cards in your hand\. if you drew any cards in this way, this pokemon is knocked out\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: 7, knockoutAfterDraw: true }
  if (/^once during your turn, when you put uxie from your hand onto your bench, you may draw cards until you have 7 cards in your hand\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: false, endsTurn, refillTarget: 7, benchPlayOnly: true }
  if (normalized === 'when you play this pokemon from your hand onto your bench, you may draw cards until you have 6 cards in your hand.') return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: false, endsTurn, refillTarget: 6, benchPlayOnly: true }
  if (/^once during your turn \(before your attack\), if you have unown o, unown n, and unown e on your bench and you have 1 card left in your hand, you may draw cards until you have 7 cards in your hand\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, refillTarget: 7, requiredBenchNames: ['unowno', 'unownn', 'unowne'], requiredHandSize: 1 }
  if (/^once during your turn, you may draw cards until you have as many cards in your hand as you have fusion strike pokemon in play\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: false, endsTurn, refillBySubtype: 'fusion strike' }
  if (/^once during your turn, you may draw cards until you have 3 cards in your hand\. if this pokemon is in the active spot, you may draw cards until you have 4 cards in your hand instead\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: true, endsTurn, refillTarget: 3, activeRefillTarget: 4 }
  if (/^once during your turn, if you have solrock in play, you may discard a basic \{f\} energy card from your hand in order to use this ability\. draw 3 cards\.$/.test(normalized)) return { count: 3, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: true, endsTurn, energyType: 'f', requiredName: 'solrock' }
  if (normalized === 'once during your turn (before your attack), you may discard a grass energy card from your hand. if you do, draw 3 cards.') return { count: 3, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, energyType: 'g' }
  if (/^once during your turn \(before your attack\), you may discard 1 energy card from your hand\. then draw up to 3 cards from your deck\.$/.test(normalized)) return { count: 3, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn, energyType: 'any' }
  const activeBonus = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:you may )?draw (a|one|\d+) cards?\. if this pokemon is (?:in the active spot|your active pokemon), draw (a|one|\d+) more cards?\.$/)
  if (activeBonus) return { count: activeBonus[1] === 'a' || activeBonus[1] === 'one' ? 1 : Number(activeBonus[1]), activeBonus: activeBonus[2] === 'a' || activeBonus[2] === 'one' ? 1 : Number(activeBonus[2]), activeOnly: false, knockoutGate, specialConditionGate, shared, endsTurn }
  if (/^when you play this pokemon from your hand onto your bench during your turn, you may draw cards until you have 6 cards in your hand\. you can't use more than 1 dark asset ability each turn\.$/.test(normalized)) return { count: 0, activeBonus: 0, activeOnly: false, knockoutGate, specialConditionGate, shared: true, endsTurn, refillTarget: 6 }
  const match = normalized.match(/^once during your turn(?: \(before your attack\))?(?:, if this pokemon is (in the active spot|your active pokemon))?, (?:you may use this ability\. )?(?:you may )?draw (a|one|\d+) cards?\.$/)
  if (!match) return null
  return { count: match[2] === 'a' || match[2] === 'one' ? 1 : Number(match[2]), activeBonus: 0, activeOnly: Boolean(match[1]), knockoutGate, specialConditionGate, shared, endsTurn }
}

export function applyTcgBattleDirectDrawAftermath(
  state: TcgBattleState,
  sideKey: TcgBattleSide,
  source: TcgBattleCardState,
  effect: NonNullable<ReturnType<typeof getTcgBattleDirectAbilityDraw>>,
  drewCards = 0,
) {
  if (effect.discardToHandSize !== undefined && state[sideKey].hand.length > effect.discardToHandSize) {
    const discardCount = state[sideKey].hand.length - effect.discardToHandSize
    const discarded = [...state[sideKey].hand]
      .sort((a, b) => (a.cost || 0) - (b.cost || 0))
      .slice(0, discardCount)
    const discardedIds = new Set(discarded.map((card) => card.instanceId))
    state[sideKey].hand = state[sideKey].hand.filter((card) => !discardedIds.has(card.instanceId))
    state[sideKey].discard.push(...discarded)
    state.log.unshift(`${source.name}'s ${source.abilities?.find((ability) => getTcgBattleDirectAbilityDraw(ability.text)?.discardToHandSize === effect.discardToHandSize)?.name || 'Ability'} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} to leave ${effect.discardToHandSize} in hand.`)
  }
  if (effect.damageCounters) {
    const damage = effect.damageCounters * 10
    source.currentHp = Math.max(0, source.currentHp - damage)
    recordDamageEvent(state, { sourceId: source.instanceId, targetId: source.instanceId, targetSide: sideKey, damage, reason: 'ability' })
    state.log.unshift(`${source.name}'s Ability put ${effect.damageCounters} damage counters on itself.`)
  }
  if (effect.asleepAfterDraw && drewCards > 0) {
    source.statusConditions = [...new Set<TcgBattleStatusCondition>([...(source.statusConditions || []), 'asleep'])]
    state.log.unshift(`${source.name} became Asleep after using its Ability.`)
  }
  if (effect.knockoutAfterDraw && drewCards > 0) {
    source.currentHp = 0
    state.log.unshift(`${source.name} was Knocked Out by its ${source.abilities?.find((ability) => getTcgBattleDirectAbilityDraw(ability.text)?.knockoutAfterDraw)?.name || 'Ability'} after drawing ${drewCards} card${drewCards === 1 ? '' : 's'}.`)
  }
  if (effect.shuffleSourceIntoDeckAfterDraw && drewCards > 0) {
    const side = state[sideKey]
    side.front = side.front.filter((card) => card.instanceId !== source.instanceId)
    side.back = side.back.filter((card) => card.instanceId !== source.instanceId)
    side.deck.push(...(source.evolutionStack || []), toTcgBattleCardSummary(source))
    shuffleTcgBattleDeck(side)
    state.log.unshift(`${source.name}'s Ability shuffled it and its Evolution cards into the deck after drawing ${drewCards} card${drewCards === 1 ? '' : 's'}.`)
  }
}

export function isTcgBattleEachPlayerDrawAbility(text?: string) {
  return Boolean(text && /^once during your turn(?: \(before your attack\))?(?:, if this pokemon is (?:in the active spot|your active pokemon))?, (?:you may use this ability\. )?(?:you may have )?each player draws? a card\.$/.test(text.replace(/\s+/g, ' ')))
}

export function getTcgBattleDiscardHandDraw(text?: string) {
  if (!text) return null
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const benchEntry = normalized.match(/^when you play this pokemon from your hand onto your bench during your turn, you may discard your hand and draw (\d+) cards\. you can't use more than 1 dedechange ability each turn\.$/)
  if (benchEntry) return { count: Number(benchEntry[1]), firstTurnOnly: false, vstar: false, shared: true, endsTurn: false, benchPlayOnly: true }
  const match = normalized.match(/^(once during your (first )?turn(?: \(before your attack\))?|during your turn), you may discard your hand and draw (a|one|\d+) cards?\.(?: \(you can't use more than 1 vstar power in a game\.\))?(?: you can't use more than 1 squawk and seize ability during your turn\.)?(?: if you use this ability, your turn ends\.)?$/)
  if (!match) return null
  return {
    count: match[4] === 'a' || match[4] === 'one' ? 1 : Number(match[4]),
    firstTurnOnly: Boolean(match[2]),
    vstar: normalized.includes("can't use more than 1 vstar power in a game"),
    shared: normalized.includes("can't use more than 1 squawk and seize ability during your turn"),
    endsTurn: normalized.includes('if you use this ability, your turn ends'),
  }
}

export function getTcgBattleVstarSearchCount(text?: string) {
  if (!text) return null
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const match = normalized.match(/^during your turn, you may search your deck for up to (\d+) cards? and put them into your hand\. then, shuffle your deck\. \(you can't use more than 1 vstar power in a game\.\)$/)
  if (match) return Number(match[1])
  if (normalized === "during your turn, you may search your deck for up to 5 in any combination of grass pokemon and grass energy cards, reveal them, and put them into your hand. then, shuffle your deck. (you can't use more than 1 vstar power in a game).") return 5
  return null
}

export function isTcgBattleLugiaVstarBenchPower(text?: string) {
  const normalized = text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  return /^during your turn, you may put up to 2 colorless pokemon that don't have a rule box from your discard pile onto your bench\. \(pokemon v, pokemon-gx, etc\. have rule boxes\.\) \(you can't use more than 1 vstar power in a game\.\)$/.test(normalized || '')
}

export function isTcgBattleGentleFin(text?: string) {
  return /^once during your turn, if this pokemon is in the active spot, you may put a basic pokemon with 70 hp or less from your discard pile onto your bench\.$/.test(text?.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() || '')
}

export function isTcgBattleDiscardBenchSearchAbility(text?: string) {
  return isTcgBattleLugiaVstarBenchPower(text) || isTcgBattleGentleFin(text)
}

export function hasTcgBattleRuleBox(card: Pick<TcgBattleCardState, 'subtypes'>) {
  return card.subtypes.some((subtype) => ['ex', 'gx', 'v', 'vmax', 'vstar'].includes(subtype.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z]/g, '')))
}

export function getTcgBattleAbilityDeckSearchEffect(text?: string): { sharedKey: string; subtype?: string; requiredSubtype?: string; requiredType?: string; requiredTypes?: string[]; requiredEnergyType?: string; basicEnergyOnly?: boolean; requiredOpponentEnergyLead?: boolean; nameContains?: string; requiredNames?: string[]; requiredBenchNames?: string[]; excludedName?: string; attackNameContains?: string; noRuleBox?: boolean; evolutionOnly?: boolean; count: number; maxHp?: number; firstTurnOnly?: boolean; onlyIfGoesSecond?: boolean; knockoutGate?: boolean; upToCount?: boolean; requiredName?: string; requiredActiveAbilityName?: string; sharedLimit?: boolean; endsTurn?: boolean; putOnTop?: boolean; putOnBench?: boolean; activeOnly?: boolean; benchPlayOnly?: boolean; benchToActiveOnly?: boolean; benchOnly?: boolean; specialConditionGate?: boolean; blockedStatuses?: string[]; energyCard?: boolean; handDiscardCount?: number; attachEnergyFromDeck?: boolean; requiresEmptyHand?: boolean; knockoutAnyGate?: boolean; coinFlip?: boolean; selfDamageCost?: number; selfKnockoutIfEnergyAdded?: boolean } | null {
  if (!text) return null
  const normalized = text.replace(/<[^>]*>/g, ' ').replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (/search (?:your deck|your discard pile|your opponent's discard pile) for .*\b(?:trainer|supporter|stadium|item|pokemon tool)\b/.test(normalized)) return null
  if (normalized === "once during your turn (before your attack), you may search your deck for a pokemon that has δ on its card, show it to your opponent, and put it into your hand. shuffle your deck afterward. you can't use more than 1 delta sign poke-power each turn. this power can't be used if fearow is affected by a special condition.") return { sharedKey: 'delta sign', subtype: 'pokemon', nameContains: 'δ', count: 1, specialConditionGate: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a basic pokemon or evolution card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can\'t be used if nidoqueen is affected by a special condition.') return { sharedKey: 'nidoqueen basic or evolution search', subtype: 'pokemon', count: 1, specialConditionGate: true }
  if (normalized === "once during your turn (before your attack), if any of your pokemon were knocked out during your opponent's last turn, search your deck for any 1 card and put it into your hand. shuffle your deck afterward. this power can't be used if slowking is affected by a special condition.") return { sharedKey: 'slowking knockout search', count: 1, knockoutAnyGate: true, specialConditionGate: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a basic energy card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can\'t be used if aerodactyl is affected by a special condition.') return { sharedKey: 'aerodactyl basic energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, count: 1, specialConditionGate: true }
  const basicEnergyToHand = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:(if this pokemon is (?:in the active spot|your active pokemon)), )?you may search your deck for (?:(?:up to (\d+))|(?:(?:a|an|one|1) ))? ?(basic )?(?:\{([grwlpmdycf])\}|(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless))? energy cards?, (?:(?:reveal|show) (?:it|them)(?: to your opponent)?,? and )?put (?:it|them) into your hand\. (?:then, )?shuffle your deck(?: afterward)?\.(?: this power can't be used if .+ is affected by a special condition\.)?$/)
  if (basicEnergyToHand) {
    const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', d: 'darkness', m: 'metal', y: 'fairy', c: 'colorless' }
    return { sharedKey: 'basic Energy search to hand', subtype: 'energy', energyCard: true, basicEnergyOnly: Boolean(basicEnergyToHand[3]), requiredEnergyType: basicEnergyToHand[4] ? energyTypes[basicEnergyToHand[4]] : basicEnergyToHand[5], count: Number(basicEnergyToHand[2] || 1), upToCount: normalized.includes('up to'), activeOnly: Boolean(basicEnergyToHand[1]), specialConditionGate: /can't be used if .* is affected by a special condition/.test(normalized), sharedLimit: false }
  }
  const damageForTypedEnergy = normalized.match(/^once during your turn(?: \(before your attack\))?, you may put (\d+) damage counters? on this pokemon\. if you do, search your deck for (?:a )?(?:basic )?(?:\{([grwlpmdycf])\}|(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless)) energy card and attach it to this pokemon\. (?:then, )?shuffle your deck(?: afterward)?\.$/)
  if (damageForTypedEnergy) {
    const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', d: 'darkness', m: 'metal', y: 'fairy', c: 'colorless' }
    return {
      sharedKey: 'damage for typed Energy search',
      energyCard: true,
      requiredEnergyType: damageForTypedEnergy[2] ? energyTypes[damageForTypedEnergy[2]] : damageForTypedEnergy[3],
      count: 1,
      sharedLimit: false,
      selfDamageCost: Number(damageForTypedEnergy[1]),
    }
  }
  if (normalized === 'once during your turn, you may search your deck for up to 6 energy cards and attach them to your pokemon in any way you like. then, shuffle your deck. if you use this ability, your turn ends.') {
    return { sharedKey: 'blastoise energy search', energyCard: true, count: 6, upToCount: true, endsTurn: true, sharedLimit: false }
  }
  if (normalized === 'once during your turn, if this pokemon is on your bench, you may search your deck for up to 2 lightning energy cards and attach them to your lightning pokemon in any way you like. then, shuffle your deck. if you searched your deck in this way, this pokemon is knocked out.') {
    return { sharedKey: 'electrode lightning energy search', energyCard: true, requiredEnergyType: 'lightning', count: 2, upToCount: true, benchOnly: true, selfKnockoutIfEnergyAdded: true, sharedLimit: false }
  }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a card. shuffle your deck, then put that card on top of your deck. this power can\'t be used if magcargo is affected by a special condition.') return { sharedKey: 'magcargo top deck search', count: 1, specialConditionGate: true, putOnTop: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for an evolution card. show it to your opponent and put it into your hand. shuffle your deck afterward. this power can\'t be used if dark dragonair is affected by a special condition.') return { sharedKey: 'dark dragonair evolution search', subtype: 'pokemon', evolutionOnly: true, count: 1, activeOnly: true, specialConditionGate: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.') return { sharedKey: 'ribombee basic energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, count: 2, upToCount: true }
  if (normalized === 'once during your turn (before your attack), you may put a card from your hand back on your deck. if you do, search your deck for a basic energy card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can\'t be used if clefable is affected by a special condition.') return { sharedKey: 'clefable basic energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, count: 1, handDiscardCount: 1, specialConditionGate: true }
  if (normalized === 'once during your turn (before your attack), you may choose a card from your hand and put it on top of your deck. then, search your deck for up to 2 basic energy cards, show them to your opponent, and put them into your hand. shuffle your deck afterward. this power can\'t be used if bronzong is affected by a special condition.') return { sharedKey: 'bronzong basic energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, count: 2, upToCount: true, handDiscardCount: 1, specialConditionGate: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a pokemon tool card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can\'t be used if slowking is affected by a special condition.') return { sharedKey: 'slowking tool search', subtype: 'pokemon tool', count: 1, specialConditionGate: true }
  if (normalized === 'when you play this pokemon from your hand onto your bench during your turn, you may search your deck for up to 2 item cards that have the word "rotom" in their name, reveal them, and put them into your hand. then, shuffle your deck.') return { sharedKey: 'rotom item search', subtype: 'item', nameContains: 'rotom', count: 2, upToCount: true, sharedLimit: false, benchPlayOnly: true }
  if (normalized === 'once during your turn, if you have no cards in your hand, you may use this ability. search your deck for a supporter card, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'silvally empty hand supporter search', subtype: 'supporter', count: 1, sharedLimit: false, requiresEmptyHand: true }
  if (normalized === 'once during your turn, you may search your deck for a pokemon tool card, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'greedent tool search', subtype: 'pokemon tool', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn, you may search your deck for a stadium card, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'sawsbuck stadium search', subtype: 'stadium', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn, you may search your deck for a supporter card, reveal it, shuffle your deck, then put that card on top of it.') return { sharedKey: 'altaria supporter top deck', subtype: 'supporter', count: 1, sharedLimit: false, putOnTop: true }
  if (normalized === 'when you play this pokemon from your hand onto your bench, you may search your deck for a supporter card, reveal it, and put it into your hand. shuffle your deck afterward.') return { sharedKey: 'jirachi ex supporter search', subtype: 'supporter', count: 1, sharedLimit: false, benchPlayOnly: true }
  if (normalized === 'when you play this pokemon from your hand onto your bench during your turn, you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.') return { sharedKey: 'oricorio bench basic energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, count: 2, upToCount: true, sharedLimit: false, benchPlayOnly: true }
  if (normalized === 'once during your turn, when you play this pokemon from your hand onto your bench, you may use this ability. look at the top 4 cards of your deck and attach a basic energy card you find there to this pokemon. shuffle the other cards and put them on the bottom of your deck.') return { sharedKey: 'rulers roar bench energy search', subtype: 'energy', energyCard: true, basicEnergyOnly: true, attachEnergyFromDeck: true, count: 1, sharedLimit: false, benchPlayOnly: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a supporter card, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'dragonite supporter search', subtype: 'supporter', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a supporter card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can\'t be used if staraptor fb is affected by a special condition.') return { sharedKey: 'staraptor fb supporter search', subtype: 'supporter', count: 1, sharedLimit: false, activeOnly: true, specialConditionGate: true }
  if (normalized === 'once during your turn, when you put lapras onto your bench from your hand, you may search your deck for a supporter card, show it to your opponent, and put it into your hand. shuffle your deck afterward.') return { sharedKey: 'lapras supporter search', subtype: 'supporter', count: 1, sharedLimit: false, benchPlayOnly: true }
  if (normalized === 'once during your turn, if this pokemon is in the active spot, you may search your deck for up to 2 pokemon tool cards, reveal them, and put them into your hand. then, shuffle your deck.') return { sharedKey: 'oranguru tool search', subtype: 'pokemon tool', count: 2, upToCount: true, sharedLimit: false, activeOnly: true }
  if (normalized === 'once during your turn, you may search your deck for a supporter card, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'gallade supporter search', subtype: 'supporter', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a team aqua pokemon, reveal it, and put it into your hand. shuffle your deck afterward.') return { sharedKey: 'team aqua search', subtype: 'pokemon', nameContains: 'team aqua', count: 1 }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a pokemon that has the nuzzle attack, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'nuzzle search', subtype: 'pokemon', attackNameContains: 'nuzzle', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn, when you put unown from your hand onto your bench, you may search your deck for a darkness energy card, show it to your opponent, and put it into your hand. shuffle your deck afterward.') return { sharedKey: 'unown darkness energy search', subtype: 'energy', energyCard: true, requiredEnergyType: 'darkness', count: 1, benchPlayOnly: true, sharedLimit: false }
  if (normalized === 'once during your turn (before you attack), if you have unown j, unown o, unown i, and unown n on your bench, you may search your deck for a basic pokemon or evolution pokemon card. show that card to your opponent, then put it into your hand. shuffle your deck afterward.') return { sharedKey: 'unown join search', subtype: 'pokemon', requiredBenchNames: ['unownj', 'unowno', 'unowni', 'unownn'], count: 1, sharedLimit: false }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a team plasma card, reveal it, and put it into your hand. shuffle your deck afterward. you may not use an ability with the same name during your turn.') return { sharedKey: 'plasma search', requiredSubtype: 'team plasma', count: 1 }
  if (normalized === 'when you play this pokemon from your hand onto your bench during your turn, you may search your deck for up to 2 pokemon vmax and put them onto your bench. then, shuffle your deck. if you use this ability, your turn ends.') return { sharedKey: 'eternamax', requiredSubtype: 'vmax', count: 2, upToCount: true, sharedLimit: false, benchPlayOnly: true, putOnBench: true, endsTurn: true }
  if (normalized === "once during your turn (before your attack), if you have unown i, unown t, unown e, and unown m on your bench, you may search your deck for a trainer card, show it to your opponent, and put it into your hand. shuffle your deck afterward. you can't use more than 1 item poke-power each turn.") return { sharedKey: 'item poke-power', subtype: 'trainer', requiredBenchNames: ['unowni', 'unownt', 'unowne', 'unownm'], count: 1 }
  if (normalized === 'once during your turn, if your active pokemon has the festival lead ability, you may search your deck for a card and put it into your hand. then, shuffle your deck.') return { sharedKey: 'festival lead search', count: 1, sharedLimit: false, requiredActiveAbilityName: 'festival lead' }
  if (normalized === 'once during your turn, you may search your deck for a pokemon, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'mammoth hauler', count: 1, sharedLimit: false }
  if (normalized === 'search your deck for an energy card and attach it to 1 of your benched pokemon. then, shuffle your deck.') return { sharedKey: 'bouncy-bounce charge', subtype: 'energy', energyCard: true, attachEnergyFromDeck: true, count: 1 }
  if (normalized === 'once during your turn, when this pokemon moves from your bench to the active spot, you may search your deck for up to 3 basic {g} energy cards and attach them to this pokemon. then, shuffle your deck.') return { sharedKey: 'buzzing boost', subtype: 'energy', requiredEnergyType: 'grass', energyCard: true, attachEnergyFromDeck: true, count: 3, upToCount: true, sharedLimit: false, benchToActiveOnly: true }
  if (normalized === 'once during your turn (before your attack), if you have solgaleo in play, you may search your deck for up to 2 energy cards and attach them to your solgaleo or lunala in any way you like. then, shuffle your deck.') return { sharedKey: 'lunala solgaleo energy search', subtype: 'energy', energyCard: true, attachEnergyFromDeck: true, count: 2, upToCount: true, requiredName: 'solgaleo' }
  if (normalized === "once during your turn (before your attack), you may count the total number of energy cards attached to all of your pokemon and all of your opponent's pokemon. if your opponent has more total energy cards attached, you may search your deck for 1 fire energy card and attach it to 1 of your benched pokemon, if any. shuffle your deck afterward. this power can't be used if typhlosion is affected by a special condition.") return { sharedKey: 'energy gap', subtype: 'energy', requiredEnergyType: 'fire', energyCard: true, attachEnergyFromDeck: true, count: 1, sharedLimit: false, specialConditionGate: true, requiredOpponentEnergyLead: true }
  if (normalized === "once during your turn (before your attack), you may put 2 cards from your hand into your deck. then, search your deck for an energy card, show it to your opponent, and put it into your hand. shuffle your deck afterward. this power can't be used if furret is affected by a special condition.") return { sharedKey: 'furret energy search', subtype: 'energy', energyCard: true, handDiscardCount: 2, count: 1, sharedLimit: false, specialConditionGate: true }
  if (normalized === 'once during your turn, you may use this ability. flip a coin. if heads, search your deck for a pokemon, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'guiding dance', subtype: 'pokemon', count: 1, sharedLimit: false, coinFlip: true }
  const namedPokemonSearch = normalized.match(/^once during your turn, you may (?:use this ability\. )?search your deck for an? ([a-z0-9' -]+) pokemon, reveal it, and put it into your hand\. then, shuffle your deck\.$/)
  if (namedPokemonSearch) return { sharedKey: `${namedPokemonSearch[1]} pokemon search`, nameContains: namedPokemonSearch[1], count: 1, sharedLimit: false }
  if (normalized === "you can use this ability only if you go second. once during your first turn (before your attack), you may search your deck for a spewpa and a vivillon, reveal them, and put them into your hand. then, shuffle your deck.") return { sharedKey: 'vivillon spring', requiredNames: ['spewpa', 'vivillon'], count: 2, firstTurnOnly: true, onlyIfGoesSecond: true }
  if (/^when you play this pokemon from your hand onto your bench during your turn, you may search your deck for up to 3 flamigo, reveal them, and put them into your hand\. then, shuffle your deck\.$/.test(normalized)) return { sharedKey: 'insta-flock', nameContains: 'flamigo', count: 3, upToCount: true, sharedLimit: false, benchPlayOnly: true }
  if (/^when you play this pokemon from your hand onto your bench, you may search your deck for up to 3 pokemon-ex \(except for hoopa-ex\), reveal them, and put them into your hand\. shuffle your deck afterward\.$/.test(normalized)) return { sharedKey: 'scoundrel ring', requiredSubtype: 'ex', excludedName: 'hoopa-ex', count: 3, upToCount: true, sharedLimit: false, benchPlayOnly: true }
  if (/^when you play this pokemon from your hand onto your bench during your turn, you may search your deck for a supporter card, reveal it, and put it into your hand\. then, shuffle your deck\.$/.test(normalized)) return { sharedKey: 'supporter search', subtype: 'supporter', count: 1, sharedLimit: false, benchPlayOnly: true }
  if (/^once during your turn, when you play this pokemon from your hand onto your bench, you may use this ability\. search your deck for a supporter card, reveal it, and put it into your hand\. then, shuffle your deck\. you can't use more than 1 ability that has \"last-ditch\" in its name each turn\.$/.test(normalized)) return { sharedKey: 'last-ditch', subtype: 'supporter', count: 1, sharedLimit: true, benchPlayOnly: true }
  if (normalized === "once during your turn (before your attack), you may search your deck for a pokemon that isn't a pokemon-gx or pokemon-ex, reveal it, and put it into your hand. then, shuffle your deck.") return { sharedKey: 'queen’s call', noRuleBox: true, count: 1 }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a pokemon that has the nuzzle attack, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'nuzzly gathering', attackNameContains: 'nuzzle', count: 1 }
  if (/^once during your turn \(before your attack\), you may search your deck for a grass pokemon, show it to your opponent, and put it into your hand\. shuffle your deck afterward\. this power can't be used if sunflora is affected by a special condition\.$/.test(normalized)) return { sharedKey: 'sunshine grace', subtype: 'grass', count: 1, sharedLimit: false, specialConditionGate: true }
  if (normalized === 'you must discard 2 cards from your hand in order to use this ability. once during your turn, you may search your deck for a galarian perrserker, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'evolution roar', nameContains: 'galarian perrserker', count: 1, sharedLimit: false }
  if (/^once during your turn \(before your attack\), you may search your deck for a pokemon, reveal it, and put it into your hand\. shuffle your deck afterward\.$/.test(normalized)) return { sharedKey: 'floral scent', subtype: 'pokemon', count: 1, sharedLimit: false }
  if (/^once during your turn \(before your attack\), you may search your deck for a dragon pokemon, reveal it, and put it into your hand\. shuffle your deck afterward\.$/.test(normalized)) return { sharedKey: 'dragon call', requiredType: 'dragon', count: 1, sharedLimit: false }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a fairy pokemon, reveal it, and put it into your hand. then, shuffle your deck.') return { sharedKey: 'illuminate', requiredType: 'fairy', count: 1, sharedLimit: false }
  if (/^once during your turn \(before your attack\), you may search your deck for a lightning or metal pokemon, show it to your opponent, and put it into your hand\. shuffle your deck afterward\. this power can't be used if magnezone is affected by a special condition\.$/.test(normalized)) return { sharedKey: 'magnetic search', requiredTypes: ['lightning', 'metal'], count: 1, sharedLimit: false, specialConditionGate: true }
  if (/^once during your turn, you may search your deck for a card and put it into your hand\. then, shuffle your deck\. you can't use more than 1 quick search ability each turn\.$/.test(normalized)) return { sharedKey: 'quick search', count: 1 }
  if (/^once during your turn \(before your attack\), you may choose any 1 card from your deck and put it into your hand\. shuffle your deck afterward\. you can't use more than 1 quick search pok[eé]-power each turn\. this power can't be used if pidgeot is affected by a special condition\.$/.test(normalized)) return { sharedKey: 'quick search', count: 1, specialConditionGate: true }
  if (/^once during your turn, you may search your deck for a rapid strike card, reveal it, and put it into your hand\. then, shuffle your deck\. you can't use more than 1 rapid strike search ability each turn\.$/.test(normalized)) return { sharedKey: 'rapid strike search', subtype: 'rapid strike', count: 1 }
  if (/^once during your turn \(before your attack\), you may search your deck for a grass pokemon, show it to your opponent, and put it into your hand\. shuffle your deck afterward\. this power can't be used if beedrill is affected by a special condition\.$/.test(normalized)) return { sharedKey: 'beedrill flutter wings', subtype: 'grass', count: 1, sharedLimit: false, specialConditionGate: true }
  if (/^once during your turn(?: \(before your attack\))?, you may search your deck for a grass pokemon, reveal it, and put it into your hand\. then, shuffle your deck\.$/.test(normalized)) return { sharedKey: 'grass pokemon search', subtype: 'grass', count: 1 }
  if (/^once during your turn \(before your attack\), you may search your deck for an evolution card\. show it to your opponent and put it into your hand\. shuffle your deck afterward\. this power can't be used if dark dragonair is asleep, confused, or paralyzed\.$/.test(normalized)) return { sharedKey: 'evolutionary light', evolutionOnly: true, count: 1, sharedLimit: false, activeOnly: true, blockedStatuses: ['asleep', 'confused', 'paralyzed'] }
  if (/^once during your turn, you may search your deck for up to 2 evolution \{m\} pokemon, reveal them, and put them into your hand\. then, shuffle your deck\.$/.test(normalized)) return { sharedKey: 'metallic signal', requiredType: 'metal', evolutionOnly: true, count: 2, upToCount: true }
  if (/^once during your first turn, you may search your deck for up to 3 \{c\} pokemon with 100 hp or less, reveal them, and put them into your hand\. then, shuffle your deck\. you can't use more than 1 fan call ability during your turn\.$/.test(normalized)) return { sharedKey: 'fan call', subtype: 'colorless', count: 3, maxHp: 100, firstTurnOnly: true }
  if (/^once during your turn \(before your attack\), if 1 of your pokemon-gx or pokemon-ex was knocked out during your opponent's last turn, you may search your deck for up to 2 cards and put them into your hand\. then, shuffle your deck\. you can't use more than 1 cat walk ability each turn\.$/.test(normalized)) return { sharedKey: 'cat walk', count: 2, knockoutGate: true, upToCount: true }
  if (/^once during your turn \(before your attack\), if you have garchomp in play, you may search your deck for a card and put it into your hand\. then, shuffle your deck\.$/.test(normalized)) return { sharedKey: 'lucario garchomp search', count: 1, requiredName: 'garchomp', sharedLimit: false }
  if (/^once during your turn \(before your attack\), if team magma's mightyena is your active pokemon, you may search your deck for a pokemon with team magma in its name, show it to your opponent, and put it into your hand\. shuffle your deck afterward\. this power can't be used if team magma's mightyena is affected by a special condition\.$/.test(normalized)) return { sharedKey: 'team magma call for help', count: 1, nameContains: 'team magma', sharedLimit: false, activeOnly: true, specialConditionGate: true }
  if (/^once during your turn, you may search your deck for an item card, reveal it, and put it into your hand\. then, shuffle your deck\. if you use this ability, your turn ends\.$/.test(normalized)) return { sharedKey: 'dream gift', count: 1, endsTurn: true }
  if (/^once during your turn, if this pokemon is in the active spot, you may use this ability\. search your deck for a card\. shuffle your deck, then put that card on top of it\.$/.test(normalized)) return { sharedKey: 'crobat top search', count: 1, activeOnly: true, putOnTop: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a card. shuffle your deck, then put that card on top of it.') return { sharedKey: 'diving search', count: 1, sharedLimit: false, putOnTop: true }
  if (normalized === 'once during your turn (before your attack), you may search your deck for a card, shuffle your deck, then put that card on top of it.') return { sharedKey: 'smooth over', count: 1, sharedLimit: false, putOnTop: true }
  return null
}

export function getTcgBattleTopDeckPickCount(text?: string) {
  if (!text) return 0
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const discardRestPick = normalized.match(/^once during your turn \(before your attack\), you may look at the top (\d+) cards? of your deck, choose 1 of them, and put it into your hand\. discard the other \d+ cards?\. this power can't be used if .+ is affected by a special condition\.$/)
  if (discardRestPick) return Number(discardRestPick[1])
  if (/^once during your turn \(before your attack\), you may look at the top 4 cards of your deck, choose 1 of them, and put it into your hand\. put the 3 other cards on the bottom of your deck in any order\. this power can't be used if metagross is affected by a special condition\.$/.test(normalized)) return 4
  if (normalized === "once during your turn (before your attack), if jirachi is your active pokemon, you may look at the top 5 cards of your deck, choose 1 of them, and put it into your hand. shuffle your deck afterward. jirachi and your other active pokemon, if any, are now asleep. this power can't be used if jirachi is affected by a special condition.") return 5
  return Number((/^once during your turn \(before your attack\), you may look at the top 2 cards of your deck, choose 1 of them, and put it into your hand\. put the other card on the bottom of your deck\. this power can't be used if uxie is affected by a special condition\. you can't use more than 1 trade off poke-power each turn\.$/.test(normalized) ? 2 : undefined) || normalized.match(/^once during your turn(?: \(before your attack\))?, you may look at the top (\d+) cards? of your deck, choose 1 of them, and put it into your hand\. discard the other \d+ cards?\.$/)?.[1] || normalized.match(/^once during your turn(?: \(before your attack\))?, you may look at the top (\d+) cards? of your deck, choose 1 of them, and put it into your hand\. put the other card back on top of your deck\.$/)?.[1] || normalized.match(/^once during your turn, if this pokemon is in the active spot, you may look at the top (\d+) cards? of your deck and put 1 of them into your hand\. put the other card back on top of your deck\.$/)?.[1] || normalized.match(/^once during your turn(?: \(before your attack\))?, you may look at the top (\d+) cards? of your deck and put 1 of them into your hand\. (?:discard the other cards?(?: into your discard pile)?|put the other cards? on the bottom of your deck|put the other card back on top of your deck)\.$/)?.[1] || (getTcgBattleTopDeckSearchSubtype(normalized) ? 6 : 0) || (/^once during your turn, if this pokemon is in the active spot, you may look at the top 2 cards of your deck and put 1 of them into your hand\. put the other card in the lost zone\.$/.test(normalized) ? 2 : 0))
}

export function isTcgBattleJirachiWishMaker(name: string | undefined, text: string | undefined) {
  return normalizeTcgBattleAbilityCardName(name || '') === 'jirachi' && getTcgBattleTopDeckPickCount(text) === 5 && normalizeTcgBattleAbilityText(text || '').includes('jirachi and your other active pokemon')
}

export function applyTcgBattleJirachiWishMakerSleep(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string) {
  const events = state[sideKey].front.filter((card) => card.currentHp > 0).flatMap((card) => applyTcgBattleStatusConditions(
    state,
    sideKey,
    sourceId,
    card.instanceId,
    [{ target: card.instanceId === sourceId ? 'self' : 'ownActive', statuses: ['asleep'] }],
    true,
  ))
  state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
  return events.map((event) => state[event.targetSide].front.find((card) => card.instanceId === event.targetId)?.name).filter(Boolean)
}

export function getTcgBattleTopDeckSearchSubtype(text?: string) {
  if (!text) return undefined
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (normalized === 'once during your turn, if this pokemon is in the active spot, you may look at the top 6 cards of your deck, reveal a pokemon you find there, and put it into your hand. shuffle the other cards back into your deck.') return 'pokemon'
  return undefined
}

export function getTcgBattleDiscardEnergyAttachEffect(text?: string): { energyType: string; target: 'bench' | 'self' | 'anyOwn'; sharedKey?: string; requiredName?: string; specialConditionGate?: boolean; allowedTypes?: string[]; count?: number; benchToActiveOnly?: boolean; activeOnly?: boolean; repeatable?: boolean; noRuleBoxTarget?: boolean; noAutomaticUse?: boolean; damageCounterTarget?: boolean; coinFlip?: boolean; requiredDiscardEnergy?: string; requiredDiscardBasicEnergy?: boolean; recoverBasicEnergy?: boolean; discardAttachedEnergy?: boolean; requiredHandBasicEnergy?: boolean; requiredHandEnergy?: boolean; requiredMegaFirePokemon?: boolean; requiredTargetType?: string; requiredEthanBench?: boolean; selfKnockout?: boolean; opponentRemainingPrizesAtMost?: number } | null {
  if (!text) return null
  const normalized = text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (normalized === "once during your turn, if your opponent has 4 or fewer prize cards remaining, you may attach a basic {f} energy card from your discard pile to this pokemon.") return { energyType: 'fighting', target: 'self', recoverBasicEnergy: true, opponentRemainingPrizesAtMost: 4 }
  if (normalized === "once during your turn (before your attack), you may flip a coin. if heads, search your deck for a psychic energy card and attach it to 1 of your pokemon with unown in its name. shuffle your deck afterward. this power can be used even if unown is asleep, confused, or paralyzed.") return { energyType: 'psychic', target: 'anyOwn', requiredName: 'unown', coinFlip: true }
  const genericDeckEnergySearch = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:(if this pokemon is (?:in the active spot|your active pokemon)), )?(?:you may (?:use this ability\. )?)?search your deck for (?:up to )?(?:(\d+) )?(?:a )?(?:basic )?(?:\{([grwlpmdycf])\}|(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless))? energy cards?,? (?:reveal (?:it|them),? and )?(?:attach (?:it|them) to (?:this pokemon|1 of your (?:benched )?pokemon|your pokemon in any way you like)|put (?:it|them) into your hand)\. (?:then,? )?shuffle your deck(?: afterward)?\.$/)
  if (genericDeckEnergySearch) {
    const typeCodes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' }
    const energyType = genericDeckEnergySearch[3] ? typeCodes[genericDeckEnergySearch[3]] : genericDeckEnergySearch[4] || 'any'
    return {
      energyType,
      target: normalized.includes('attach it to this pokemon') || normalized.includes('attach them to this pokemon') ? 'self' : 'anyOwn',
      count: Number.parseInt(genericDeckEnergySearch[2] || '1', 10),
      activeOnly: Boolean(genericDeckEnergySearch[1]),
      noAutomaticUse: true,
    }
  }
  const topDeckEnergySearch = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:(if this pokemon is (?:in the active spot|your active pokemon)), )?you may (?:use this ability\. )?(?:look at|reveal) (?:the )?top (\d+) cards? (?:of|in) your deck\b([\s\S]*)$/)
  const topDeckEnergyTail = topDeckEnergySearch?.[3] || ''
  const topDeckEnergyTypeText = topDeckEnergyTail.match(/\{([grwlpmdycf])\} energy cards?|\b(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless) energy cards?/)
  const topDeckEnergyAttach = Boolean(topDeckEnergySearch && /energy cards?/.test(topDeckEnergyTail) && /attach /.test(topDeckEnergyTail) && /\bto (?:this pokemon|1 of your|your pokemon|your [a-z0-9{}' -]+ pokemon)/.test(topDeckEnergyTail))
  const topDeckEnergyHand = Boolean(topDeckEnergySearch && /energy cards?/.test(topDeckEnergyTail) && /put (?:it|them|those cards) into your hand/.test(topDeckEnergyTail))
  if (topDeckEnergySearch && (topDeckEnergyAttach || topDeckEnergyHand)) {
    const typeCodes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' }
    const maximumFromText = Number.parseInt(topDeckEnergyTail.match(/(?:up to|choose up to) (\d+) (?:basic )?(?:\{[grwlpmdycf]\}|grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless)? energy cards?/)?.[1] || '', 10)
    const energyCount = topDeckEnergyHand && /(?:an|a|one) energy card/.test(topDeckEnergyTail) ? 1 : Math.min(Number.parseInt(topDeckEnergySearch[2], 10), maximumFromText || Number.parseInt(topDeckEnergySearch[2], 10))
    return {
      energyType: topDeckEnergyTypeText?.[1] ? typeCodes[topDeckEnergyTypeText[1]] : topDeckEnergyTypeText?.[2] || 'any',
      target: 'anyOwn',
      count: energyCount,
      activeOnly: Boolean(topDeckEnergySearch[1]),
      specialConditionGate: /can't be used if .* is affected by a special condition/.test(normalized),
      noAutomaticUse: true,
    }
  }
  if (normalized === 'once during your turn, you may attach up to 3 basic energy cards from your discard pile to your {l} pokemon in any way you like. if you use this ability, this pokemon is knocked out.') return { energyType: 'lightning', target: 'anyOwn', count: 3, recoverBasicEnergy: true, requiredTargetType: 'lightning', selfKnockout: true }
  if (normalized === 'once during your turn (before your attack), you may flip a coin. if heads, search your deck for a basic energy card and attach it to 1 of your pokemon. shuffle your deck afterward.') return { energyType: 'any', target: 'anyOwn', coinFlip: true }
  if (normalized === "once during your turn (before your attack), if electrode is your active pokemon, you may flip a coin. if heads, choose a lightning energy card from your discard pile and attach it to 1 of your pokemon. this power can't be used if electrode is affected by a special condition.") return { energyType: 'lightning', target: 'anyOwn', requiredName: 'electrode', specialConditionGate: true, activeOnly: true, coinFlip: true, requiredDiscardEnergy: 'lightning' }
  if (normalized === 'once during your turn (before your attack), you may attach a lightning energy card from your discard pile to 1 of your benched pokemon.') return { energyType: 'lightning', target: 'bench', requiredDiscardEnergy: 'lightning' }
  if (normalized === "once during your turn (before your attack), you may flip a coin. if heads, attach 1 basic energy card from your hand to 1 of your benched pokemon. this power can't be used if bellossom is affected by a special condition.") return { energyType: 'any', target: 'bench', requiredName: 'bellossom', specialConditionGate: true, coinFlip: true, requiredHandBasicEnergy: true }
  if (normalized === 'once during your turn, you may attach a basic energy card from your discard pile to 1 of your pokemon.') return { energyType: 'any', target: 'anyOwn', recoverBasicEnergy: true }
  if (/^once during your turn \(before your attack\), if burmy (?:plant|sandy) cloak is your active pokemon, you may search your discard pile for a basic (?:grass|fighting) energy card and attach it to burmy (?:plant|sandy) cloak\.$/.test(normalized)) {
    const plantCloak = normalized.includes('burmy plant cloak')
    return { energyType: plantCloak ? 'grass' : 'fighting', target: 'self', requiredName: plantCloak ? 'burmy plant cloak' : 'burmy sandy cloak', activeOnly: true, recoverBasicEnergy: true }
  }
  if (normalized === 'once during your turn, you may attach a basic energy card from your hand to 1 of your pokemon.') return { energyType: 'any', target: 'anyOwn', requiredHandBasicEnergy: true }
  if (normalized === 'as often as you like during your turn, if you have any {r} mega evolution pokemon ex in play, you may use this ability. attach a basic {r} energy card from your hand to 1 of your benched {r} pokemon.') return { energyType: 'fire', target: 'bench', repeatable: true, requiredHandBasicEnergy: true, requiredMegaFirePokemon: true, requiredTargetType: 'fire' }
  if (normalized === "once during your turn, you may attach up to 2 basic {r} energy cards from your hand to 1 of your benched ethan's pokemon.") return { energyType: 'fire', target: 'bench', count: 2, requiredHandBasicEnergy: true, requiredEthanBench: true }
  if (normalized === 'once during your turn, you may use this ability. attach a basic lightning energy card from your discard pile to 1 of your pokemon.') return { energyType: 'lightning', target: 'anyOwn', recoverBasicEnergy: true }
  if (normalized === 'once during your turn (before your attack), if this pokemon is your active pokemon, you may attach a fire energy card from your hand to 1 of your dragon pokemon.') return { energyType: 'fire', target: 'anyOwn', requiredName: 'dragon', activeOnly: true }
  const handEnergyAttach = normalized.match(/^once during your turn(?: \(before your attack\))?, (?:(if this pokemon is (?:in the active spot|your active pokemon)), )?(?:you may (?:use this ability\. )?)?attach (?:up to (\d+) )?(?:a |an |one )?(basic )?(?:(?:\{[grwlpmdycf]\}|(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless)) )?energy cards? from your hand to (this pokemon|your active pokemon|1 of your (?:benched )?(?:\{[grwlpmdycf]\} )?pokemon|your pokemon in any way you like|1 of your [a-z0-9' -]+)\.(?: this power can't be used if .* is affected by a special condition\.)?$/)
  if (handEnergyAttach) {
    const energyTypeCodes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' }
    const energyType = handEnergyAttach[4] ? energyTypeCodes[handEnergyAttach[4]] : handEnergyAttach[5] || 'any'
    const targetText = handEnergyAttach[6]
    const target = targetText === 'this pokemon' ? 'self' : targetText.includes('benched') ? 'bench' : 'anyOwn'
    const namedTarget = targetText.match(/^1 of your ([a-z0-9' -]+)$/)?.[1]
    const requiredName = namedTarget && !/^(?:benched )?(?:\{[grwlpmdycf]\} )?pokemon$/.test(namedTarget) ? namedTarget.replace(/^benched /, '').replace(/^\{[grwlpmdycf]\} /, '') : undefined
    return {
      energyType,
      target,
      count: Number(handEnergyAttach[2] || 1),
      requiredHandBasicEnergy: true,
      activeOnly: Boolean(handEnergyAttach[1]),
      specialConditionGate: /this power can't be used if .* is affected by a special condition/.test(normalized),
      requiredName,
    }
  }
  if (normalized === "once during your turn (before your attack), you may search your discard pile for a fire energy card and attach it to 1 of your pokemon. if you do, put 1 damage counter on that pokemon. this power can't be used if typhlosion is affected by a special condition.") return { energyType: 'fire', target: 'anyOwn', requiredName: 'typhlosion', specialConditionGate: true, damageCounterTarget: true }
  if (normalized === 'once during your turn, you may attach a basic lightning energy card from your discard pile to 1 of your pokemon.') return { energyType: 'lightning', target: 'anyOwn', recoverBasicEnergy: true }
  if (/^as often as you like during your turn(?: \(before your attack\))?, you may attach (?:a darkness energy card|a \{d\} energy card) from your hand to 1 of your pokemon\.$/.test(normalized)) return { energyType: 'darkness', target: 'self', repeatable: true, requiredHandEnergy: true }
  if (normalized === "as often as you like during your turn, you may attach a grass energy card from your hand to 1 of your pokemon that doesn't have a rule box (pokemon v, pokemon-gx, etc. have rule boxes).") return { energyType: 'grass', target: 'self', repeatable: true, noRuleBoxTarget: true, requiredHandEnergy: true }
  const repeatableHandEnergyAttach = normalized.match(/^as often as you like during your turn(?: \(before your attack\))?, you may attach (?:a )?(?:basic )?(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless|\{[grwlpmdycf]\}) energy card from your hand to 1 of your pokemon\.$/)
  if (repeatableHandEnergyAttach) {
    const energyTypeNames: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' }
    const energyType = repeatableHandEnergyAttach[1].replace(/[{}]/g, '')
    return { energyType: energyTypeNames[energyType] || energyType, target: 'anyOwn', repeatable: true, requiredHandEnergy: true }
  }
  if (normalized === 'as often as you like during your turn, you may attach a basic {r} energy card from your hand to 1 of your pokemon.') return { energyType: 'fire', target: 'anyOwn', repeatable: true, requiredHandEnergy: true }
  if (normalized === "once during your turn (before your attack), if yanmega is your active pokemon, you may search your discard pile for a grass energy card and attach it to yanmega. this power can't be used if yanmega is affected by a special condition.") {
    return { energyType: 'grass', target: 'self', requiredName: 'yanmega', specialConditionGate: true, activeOnly: true }
  }
  if (/^once during your turn \(before your attack\), you may attach a fire energy card from your discard pile to 1 of your benched pokemon\. this power can't be used if (?:blaziken|typhlosion) is affected by a special condition\.$/.test(normalized)) {
    return { energyType: 'fire', target: 'bench', specialConditionGate: true }
  }
  if (/^once during your turn \(before your attack\), you may search your discard pile for a lightning energy card and attach it to electivire\. this power can't be used if electivire is affected by a special condition\.$/.test(normalized)) {
    return { energyType: 'lightning', target: 'self', requiredName: 'electivire', specialConditionGate: true }
  }
  if (/^once during your turn \(before your attack\), if trapinch is your active pokemon, you may search your discard pile for a basic fighting card and attach it to trapinch\.$/.test(normalized)) {
    return { energyType: 'fighting', target: 'self', requiredName: 'trapinch', activeOnly: true }
  }
  if (normalized === 'you can use this ability only if you have no supporter cards in your discard pile. once during your turn, you may attach a fighting energy card from your discard pile to 1 of your pokemon.') {
    return { energyType: 'fighting', target: 'self' }
  }
  if (/^once during your turn, you may attach a darkness energy card from your discard pile to this pokemon\. you can't use more than 1 direflame wings ability each turn\.$/.test(normalized)) {
    return { energyType: 'darkness', target: 'self', sharedKey: 'direflame wings' }
  }
  const typedAttach = normalized.match(/^once during your turn, you may attach (?:a basic \{([grwlpmdycf])\} energy card from your discard pile to (?:1 of your (?:benched pokemon|lunatone)|this pokemon)|a psychic energy card from your discard pile to 1 of your lunatone)\.$/)
  if (typedAttach) {
    const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', f: 'fighting', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless' }
    const requiredName = normalized.includes('lunatone') ? 'lunatone' : undefined
    return { energyType: typedAttach[1] ? energyTypes[typedAttach[1]] : 'psychic', target: normalized.includes('benched pokemon') ? 'bench' : 'self', requiredName }
  }
  if (/^once during your turn(?: \(before your attack\))?, you may attach a basic energy card from your discard pile to this pokemon\.$/.test(normalized)) {
    return { energyType: 'any', target: 'self' }
  }
  if (/^once during your turn, you may attach a fire energy card, a fighting energy card, or 1 of each from your discard pile to your pokemon in any way you like\.$/.test(normalized)) {
    return { energyType: 'any', target: 'self', allowedTypes: ['fire', 'fighting'], count: 2 }
  }
  if (/^once during your turn, when this pokemon moves from your bench to the active spot, you may attach up to 2 fire energy cards from your discard pile to it\.$/.test(normalized)) {
    return { energyType: 'fire', target: 'self', count: 2, benchToActiveOnly: true }
  }
  return null
}

export function resolveTcgBattleSalamenceTopEnergy(state: TcgBattleState, sideKey: TcgBattleSide, source: TcgBattleCardState | undefined, ability: NonNullable<TcgBattleCardState['abilities']>[number] | undefined, abilityIndex: number): string | undefined {
  const side = state[sideKey]
  const salamenceText = "once during your turn (before your attack), you may reveal the top card of your deck. if that card is a basic energy card, attach it to 1 of your pokemon. if that card isn't a basic energy card, discard it. this power can't be used if salamence is affected by a special condition."
  const magcargoText = "once during your turn (before your attack), you may discard the top card of your deck. if it's a basic energy card, attach it to 1 of your pokemon."
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const isSalamence = normalizeTcgBattleAbilityCardName(source?.name || '') === 'salamence' && text === salamenceText
  const isMagcargo = normalizeTcgBattleAbilityCardName(source?.name || '') === 'magcargo-gx' && text === magcargoText
  if (!source || !ability || !isSalamence && !isMagcargo) return 'That top-deck Energy Ability is unavailable.'
  if (isSalamence && source.statusConditions?.length) return 'Salamence cannot use this Power while affected by a Special Condition.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return `${source.name} has no usable Abilities while an opposing Ability suppresses it.`
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return `${source.name} has already used this Ability this turn.`
  const revealed = side.deck.shift()
  if (!revealed) return 'There are no cards left in the deck to reveal.'
  const energyName = revealed.name.toLowerCase().replace(/^basic\s+/, '')
  const energyType = energyName.match(/^(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/)?.[1]
  const isBasicEnergy = Boolean(energyType && (revealed.name.toLowerCase().startsWith('basic ') || revealed.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')))
  if (isBasicEnergy && energyType) {
    side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
    side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[energyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless']
    state.log.unshift(`${source.name}'s ${ability.name} revealed ${revealed.name} and added it to the shared Energy pool.`)
  } else {
    side.discard.push(createTcgBattleCardState(revealed, side.discard.length))
    state.log.unshift(`${source.name}'s ${ability.name} revealed ${revealed.name}, which was not a Basic Energy, and discarded it.`)
  }
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: isBasicEnergy ? 'energyAttach' : 'deckDiscard' }
  return undefined
}

export function startTcgBattleRegidragoVstar(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "during your turn, you may discard the top 7 cards of your deck. then, put up to 2 cards from your discard pile into your hand. (you can't use more than 1 vstar power in a game.)"
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'regidrago vstar' || text !== expected) return 'Regidrago VSTAR’s Legacy Star is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (side.usedVstarPower) return 'You have already used a VSTAR Power this game.'
  if (side.deck.length === 0) return 'There are no cards left in the deck to discard.'

  const milled = side.deck.splice(0, 7)
  side.discard.push(...milled.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
  side.usedVstarPower = true
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'regidragoVstarPending' }
  state.log.unshift(`${source.name}'s ${ability.name} discarded ${milled.length} card${milled.length === 1 ? '' : 's'} from the top of the deck. Choose up to 2 cards from the discard pile to return to hand.`)
  return null
}

export function resolveTcgBattleRegidragoVstar(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, selectedDiscardIds: string[]): string | null {
  const side = state[sideKey]
  const pending = state.lastAction
  if (pending?.abilityEffect !== 'regidragoVstarPending' || pending.side !== sideKey || pending.frontId !== sourceId || pending.abilityIndex !== abilityIndex) return 'There is no pending Legacy Star choice to resolve.'
  if (selectedDiscardIds.length > 2 || new Set(selectedDiscardIds).size !== selectedDiscardIds.length || selectedDiscardIds.some((id) => !side.discard.some((card) => card.instanceId === id))) return 'Choose up to two cards from your discard pile.'
  const recovered = selectedDiscardIds.map((id) => side.discard.find((card) => card.instanceId === id)!).filter(Boolean)
  for (const card of recovered) side.discard.splice(side.discard.findIndex((discarded) => discarded.instanceId === card.instanceId), 1)
  side.hand.push(...recovered)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: pending.abilityName, abilityIndex, abilityEffect: 'draw' }
  state.log.unshift(`Legacy Star returned ${recovered.length} card${recovered.length === 1 ? '' : 's'} from the discard pile to hand.`)
  return null
}

export function applyTcgBattleRotomVstar(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, selectedIds: string[]): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "during your turn, you may use this ability. discard any number of cards from your hand. then, draw that many cards. (you can't use more than 1 vstar power in a game.)"
  if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'rotom vstar' || text !== expected) return 'Conversion Star is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (side.usedVstarPower) return 'You have already used a VSTAR Power this game.'
  if (selectedIds.length > side.hand.length || new Set(selectedIds).size !== selectedIds.length || selectedIds.some((id) => !side.hand.some((card) => card.instanceId === id))) return 'Choose any number of different cards from your hand to discard.'
  const discarded = side.hand.filter((card) => selectedIds.includes(card.instanceId))
  side.hand = side.hand.filter((card) => !selectedIds.includes(card.instanceId))
  side.discard.push(...discarded)
  const drawn = drawTcgBattleCards(side.deck, Math.min(discarded.length, side.deck.length))
  for (const card of drawn) {
    const index = side.deck.findIndex((deckCard) => deckCard.id === card.id)
    if (index >= 0) side.deck.splice(index, 1)
  }
  side.hand.push(...drawn)
  side.usedVstarPower = true
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'discardHandDraw' }
  state.log.unshift(`${source.name}'s ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} and drew ${drawn.length}.`)
  return null
}

export function applyTcgBattleZacianPsychicEnergy(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = 'once during your turn, you may search your deck for a psychic energy card and attach it to 1 of your pokemon. then, shuffle your deck. if you use this ability, your turn ends.'
  if (!source || !ability || text !== expected) return 'Roar of the Sword is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Roar of the Sword has already been used this turn.'
  if (side.selectedEnergy?.toLowerCase() !== 'psychic' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'Select Psychic Energy and leave room in the shared Energy pool.'
  const energyIndex = side.deck.findIndex((card) => card.name.toLowerCase().includes('psychic energy') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
  if (energyIndex < 0) return 'There is no Basic Psychic Energy in your deck.'
  side.deck.splice(energyIndex, 1)
  side.energy += 1
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  shuffleTcgBattleDeck(side)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'turnEnd' }
  state.log.unshift(`${source.name}'s ${ability.name} searched for Psychic Energy, added 1 to the shared pool, and ended the turn.`)
  return null
}

export function applyTcgBattleZacianIntrepidSword(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().replace(/\{m\}/g, 'metal').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "once during your turn, you may look at the top 3 cards of your deck and attach any number of metal energy cards you find there to this pokemon. put the other cards into your hand. if you use this ability, your turn ends."
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'zacian v' || !ability || text !== expected) return 'Intrepid Sword is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Intrepid Sword has already been used this turn.'
  if (side.deck.length === 0) return 'There are no cards left in the deck for Intrepid Sword.'
  const lookedAt = side.deck.splice(0, Math.min(3, side.deck.length))
  let attachedCount = 0
  const handCards = lookedAt.filter((card) => {
    if (card.name.toLowerCase() !== 'metal energy' || side.energy + attachedCount >= TCG_BATTLE_FORMATS[state.format].energyCap) return true
    attachedCount += 1
    return false
  })
  side.energy += attachedCount
  side.hand.push(...handCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'turnEnd' }
  state.log.unshift(`${source.name}'s ${ability.name} added ${attachedCount} Metal Energy to the shared pool and put ${handCards.length} other cards into the hand. The turn ended.`)
  return null
}

export function applyTcgBattleClaydolCosmicPower(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number, handCardIds: string[]): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "once during your turn (before your attack), you may choose up to 2 cards from your hand and put them on the bottom of your deck in any order. if you do, draw cards until you have 6 cards in your hand. this power can't be used if claydol is affected by a special condition."
  if (!source || source.name.toLowerCase() !== 'claydol' || !ability || text !== expected) return 'Cosmic Power is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.statusConditions?.length) return 'Claydol cannot use Cosmic Power while affected by a Special Condition.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Claydol has already used Cosmic Power this turn.'
  const selected = handCardIds.map((id) => side.hand.find((card) => card.instanceId === id))
  if (handCardIds.length < 1 || handCardIds.length > 2 || selected.some((card) => !card) || new Set(handCardIds).size !== handCardIds.length) return 'Choose one or two cards from your hand to put on the bottom of the deck.'
  const bottomedIds = new Set(handCardIds)
  const bottomedCards = selected.filter((card): card is NonNullable<typeof card> => Boolean(card))
  side.hand = side.hand.filter((card) => !bottomedIds.has(card.instanceId))
  side.deck.push(...bottomedCards.map(toTcgBattleCardSummary))
  const drawCount = Math.min(Math.max(0, 6 - side.hand.length), side.deck.length)
  const drawn = drawTcgBattleCards(side.deck, drawCount)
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
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'refillDraw' }
  state.log.unshift(`${source.name}'s ${ability.name} put ${bottomedCards.length} card${bottomedCards.length === 1 ? '' : 's'} on the bottom of the deck and drew ${drawn.length} cards.`)
  return null
}

export function applyTcgBattleToxtricitySinisterSurge(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, targetId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const target = side.back.find((card) => card.instanceId === targetId && card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'darkness'))
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = 'once during your turn, you may use this ability. search your deck for a basic {d} energy card and attach it to 1 of your benched {d} pokemon. then, shuffle your deck. if you attached energy to a pokemon in this way, place 2 damage counters on that pokemon.'
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'toxtricity' || !ability || text !== expected || !target) return 'Sinister Surge is unavailable or has no eligible Benched Darkness Pokémon.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Toxtricity has already used Sinister Surge this turn.'
  if (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'There is no room in the shared Energy pool for Darkness Energy.'
  const energyIndex = side.deck.findIndex((card) => card.name.toLowerCase() === 'darkness energy' && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
  if (energyIndex < 0) return 'There is no Basic Darkness Energy in the deck.'
  side.deck.splice(energyIndex, 1)
  shuffleTcgBattleDeck(side)
  side.energy += 1
  side.selectedEnergy = 'Darkness'
  applyTcgBattleOpponentEnergyAttachmentDamage(state, sideKey, 1)
  applyTcgBattleDarkraiEnergyZoneDamage(state, sideKey, 1)
  applyTcgBattleEnergyAttachmentAbilities(state, sideKey, 1)
  applyTcgBattleEnergyZoneAsleepAbility(state, sideKey, 1)
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  target.currentHp -= 20
  recordDamageEvent(state, { sourceId, targetId, targetSide: sideKey, damage: 20, reason: 'ability' })
  if (target.currentHp <= 0) {
    const targetIndex = side.back.findIndex((card) => card.instanceId === targetId)
    if (targetIndex >= 0) {
      side.back.splice(targetIndex, 1)
      side.discard.push(...(target.evolutionStack || []).map((card, index) => createTcgBattleCardState(card, side.discard.length + index)), createTcgBattleCardState(toTcgBattleCardSummary(target), side.discard.length + (target.evolutionStack?.length || 0)))
      compactTcgBattleBoard(side)
    }
  }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityIndex, abilityEffect: 'energyAttach' }
  state.log.unshift(`${source.name}'s ${ability.name} attached a Basic Darkness Energy to Benched ${target.name} (+1 shared Energy) and put 2 damage counters on it${target.currentHp <= 0 ? ', Knocking it Out' : ''}.`)
  return null
}

export function applyTcgBattleFeraligatrDoubleSwitch(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, ownBenchId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const opposingSideKey = sideKey === 'player' ? 'opponent' : 'player'
  const opposingSide = state[opposingSideKey]
  const source = side.front.find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ownReplacement = ownBenchId ? side.back.find((card) => card.instanceId === ownBenchId && card.currentHp > 0) : undefined
  const opposingReplacement = opposingSide.back.filter((card) => card.currentHp > 0).sort((a, b) => b.currentHp - a.currentHp)[0]
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "once during your turn (before your attack), if feraligatr is your active pokemon and if your opponent has any benched pokemon, your opponent switches his or her active pokemon with 1 of his or her benched pokemon. either way, if you have any benched pokemon, switch feraligatr with 1 of them. this power can't be used if feraligatr is affected by a special condition."
  if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'feraligatr' || !ability || text !== expected || side.front[0]?.instanceId !== sourceId) return 'Feraligatr’s Power is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.statusConditions?.length) return 'Feraligatr cannot use this Power while affected by a Special Condition.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Feraligatr has already used this Power this turn.'
  if (!opposingSide.front[0] || !ownReplacement && !opposingReplacement) return 'At least one player needs a Benched Pokémon to switch.'
  if (side.back.some((card) => card.currentHp > 0) && !ownReplacement) return 'Choose one of your Benched Pokémon.'
  if (ownReplacement && !swapTcgBattleCards(state, sideKey, source, ownReplacement.instanceId, true)) return 'Choose one of your Benched Pokémon.'
  if (opposingReplacement && !swapTcgBattleCards(state, opposingSideKey, opposingSide.front[0], opposingReplacement.instanceId, true)) return 'The opposing side no longer has a legal Bench replacement.'
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, targetId: ownReplacement?.instanceId || opposingReplacement?.instanceId, abilityName: ability.name, abilityIndex, abilityEffect: 'switch' }
  state.log.unshift(`${source.name}'s ${ability.name} switched both Active Pokémon with Benched Pokémon. The opposing side chose its healthiest replacement automatically.`)
  return null
}

export function applyLatiasPsychicAttach(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  if (!source || !ability || source.name.toLowerCase() !== 'latias' || text !== 'once during your turn, you may attach a psychic energy card from your hand to 1 of your latios.') return 'Latias’s Ability is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Latias has already used this Ability this turn.'
  if (side.selectedEnergy?.toLowerCase() !== 'psychic' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'Select Psychic Energy and leave room in the shared Energy pool.'
  if (![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().startsWith('latios'))) return 'There is no Latios in play to receive the Energy.'
  const energyIndex = side.hand.findIndex((card) => card.name.toLowerCase().includes('psychic energy') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
  if (energyIndex < 0) return 'There is no Basic Psychic Energy in your hand.'
  side.hand.splice(energyIndex, 1)
  side.energy += 1
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'energyAttach' }
  state.log.unshift(`${source.name}'s ${ability.name} attached a Basic Psychic Energy from hand to Latios (+1 shared Energy). The individual attachment is abstracted.`)
  return null
}

export function applyMagnezoneMetalAcceleration(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = 'once during your turn, you may look at the top 6 cards of your deck and attach any number of metal energy cards you find there to your pokemon in any way you like. shuffle the other cards back into your deck.'
  if (!source || !ability || source.name.toLowerCase() !== 'magnezone' || text !== expected) return 'Magnezone’s Magnetic Circuit is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Magnezone has already used this Ability this turn.'
  if (side.selectedEnergy?.toLowerCase() !== 'metal' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap) return 'Select Metal Energy and leave room in the shared Energy pool.'
  const top = side.deck.slice(0, 6)
  const energyIndices = top.map((card, index) => ({ card, index })).filter(({ card }) => card.name.toLowerCase().includes('metal energy') || card.types.some((type) => type.toLowerCase() === 'metal') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'energy'))
  const attachedCount = Math.min(energyIndices.length, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
  if (attachedCount < 1) return 'There is no Metal Energy among the top six cards or room in the shared Energy pool.'
  const attached = new Set(energyIndices.slice(0, attachedCount).map(({ index }) => index))
  side.deck.splice(0, top.length, ...top.filter((_, index) => !attached.has(index)))
  side.energy += attachedCount
  source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
  shuffleTcgBattleDeck(side)
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'energyAttach' }
  state.log.unshift(`${source.name}'s ${ability.name} found ${attachedCount} Metal Energy among the top ${top.length} cards and added them to the shared pool. Other cards were shuffled back into the deck; individual attachments are abstracted.`)
  return null
}

export function applyZamazentaShieldStar(state: TcgBattleState, sideKey: TcgBattleSide, sourceId: string, abilityIndex: number): string | null {
  const side = state[sideKey]
  const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
  const ability = source?.abilities?.[abilityIndex]
  const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
  const expected = "during your turn, you may use this ability. during your opponent's next turn, all of your pokemon take 100 less damage from attacks from your opponent's pokemon (after applying weakness and resistance). (this includes pokemon that come into play during this turn or during your opponent's next turn.) (you can't use more than 1 vstar power in a game.)"
  if (!source || !ability || text !== expected || normalizeTcgBattleAbilityCardName(source.name) !== 'zamazenta vstar') return 'Shield Star is unavailable.'
  if (isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
  if (side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
  side.usedVstarPower = true
  side.temporaryAttackDamageReduction = { damageReduction: 100, turnNumber: sideKey === 'player' ? state.turnNumber : state.turnNumber + 1 }
  state.lastAction = { id: randomUUID(), side: sideKey, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'teamDamageReduction' }
  state.log.unshift(`${source.name}'s ${ability.name} reduces attack damage to all of its owner's Pokémon by 100 during the opponent's next turn.`)
  return null
}
