import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomInt, randomUUID } from 'node:crypto'
import {
  getTcgBattleRemainingPrizeCount,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  hasTcgBattleRecentRuleBoxKnockout,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleAbilitySuppressedByShadyTail,
  normalizeTcgBattleEnergyType,
  getTcgBattleWinner,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleCardSummary,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  shuffleHandToDeckBottomAndDrawFour,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
  isTcgBattleUnownTell,
  isTcgBattleUnownLaugh,
  isTcgBattleUnownHelp,
  isTcgBattleUnownQuicken,
  isTcgBattleUnownGive,
  isTcgBattleDarkSlowkingCunning,
  isTcgBattleDarkSlowkingCunningNoFlip,
  isTcgBattleMankeyPeek,
  isTcgBattleUnownObserve,
  isTcgBattleUnownXray,
  isTcgBattleUnownIncrease,
  isTcgBattleUnownCSearch,
  isTcgBattleKabutoReviveFriends,
  isTcgBattleOmanyteFossil,
  isTcgBattleBeldumMagneticCall,
  hasTcgBattleUnownGiveBench,
} from './card-events'
import { applyTcgBattleOpponentEnergyAttachmentDamage } from './energy-abilities'
import {
  requirePlayerPromotionIfNeeded,
  resolveTcgBattleUnownHelp,
  hasTcgBattleUnownHelpBench,
  applyTcgBattleUnownQuicken,
} from './turn-effects'
import {
  getTcgBattleDirectAbilityDraw,
  applyTcgBattleDirectDrawAftermath,
  isTcgBattleEachPlayerDrawAbility,
  getTcgBattleDiscardHandDraw,
  getTcgBattleVstarSearchCount,
  isTcgBattleGentleFin,
  isTcgBattleDiscardBenchSearchAbility,
  hasTcgBattleRuleBox,
  getTcgBattleAbilityDeckSearchEffect,
  getTcgBattleTopDeckPickCount,
  isTcgBattleJirachiWishMaker,
  applyTcgBattleJirachiWishMakerSleep,
  getTcgBattleTopDeckSearchSubtype,
  getTcgBattleDiscardEnergyAttachEffect,
  resolveTcgBattleSalamenceTopEnergy,
  startTcgBattleRegidragoVstar,
  resolveTcgBattleRegidragoVstar,
  applyTcgBattleRotomVstar,
  applyTcgBattleZacianPsychicEnergy,
  applyTcgBattleZacianIntrepidSword,
  applyTcgBattleClaydolCosmicPower,
  applyTcgBattleToxtricitySinisterSurge,
  applyTcgBattleFeraligatrDoubleSwitch,
  applyLatiasPsychicAttach,
  applyMagnezoneMetalAcceleration,
  applyZamazentaShieldStar,
} from './draw-abilities'
import { afterPlayerFreeEvolution } from './evolution'
import { getTcgPvpSideName, settleTcgPvpAction } from './pvp-turns'
import {
  isTcgBattleSlakingLazyBlowAbility,
  applyTcgBattleSlakingLazyBlow,
  isTcgBattleBlisseyKindEggAbility,
  applyTcgBattleBlisseyKindEgg,
} from './evolution-triggers'
import { afterPlayerAction } from './opponent-turn'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleUseDrawAbility(
  sourceId: string,
  abilityIndex: number,
  expectedRevision?: number,
  discardCardIds?: string | string[],
  searchDeckIndices?: number[],
  useEnergySearch = false,
  useBenchSearch = false,
  handDeckSwapCardId?: string,
  useEnergyHandDraw = false,
  useDiscardFightingAttach = false,
  useHandReveal = false,
  useDiscardBenchSearch = false,
  shuffleOpponentDeckForCunning = false,
  mankeyPeekChoice?: 'ownDeck' | 'opponentDeck' | 'randomOpponentHand' | 'bugRadar' | 'bugRadarOrder' | 'jellicentDeepSeaDraw' | 'jellicentDeepSeaBottom' | 'talonflameSkyHunt' | 'sandFlapSelf' | 'sandFlapOpponent' | 'chandelureDeckDiscard' | 'slakingLazyBlow' | 'blisseyKindEgg' | 'salamenceTopEnergy' | 'magcargoTopEnergy' | 'slowkingOwnOrder' | 'slowkingOpponentOrder' | 'krookodileEnergyDiscard' | 'sableyeTopDeckDiscard' | 'aipomDeckBottom' | 'malamarDualPeek' | 'spiritombBuildingSpite' | 'gothitelleDeckSift' | 'kingdraHandBottom' | 'unownEEntryDraw' | 'regidragoVstar' | 'regidragoVstarResolve' | 'rotomVstar' | 'zacianPsychicEnergy' | 'zacianIntrepidSword' | 'claydolCosmicPower' | 'toxtricitySinisterSurge' | 'feraligatrDoubleSwitch' | 'zamazentaShieldStar' | 'latiasPsychicAttach' | 'magnezoneMetalAcceleration',
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const source = [...side.front, ...side.back, ...side.hand].find((card) => card.instanceId === sourceId && card.currentHp > 0)
        if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
        const ability = source?.abilities?.[abilityIndex]
        const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
        if (mankeyPeekChoice === 'jellicentDeepSeaBottom') {
          const pending = state.lastAction
          const selectedId = Array.isArray(discardCardIds) ? discardCardIds[0] : discardCardIds
          if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'jellicent' || pending?.abilityEffect !== 'handBottomPending' || pending.side !== viewerSide || pending.frontId !== sourceId || pending.abilityIndex !== abilityIndex || pending.abilityName !== ability.name) return 'Deep Sea Draw is no longer pending.'
          if (selectedId) {
            const index = side.hand.findIndex((card) => card.instanceId === selectedId)
            if (index < 0) return 'Choose a card that is still in your hand.'
            side.deck.push(toTcgBattleCardSummary(side.hand.splice(index, 1)[0]))
          }
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'draw' }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} finished Jellicent's Deep Sea Draw${selectedId ? ' by putting a card on the bottom of their deck' : ''}.`)
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'talonflameSkyHunt') {
          const expected = "once during your turn, you may use this ability. flip a coin. if heads, discard a random card from your opponent's hand."
          const otherSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'talonflame' || text?.replace(/\s+/g, ' ').trim() !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Sky Hunt is unavailable this turn.'
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          const discarded = result === 'heads' && otherSide.hand.length ? otherSide.hand.splice(randomInt(0, otherSide.hand.length), 1)[0] : undefined
          if (discarded) otherSide.discard.push(discarded)
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Talonflame's Sky Hunt and flipped ${result}${discarded ? `, discarding ${discarded.name} from the opponent's hand` : result === 'heads' ? ', but the opponent had no cards to discard' : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'draw' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'zacianPsychicEnergy') {
          const error = applyTcgBattleZacianPsychicEnergy(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide)
          return undefined
        }
        if (mankeyPeekChoice === 'zacianIntrepidSword') {
          const error = applyTcgBattleZacianIntrepidSword(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide)
          return undefined
        }
        if (mankeyPeekChoice === 'claydolCosmicPower') {
          const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          const error = applyTcgBattleClaydolCosmicPower(state, viewerSide, sourceId, abilityIndex, selectedIds)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'toxtricitySinisterSurge') {
          const error = applyTcgBattleToxtricitySinisterSurge(state, viewerSide, sourceId, handDeckSwapCardId || '', abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'unownEEntryDraw') {
          const expected = 'when you play unown [e] from your hand, your opponent may shuffle his or her hand into his or her deck and then draw 4 cards. either way, you may shuffle your hand into your deck and draw 4 cards.'
          if (!source || !ability) return 'Unown E has no usable Ability here.'
          if (!source || normalizeTcgBattleAbilityCardName(source.name).replace(/[^a-z0-9]/g, '') !== 'unowne' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== sourceId || source.playedToBenchTurn !== state.turnNumber) return 'Unown E can only use this effect when played from your hand.'
          side.deck.push(...side.hand.map(toTcgBattleCardSummary))
          side.hand = []
          shuffleTcgBattleDeck(side)
          const drawn = drawTcgBattleCards(side.deck, 4).map((card, index) => createTcgBattleCardState(card, index))
          side.hand.push(...drawn)
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Unown E's ${ability.name} to shuffle their hand into their deck and draw ${drawn.length} cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'feraligatrDoubleSwitch') {
          const error = applyTcgBattleFeraligatrDoubleSwitch(state, viewerSide, sourceId, handDeckSwapCardId || '', abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'zamazentaShieldStar') {
          const error = applyZamazentaShieldStar(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'latiasPsychicAttach') {
          const error = applyLatiasPsychicAttach(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'magnezoneMetalAcceleration') {
          const error = applyMagnezoneMetalAcceleration(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'rotomVstar') {
          const selected = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          const error = applyTcgBattleRotomVstar(state, viewerSide, sourceId, abilityIndex, selected)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'regidragoVstar') {
          const error = startTcgBattleRegidragoVstar(state, viewerSide, sourceId, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'regidragoVstarResolve') {
          const selected = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          const error = resolveTcgBattleRegidragoVstar(state, viewerSide, sourceId, abilityIndex, selected)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'kingdraHandBottom') {
          const expected = 'once during your turn, you may have either player shuffle their hand and put it on the bottom of their deck. if that player put any cards on the bottom of their deck in this way, they draw 4 cards.'
          const vivillonExpected = 'once during your turn, you may use this ability. your opponent shuffles their hand and puts it on the bottom of their deck. if they put any cards on the bottom of their deck in this way, they draw 4 cards.'
          const targetSideKey = searchDeckIndices?.[0] === 0 ? viewerSide : searchDeckIndices?.[0] === 1 ? viewerSide === 'player' ? 'opponent' : 'player' : undefined
          const kingdraEffect = normalizeTcgBattleAbilityCardName(source?.name || '') === 'kingdra' && text === expected
          const vivillonEffect = normalizeTcgBattleAbilityCardName(source?.name || '') === 'vivillon' && text === vivillonExpected && targetSideKey === (viewerSide === 'player' ? 'opponent' : 'player')
          if (!source || !ability || !kingdraEffect && !vivillonEffect || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || searchDeckIndices?.length !== 1 || !targetSideKey || state[targetSideKey].hand.length === 0 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'That Pokémon cannot use its hand-bottoming Ability for the selected player.'
          const drawnCount = shuffleHandToDeckBottomAndDrawFour(state[targetSideKey])
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to shuffle ${targetSideKey === viewerSide ? 'their' : `${getTcgPvpSideName(state, targetSideKey)}'s`} hand to the bottom of the deck and draw ${drawnCount} cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'gothitelleDeckSift') {
          const expected = "once during your turn, you may look at the top 2 cards of your opponent's deck and put 1 of them back. put the other card on the bottom of their deck."
          const targetSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          const chosenIndex = searchDeckIndices?.[0]
          if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'gothitelle' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || targetSide.deck.length < 2 || (chosenIndex !== 0 && chosenIndex !== 1) || searchDeckIndices?.length !== 1 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Gothitelle cannot use this Ability now.'
          const [first, second] = targetSide.deck.splice(0, 2)
          const kept = chosenIndex === 0 ? first : second
          const bottomed = chosenIndex === 0 ? second : first
          targetSide.deck.unshift(kept)
          targetSide.deck.push(bottomed)
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Gothitelle's ${ability.name} to keep one card on top of the opponent's deck and put the other on the bottom.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'reveal', privateRevealedCardNames: [first.name, second.name] }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'spiritombBuildingSpite') {
          const expected = 'once during your turn (before your attack), you may put 1 damage counter on this pokemon.'
          if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'spiritomb' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Spiritomb cannot use Building Spite now.'
          source.currentHp = Math.max(0, source.currentHp - 10)
          recordDamageEvent(state, { sourceId, targetId: sourceId, targetSide: viewerSide, damage: 10, reason: 'ability' })
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Spiritomb's ${ability.name} to put 1 damage counter on Spiritomb.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'malamarDualPeek') {
          const expected = "once during your turn, you may look at the top card of your opponent's deck. if you do, look at the top card of your deck."
          const opponent = state[viewerSide === 'player' ? 'opponent' : 'player']
          if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'malamar' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || !side.deck.length || !opponent.deck.length || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Malamar cannot use this Ability now.'
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Malamar's ${ability.name} to inspect the top card of each deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'reveal', privateRevealedCardNames: [opponent.deck[0].name, side.deck[0].name] }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'aipomDeckBottom') {
          const expected = "once during your turn (before your attack), you may put the top card of your opponent's deck on the bottom of their deck without looking at it."
          const opponent = state[viewerSide === 'player' ? 'opponent' : 'player']
          const usageKey = `${abilityIndex}:${ability?.name || ''}`
          if (!source || normalizeTcgBattleAbilityCardName(source.name) !== 'aipom' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || !opponent.deck.length || source.abilityUses?.[usageKey] === state.turnNumber) return 'Aipom cannot use this Ability now.'
          const topCard = opponent.deck.shift()!
          opponent.deck.push(topCard)
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Aipom's ${ability!.name} to put the opponent's top card on the bottom of their deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability!.name, abilityEffect: 'deckBottom' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'salamenceTopEnergy' || mankeyPeekChoice === 'magcargoTopEnergy') {
          const error = resolveTcgBattleSalamenceTopEnergy(state, viewerSide, source, ability, abilityIndex)
          if (error) return error
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'slakingLazyBlow') {
          if (!source || !ability || !isTcgBattleSlakingLazyBlowAbility(source, abilityIndex)) return 'That Slaking Ability is unavailable.'
          if (!side.front.some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Lazy Blow requires an Active Slaking that has not used this Power this turn.'
          applyTcgBattleSlakingLazyBlow(state, viewerSide, source, abilityIndex, ability.name)
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (mankeyPeekChoice === 'blisseyKindEgg') {
          if (!source || !ability || !isTcgBattleBlisseyKindEggAbility(source, abilityIndex) || !source.evolutionStack?.some((card) => normalizeTcgBattleAbilityCardName(card.name) === 'happiny')) return 'Kind Egg requires a Blissey that evolved from Happiny.'
          if (source.statusConditions?.length) return 'Blissey cannot use Kind Egg while affected by a Special Condition.'
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Kind Egg has already been used this turn.'
          const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          if (!selectedIds.length || new Set(selectedIds).size !== selectedIds.length || selectedIds.some((id) => !side.hand.some((card) => card.instanceId === id)) || selectedIds.length > Math.min(side.energy, side.hand.length)) return 'Choose 1 to the shared Energy count of cards from your hand for Kind Egg.'
          applyTcgBattleBlisseyKindEgg(state, viewerSide, source, abilityIndex, ability.name, selectedIds)
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        const pitchPyukumuku = normalizeTcgBattleAbilityCardName(source?.name || '') === 'pyukumuku' && text?.replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is in your hand, you may reveal it and put it on the bottom of your deck. if you do, draw a card. you can't use more than 1 pitch a pyukumuku ability each turn."
        const sourceIsInHand = side.hand.some((card) => card.instanceId === sourceId)
        const electabuzzBottomDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'electabuzz' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if electabuzz is an evolved pokemon, you may draw a card from the bottom of your deck. this power can't be used if electabuzz is affected by a special condition." && Boolean(source?.evolutionStack?.length) && !source?.statusConditions?.length && side.deck.length > 0
        const jellicentDeepSeaDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'jellicent' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn, you may use this ability. draw a card. if you do, you may put a card from your hand on the bottom of your deck.'
        const directDraw = electabuzzBottomDraw || jellicentDeepSeaDraw ? { count: 1, activeBonus: 0, activeOnly: false, knockoutGate: false, specialConditionGate: false, shared: false, endsTurn: false } : getTcgBattleDirectAbilityDraw(text)
        const krookodileEnergyDiscard = mankeyPeekChoice === 'krookodileEnergyDiscard' && ((source?.name.toLowerCase() === 'krookodile' && text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may flip a coin. if heads, discard an energy attached to your opponent's active pokemon.") || (source?.name.toLowerCase() === 'rampardos ex' && text === "once during your turn, if this pokemon is in the active spot, you may use this ability. flip a coin. if heads, discard an energy from your opponent's active pokemon."))
        if (directDraw?.requiredHandSize !== undefined && side.hand.length !== directDraw.requiredHandSize) return 'ONE can only be used when you have exactly 1 card in your hand.'
        if (directDraw?.maximumHandSize !== undefined && side.hand.length > directDraw.maximumHandSize) return 'This Ability can only be used below its printed hand-size limit.'
        if (directDraw?.requiredBenchNames?.some((requiredName) => !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === requiredName))) return 'ONE requires Unown O, Unown N, and Unown E on your Bench.'
        const giratinaLetLoose = normalizeTcgBattleAbilityCardName(source?.name || '') === 'giratina' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn, when you put giratina from your hand onto your bench, you may use this power. each player shuffles his or her hand into his or her deck and draws up to 4 cards. (you draw your cards first).'
        const marshadowLetLoose = normalizeTcgBattleAbilityCardName(source?.name || '') === 'marshadow' && text?.replace(/\s+/g, ' ').trim() === 'when you play this pokemon from your hand onto your bench during your turn, you may have each player shuffle their hand into their deck and draw 4 cards.'
        const metagrossExHandShuffle = normalizeTcgBattleAbilityCardName(source?.name || '') === 'metagross ex' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if metagross ex is your active pokemon, you may use this power. each player shuffles his or her hand into his or her deck. then, each player draws 4 cards. this power can't be used if metagross ex is affected by a special condition." && (side.hand.length + side.deck.length > 0 || (viewerSide === 'player' ? state.opponent : state.player).hand.length + (viewerSide === 'player' ? state.opponent : state.player).deck.length > 0)
        const unownDDraw = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unownd' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), if unown d is on your bench, you may flip a coin. if heads, each player may draw a card. (you draw your card first.)'
        const opponentHandShuffleDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'gothitelle' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is in the active spot, you may have your opponent shuffle their hand into their deck and draw 3 cards."
        const claydolHandDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'claydol' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if claydol is your active pokemon, you may shuffle your hand into your deck. then, draw a number of cards equal to the number of cards in your opponent's hand. this power can't be used if claydol is affected by a special condition."
        const eachPlayerDraw = Boolean(unownDDraw || giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle || isTcgBattleEachPlayerDrawAbility(text))
        if (giratinaLetLoose && (!side.back.some((card) => card.instanceId === sourceId) || source?.playedToBenchTurn !== state.turnNumber)) return 'Let Loose can only be used when Giratina is played from your hand onto the Bench.'
        if (marshadowLetLoose && (!side.back.some((card) => card.instanceId === sourceId) || source?.playedToBenchTurn !== state.turnNumber)) return 'Let Loose can only be used when Marshadow is played from your hand onto the Bench.'
        if (metagrossExHandShuffle && (!side.front.some((card) => card.instanceId === sourceId) || source?.statusConditions?.length)) return 'Metagross ex must be Active and free of Special Conditions to use this Ability.'
        if (unownDDraw && !side.back.some((card) => card.instanceId === sourceId)) return 'Unown D must be on your Bench to use this Ability.'
        if (opponentHandShuffleDraw && (!side.front.some((card) => card.instanceId === sourceId) || state[viewerSide === 'player' ? 'opponent' : 'player'].hand.length === 0 && state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0)) return 'Gothitelle must be Active and the opponent must have cards in hand or deck.'
        if (claydolHandDraw && (!side.front.some((card) => card.instanceId === sourceId) || source?.statusConditions?.length || side.hand.length + side.deck.length === 0 || state[viewerSide === 'player' ? 'opponent' : 'player'].hand.length === 0)) return 'Claydol needs to be Active, free of Special Conditions, and able to draw cards.'
        const sandFlap = normalizeTcgBattleAbilityCardName(source?.name || '') === 'flygon' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may choose either player. that player shuffles his or her hand into his or her deck and draws 4 cards.'
        const sandFlapTargetSideKey = mankeyPeekChoice === 'sandFlapOpponent' ? viewerSide === 'player' ? 'opponent' : 'player' : viewerSide
        if (sandFlap && (!['sandFlapSelf', 'sandFlapOpponent'].includes(mankeyPeekChoice || '') || state[sandFlapTargetSideKey].hand.length === 0 && state[sandFlapTargetSideKey].deck.length === 0)) return 'Choose a player with cards in hand or deck for Sand Flap.'
        const ultraBeastDiscard = text === 'once during your turn (before your attack), you may discard an ultra beast card from your hand. if you do, draw 3 cards.'
        const radiantGreninjaDiscard = normalizeTcgBattleAbilityCardName(source?.name || '') === 'radiant greninja' && text === 'you must discard an energy card from your hand in order to use this ability. once during your turn, you may draw 2 cards.'
        const salazzleFireDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'salazzle' && text === 'once during your turn (before your attack), you may discard a fire energy card from your hand. if you do, draw 3 cards.'
        const madPartyDiscard = text === 'you must discard a pokemon that has the mad party attack from your hand in order to use this ability. once during your turn, you may draw 2 cards.'
        const evolutionRoar = text === 'you must discard 2 cards from your hand in order to use this ability. once during your turn, you may search your deck for a galarian perrserker, reveal it, and put it into your hand. then, shuffle your deck.'
        const mindHat = text === 'once during your turn, you may use this ability. each player discards a card from their hand. (your opponent discards first.)'
        const wingBuzz = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ninjask' && text?.replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if this pokemon is your active pokemon, you may discard a card from your hand. if you do, discard the top card of your opponent's deck."
        const chandelureDeckDiscard = mankeyPeekChoice === 'chandelureDeckDiscard' && normalizeTcgBattleAbilityCardName(source?.name || '') === 'chandelure' && text === "once during your turn, you may discard the top card of your opponent's deck."
        const ninetalesFireDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ninetales' && text === "once during your turn (before your attack), you may discard a fire energy card from your hand. if you do, draw 3 cards. this power can't be used if ninetales is affected by a special condition."
        const discardAndDraw = Boolean(text && (/once during your turn/.test(text) && /discard (?:a|\d+) cards? from your hand/.test(text) && /draw (?:a|one|\d+) cards?/.test(text) || ultraBeastDiscard || madPartyDiscard || evolutionRoar || mindHat || wingBuzz || ninetalesFireDraw || radiantGreninjaDiscard || salazzleFireDraw))
        const darkKadabraMatterExchange = text === "once during your turn (before your attack), you may discard a card from your hand in order to draw a card. this power can't be used if dark kadabra is asleep, confused, or paralyzed."
        if (darkKadabraMatterExchange && source?.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Dark Kadabra cannot use Matter Exchange while Asleep, Confused, or Paralyzed.'
        const discardDrawMatch = text?.match(/draw (a|one|\d+) cards?/)
        const discardDrawCount = radiantGreninjaDiscard ? 2 : ultraBeastDiscard || ninetalesFireDraw || salazzleFireDraw ? 3 : discardDrawMatch ? discardDrawMatch[1] === 'a' || discardDrawMatch[1] === 'one' ? 1 : Number(discardDrawMatch[1]) : 0
        if (wingBuzz && (!side.front.some((card) => card.instanceId === sourceId) || side.hand.length === 0 || state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0)) return 'Wing Buzz requires Active Ninjask, a card in your hand, and a card in the opponent’s deck.'
        const discardCount = Number(text?.match(/discard (\d+) cards from your hand/)?.[1] || 1)
        const discardHandEffect = getTcgBattleDiscardHandDraw(text)
        const discardHandDraw = Boolean(discardHandEffect)
        const vstarSearchCount = getTcgBattleVstarSearchCount(text)
        const lilligantVstarSearch = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'hisuianlilligantvstar' && vstarSearchCount === 5
        const discardBenchSearch = useDiscardBenchSearch && isTcgBattleDiscardBenchSearchAbility(text)
        const gentleFin = discardBenchSearch && isTcgBattleGentleFin(text)
        if (gentleFin && !side.front.some((card) => card.instanceId === sourceId)) return 'Gentle Fin can only be used while Alomomola is Active.'
        const abilityDeckSearch = getTcgBattleAbilityDeckSearchEffect(text)
        if (abilityDeckSearch?.requiredOpponentEnergyLead && state[viewerSide === 'player' ? 'opponent' : 'player'].energy <= side.energy) return 'Your opponent must have more Energy in the shared pool for Typhlosion to use Evolutionary Thunder.'
        if (abilityDeckSearch?.benchPlayOnly && (source?.playedToBenchTurn !== state.turnNumber || state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== sourceId)) return 'This Ability can only be used when its Pokémon is played from your hand onto the Bench.'
        const searchCount = vstarSearchCount ?? (abilityDeckSearch?.count ?? null)
        const searchDeck = searchCount !== null
        const energyAttachFromDeckMatch = text?.match(/^once during your turn(?: \(before your attack\))?, you may search your deck for (?:a )?(?:basic )?(?:\{([grwlpmdycf])\}|(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless)) energy card and attach it to (?:this pokemon|starmie)\. then, shuffle your deck(?: afterward)?\.(?: this power can't be used if starmie is affected by a special condition\.)?$/)
        const energyAttachFromDeck = energyAttachFromDeckMatch ? [energyAttachFromDeckMatch[0], energyAttachFromDeckMatch[1] || ({ grass: 'g', fire: 'r', water: 'w', lightning: 'l', psychic: 'p', fighting: 'f', metal: 'm', darkness: 'd', fairy: 'y', colorless: 'c' } as Record<string, string>)[energyAttachFromDeckMatch[2]] ] as RegExpMatchArray : null
        const clefairyMoonWatch = normalizeTcgBattleAbilityCardName(source?.name || '') === 'clefairy' && text === 'once during your turn, if this pokemon is in the active spot, for each of your benched clefairy, you may search your deck for a psychic energy card and attach it to that clefairy. then, shuffle your deck.' && side.front.some((card) => card.instanceId === source?.instanceId) && side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'clefairy')
        const charizardEnergySearch = text === 'once during your turn (before your attack), you may put 2 damage counters on this pokemon. if you do, search your deck for up to 2 fire energy cards and attach them to this pokemon. then, shuffle your deck.'
        const incineroarEnergySearch = normalizeTcgBattleAbilityCardName(source?.name || '') === 'incineroar-gx' && text === 'once during your turn (before your attack), you may put 3 damage counters on this pokemon. if you do, search your deck for up to 3 darkness energy cards and attach them to this pokemon. then, shuffle your deck.'
        const delphoxEnergySearch = Boolean(useEnergySearch && source?.name.toLowerCase() === 'delphox break' && text === 'once during your turn (before your attack), you may search your deck for a fire energy card and attach it to 1 of your pokemon. shuffle your deck afterward.')
        const leafeonEnergySearch = Boolean(useEnergySearch && source?.name.toLowerCase() === 'leafeon v' && text === 'once during your turn, you may search your deck for a grass energy card and attach it to 1 of your pokemon. then, shuffle your deck. if you use this ability, your turn ends.')
        const rillaboomEnergySearch = /^once during your turn, you may search your deck for up to 2 (?:grass|\{g\}) energy cards and attach them to 1 of your pokemon\. then, shuffle your deck\.$/.test(text || '')
        const forretressEnergySearch = text === 'once during your turn, you may search your deck for up to 5 basic {g} energy cards and attach them to your pokemon in any way you like. then, shuffle your deck. if you searched your deck in this way, this pokemon is knocked out.'
        const aromatissePsychicEnergySearch = source?.name.toLowerCase() === 'aromatisse' && text === 'once during your turn, you may use this ability. search your deck for up to 2 basic {p} energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const eldegossBasicEnergySearch = source?.name.toLowerCase() === 'eldegoss' && text === 'once during your turn, you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const galarianBirdEnergy = source?.name.toLowerCase() === 'galarian moltres' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 darkness energy cards from your hand to this pokemon.' || source?.name.toLowerCase() === 'darkrai ◇' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach 2 darkness energy cards from your hand to it.' ? 'darkness' : source?.name.toLowerCase() === 'galarian zapdos' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 fighting energy cards from your hand to this pokemon.' ? 'fighting' : source?.name.toLowerCase() === 'galarian articuno' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 psychic energy cards from your hand to this pokemon.' || source?.name.toLowerCase() === 'giratina ◇' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach 2 psychic energy cards from your hand to it.' ? 'psychic' : null
        const galarianBirdBenchPower = Boolean(galarianBirdEnergy && source?.playedToBenchTurn === state.turnNumber && state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === sourceId)
        const ribombeeHoneyGather = source?.name.toLowerCase() === 'ribombee' && text === 'once during your turn (before your attack), you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const solgaleoMetalEnergySearch = source?.name.toLowerCase() === 'solgaleo' && text === 'once during your turn, if this pokemon is on your bench, you may use this ability. search your deck for up to 2 basic metal energy cards and attach them to this pokemon. then, shuffle your deck.'
        const giratinaBrokenSpaceBellow = source?.name.toLowerCase() === 'giratina ex' && text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to this pokemon. if you use this ability, your turn ends.'
        const gardevoirPsyShadow = source?.name.toLowerCase() === 'gardevoir' && text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to the {p} pokemon in the active spot.'
        const magnetonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source?.name || '') === 'magneton' && text === 'once during your turn, you may take a {l} energy from your energy zone and attach it to this pokemon.'
        const hydreigonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source?.name || '') === 'hydreigon' && text === 'once during your turn, you may take 2 {d} energy from your energy zone and attach it to this pokemon. if you do, do 30 damage to this pokemon.'
        const energyZoneAttach = text?.match(/^once during your turn, if this pokemon is in the active spot, you may take a \{([grwlpmdycf])\} energy from your energy zone and attach it to 1 of your \{([grwlpmdycf])\} pokemon\.$/) || (giratinaBrokenSpaceBellow || gardevoirPsyShadow || magnetonEnergyZoneAttach || hydreigonEnergyZoneAttach ? [giratinaBrokenSpaceBellow ? 'broken-space-bellow' : gardevoirPsyShadow ? 'psy-shadow' : magnetonEnergyZoneAttach ? 'magneton-energy-zone-attach' : 'hydreigon-energy-zone-attach', magnetonEnergyZoneAttach ? 'l' : hydreigonEnergyZoneAttach ? 'd' : 'p', magnetonEnergyZoneAttach ? 'l' : hydreigonEnergyZoneAttach ? 'd' : 'p'] as RegExpMatchArray : null)
        const energySearchMatch = text?.match(/^once during your turn, if this pokemon is (?:in the active spot|your active pokemon), you may search your deck for up to (\d+) basic \{([grwlpmdycf])\} energy cards?, reveal them, and put them into your hand\. then, shuffle your deck\.$/) || (galarianBirdBenchPower ? ['galarian bird bench energy', '2', ({ psychic: 'p', fighting: 'f', darkness: 'd' } as Record<string, string>)[galarianBirdEnergy!] ] as RegExpMatchArray : ribombeeHoneyGather ? ['ribombee honey gather', '2', ({ grass: 'g', fire: 'r', water: 'w', lightning: 'l', psychic: 'p', metal: 'm', darkness: 'd', fairy: 'y', colorless: 'c', fighting: 'f' } as Record<string, string>)[side.selectedEnergy?.toLowerCase() || ''] || 'c'] as RegExpMatchArray : clefairyMoonWatch ? ['clefairy moon watch', String(side.back.filter((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'clefairy').length), 'p'] as RegExpMatchArray : energyAttachFromDeck ? [energyAttachFromDeck[0], '1', energyAttachFromDeck[1]] as RegExpMatchArray : energyZoneAttach ? [energyZoneAttach[0], hydreigonEnergyZoneAttach ? '2' : '1', energyZoneAttach[1]] as RegExpMatchArray : delphoxEnergySearch ? ['delphox energy acceleration', '1', 'r'] as RegExpMatchArray : leafeonEnergySearch ? ['leafeon energy acceleration', '1', 'g'] as RegExpMatchArray : charizardEnergySearch ? ['charizard energy acceleration', '2', 'r'] as RegExpMatchArray : incineroarEnergySearch ? ['incineroar energy acceleration', '3', 'd'] as RegExpMatchArray : rillaboomEnergySearch ? ['rillaboom energy acceleration', '2', 'g'] as RegExpMatchArray : forretressEnergySearch ? ['forretress energy acceleration', '5', 'g'] as RegExpMatchArray : null)
        const energySearch = useEnergySearch ? energySearchMatch || (aromatissePsychicEnergySearch ? ['aromatisse psychic pool energy', '2', 'p'] as RegExpMatchArray : eldegossBasicEnergySearch ? ['eldegoss cotton lift', '2', 'c'] as RegExpMatchArray : solgaleoMetalEnergySearch ? ['solgaleo metal pool energy', '2', 'm'] as RegExpMatchArray : null) : null
        const energyAttachEffect = useEnergySearch ? getTcgBattleDiscardEnergyAttachEffect(text) : null
        if (energyAttachEffect) {
          energyAttachEffect.requiredHandEnergy = undefined
          energyAttachEffect.requiredHandBasicEnergy = undefined
          energyAttachEffect.recoverBasicEnergy = undefined
          energyAttachEffect.requiredDiscardEnergy = undefined
        }
        const floatzelWaterAttach = source?.name.toLowerCase() === 'floatzel' && text === "once during your turn (before your attack), you may attach a water energy card from your hand to floatzel. this power can't be used if floatzel is affected by a special condition."
        const celebiGrassAttach = source?.name.toLowerCase() === 'celebi' && text === "once during your turn (before your attack), if celebi is your active pokemon, you may attach a grass energy card from your hand to 1 of your pokemon. this power can't be used if celebi is affected by a special condition."
        const energyHandDraw = useEnergyHandDraw && (/^once during your turn, you may attach a basic \{g\} energy card from your hand to this pokemon\. if you attached energy to a pokemon in this way, draw a card\.$/.test(text || '') || /^once during your turn, you may attach a psychic energy card from your hand to 1 of your benched psychic pokemon\. if you attached energy to a pokemon in this way, draw 2 cards\.$/.test(text || '') || /^once during your turn, you may attach a basic \{p\} energy card from your hand to 1 of your benched pokemon\. if you attached energy to a pokemon in this way, draw 2 cards\.$/.test(text || '') || floatzelWaterAttach || celebiGrassAttach)
        const discardFightingAttach = useDiscardFightingAttach ? text?.match(/^once during your turn, you may attach up to (\d+) basic \{f\} energy cards? from your discard pile to your basic \{f\} pokemon in any way you like\. if you use this ability, your turn ends\.$/) : null
        const energySearchCount = Number(energySearch?.[1] || 0)
        const benchSearchMatch = text?.match(/^once during your turn, you may search your deck for up to (\d+) basic \{([grwlpmdycf])\} pokemon and put them onto your bench\. then, shuffle your deck\.$/)
        const unownIncrease = Boolean(useBenchSearch && source && (isTcgBattleUnownIncrease(source.name, text) && state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === sourceId || isTcgBattleUnownCSearch(source.name, text) && side.back.some((card) => card.instanceId === sourceId) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber))
        const kabutoReviveFriends = Boolean(useBenchSearch && source && isTcgBattleKabutoReviveFriends(source.name, text) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
        const omanyteFossil = Boolean(useBenchSearch && source && isTcgBattleOmanyteFossil(source.name, text) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
        const beldumMagneticCall = Boolean(useBenchSearch && source && isTcgBattleBeldumMagneticCall(source.name, text) && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
        const restoredBenchSearch = Boolean(useBenchSearch && source?.name.toLowerCase() === 'omastar' && text === 'once during your turn (before your attack), you may search your deck for a restored pokemon and put it onto your bench. shuffle your deck afterward.' && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
        const fossilBenchSearchPower = kabutoReviveFriends || omanyteFossil || beldumMagneticCall || isTcgBattleUnownCSearch(source?.name, text)
        const benchSearch = useBenchSearch ? benchSearchMatch || (unownIncrease || fossilBenchSearchPower || restoredBenchSearch ? ['Named Pokémon Bench Search', '1', ''] as unknown as RegExpMatchArray : null) : null
        const benchSearchCount = unownIncrease || fossilBenchSearchPower || restoredBenchSearch ? 1 : Number(benchSearch?.[1] || 0)
        const benchSearchType = unownIncrease ? 'unown' : kabutoReviveFriends ? 'kabuto' : omanyteFossil ? 'mysteriousfossil' : beldumMagneticCall ? 'metal' : restoredBenchSearch ? 'restored' : ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' } as Record<string, string>)[benchSearch?.[2] || '']
        const refillDrawEnergyCost = text?.match(/^you must discard (?:a basic \{l\} energy from this pokemon|an energy card from your hand) in order to use this ability\./)?.[0]
        const excitingStage = /^once during your turn, you may draw cards until you have 3 cards in your hand\. if this pokemon is in the active spot, you may draw cards until you have 4 cards in your hand instead\. you can't use more than 1 exciting stage ability each turn\.$/.test(text || '')
        const fusionStrikeRefill = /^once during your turn, you may draw cards until you have as many cards in your hand as you have fusion strike pokemon in play\.$/.test(text || '')
        const porygon2Refill = source?.name.toLowerCase() === 'porygon2' && /^once during each of your turns \(before your attack\), if you have 2 or fewer cards in your hand, you may draw cards from your deck until you have 3 cards in your hand\. this power can't be used if porygon2 is affected by a special condition\.$/.test(text || '')
        const fusionStrikeCount = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'fusion strike')).length
        const refillDrawTarget = porygon2Refill ? '3' : fusionStrikeRefill ? String(fusionStrikeCount) : excitingStage ? '3' : directDraw?.refillTarget !== undefined ? String(directDraw.refillTarget) : text?.match(/^(?:you must discard (?:a basic \{l\} energy from this pokemon|an energy card from your hand) in order to use this ability\. )?once during your turn(?: \(before your attack\))?, you may draw cards until you have (\d+) cards in your hand\.$/)?.[1] || text?.match(/^when you play this pokemon from your hand onto your bench during your turn, you may draw cards until you have (\d+) cards in your hand\. you can't use more than 1 dark asset ability each turn\.$/)?.[1]
        const refillDraw = Boolean(refillDrawTarget)
        const effectiveRefillTarget = Number(refillDrawTarget) + (excitingStage && side.front.some((card) => card.instanceId === source?.instanceId) ? 1 : 0)
        const darkAsset = Boolean(text?.includes("can't use more than 1 dark asset ability each turn"))
        const topDeckPickCount = getTcgBattleTopDeckPickCount(text)
        const jirachiWishMaker = isTcgBattleJirachiWishMaker(source?.name, text)
        const uxieLvXTradeOff = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'uxielvx' && topDeckPickCount === 2
        const topDeckSearchSubtype = getTcgBattleTopDeckSearchSubtype(text)
        const dragoniteDrawTop = normalizeTcgBattleAbilityCardName(source?.name || '') === 'dragonite' && text === "once during your turn (before your attack), you may draw a card. if you do, choose a card from your hand and put it on top of your deck. this power can't be used if dragonite is asleep, confused, or paralyzed."
        const handDeckSwap = ['once during your turn, you may switch a card from your hand with the top card of your deck.', 'once during your turn, you may use this ability. switch a card from your hand with the top card of your deck.'].includes(text || '') || dragoniteDrawTop
        const delibirdGiftExchange = source?.name.toLowerCase() === 'delibird' && text === "once during your turn (before your attack), if delibird is your active pokemon, you may shuffle 1 card from your hand into your deck. then, draw a card. this power can't be used if delibird is affected by a special condition."
        const shuffleHandDraw = text === 'once during your turn, you may shuffle your hand and put it on the bottom of your deck. if you put any cards on the bottom of your deck in this way, draw a card.'
        const unownTell = useHandReveal && isTcgBattleUnownTell(source?.name, text)
        const unownLaugh = useHandReveal && isTcgBattleUnownLaugh(source?.name, text)
        const unownHelp = useHandReveal && isTcgBattleUnownHelp(source?.name, text)
        const unownQuicken = useHandReveal && isTcgBattleUnownQuicken(source?.name, text)
        const unownGive = useHandReveal && isTcgBattleUnownGive(source?.name, text)
        const unownObserve = useHandReveal && isTcgBattleUnownObserve(source?.name, text)
        const unownXray = useHandReveal && isTcgBattleUnownXray(source?.name, text)
        const darkSlowkingCunning = useHandReveal && isTcgBattleDarkSlowkingCunning(source?.name, text)
        const darkSlowkingCunningNoFlip = useHandReveal && isTcgBattleDarkSlowkingCunningNoFlip(source?.name, text)
        const mankeyPeek = useHandReveal && isTcgBattleMankeyPeek(source?.name, text)
        const sableyeTopDeckDiscard = mankeyPeekChoice === 'sableyeTopDeckDiscard' && (normalizeTcgBattleAbilityCardName(source?.name || '') === 'sableye' && text === 'once during your turn (before your attack), you may look at the top card of your deck. you may discard that card.' || normalizeTcgBattleAbilityCardName(source?.name || '') === 'morpeko' && text === 'once during your turn, you may look at the top card of your deck. you may discard that card.')
        const opponentHandTrim = useHandReveal && text === 'once during your turn, you may have your opponent discard cards from their hand until they have 4 cards in their hand.'
        const mewExHandPeek = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'mewex' && text === "once during your turn (before your attack), if mew ex is on your bench, you may look at your opponent's hand." && side.back.some((card) => card.instanceId === source?.instanceId)
        const bwpMewPsyscan = normalizeTcgBattleAbilityCardName(source?.name || '') === 'mew' && text === 'once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent reveal his or her hand.' && side.front.some((card) => card.instanceId === source?.instanceId)
        const sableyeHandPeek = useHandReveal && source?.name.toLowerCase() === 'sableye' && text === "once during your turn (before your attack), if sableye is your active pokemon, you may look at your opponent's hand. this power can't be used if sableye is affected by a special condition." && side.front.some((card) => card.instanceId === source?.instanceId) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber
        const revealOpponentHand = useHandReveal && (opponentHandTrim || mewExHandPeek || bwpMewPsyscan || sableyeHandPeek || /^once during your turn(?: \(before your attack\))?, you may have your opponent reveal their hand\.$/.test(text || '') || unownTell || unownLaugh || unownHelp || unownQuicken || unownGive || unownObserve || unownXray || darkSlowkingCunning || darkSlowkingCunningNoFlip || mankeyPeek || sableyeTopDeckDiscard)
        const orbeetleBugRadar = source?.name.toLowerCase() === 'orbeetle' && text === "once during your turn, you may look at the top 3 cards of your opponent's deck and put them back in any order."
        const machampTerraforming = source?.name.toLowerCase() === 'machamp' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may look at the top 4 cards of your deck and rearrange them as you like. this power can't be used if machamp is affected by a special condition."
        const lunatonePremonition = source?.name.toLowerCase() === 'lunatone' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put them back on top of your deck in any order.'
        const laprasGoForASwim = source?.name.toLowerCase() === 'lapras' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put them back in any order.' || source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'unowna' && text === 'once during your turn (before your attack), if unown a is on your bench, you may look at the top 2 cards of your deck and put them back on top of your deck in any order.' && side.back.some((card) => card.instanceId === source?.instanceId)
        const galladePremonition = source?.name.toLowerCase() === 'gallade' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 5 cards of your deck and put them back on top of your deck in any order.'
        const solrockPremonition = source?.name.toLowerCase() === 'solrock' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if you have lunatone in play, you may look at the top 3 cards of your deck and put them back on top of your deck in any order. this power can't be used if solrock is affected by a special condition."
        const slowkingTemporalBackflow = source?.name.toLowerCase() === 'slowking' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may look at the top 3 cards of that player's deck and put them back on top of that player's deck in any order. this power can't be used if slowking is affected by a special condition."
        if (!source || !ability || !(pitchPyukumuku || krookodileEnergyDiscard || opponentHandShuffleDraw || claydolHandDraw || electabuzzBottomDraw || directDraw || eachPlayerDraw || sandFlap || discardAndDraw || discardHandDraw || refillDraw || searchDeck || energySearch || energyAttachEffect || energyHandDraw || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || handDeckSwap || delibirdGiftExchange || shuffleHandDraw || revealOpponentHand || chandelureDeckDiscard || sableyeTopDeckDiscard || orbeetleBugRadar || machampTerraforming || lunatonePremonition || laprasGoForASwim || galladePremonition || solrockPremonition || slowkingTemporalBackflow) || sourceIsInHand && !pitchPyukumuku || pitchPyukumuku && !sourceIsInHand) return 'That draw ability cannot be used here.'
        if (jirachiWishMaker && (!side.front.some((card) => card.instanceId === sourceId) || source.statusConditions?.length)) return 'Jirachi must be Active and free of Special Conditions to use Wish Maker.'
        if (krookodileEnergyDiscard && !side.front.some((card) => card.instanceId === sourceId)) return 'This Ability requires its Pokémon to be Active.'
        if (porygon2Refill && (side.hand.length > 2 || source.statusConditions?.length)) return 'Porygon2 can use Mystery Attack only with 2 or fewer cards in hand and no Special Conditions.'
        if (chandelureDeckDiscard) {
          if (!state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length) return 'The opponent has no cards left in their deck.'
          const usageKey = `${abilityIndex}:${ability.name}`
          if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Chandelure has already used this Ability this turn.'
          const opposingSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          const discarded = opposingSide.deck.shift()!
          opposingSide.discard.push(createTcgBattleCardState(discarded, opposingSide.discard.length))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Chandelure's ${ability.name} to discard ${discarded.name} from the top of the opponent's deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (sableyeTopDeckDiscard) {
          if (source.statusConditions?.length) return 'Sableye cannot use this Ability while affected by a Special Condition.'
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Sableye has already used this Ability this turn.'
          const discarded = side.deck.shift()
          if (!discarded) return 'Your deck has no cards left.'
          side.discard.push(createTcgBattleCardState(discarded, side.discard.length))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Sableye's ${ability.name} to discard ${discarded.name} from the top of their deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (pitchPyukumuku) {
          const usageKey = 'shared:pitch a pyukumuku'
          if (side.abilityUses?.[usageKey] === state.turnNumber) return 'Pitch a Pyukumuku has already been used this turn.'
          side.hand = side.hand.filter((card) => card.instanceId !== source.instanceId)
          side.deck.push(toTcgBattleCardSummary(source))
          const drawnCard = side.deck.shift()
          if (drawnCard) side.hand.push(createTcgBattleCardState(drawnCard, side.hand.length))
          side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${source.name}'s ${ability.name} was revealed, put on the bottom of the deck, and drew a card.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
          return undefined
        }
        if (opponentHandTrim && state[viewerSide === 'player' ? 'opponent' : 'player'].hand.length <= 4) return 'The opposing hand must contain more than 4 cards.'
        if (state.lastAction?.abilityEffect === 'deckOrderPending' && mankeyPeekChoice !== 'bugRadarOrder') return 'Finish choosing the Bug’s Radar deck order first.'
        if (machampTerraforming) {
          if (source.statusConditions?.length) return 'Machamp cannot use Terraforming while affected by a Special Condition.'
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Terraforming has already been used this turn.'
          const count = Math.min(4, side.deck.length)
          const indices = searchDeckIndices || []
          if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return 'Choose a complete order for the cards at the top of your deck.'
          const topCards = side.deck.splice(0, count)
          side.deck.unshift(...indices.map((index) => topCards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Machamp's Terraforming to rearrange the top ${count} cards of their deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (slowkingTemporalBackflow) {
          if (source.statusConditions?.length) return 'Slowking cannot use Temporal Backflow while affected by a Special Condition.'
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Temporal Backflow has already been used this turn.'
          if (!['slowkingOwnOrder', 'slowkingOpponentOrder'].includes(mankeyPeekChoice || '')) return 'Choose whose deck Slowking rearranges.'
          const targetSide = mankeyPeekChoice === 'slowkingOwnOrder' ? side : state[viewerSide === 'player' ? 'opponent' : 'player']
          const count = Math.min(3, targetSide.deck.length)
          const indices = searchDeckIndices || []
          if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return 'Choose a complete order for the top cards of that deck.'
          const topCards = targetSide.deck.splice(0, count)
          targetSide.deck.unshift(...indices.map((index) => topCards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Slowking's ${ability.name} to rearrange the top ${count} cards of ${targetSide === side ? 'their' : 'the opponent’s'} deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (lunatonePremonition || laprasGoForASwim) {
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Premonition has already been used this turn.'
          const count = Math.min(2, side.deck.length)
          const indices = searchDeckIndices || []
          if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return 'Choose a complete order for the cards at the top of your deck.'
          const topCards = side.deck.splice(0, count)
          side.deck.unshift(...indices.map((index) => topCards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to rearrange the top ${count} cards of their deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (galladePremonition) {
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Premonition has already been used this turn.'
          const count = Math.min(5, side.deck.length)
          const indices = searchDeckIndices || []
          if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return 'Choose a complete order for the cards at the top of your deck.'
          const topCards = side.deck.splice(0, count)
          side.deck.unshift(...indices.map((index) => topCards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${count} cards of your deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          return undefined
        }
        if (solrockPremonition) {
          if (source.statusConditions?.length) return 'Solrock cannot use Premonition while affected by a Special Condition.'
          if (![...side.front, ...side.back].some((card) => card.name.toLowerCase() === 'lunatone' && card.currentHp > 0)) return 'Solrock requires Lunatone in play.'
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Premonition has already been used this turn.'
          const count = Math.min(3, side.deck.length)
          const indices = searchDeckIndices || []
          if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return 'Choose a complete order for the cards at the top of your deck.'
          const topCards = side.deck.splice(0, count)
          side.deck.unshift(...indices.map((index) => topCards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Solrock's ${ability.name} to rearrange the top ${count} cards of their deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (orbeetleBugRadar && mankeyPeekChoice === 'bugRadar') {
          const otherSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Bug’s Radar has already been used this turn.'
          const cards = otherSide.deck.slice(0, 3)
          if (!cards.length) return 'There are no cards in the opposing deck to inspect.'
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to inspect the top ${cards.length} opposing deck cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrderPending', privateRevealedCardNames: cards.map((card) => card.name), privateRevealedCardIds: cards.map((card) => card.id) }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (orbeetleBugRadar && mankeyPeekChoice === 'bugRadarOrder') {
          const pending = state.lastAction
          const otherSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          const ids = pending?.privateRevealedCardIds || []
          const indices = searchDeckIndices || []
          if (pending?.abilityEffect !== 'deckOrderPending' || pending.side !== viewerSide || pending.frontId !== sourceId || pending.abilityName !== ability.name || !ids.length || indices.length !== ids.length || new Set(indices).size !== ids.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= ids.length) || !ids.every((id, index) => otherSide.deck[index]?.id === id)) return 'The inspected deck has changed. Use Bug’s Radar again.'
          const cards = ids.map((id) => otherSide.deck.find((card) => card.id === id)!)
          otherSide.deck.splice(0, cards.length, ...indices.map((index) => cards[index]))
          source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} reordered the top ${cards.length} opposing deck cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
          settleTcgPvpAction(state, viewerSide, false, true)
          return undefined
        }
        if (orbeetleBugRadar) return 'Choose whether to inspect or order the opposing deck cards.'
        const peekSide = viewerSide === 'player' ? 'opponent' : 'player'
        if (mankeyPeek && (source.name.toLowerCase() === 'mankey' && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || !mankeyPeekChoice || mankeyPeekChoice === 'ownDeck' && side.deck.length === 0 || mankeyPeekChoice === 'opponentDeck' && state[peekSide].deck.length === 0 || mankeyPeekChoice === 'randomOpponentHand' && state[peekSide].hand.length === 0 || source.name.toLowerCase() === 'unown' && !['ownDeck', 'opponentDeck'].includes(mankeyPeekChoice))) return 'Choose an available deck Peek option; Mankey must also be free of Asleep, Confused, and Paralyzed.'
        if (delibirdGiftExchange && (!side.front.some((card) => card.instanceId === sourceId) || source.statusConditions?.length)) return 'Gift Exchange requires an Active Delibird without a Special Condition.'
        if (unownHelp && !hasTcgBattleUnownHelpBench(side)) return 'Unown H needs Unown H, E, L, and P on your Bench to use Help.'
        if (unownGive && !hasTcgBattleUnownGiveBench(side)) return 'Unown G needs Unown G, I, V, and E on your Bench to use Give.'
        if (unownGive && (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'metal', 'darkness', 'fairy', 'colorless'].includes(side.selectedEnergy?.toLowerCase() || ''))) return 'Select a Basic Energy type with room in the shared Energy pool to use Give.'
        if (unownObserve && state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0) return 'There are no cards in the opposing deck to inspect.'
        if (unownXray && (state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0 || !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'unownx'))) return 'X-RAY requires an Unown X on your Bench and a card in the opposing deck.'
        if (darkSlowkingCunning && (state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0 || source?.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return 'Cunning needs a card in the opposing deck and cannot be used while Dark Slowking is Asleep, Confused, or Paralyzed.'
        if (darkSlowkingCunningNoFlip && (state[viewerSide === 'player' ? 'opponent' : 'player'].deck.length === 0 || source?.statusConditions?.length)) return 'Cunning needs a card in the opposing deck and a Dark Slowking without a Special Condition.'
        if (topDeckPickCount && text?.includes("this power can't be used if") && source.statusConditions?.length) return 'This Pokémon cannot use this Power while affected by a Special Condition.'
        if ((topDeckSearchSubtype || topDeckPickCount && text?.includes('if this pokemon is in the active spot')) && !side.front.some((card) => card.instanceId === source.instanceId)) return 'That Pokémon must be Active to use this Ability.'
        const charizardEnergyCount = charizardEnergySearch || incineroarEnergySearch ? Math.min(incineroarEnergySearch ? 3 : 2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy) : 0
        if (abilityDeckSearch?.selfDamageCost && source.currentHp <= abilityDeckSearch.selfDamageCost * 10) return `${source.name} must survive the damage counters to use this Ability.`
        if (abilityDeckSearch?.benchOnly && !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return `${source.name} must be on your Bench to use this Ability.`
        if ((charizardEnergySearch || incineroarEnergySearch) && source.currentHp <= (incineroarEnergySearch ? 30 : 20)) return `${source.name} must survive the damage counters to use this Ability.`
        if (charizardEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return 'Select Fire Energy to use this Ability.'
        if (incineroarEnergySearch && side.selectedEnergy?.toLowerCase() !== 'darkness') return 'Select Darkness Energy to use this Ability.'
        if (delphoxEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return 'Select Fire Energy to use Flare Witch.'
        if (discardHandEffect?.benchPlayOnly && source.playedToBenchTurn !== state.turnNumber) return 'Dedechange can only be used when this Pokémon is played from hand onto the Bench.'
        if ((handDeckSwap || delibirdGiftExchange) && (!side.deck.length || !side.hand.some((card) => card.instanceId === handDeckSwapCardId))) return delibirdGiftExchange ? 'Choose a card from your hand to shuffle into your deck.' : 'Choose a card from your hand to swap with the deck top.'
        if (dragoniteDrawTop && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return 'Dragonite must be Active and free of Special Conditions to use this Power.'
        if (directDraw?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) return 'That Pokémon must be Active to use this ability.'
        if (directDraw?.benchPlayOnly && source.playedToBenchTurn !== state.turnNumber) return `${source.name}'s bench-entry draw can only be used when it is played from hand onto the Bench.`
        if (energySearch && !energyAttachFromDeck && !delphoxEnergySearch && !leafeonEnergySearch && !charizardEnergySearch && !rillaboomEnergySearch && !forretressEnergySearch && !aromatissePsychicEnergySearch && !eldegossBasicEnergySearch && !solgaleoMetalEnergySearch && !ribombeeHoneyGather && !galarianBirdBenchPower && !magnetonEnergyZoneAttach && !hydreigonEnergyZoneAttach && !side.front.some((card) => card.instanceId === source.instanceId)) return 'That Pokémon must be Active to use this ability.'
        if (solgaleoMetalEnergySearch && !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return 'Solgaleo must be on your Bench to use this Ability.'
        if (ribombeeHoneyGather && !side.selectedEnergy) return 'Select an Energy type for Honey Gather.'
      if (delphoxEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return 'Select Fire Energy to use Flare Witch.'
        if (energyAttachFromDeck && side.selectedEnergy?.toLowerCase() !== ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyAttachFromDeck[1]]) return 'Select the matching Energy type for this attachment.'
        if (energyAttachFromDeck && text?.includes('this power can\'t be used if starmie is affected by a special condition') && source.statusConditions?.length) return 'This Ability cannot be used while Starmie is affected by a Special Condition.'
        if (energyZoneAttach && (side.selectedEnergy?.toLowerCase() !== ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyZoneAttach[1]] || ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyZoneAttach[2]])))) return 'You need a matching Pokémon in play and the matching Energy selected.'
        if (giratinaBrokenSpaceBellow && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return 'Giratina ex has already used Broken-Space Bellow this turn.'
        if (gardevoirPsyShadow && (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber || !side.front.some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic')))) return 'Psy Shadow requires an unused Ability and an Active Psychic Pokémon.'
        if (energyAttachEffect?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(energyAttachEffect.requiredName!))) return `You need ${energyAttachEffect.requiredName} in play for this attachment.`
        if (energyAttachEffect?.requiredDiscardEnergy && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.requiredDiscardEnergy) return `Select ${energyAttachEffect.requiredDiscardEnergy} Energy in the shared pool.`
      if (energyAttachEffect?.requiredDiscardBasicEnergy && (side.energy < 1 || !side.selectedEnergy || !side.discard.some((card) => /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)))) return 'Select an attached Energy type present in your shared pool and matching Basic Energy in your discard pile for Togetic.'
        if (energyAttachEffect?.requiredHandBasicEnergy && !side.selectedEnergy) return 'Select a Basic Energy type for this Ability.'
        if (energyAttachEffect?.requiredHandEnergy && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.energyType) return `Select ${energyAttachEffect.energyType} Energy in the shared pool.`
        if (energyAttachEffect?.coinFlip && !energyAttachEffect.requiredHandBasicEnergy && !side.selectedEnergy) return 'Select an Energy type before using Energy Color.'
        if (energyAttachEffect?.noRuleBoxTarget && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && !hasTcgBattleRuleBox(card))) return 'Choose a Pokémon without a Rule Box for Spring Bloom.'
        if (energyAttachEffect?.specialConditionGate && source.statusConditions?.length) return 'This Pokémon cannot use its Ability while affected by a Special Condition.'
        if (energyAttachEffect?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return 'This Pokémon must be Active to use this Energy Ability.'
        if (energyAttachEffect?.opponentRemainingPrizesAtMost !== undefined && getTcgBattleRemainingPrizeCount(state, 'opponent') > energyAttachEffect.opponentRemainingPrizesAtMost) return 'Your opponent has too many Prize cards remaining for this Ability.'
        if (energyAttachEffect?.benchToActiveOnly && !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === viewerSide && event.targetId === source.instanceId)) return 'Libero can only be used when Cinderace moves from the Bench to the Active Spot.'
        if (energyAttachEffect?.allowedTypes && !energyAttachEffect.allowedTypes.includes(side.selectedEnergy?.toLowerCase() || '')) return 'Select Fire or Fighting Energy for Tar Generator.'
        if (floatzelWaterAttach && source?.statusConditions?.length) return 'Floatzel cannot use its Power while affected by a Special Condition.'
        if (celebiGrassAttach && (source?.statusConditions?.length || !side.front.some((card) => card.instanceId === source.instanceId && card.currentHp > 0))) return 'Celebi must be Active and free of Special Conditions to use its Power.'
      if (energyAttachEffect?.recoverBasicEnergy) energyAttachEffect.recoverBasicEnergy = false
      if (useEnergySearch && ((!energySearchMatch && !aromatissePsychicEnergySearch && !eldegossBasicEnergySearch && !solgaleoMetalEnergySearch && !energyAttachEffect && !energyHandDraw && !discardFightingAttach) || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap && !energyAttachEffect?.discardAttachedEnergy || energyAttachEffect && energyAttachEffect.energyType !== 'any' && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.energyType || energyAttachEffect?.target === 'bench' && !side.back.some((card) => card.currentHp > 0 && (!energyAttachEffect.requiredTargetType || card.types.some((type) => type.toLowerCase() === energyAttachEffect.requiredTargetType))) || energyAttachEffect?.requiredTargetType && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === energyAttachEffect.requiredTargetType)) || energyAttachEffect?.requiredMegaFirePokemon && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ex') && card.name.toLowerCase().includes('mega') && card.types.some((type) => type.toLowerCase() === 'fire')) || energyAttachEffect?.requiredEthanBench && !side.back.some((card) => card.currentHp > 0 && card.name.toLowerCase().replace(/[’']/g, '').startsWith('ethans')) || energyHandDraw && side.selectedEnergy?.toLowerCase() !== (floatzelWaterAttach ? 'water' : text?.includes('benched') ? 'psychic' : 'grass') || energyHandDraw && text?.includes('benched psychic pokemon') && !side.back.some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic')) || energyHandDraw && text?.includes('benched pokemon') && !text.includes('benched psychic pokemon') && !side.back.some((card) => card.currentHp > 0) || discardFightingAttach && side.selectedEnergy?.toLowerCase() !== 'fighting')) return 'That Energy search or attachment is not available.'
        if (discardFightingAttach && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'fighting'))) return 'You need a Basic Fighting Pokémon in play for this attachment.'
        if (useBenchSearch && ((!benchSearchMatch && !unownIncrease && !fossilBenchSearchPower && !restoredBenchSearch) || getOpenTcgBattleBenchSlots(side) === 0 || restoredBenchSearch && !side.deck.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'restored') && canTcgBattlePutPokemonOnBench(side, card)) || kabutoReviveFriends && !side.deck.some((card) => card.name.toLowerCase() === 'kabuto' && canTcgBattlePutPokemonOnBench(side, card)) || omanyteFossil && !side.deck.some((card) => normalizeTcgBattleAbilityCardName(card.evolvesFrom || '').replace(/[^a-z0-9]/g, '') === 'mysteriousfossil' && canTcgBattlePutPokemonOnBench(side, card)) || beldumMagneticCall && !side.deck.some((card) => card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'metal') && canTcgBattlePutPokemonOnBench(side, card)))) return 'That Bench search is not available.'
        const sharedUse = directDraw?.shared || discardHandEffect?.shared || Boolean(abilityDeckSearch && abilityDeckSearch.sharedLimit !== false) || Boolean(energyAttachEffect?.sharedKey) || darkAsset || unownQuicken || uxieLvXTradeOff
        const usageKey = uxieLvXTradeOff ? 'shared:trade off' : unownQuicken ? 'shared:quicken' : abilityDeckSearch ? `shared:${abilityDeckSearch.sharedKey}` : energyAttachEffect?.sharedKey ? `shared:${energyAttachEffect.sharedKey}` : darkAsset ? 'shared:dark asset' : discardHandEffect?.benchPlayOnly ? 'shared:dedechange' : sharedUse ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
        const repeatablePeek = mankeyPeek && source.name.toLowerCase() === 'lanturn'
        const alreadyUsed = energyAttachEffect?.repeatable || repeatablePeek ? false : sharedUse
          ? [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
          : source.abilityUses?.[usageKey] === state.turnNumber
        if (alreadyUsed) return 'That ability has already been used this turn.'
      if (uxieLvXTradeOff && source.statusConditions?.length) return 'Uxie LV.X cannot use Trade Off while affected by a Special Condition.'
        if (discardHandEffect?.firstTurnOnly && state.turnNumber !== 1) return 'This Ability can only be used during your first turn.'
        if (abilityDeckSearch?.requiresEmptyHand && side.hand.length > 0) return 'You must have no cards in your hand to use this Ability.'
        if (abilityDeckSearch?.firstTurnOnly && state.turnNumber !== 1) return 'This Ability can only be used during your first turn.'
        if (abilityDeckSearch?.onlyIfGoesSecond && (viewerSide === 'player' ? state.playerGoesSecond !== true : state.playerGoesSecond !== false)) return 'This Ability can only be used when you go second.'
        if (abilityDeckSearch?.knockoutGate && !hasTcgBattleRecentRuleBoxKnockout(state, viewerSide)) return 'A Pokémon-GX or Pokémon-EX must have been Knocked Out during the opponent’s last turn.'
        if (abilityDeckSearch?.knockoutAnyGate && !(state.lastOpponentAttackKnockout?.[viewerSide]?.knockedOut && state.lastOpponentAttackKnockout[viewerSide]?.turnNumber === state.turnNumber)) return 'One of your Pokémon must have been Knocked Out during the opponent’s last turn.'
        if (abilityDeckSearch?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(abilityDeckSearch.requiredName!))) return `You need ${abilityDeckSearch.requiredName} in play to use this Ability.`
        if (abilityDeckSearch?.requiredActiveAbilityName && !side.front.some((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) && card.abilities?.some((entry) => entry.name.toLowerCase() === abilityDeckSearch.requiredActiveAbilityName))) return 'Your Active Pokémon must have an unsuppressed Festival Lead Ability.'
        if (abilityDeckSearch?.requiredNames && abilityDeckSearch.requiredNames.some((name) => !side.deck.some((card) => card.name.toLowerCase() === name))) return 'Your deck must contain both Spewpa and Vivillon.'
        if (abilityDeckSearch?.specialConditionGate && source.statusConditions?.length || abilityDeckSearch?.blockedStatuses && source.statusConditions?.some((status) => abilityDeckSearch.blockedStatuses!.includes(status))) return 'This Pokémon cannot use its Ability while affected by this Special Condition.'
        if (abilityDeckSearch?.evolutionOnly && !side.deck.some((card) => Boolean(card.evolvesFrom))) return 'There are no Evolution Pokémon in your deck.'
        if (abilityDeckSearch?.subtype === 'pokemon' && !side.deck.some((card) => card.types.length > 0)) return 'There are no Pokémon in your deck.'
        if (discardHandEffect?.vstar && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (directDraw?.vstarPower && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (vstarSearchCount !== null && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (discardBenchSearch && !gentleFin && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (directDraw?.knockoutGate && !(state.lastOpponentAttackKnockout?.[viewerSide]?.knockedOut && state.lastOpponentAttackKnockout[viewerSide]?.turnNumber === state.turnNumber)) return 'A Pokémon must have been Knocked Out during the opponent’s last turn.'
        if (directDraw?.specialConditionGate && source.statusConditions?.length) return 'That Pokémon cannot use this Ability while affected by a Special Condition.'
        const directDrawEnergyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' }
        if (directDraw?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(directDraw.requiredName!))) return `You need ${directDraw.requiredName} in play to use this Ability.`
        if (directDraw?.energyType && (side.energy < 1 || directDraw.energyType !== 'any' && side.selectedEnergy?.toLowerCase() !== directDrawEnergyTypes[directDraw.energyType])) return `You need ${directDraw.energyType === 'any' ? 'any' : directDrawEnergyTypes[directDraw.energyType]} Energy in the shared pool to use this Ability.`
        const otherSide = state[viewerSide === 'player' ? 'opponent' : 'player']
        if (side.deck.length === 0 && !directDraw?.discardHandToBottom && !electabuzzBottomDraw && !opponentHandShuffleDraw && !claydolHandDraw && !giratinaLetLoose && !marshadowLetLoose && !searchDeck && !energySearch && !energyAttachEffect && !discardFightingAttach && !benchSearch && !discardBenchSearch && !topDeckPickCount && !handDeckSwap && !delibirdGiftExchange && !shuffleHandDraw && !revealOpponentHand && !mindHat && !wingBuzz && !floatzelWaterAttach && !celebiGrassAttach && !krookodileEnergyDiscard && (!eachPlayerDraw || otherSide.deck.length === 0 && (!marshadowLetLoose || otherSide.hand.length === 0)) && !metagrossExHandShuffle) return 'There are no cards left to draw.'
        if (handDeckSwap) {
          const chosen = side.hand.find((card) => card.instanceId === handDeckSwapCardId)!
          const top = side.deck.shift()!
          side.hand = side.hand.filter((card) => card.instanceId !== chosen.instanceId)
          side.deck.unshift(toTcgBattleCardSummary(chosen))
          side.hand.push(createTcgBattleCardState(top, side.hand.length))
        }
        if (delibirdGiftExchange) {
          const chosen = side.hand.find((card) => card.instanceId === handDeckSwapCardId)!
          side.hand = side.hand.filter((card) => card.instanceId !== chosen.instanceId)
          side.deck.push(toTcgBattleCardSummary(chosen))
          shuffleTcgBattleDeck(side)
        }
        if (shuffleHandDraw) {
          if (side.hand.length === 0) return 'You need at least one card in your hand to use this Ability.'
          side.deck.push(...side.hand.map(toTcgBattleCardSummary))
          side.hand = []
        }
        if (discardAndDraw) {
          const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          const paysSharedEnergy = radiantGreninjaDiscard || salazzleFireDraw || ninetalesFireDraw
          if (mindHat && otherSide.hand.length === 0) return 'Mind Hat requires at least one card in the opponent’s hand.'
          if (!paysSharedEnergy && (selectedIds.length !== discardCount || new Set(selectedIds).size !== selectedIds.length)) return `Choose ${discardCount} different cards from your hand to discard.`
          const discardCards = selectedIds.map((id) => side.hand.find((card) => card.instanceId === id))
          if (!paysSharedEnergy && discardCards.some((card) => !card)) return 'Choose cards from your hand to discard.'
          if (paysSharedEnergy && (side.energy < 1 || (salazzleFireDraw || ninetalesFireDraw) && side.selectedEnergy?.toLowerCase() !== 'fire')) return salazzleFireDraw || ninetalesFireDraw ? 'Select Fire Energy in your shared pool to pay this Ability cost.' : 'You need Energy in your shared pool to use this Ability.'
          if (ultraBeastDiscard && discardCards.some((card) => !card!.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast'))) return 'Choose an Ultra Beast card to discard.'
          if (ninetalesFireDraw && (source.statusConditions?.length || discardCards.some((card) => !card!.subtypes.some((subtype) => subtype.toLowerCase() === 'energy') || !card!.name.toLowerCase().includes('fire')))) return 'Ninetales must be free of Special Conditions and discard a Fire Energy card.'
          if (madPartyDiscard && discardCards.some((card) => !card!.attacks.some((attack) => attack.name.toLowerCase() === 'mad party'))) return 'Choose a Pokémon with the Mad Party attack to discard.'
          if (mindHat && otherSide.hand.length) {
            const opponentDiscardIndex = Math.floor(Math.random() * otherSide.hand.length)
            otherSide.discard.push(...otherSide.hand.splice(opponentDiscardIndex, 1))
          }
          if (paysSharedEnergy) side.energy -= 1
          else {
            side.discard.push(...discardCards as TcgBattleCardState[])
            side.hand = side.hand.filter((card) => !selectedIds.includes(card.instanceId))
          }
          if (wingBuzz) {
            const milledCard = otherSide.deck.shift()
            if (milledCard) otherSide.discard.push(createTcgBattleCardState(milledCard, otherSide.discard.length))
          }
        }
        if (discardHandDraw) side.discard.push(...side.hand.splice(0))
        const energyBeforeSearch = side.energy
        const energyAttachAmount = Math.min(energyAttachEffect?.count || 1, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
        const energyAttachCoinResult = energyAttachEffect?.coinFlip ? (flipTcgBattleCoinForSide(state, state.activeSide)) : undefined
        if (energyAttachCoinResult) recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [energyAttachCoinResult], heads: energyAttachCoinResult === 'heads' ? 1 : 0, tails: energyAttachCoinResult === 'tails' ? 1 : 0, purpose: 'effect' })
        if (delphoxEnergySearch) {
          side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
        } else if (charizardEnergySearch || incineroarEnergySearch) {
          source.currentHp -= incineroarEnergySearch ? 30 : 20
          side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + charizardEnergyCount)
        } else if (leafeonEnergySearch) {
          side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
          shuffleTcgBattleDeck(side)
        } else if (energySearch) {
          side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + energySearchCount)
          if (giratinaBrokenSpaceBellow || gardevoirPsyShadow || magnetonEnergyZoneAttach || hydreigonEnergyZoneAttach) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          if (hydreigonEnergyZoneAttach) source.currentHp -= 30
          if (clefairyMoonWatch || aromatissePsychicEnergySearch) side.selectedEnergy = 'Psychic'
        if (galarianBirdBenchPower) side.selectedEnergy = normalizeTcgBattleEnergyType(galarianBirdEnergy) || side.selectedEnergy || 'Colorless'
          if (solgaleoMetalEnergySearch) side.selectedEnergy = 'Metal'
          if (rillaboomEnergySearch) shuffleTcgBattleDeck(side)
          if (forretressEnergySearch) {
            source.currentHp = 0
            shuffleTcgBattleDeck(side)
          }
        }
      else if (energyAttachEffect && (!energyAttachEffect.coinFlip || energyAttachCoinResult === 'heads')) {
        if (energyAttachEffect.requiredDiscardEnergy) {
          const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase().includes(`${energyAttachEffect.requiredDiscardEnergy} energy`))
          if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
        }
        if (energyAttachEffect.requiredDiscardBasicEnergy) {
          const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`))
          if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
        }
        if (energyAttachEffect.recoverBasicEnergy) {
          let remaining = energyAttachAmount
          side.discard = side.discard.filter((card) => {
            if (remaining > 0 && /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)) { remaining -= 1; return false }
            return true
          })
        }
        if (energyAttachEffect.requiredHandBasicEnergy) {
          let remaining = energyAttachAmount
          side.hand = side.hand.filter((card) => {
            if (remaining > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)) { remaining -= 1; return false }
            return true
          })
        }
        if (energyAttachEffect.requiredHandEnergy) {
          const handIndex = side.hand.findIndex((card) => card.name.toLowerCase().includes(`${energyAttachEffect.energyType} energy`))
          if (handIndex >= 0) side.hand.splice(handIndex, 1)
        }
        if (!energyAttachEffect.discardAttachedEnergy) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + (energyAttachEffect.requiredHandBasicEnergy || energyAttachEffect.recoverBasicEnergy ? energyAttachAmount : energyAttachEffect.count || 1))
        if (energyAttachEffect.selfKnockout) source.currentHp = 0
      }
        else if (energyHandDraw) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
        else if (discardFightingAttach) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + Math.min(Number(discardFightingAttach[1]), TCG_BATTLE_FORMATS[state.format].energyCap - side.energy))
        if (energyZoneAttach || delphoxEnergySearch || leafeonEnergySearch || charizardEnergySearch || energyAttachEffect) applyTcgBattleOpponentEnergyAttachmentDamage(state, viewerSide, side.energy - energyBeforeSearch)
        let searchedCards: TcgBattleCardSummary[] = []
      let abilityDeckSearchCoinResult: 'heads' | 'tails' | undefined
        let kabutoReviveResult: 'heads' | 'tails' | undefined
        let lookedAtCount = 0
        if (discardBenchSearch) {
          const indices = searchDeckIndices || []
          const searchLimit = Math.min(gentleFin ? 1 : 2, getOpenTcgBattleBenchSlots(side))
          if (indices.length < 1 || indices.length > searchLimit || new Set(indices).size !== indices.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= side.discard.length || (gentleFin ? !side.discard[index]?.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') || side.discard[index].hp > 70 : !side.discard[index]?.types.some((type) => type.toLowerCase() === 'colorless') || hasTcgBattleRuleBox(side.discard[index])))) return gentleFin ? 'Choose a Basic Pokémon with 70 HP or less from your discard pile.' : `Choose 1 or 2 Colorless Pokémon without a Rule Box, up to ${searchLimit}, from your discard pile.`
          const selected = [...indices].sort((a, b) => b - a).map((index) => side.discard.splice(index, 1)[0]).reverse()
          side.back.push(...selected.map((card, index) => createTcgBattleCardState(card, side.back.length + index)))
          if (!gentleFin) side.usedVstarPower = true
          searchedCards = selected
        } else if (topDeckPickCount) {
          const indices = searchDeckIndices || []
          lookedAtCount = Math.min(topDeckPickCount, side.deck.length)
          if (topDeckSearchSubtype) {
            if (indices.length > 1 || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= lookedAtCount || topDeckSearchSubtype !== 'pokemon' && !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === topDeckSearchSubtype))) return `Choose up to one ${topDeckSearchSubtype} from the top ${lookedAtCount} cards.`
            const lookedAt = side.deck.splice(0, lookedAtCount)
            const chosen = indices.length ? lookedAt.splice(indices[0], 1)[0] : undefined
            if (chosen) {
              searchedCards = [chosen]
              side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
            }
            side.deck.push(...lookedAt)
            shuffleTcgBattleDeck(side)
          } else {
            if (indices.length !== 1 || !Number.isInteger(indices[0]) || indices[0] < 0 || indices[0] >= lookedAtCount) return `Choose one of the top ${lookedAtCount} cards.`
            const lookedAt = side.deck.splice(0, lookedAtCount)
            const chosen = lookedAt.splice(indices[0], 1)[0]
            searchedCards = [chosen]
            side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
            if (jirachiWishMaker) {
              side.deck.push(...lookedAt)
              shuffleTcgBattleDeck(side)
            } else if (/put the other card back on top of your deck\.$/.test(text || '')) side.deck.unshift(...lookedAt)
            else if (/put the other card in the lost zone\.$/.test(text || '')) side.lostZone = [...(side.lostZone || []), ...lookedAt]
            else if (/put the other cards? on the bottom of your deck\.$/.test(text || '')) side.deck.push(...lookedAt)
            else side.discard.push(...lookedAt.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
          }
        } else if (searchDeck || benchSearch) {
          const indices = searchDeckIndices || []
          const searchLimit = benchSearch || abilityDeckSearch?.putOnBench ? Math.min(benchSearch ? benchSearchCount : abilityDeckSearch!.count, getOpenTcgBattleBenchSlots(side)) : searchCount || 0
          if (indices.length > searchLimit || (benchSearch && indices.length === 0 && !fossilBenchSearchPower) || new Set(indices).size !== indices.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= side.deck.length)) return `Choose up to ${searchLimit} different cards from your deck.`
          if (lilligantVstarSearch && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === 'grass') && !side.deck[index].name.toLowerCase().includes('grass energy'))) return 'Choose only Grass Pokémon and Grass Energy.'
          if (abilityDeckSearch && (abilityDeckSearch.upToCount ? indices.length > abilityDeckSearch.count : abilityDeckSearch.maxHp ? indices.length < 1 || indices.length > abilityDeckSearch.count : indices.length !== 1)) return abilityDeckSearch.upToCount || abilityDeckSearch.maxHp ? `Choose up to ${abilityDeckSearch.count} qualifying Pokémon.` : `Choose one ${abilityDeckSearch.subtype ? `${abilityDeckSearch.subtype} ` : ''}card from your deck.`
          if (abilityDeckSearch?.subtype === 'colorless' && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === 'colorless'))) return 'Choose Colorless Pokémon.'
          if (abilityDeckSearch?.subtype === 'pokemon' && indices.some((index) => side.deck[index].types.length === 0)) return 'Choose a Pokémon card.'
          if (abilityDeckSearch?.subtype && abilityDeckSearch.subtype !== 'colorless' && abilityDeckSearch.subtype !== 'pokemon' && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') === abilityDeckSearch.subtype))) return `Choose a ${abilityDeckSearch.subtype} Pokémon.`
          if (abilityDeckSearch?.requiredType && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === abilityDeckSearch.requiredType))) return `Choose ${abilityDeckSearch.requiredType} Pokémon.`
          if (abilityDeckSearch?.requiredTypes && indices.some((index) => !abilityDeckSearch.requiredTypes!.some((requiredType) => side.deck[index].types.some((type) => type.toLowerCase() === requiredType)))) return `Choose a ${abilityDeckSearch.requiredTypes.join(' or ')} Pokémon.`
          if (abilityDeckSearch?.evolutionOnly && indices.some((index) => !side.deck[index].evolvesFrom)) return 'Choose Evolution Pokémon.'
          if (abilityDeckSearch?.maxHp && indices.some((index) => side.deck[index].hp > abilityDeckSearch.maxHp!)) return `Choose Pokémon with ${abilityDeckSearch.maxHp} HP or less.`
          if (abilityDeckSearch?.nameContains && indices.some((index) => !side.deck[index].name.toLowerCase().includes(abilityDeckSearch.nameContains!))) return `Choose a Pokémon with ${abilityDeckSearch.nameContains} in its name.`
        if (abilityDeckSearch?.requiredSubtype && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === abilityDeckSearch.requiredSubtype) || abilityDeckSearch.excludedName && side.deck[index].name.toLowerCase().includes(abilityDeckSearch.excludedName))) return 'Choose Pokémon-EX other than Hoopa-EX.'
          if (abilityDeckSearch?.putOnBench && indices.some((index) => !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return 'Choose Pokémon that can be put onto your Bench.'
          if (abilityDeckSearch?.attackNameContains && indices.some((index) => !side.deck[index].attacks.some((attack) => attack.name.toLowerCase().includes(abilityDeckSearch.attackNameContains!)))) return `Choose a Pokémon with a ${abilityDeckSearch.attackNameContains} attack.`
          if (abilityDeckSearch?.noRuleBox && indices.some((index) => hasTcgBattleRuleBox(side.deck[index]))) return 'Choose a Pokémon without a Rule Box.'
          if (kabutoReviveFriends && indices.some((index) => side.deck[index].name.toLowerCase() !== 'kabuto' || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return 'Choose a Kabuto card from your deck.'
          if (omanyteFossil && indices.some((index) => normalizeTcgBattleAbilityCardName(side.deck[index].evolvesFrom || '').replace(/[^a-z0-9]/g, '') !== 'mysteriousfossil' || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return 'Choose an Evolution card that evolves from Mysterious Fossil.'
          if (beldumMagneticCall && indices.some((index) => !side.deck[index].subtypes.includes('Basic') || !side.deck[index].types.some((type) => type.toLowerCase() === 'metal') || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return 'Choose a Metal Basic Pokémon.'
          if (restoredBenchSearch && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === 'restored') || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return 'Choose a Restored Pokémon from your deck.'
          if (benchSearch && !fossilBenchSearchPower && !restoredBenchSearch && indices.some((index) => {
            const card = side.deck[index]
            return unownIncrease ? !card.name.toLowerCase().includes('unown') || !card.subtypes.includes('Basic') || !canTcgBattlePutPokemonOnBench(side, card) : !card.subtypes.includes('Basic') || !card.types.some((type) => type.toLowerCase() === benchSearchType) || !canTcgBattlePutPokemonOnBench(side, card)
          })) return 'Choose only matching Basic Pokémon for the Bench.'
          if (fossilBenchSearchPower) {
            kabutoReviveResult = flipTcgBattleCoinForSide(state, state.activeSide)
            recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [kabutoReviveResult], heads: kabutoReviveResult === 'heads' ? 1 : 0, tails: kabutoReviveResult === 'tails' ? 1 : 0, purpose: 'effect' })
            if (kabutoReviveResult === 'heads') {
              const isValidFossilTarget = (card: TcgBattleCardSummary | undefined) => Boolean(card && canTcgBattlePutPokemonOnBench(side, card) && (kabutoReviveFriends ? card.name.toLowerCase() === 'kabuto' : omanyteFossil ? normalizeTcgBattleAbilityCardName(card.evolvesFrom || '').replace(/[^a-z0-9]/g, '') === 'mysteriousfossil' : isTcgBattleUnownCSearch(source.name, text) ? card.name.toLowerCase().includes('unown') && card.subtypes.includes('Basic') : card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'metal')))
              const index = indices[0] ?? side.deck.findIndex(isValidFossilTarget)
              if (index < 0 || !isValidFossilTarget(side.deck[index])) return kabutoReviveFriends ? 'Choose a Kabuto card from your deck.' : omanyteFossil ? 'Choose an Evolution card that evolves from Mysterious Fossil.' : 'Choose a Metal Basic Pokémon.'
              const [card] = side.deck.splice(index, 1)
              searchedCards = [card]
              const played = createTcgBattleCardState(card, side.back.length + side.hand.length + side.discard.length)
              played.subtypes = [...new Set([...played.subtypes, 'Basic'])]
              played.playedToBenchTurn = state.turnNumber
              side.back.push(played)
              shuffleTcgBattleDeck(side)
            }
          } else {
            abilityDeckSearchCoinResult = abilityDeckSearch?.coinFlip ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
            if (abilityDeckSearchCoinResult) recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [abilityDeckSearchCoinResult], heads: abilityDeckSearchCoinResult === 'heads' ? 1 : 0, tails: abilityDeckSearchCoinResult === 'tails' ? 1 : 0, purpose: 'effect' })
            searchedCards = abilityDeckSearchCoinResult === 'tails' ? [] : [...indices].sort((a, b) => b - a).map((index) => side.deck.splice(index, 1)[0]).reverse()
            if (benchSearch || abilityDeckSearch?.putOnBench) side.back.push(...searchedCards.map((card, index) => ({ ...createTcgBattleCardState(card, side.back.length + index), playedToBenchTurn: state.turnNumber })))
            else side.hand.push(...searchedCards.map((card) => ({ ...card, instanceId: randomUUID(), currentHp: card.hp })))
            if (abilityDeckSearchCoinResult !== 'tails') shuffleTcgBattleDeck(side)
          }
        }
        if (jirachiWishMaker) {
          const asleepNames = applyTcgBattleJirachiWishMakerSleep(state, viewerSide, sourceId)
          if (asleepNames.length) state.log.unshift(`${asleepNames.join(' and ')} became Asleep from ${source.name}'s Wish Maker.`)
        }
        const handCardToBottom = Array.isArray(discardCardIds) ? discardCardIds[0] : discardCardIds
        if (directDraw?.discardHandToBottom && (!handCardToBottom || !side.hand.some((card) => card.instanceId === handCardToBottom))) return 'Choose a card from your hand to put on the bottom of your deck.'
        if (refillDraw && side.hand.length - (directDraw?.discardHandToBottom ? 1 : 0) >= effectiveRefillTarget) return `Your hand already has ${effectiveRefillTarget} or more cards.`
        if (directDraw?.discardHandToBottom) {
          const index = side.hand.findIndex((card) => card.instanceId === handCardToBottom)
          const [card] = side.hand.splice(index, 1)
          side.deck.push(toTcgBattleCardSummary(card))
        }
        if (darkAsset && source?.playedToBenchTurn !== state.turnNumber) return 'Dark Asset can only be used when this Pokémon is played from hand onto the Bench.'
        if (refillDrawEnergyCost && (side.energy < 1 || text?.includes('basic {l}') && side.selectedEnergy?.toLowerCase() !== 'lightning')) return 'You need the required Energy in the shared Energy pool to use this Ability.'
        if (refillDrawEnergyCost) side.energy -= 1
        if (directDraw?.energyType) side.energy -= 1
        const unownDDrawResult = unownDDraw ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
        if (unownDDrawResult) recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [unownDDrawResult], heads: unownDDrawResult === 'heads' ? 1 : 0, tails: unownDDrawResult === 'tails' ? 1 : 0, purpose: 'effect' })
        if (opponentHandShuffleDraw) {
          otherSide.deck.push(...otherSide.hand.map(toTcgBattleCardSummary))
          otherSide.hand = []
          shuffleTcgBattleDeck(otherSide)
        }
        const claydolDrawCount = claydolHandDraw ? otherSide.hand.length : 0
        if (claydolHandDraw) {
          side.deck.push(...side.hand.map(toTcgBattleCardSummary))
          side.hand = []
          shuffleTcgBattleDeck(side)
        }
      const directDrawCount = krookodileEnergyDiscard ? 0 : directDraw ? directDraw.count + (side.front.some((card) => card.instanceId === source.instanceId) ? directDraw.activeBonus : 0) : 1
        if (giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle) for (const owner of [side, otherSide]) {
          owner.deck.push(...owner.hand.map(toTcgBattleCardSummary))
          owner.hand = []
          shuffleTcgBattleDeck(owner)
        }
        const resolvedDrawSide = sandFlap ? state[sandFlapTargetSideKey] : side
        if (sandFlap) {
          resolvedDrawSide.deck.push(...resolvedDrawSide.hand.map((card) => toTcgBattleCardSummary(card)))
          resolvedDrawSide.hand = []
          shuffleTcgBattleDeck(resolvedDrawSide)
        }
        const drawCount = electabuzzBottomDraw ? 0 : opponentHandShuffleDraw ? 0 : claydolHandDraw ? Math.min(claydolDrawCount, side.deck.length) : unownDDraw ? unownDDrawResult === 'heads' ? Math.min(1, side.deck.length) : 0 : giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle ? Math.min(4, side.deck.length) : sandFlap ? Math.min(4, resolvedDrawSide.deck.length) : searchDeck || energySearch || energyAttachEffect || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || handDeckSwap || revealOpponentHand ? 0 : shuffleHandDraw ? Math.min(1, side.deck.length) : discardAndDraw ? Math.min(discardDrawCount, side.deck.length) : discardHandDraw ? Math.min(discardHandEffect?.count || 0, side.deck.length) : refillDraw ? Math.min(effectiveRefillTarget - side.hand.length, side.deck.length) : floatzelWaterAttach || celebiGrassAttach ? 0 : energyHandDraw && text?.includes('draw 2 cards') ? Math.min(2, side.deck.length) : Math.min(directDrawCount, side.deck.length)
        const drawn = sandFlap ? drawTcgBattleCards(resolvedDrawSide.deck, drawCount) : searchDeck || energySearch || energyAttachEffect || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || revealOpponentHand ? [] : drawTcgBattleCards(side.deck, drawCount)
        if (electabuzzBottomDraw) {
          const card = side.deck.pop()
          if (card) drawn.push({ ...card, instanceId: randomUUID(), currentHp: card.hp })
        }
        for (const card of drawn) {
          const index = resolvedDrawSide.deck.findIndex((deckCard) => deckCard.id === card.id)
          if (index >= 0) resolvedDrawSide.deck.splice(index, 1)
        }
        resolvedDrawSide.hand.push(...drawn)
        if (directDraw) applyTcgBattleDirectDrawAftermath(state, viewerSide, source, directDraw, drawn.length)
        let otherDrawnCount = 0
        if (opponentHandShuffleDraw && otherSide.deck.length > 0) {
          const opponentDrawn = drawTcgBattleCards(otherSide.deck, Math.min(3, otherSide.deck.length))
          for (const card of opponentDrawn) {
            const index = otherSide.deck.findIndex((deckCard) => deckCard.id === card.id)
            if (index >= 0) otherSide.deck.splice(index, 1)
          }
          otherSide.hand.push(...opponentDrawn)
          otherDrawnCount = opponentDrawn.length
        }

        if (eachPlayerDraw && (!unownDDraw || unownDDrawResult === 'heads') && otherSide.deck.length > 0) {
          const otherDrawn = drawTcgBattleCards(otherSide.deck, giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle ? Math.min(4, otherSide.deck.length) : 1)
          for (const card of otherDrawn) {
            const index = otherSide.deck.findIndex((deckCard) => deckCard.id === card.id)
            if (index >= 0) otherSide.deck.splice(index, 1)
          }
          otherSide.hand.push(...otherDrawn)
          otherDrawnCount = otherDrawn.length
        }
        if (!energyAttachEffect?.repeatable && !(mankeyPeek && source.name.toLowerCase() === 'lanturn')) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        const tellResult = unownTell || unownLaugh || unownQuicken || unownGive || darkSlowkingCunning || krookodileEnergyDiscard ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
        if (tellResult) recordCoinFlipEvent(state, { sourceId, side: viewerSide, results: [tellResult], heads: tellResult === 'heads' ? 1 : 0, tails: tellResult === 'tails' ? 1 : 0, purpose: 'effect' })
        const krookodileEnergyDiscarded = krookodileEnergyDiscard && tellResult === 'heads' ? Math.min(1, otherSide.energy) : 0
        if (krookodileEnergyDiscarded) otherSide.energy -= krookodileEnergyDiscarded
        const unownGiveAttached = unownGive && tellResult === 'heads'
        const cunningTopCard = darkSlowkingCunning && tellResult === 'heads' || darkSlowkingCunningNoFlip ? otherSide.deck[0]?.name : undefined
        const mankeyPeekCardName = mankeyPeek ? mankeyPeekChoice === 'ownDeck' ? side.deck[0]?.name : mankeyPeekChoice === 'opponentDeck' ? otherSide.deck[0]?.name : otherSide.hand[Math.floor(Math.random() * otherSide.hand.length)]?.name : undefined
        if (darkSlowkingCunning && cunningTopCard && shuffleOpponentDeckForCunning) shuffleTcgBattleDeck(otherSide)
        if (darkSlowkingCunningNoFlip && shuffleOpponentDeckForCunning) shuffleTcgBattleDeck(otherSide)
        if (unownGiveAttached) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
        const helpResult = unownHelp ? resolveTcgBattleUnownHelp(side) : undefined
        if (unownLaugh && tellResult === 'heads') {
          shuffleTcgBattleDeck(side)
          shuffleTcgBattleDeck(otherSide)
        }
        const trimmedOpponentCards = opponentHandTrim ? otherSide.hand.splice(4) : []
        if (opponentHandTrim) otherSide.discard.push(...trimmedOpponentCards)
        const protectedNames = unownQuicken && tellResult === 'heads' ? applyTcgBattleUnownQuicken(side) : []
        if (discardHandEffect?.vstar) side.usedVstarPower = true
        if (directDraw?.vstarPower) side.usedVstarPower = true
        if (vstarSearchCount !== null) side.usedVstarPower = true
        if (discardBenchSearch && !gentleFin) side.usedVstarPower = true
        if (sandFlap) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to shuffle ${sandFlapTargetSideKey === viewerSide ? 'their' : `${getTcgPvpSideName(state, sandFlapTargetSideKey)}'s`} hand into its deck and draw ${drawn.length} Pokémon.`)
        else if (unownHelp) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to shuffle their hand into their deck and draw ${helpResult?.drawnCount || 0} Pokémon.`)
        else if (unownQuicken) state.log.unshift(tellResult === 'heads'
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped heads. Their Unown Pokémon are protected from all attack damage and effects during the opponent's next turn: ${protectedNames.join(', ')}.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped tails. No Unown Pokémon gained protection.`)
        else if (unownTell) state.log.unshift(tellResult === 'heads'
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped heads. Both hands were revealed: ${getTcgPvpSideName(state, viewerSide)}'s hand: ${side.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}. Opponent's hand: ${otherSide.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped tails. Neither hand was revealed.`)
        else if (unownLaugh) state.log.unshift(tellResult === 'heads'
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped heads. Both Pokémon decks were shuffled.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped tails. Neither deck was shuffled.`)
        else if (unownGive) state.log.unshift(unownGiveAttached
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}, flipped heads, and attached 1 ${side.selectedEnergy} Energy (+1 shared Energy).`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped tails. No Energy was attached.`)
        else if (darkSlowkingCunning) state.log.unshift(tellResult === 'heads'
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped heads. The top opposing deck card was inspected${shuffleOpponentDeckForCunning ? ', then that deck was shuffled' : ', and that deck was left in order'}.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped tails. The opposing deck was not inspected.`)
        else if (darkSlowkingCunningNoFlip) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to inspect the top opposing deck card${shuffleOpponentDeckForCunning ? ' and shuffle that deck' : ' while leaving it in order'}.`)
        else if (mankeyPeek) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to inspect a private card.`)
        else if (unownObserve) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to inspect the top ${Math.min(5, otherSide.deck.length)} opposing deck cards in order: ${otherSide.deck.slice(0, 5).map((card) => card.name).join(', ')}.`)
        else if (unownXray) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to inspect the top opposing deck card: ${otherSide.deck[0]?.name || 'no card'}.`)
        else if (fossilBenchSearchPower) state.log.unshift(kabutoReviveResult === 'heads' ? `${source.name}'s ${ability.name} flipped heads and put ${searchedCards[0]?.name || 'a Pokémon'} onto the Bench as a Basic Pokémon.` : `${source.name}'s ${ability.name} flipped tails; no Pokémon was put onto the Bench.`)
        else if (opponentHandTrim) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; the opponent discarded ${trimmedOpponentCards.length} Pokémon card${trimmedOpponentCards.length === 1 ? '' : 's'} from their hand.`)
        else if (revealOpponentHand) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}. The opposing hand was revealed: ${otherSide.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`)
        else if (wingBuzz) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Ninjask's Wing Buzz, discarded a card from their hand, and discarded the top card of the opponent's deck.`)
        else if (opponentHandShuffleDraw) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Gothitelle's ${ability.name}; the opponent shuffled their hand into their deck and drew ${otherDrawnCount} cards.`)
        else if (claydolHandDraw) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Claydol's ${ability.name} to shuffle their hand into their deck and draw ${drawn.length} cards.`)
        else if (mindHat) state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; both players discarded a card from their hand.`)
        else state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}${energyAttachEffect?.coinFlip ? `; the coin landed ${energyAttachCoinResult}, ${energyAttachCoinResult === 'heads' ? `adding 1 ${side.selectedEnergy} Energy to the shared pool` : 'so no Energy was added'}` : forretressEnergySearch ? ` to add up to ${side.energy - energyBeforeSearch} Grass Energy to the shared pool and Knock Out ${source.name}` : discardBenchSearch ? ` to put ${searchedCards.length} Colorless Pokémon from the discard pile onto the Bench` : discardFightingAttach ? ` to attach up to ${side.energy - energyBeforeSearch} Fighting Energy (+${side.energy - energyBeforeSearch} shared Energy)` : energyHandDraw ? floatzelWaterAttach ? ` to attach Water Energy to Floatzel (+${side.energy - energyBeforeSearch} shared Energy)` : ` to attach Grass Energy (+${side.energy - energyBeforeSearch} shared Energy) and draw ${drawn.length}` : energyAttachEffect ? ` to attach Darkness Energy (+${side.energy - energyBeforeSearch} shared Energy)` : topDeckPickCount ? ` to choose 1 of the top ${lookedAtCount} cards and place the rest as stated` : benchSearch ? ` to put ${searchedCards.length} Pokémon on the Bench` : energySearch ? ` to gain ${side.energy - energyBeforeSearch} Energy` : searchDeck ? ` to search for ${searchedCards.length} card${searchedCards.length === 1 ? '' : 's'}` : eachPlayerDraw ? `; each player drew ${drawn.length} and ${otherDrawnCount} cards` : discardAndDraw ? ` to discard ${discardCount} card${discardCount === 1 ? '' : 's'} and draw ${drawn.length} cards` : discardHandDraw ? ` to discard their hand and draw ${drawn.length} cards` : refillDraw ? ` to draw ${drawn.length} cards` : directDraw?.energyType ? ` to discard 1 shared Fighting Energy and draw ${drawn.length} cards` : ` to draw ${drawn.length} card${drawn.length === 1 ? '' : 's'}`}.`)
      if (directDraw?.energyType === 'any' && !revealOpponentHand) state.log[0] = state.log[0].replace('shared Fighting Energy', 'shared Energy')
        if (directDraw?.energyType === 'g' && !revealOpponentHand) state.log[0] = state.log[0].replace('shared Fighting Energy', 'shared Grass Energy')
        if (krookodileEnergyDiscard) state.log[0] = `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} and flipped ${tellResult}; ${krookodileEnergyDiscarded ? '1 opposing shared Energy was discarded' : tellResult === 'heads' ? 'no opposing shared Energy was available to discard' : 'no Energy was discarded'}.`
        if (celebiGrassAttach) state.log[0] = `${getTcgPvpSideName(state, viewerSide)} used Celebi's ${ability.name} to add 1 Grass Energy to the shared Energy pool.`
        if (abilityDeckSearchCoinResult) state.log[0] = `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; the coin landed ${abilityDeckSearchCoinResult}${abilityDeckSearchCoinResult === 'heads' ? ` and found ${searchedCards[0]?.name || 'no Pokémon'}` : ', so it found nothing'}.`
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: jellicentDeepSeaDraw && drawn.length > 0 ? 'handBottomPending' : unownHelp ? 'draw' : unownGive ? 'energyAttach' : revealOpponentHand ? 'reveal' : energyAttachEffect || energyHandDraw || discardFightingAttach ? 'energyAttach' : benchSearch || discardBenchSearch ? 'benchSearch' : energySearch ? 'energySearch' : searchDeck ? 'search' : discardAndDraw ? 'discardDraw' : discardHandDraw ? 'discardHandDraw' : refillDraw ? 'refillDraw' : 'draw', ...((darkSlowkingCunningNoFlip || mankeyPeek) ? { privateRevealedCardName: darkSlowkingCunningNoFlip ? cunningTopCard : mankeyPeekCardName } : {}) }
        if (krookodileEnergyDiscard) state.lastAction.abilityEffect = 'energyDiscard'
        if (giratinaBrokenSpaceBellow || abilityDeckSearch?.endsTurn) settleTcgPvpAction(state, viewerSide)
        else {
          if (leafeonEnergySearch) settleTcgPvpAction(state, viewerSide)
          settleTcgPvpAction(state, viewerSide, false, true)
        }
      }, true)
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const side = state.player
      const source = [...side.front, ...side.back, ...side.hand].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const ability = source?.abilities?.[abilityIndex]
      const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
      if (mankeyPeekChoice === 'jellicentDeepSeaBottom') {
        const pending = state.lastAction
        const selectedId = Array.isArray(discardCardIds) ? discardCardIds[0] : discardCardIds
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'jellicent' || pending?.abilityEffect !== 'handBottomPending' || pending.side !== 'player' || pending.frontId !== sourceId || pending.abilityIndex !== abilityIndex || pending.abilityName !== ability.name) return { success: false, error: 'Deep Sea Draw is no longer pending.' }
        if (selectedId) {
          const index = side.hand.findIndex((card) => card.instanceId === selectedId)
          if (index < 0) return { success: false, error: 'Choose a card that is still in your hand.' }
          side.deck.push(toTcgBattleCardSummary(side.hand.splice(index, 1)[0]))
        }
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'draw' }
        state.log.unshift(`You finished Jellicent's Deep Sea Draw${selectedId ? ' by putting a card on the bottom of your deck' : ''}.`)
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'talonflameSkyHunt') {
        const expected = "once during your turn, you may use this ability. flip a coin. if heads, discard a random card from your opponent's hand."
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'talonflame' || text?.replace(/\s+/g, ' ').trim() !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Sky Hunt is unavailable this turn.' }
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const discarded = result === 'heads' && state.opponent.hand.length ? state.opponent.hand.splice(randomInt(0, state.opponent.hand.length), 1)[0] : undefined
        if (discarded) state.opponent.discard.push(discarded)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`You used Talonflame's Sky Hunt and flipped ${result}${discarded ? `, discarding ${discarded.name} from your opponent's hand` : result === 'heads' ? ', but your opponent had no cards to discard' : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: 'draw' }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'zacianPsychicEnergy') {
        const error = applyTcgBattleZacianPsychicEnergy(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        afterPlayerAction(state)
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'zacianIntrepidSword') {
        const error = applyTcgBattleZacianIntrepidSword(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        afterPlayerAction(state)
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'claydolCosmicPower') {
        const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
        const error = applyTcgBattleClaydolCosmicPower(state, 'player', sourceId, abilityIndex, selectedIds)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'toxtricitySinisterSurge') {
        const error = applyTcgBattleToxtricitySinisterSurge(state, 'player', sourceId, handDeckSwapCardId || '', abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'feraligatrDoubleSwitch') {
        const error = applyTcgBattleFeraligatrDoubleSwitch(state, 'player', sourceId, handDeckSwapCardId || '', abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'zamazentaShieldStar') {
        const error = applyZamazentaShieldStar(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'latiasPsychicAttach') {
        const error = applyLatiasPsychicAttach(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'magnezoneMetalAcceleration') {
        const error = applyMagnezoneMetalAcceleration(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'rotomVstar') {
        const selected = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
        const error = applyTcgBattleRotomVstar(state, 'player', sourceId, abilityIndex, selected)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'regidragoVstar') {
        const error = startTcgBattleRegidragoVstar(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'regidragoVstarResolve') {
        const selected = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
        const error = resolveTcgBattleRegidragoVstar(state, 'player', sourceId, abilityIndex, selected)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'kingdraHandBottom') {
        const expected = 'once during your turn, you may have either player shuffle their hand and put it on the bottom of their deck. if that player put any cards on the bottom of their deck in this way, they draw 4 cards.'
        const vivillonExpected = 'once during your turn, you may use this ability. your opponent shuffles their hand and puts it on the bottom of their deck. if they put any cards on the bottom of their deck in this way, they draw 4 cards.'
        const targetSideKey = searchDeckIndices?.[0] === 0 ? 'player' : searchDeckIndices?.[0] === 1 ? 'opponent' : undefined
        const kingdraEffect = normalizeTcgBattleAbilityCardName(source?.name || '') === 'kingdra' && text === expected
        const vivillonEffect = normalizeTcgBattleAbilityCardName(source?.name || '') === 'vivillon' && text === vivillonExpected && targetSideKey === 'opponent'
        if (!source || !ability || !kingdraEffect && !vivillonEffect || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || searchDeckIndices?.length !== 1 || !targetSideKey || state[targetSideKey].hand.length === 0 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'That Pokémon cannot use its hand-bottoming Ability for the selected player.' }
        const drawnCount = shuffleHandToDeckBottomAndDrawFour(state[targetSideKey])
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} shuffled ${targetSideKey === 'player' ? 'your' : "your opponent's"} hand to the bottom of the deck and drew ${drawnCount} cards.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'gothitelleDeckSift') {
        const expected = "once during your turn, you may look at the top 2 cards of your opponent's deck and put 1 of them back. put the other card on the bottom of their deck."
        const chosenIndex = searchDeckIndices?.[0]
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'gothitelle' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || state.opponent.deck.length < 2 || (chosenIndex !== 0 && chosenIndex !== 1) || searchDeckIndices?.length !== 1 || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Gothitelle cannot use this Ability now.' }
        const [first, second] = state.opponent.deck.splice(0, 2)
        const kept = chosenIndex === 0 ? first : second
        const bottomed = chosenIndex === 0 ? second : first
        state.opponent.deck.unshift(kept)
        state.opponent.deck.push(bottomed)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Gothitelle's ${ability.name} kept one card on top of the opponent's deck and put the other on the bottom.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'reveal', privateRevealedCardNames: [first.name, second.name] }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'spiritombBuildingSpite') {
        const expected = 'once during your turn (before your attack), you may put 1 damage counter on this pokemon.'
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'spiritomb' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Spiritomb cannot use Building Spite now.' }
        source.currentHp = Math.max(0, source.currentHp - 10)
        recordDamageEvent(state, { sourceId, targetId: sourceId, targetSide: 'player', damage: 10, reason: 'ability' })
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Spiritomb's ${ability.name} put 1 damage counter on Spiritomb.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
        compactTcgBattleBoard(side)
        requirePlayerPromotionIfNeeded(state)
        const winner = getTcgBattleWinner(state)
        if (winner) {
          state.phase = 'finished'
          state.winner = winner
          state.outcomeReason = 'knockout'
        }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'malamarDualPeek') {
        const expected = "once during your turn, you may look at the top card of your opponent's deck. if you do, look at the top card of your deck."
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'malamar' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || !side.deck.length || !state.opponent.deck.length || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Malamar cannot use this Ability now.' }
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Malamar's ${ability.name} inspected the top card of each deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'reveal', privateRevealedCardNames: [state.opponent.deck[0].name, side.deck[0].name] }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'aipomDeckBottom') {
        const expected = "once during your turn (before your attack), you may put the top card of your opponent's deck on the bottom of their deck without looking at it."
        if (!source || !ability || normalizeTcgBattleAbilityCardName(source.name) !== 'aipom' || text !== expected || ![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || !state.opponent.deck.length || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Aipom cannot use this Ability now.' }
        const topCard = state.opponent.deck.shift()!
        state.opponent.deck.push(topCard)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Aipom's ${ability.name} put the opponent's top card on the bottom of their deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckBottom' }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'salamenceTopEnergy' || mankeyPeekChoice === 'magcargoTopEnergy') {
        const error = resolveTcgBattleSalamenceTopEnergy(state, 'player', source, ability, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'slakingLazyBlow') {
        if (!source || !ability || !isTcgBattleSlakingLazyBlowAbility(source, abilityIndex)) return { success: false, error: 'That Slaking Ability is unavailable.' }
        if (!side.front.some((card) => card.instanceId === sourceId) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Lazy Blow requires an Active Slaking that has not used this Power this turn.' }
        applyTcgBattleSlakingLazyBlow(state, 'player', source, abilityIndex, ability.name)
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeekChoice === 'blisseyKindEgg') {
        if (!source || !ability || !isTcgBattleBlisseyKindEggAbility(source, abilityIndex) || !source.evolutionStack?.some((card) => normalizeTcgBattleAbilityCardName(card.name) === 'happiny')) return { success: false, error: 'Kind Egg requires a Blissey that evolved from Happiny.' }
        if (source.statusConditions?.length) return { success: false, error: 'Blissey cannot use Kind Egg while affected by a Special Condition.' }
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Kind Egg has already been used this turn.' }
        const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
        if (!selectedIds.length || new Set(selectedIds).size !== selectedIds.length || selectedIds.some((id) => !side.hand.some((card) => card.instanceId === id)) || selectedIds.length > Math.min(side.energy, side.hand.length)) return { success: false, error: 'Choose 1 to the shared Energy count of cards from your hand for Kind Egg.' }
        applyTcgBattleBlisseyKindEgg(state, 'player', source, abilityIndex, ability.name, selectedIds)
        await saveState(state)
        return { success: true, state }
      }
      const pitchPyukumuku = normalizeTcgBattleAbilityCardName(source?.name || '') === 'pyukumuku' && text?.replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is in your hand, you may reveal it and put it on the bottom of your deck. if you do, draw a card. you can't use more than 1 pitch a pyukumuku ability each turn."
      const sourceIsInHand = side.hand.some((card) => card.instanceId === sourceId)
      const electabuzzBottomDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'electabuzz' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if electabuzz is an evolved pokemon, you may draw a card from the bottom of your deck. this power can't be used if electabuzz is affected by a special condition." && Boolean(source?.evolutionStack?.length) && !source?.statusConditions?.length && side.deck.length > 0
      const jellicentDeepSeaDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'jellicent' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn, you may use this ability. draw a card. if you do, you may put a card from your hand on the bottom of your deck.'
      const directDraw = electabuzzBottomDraw || jellicentDeepSeaDraw ? { count: 1, activeBonus: 0, activeOnly: false, knockoutGate: false, specialConditionGate: false, shared: false, endsTurn: false } : getTcgBattleDirectAbilityDraw(text)
      const krookodileEnergyDiscard = mankeyPeekChoice === 'krookodileEnergyDiscard' && ((source?.name.toLowerCase() === 'krookodile' && text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may flip a coin. if heads, discard an energy attached to your opponent's active pokemon.") || (source?.name.toLowerCase() === 'rampardos ex' && text === "once during your turn, if this pokemon is in the active spot, you may use this ability. flip a coin. if heads, discard an energy from your opponent's active pokemon."))
      if (directDraw?.requiredHandSize !== undefined && side.hand.length !== directDraw.requiredHandSize) return { success: false, error: 'ONE can only be used when you have exactly 1 card in your hand.' }
      if (directDraw?.maximumHandSize !== undefined && side.hand.length > directDraw.maximumHandSize) return { success: false, error: 'This Ability can only be used below its printed hand-size limit.' }
      if (directDraw?.requiredBenchNames?.some((requiredName) => !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === requiredName))) return { success: false, error: 'ONE requires Unown O, Unown N, and Unown E on your Bench.' }
      const giratinaLetLoose = normalizeTcgBattleAbilityCardName(source?.name || '') === 'giratina' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn, when you put giratina from your hand onto your bench, you may use this power. each player shuffles his or her hand into his or her deck and draws up to 4 cards. (you draw your cards first).'
      const marshadowLetLoose = normalizeTcgBattleAbilityCardName(source?.name || '') === 'marshadow' && text?.replace(/\s+/g, ' ').trim() === 'when you play this pokemon from your hand onto your bench during your turn, you may have each player shuffle their hand into their deck and draw 4 cards.'
      const metagrossExHandShuffle = normalizeTcgBattleAbilityCardName(source?.name || '') === 'metagross ex' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if metagross ex is your active pokemon, you may use this power. each player shuffles his or her hand into his or her deck. then, each player draws 4 cards. this power can't be used if metagross ex is affected by a special condition." && (side.hand.length + side.deck.length > 0 || state.opponent.hand.length + state.opponent.deck.length > 0)
      const unownDDraw = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unownd' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), if unown d is on your bench, you may flip a coin. if heads, each player may draw a card. (you draw your card first.)'
      const opponentHandShuffleDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'gothitelle' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is in the active spot, you may have your opponent shuffle their hand into their deck and draw 3 cards."
      const claydolHandDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'claydol' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if claydol is your active pokemon, you may shuffle your hand into your deck. then, draw a number of cards equal to the number of cards in your opponent's hand. this power can't be used if claydol is affected by a special condition."
      const eachPlayerDraw = Boolean(unownDDraw || giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle || isTcgBattleEachPlayerDrawAbility(text))
      const unownEEntryDraw = mankeyPeekChoice === 'unownEEntryDraw' && normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'unowne' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === 'when you play unown [e] from your hand, your opponent may shuffle his or her hand into his or her deck and then draw 4 cards. either way, you may shuffle your hand into your deck and draw 4 cards.'
      if (giratinaLetLoose && (!side.back.some((card) => card.instanceId === sourceId) || source?.playedToBenchTurn !== state.turnNumber)) return { success: false, error: 'Let Loose can only be used when Giratina is played from your hand onto the Bench.' }
      if (marshadowLetLoose && (!side.back.some((card) => card.instanceId === sourceId) || source?.playedToBenchTurn !== state.turnNumber)) return { success: false, error: 'Let Loose can only be used when Marshadow is played from your hand onto the Bench.' }
      if (unownEEntryDraw && (![...side.front, ...side.back].some((card) => card.instanceId === sourceId) || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== sourceId || source?.playedToBenchTurn !== state.turnNumber)) return { success: false, error: 'Unown E can only use this effect when played from your hand.' }
        if (metagrossExHandShuffle && (!side.front.some((card) => card.instanceId === sourceId) || source?.statusConditions?.length)) return { success: false, error: 'Metagross ex must be Active and free of Special Conditions to use this Ability.' }
      if (unownDDraw && !side.back.some((card) => card.instanceId === sourceId)) return { success: false, error: 'Unown D must be on your Bench to use this Ability.'}
      if (opponentHandShuffleDraw && (!side.front.some((card) => card.instanceId === sourceId) || state.opponent.hand.length === 0 && state.opponent.deck.length === 0)) return { success: false, error: 'Gothitelle must be Active and the opponent must have cards in hand or deck.'}
      if (claydolHandDraw && (!side.front.some((card) => card.instanceId === sourceId) || source?.statusConditions?.length || side.hand.length + side.deck.length === 0 || state.opponent.hand.length === 0)) return { success: false, error: 'Claydol needs to be Active, free of Special Conditions, and able to draw cards.'}
      const sandFlap = normalizeTcgBattleAbilityCardName(source?.name || '') === 'flygon' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may choose either player. that player shuffles his or her hand into his or her deck and draws 4 cards.'
      const sandFlapTargetSideKey = mankeyPeekChoice === 'sandFlapOpponent' ? 'opponent' : 'player'
      if (sandFlap && (!['sandFlapSelf', 'sandFlapOpponent'].includes(mankeyPeekChoice || '') || state[sandFlapTargetSideKey].hand.length === 0 && state[sandFlapTargetSideKey].deck.length === 0)) return { success: false, error: 'Choose a player with cards in hand or deck for Sand Flap.' }
      const ultraBeastDiscard = text === 'once during your turn (before your attack), you may discard an ultra beast card from your hand. if you do, draw 3 cards.'
      const radiantGreninjaDiscard = normalizeTcgBattleAbilityCardName(source?.name || '') === 'radiant greninja' && text === 'you must discard an energy card from your hand in order to use this ability. once during your turn, you may draw 2 cards.'
      const salazzleFireDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'salazzle' && text === 'once during your turn (before your attack), you may discard a fire energy card from your hand. if you do, draw 3 cards.'
      const ninetalesFireDraw = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ninetales' && text === "once during your turn (before your attack), you may discard a fire energy card from your hand. if you do, draw 3 cards. this power can't be used if ninetales is affected by a special condition."
      const madPartyDiscard = text === 'you must discard a pokemon that has the mad party attack from your hand in order to use this ability. once during your turn, you may draw 2 cards.'
      const evolutionRoar = text === 'you must discard 2 cards from your hand in order to use this ability. once during your turn, you may search your deck for a galarian perrserker, reveal it, and put it into your hand. then, shuffle your deck.'
      const mindHat = text === 'once during your turn, you may use this ability. each player discards a card from their hand. (your opponent discards first.)'
      const wingBuzz = normalizeTcgBattleAbilityCardName(source?.name || '') === 'ninjask' && text?.replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if this pokemon is your active pokemon, you may discard a card from your hand. if you do, discard the top card of your opponent's deck."
      const discardAndDraw = Boolean(text && (/once during your turn/.test(text) && /discard (?:a|\d+) cards? from your hand/.test(text) && /draw (?:a|one|\d+) cards?/.test(text) || ultraBeastDiscard || madPartyDiscard || evolutionRoar || mindHat || wingBuzz || radiantGreninjaDiscard || salazzleFireDraw || ninetalesFireDraw))
      const darkKadabraMatterExchange = text === "once during your turn (before your attack), you may discard a card from your hand in order to draw a card. this power can't be used if dark kadabra is asleep, confused, or paralyzed."
      if (darkKadabraMatterExchange && source?.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return { success: false, error: 'Dark Kadabra cannot use Matter Exchange while Asleep, Confused, or Paralyzed.' }
      const discardDrawMatch = text?.match(/draw (a|one|\d+) cards?/)
      const discardDrawCount = radiantGreninjaDiscard ? 2 : ultraBeastDiscard || salazzleFireDraw || ninetalesFireDraw ? 3 : discardDrawMatch ? discardDrawMatch[1] === 'a' || discardDrawMatch[1] === 'one' ? 1 : Number(discardDrawMatch[1]) : 0
      if (wingBuzz && (!side.front.some((card) => card.instanceId === sourceId) || side.hand.length === 0 || state.opponent.deck.length === 0)) return { success: false, error: 'Wing Buzz requires Active Ninjask, a card in your hand, and a card in the opponent’s deck.' }
      if (ninetalesFireDraw && source?.statusConditions?.length) return { success: false, error: 'Ninetales cannot use this Power while affected by a Special Condition.' }
      const discardCount = Number(text?.match(/discard (\d+) cards from your hand/)?.[1] || 1)
      const discardHandEffect = getTcgBattleDiscardHandDraw(text)
      const discardHandDraw = Boolean(discardHandEffect)
      const vstarSearchCount = getTcgBattleVstarSearchCount(text)
        const lilligantVstarSearch = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'hisuianlilligantvstar' && vstarSearchCount === 5
      const discardBenchSearch = useDiscardBenchSearch && isTcgBattleDiscardBenchSearchAbility(text)
      const gentleFin = discardBenchSearch && isTcgBattleGentleFin(text)
      if (gentleFin && !side.front.some((card) => card.instanceId === sourceId)) return { success: false, error: 'Gentle Fin can only be used while Alomomola is Active.' }
      const abilityDeckSearch = getTcgBattleAbilityDeckSearchEffect(text)
      if (abilityDeckSearch?.benchPlayOnly && (source?.playedToBenchTurn !== state.turnNumber || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== sourceId)) return { success: false, error: 'This Ability can only be used when its Pokémon is played from your hand onto the Bench.' }
      const searchCount = vstarSearchCount ?? (abilityDeckSearch?.count ?? null)
      const searchDeck = searchCount !== null
      const energyAttachFromDeckMatch = text?.match(/^once during your turn(?: \(before your attack\))?, you may search your deck for (?:a )?(?:basic )?(?:\{([grwlpmdycf])\}|(grass|fire|water|lightning|psychic|fighting|metal|darkness|fairy|colorless)) energy card and attach it to (?:this pokemon|starmie)\. then, shuffle your deck(?: afterward)?\.(?: this power can't be used if starmie is affected by a special condition\.)?$/)
      const energyAttachFromDeck = energyAttachFromDeckMatch ? [energyAttachFromDeckMatch[0], energyAttachFromDeckMatch[1] || ({ grass: 'g', fire: 'r', water: 'w', lightning: 'l', psychic: 'p', fighting: 'f', metal: 'm', darkness: 'd', fairy: 'y', colorless: 'c' } as Record<string, string>)[energyAttachFromDeckMatch[2]] ] as RegExpMatchArray : null
      const clefairyMoonWatch = normalizeTcgBattleAbilityCardName(source?.name || '') === 'clefairy' && text === 'once during your turn, if this pokemon is in the active spot, for each of your benched clefairy, you may search your deck for a psychic energy card and attach it to that clefairy. then, shuffle your deck.' && side.front.some((card) => card.instanceId === source?.instanceId) && side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'clefairy')
      const charizardEnergySearch = text === 'once during your turn (before your attack), you may put 2 damage counters on this pokemon. if you do, search your deck for up to 2 fire energy cards and attach them to this pokemon. then, shuffle your deck.'
      const incineroarEnergySearch = normalizeTcgBattleAbilityCardName(source?.name || '') === 'incineroar-gx' && text === 'once during your turn (before your attack), you may put 3 damage counters on this pokemon. if you do, search your deck for up to 3 darkness energy cards and attach them to this pokemon. then, shuffle your deck.'
      const delphoxEnergySearch = Boolean(useEnergySearch && source?.name.toLowerCase() === 'delphox break' && text === 'once during your turn (before your attack), you may search your deck for a fire energy card and attach it to 1 of your pokemon. shuffle your deck afterward.')
      const leafeonEnergySearch = Boolean(useEnergySearch && source?.name.toLowerCase() === 'leafeon v' && text === 'once during your turn, you may search your deck for a grass energy card and attach it to 1 of your pokemon. then, shuffle your deck. if you use this ability, your turn ends.')
        const rillaboomEnergySearch = /^once during your turn, you may search your deck for up to 2 (?:grass|\{g\}) energy cards and attach them to 1 of your pokemon\. then, shuffle your deck\.$/.test(text || '')
        const forretressEnergySearch = text === 'once during your turn, you may search your deck for up to 5 basic {g} energy cards and attach them to your pokemon in any way you like. then, shuffle your deck. if you searched your deck in this way, this pokemon is knocked out.'
      const aromatissePsychicEnergySearch = source?.name.toLowerCase() === 'aromatisse' && text === 'once during your turn, you may use this ability. search your deck for up to 2 basic {p} energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const eldegossBasicEnergySearch = source?.name.toLowerCase() === 'eldegoss' && text === 'once during your turn, you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const galarianBirdEnergy = source?.name.toLowerCase() === 'galarian moltres' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 darkness energy cards from your hand to this pokemon.' || source?.name.toLowerCase() === 'darkrai ◇' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach 2 darkness energy cards from your hand to it.' ? 'darkness' : source?.name.toLowerCase() === 'galarian zapdos' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 fighting energy cards from your hand to this pokemon.' ? 'fighting' : source?.name.toLowerCase() === 'galarian articuno' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach up to 2 psychic energy cards from your hand to this pokemon.' || source?.name.toLowerCase() === 'giratina ◇' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may attach 2 psychic energy cards from your hand to it.' ? 'psychic' : null
        const galarianBirdBenchPower = Boolean(galarianBirdEnergy && source?.playedToBenchTurn === state.turnNumber && state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === sourceId)
      const ribombeeHoneyGather = source?.name.toLowerCase() === 'ribombee' && text === 'once during your turn (before your attack), you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.'
        const solgaleoMetalEnergySearch = source?.name.toLowerCase() === 'solgaleo' && text === 'once during your turn, if this pokemon is on your bench, you may use this ability. search your deck for up to 2 basic metal energy cards and attach them to this pokemon. then, shuffle your deck.'
      const giratinaBrokenSpaceBellow = source?.name.toLowerCase() === 'giratina ex' && text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to this pokemon. if you use this ability, your turn ends.'
      const gardevoirPsyShadow = source?.name.toLowerCase() === 'gardevoir' && text === 'once during your turn, you may take a {p} energy from your energy zone and attach it to the {p} pokemon in the active spot.'
      const magnetonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source?.name || '') === 'magneton' && text === 'once during your turn, you may take a {l} energy from your energy zone and attach it to this pokemon.'
      const hydreigonEnergyZoneAttach = normalizeTcgBattleAbilityCardName(source?.name || '') === 'hydreigon' && text === 'once during your turn, you may take 2 {d} energy from your energy zone and attach it to this pokemon. if you do, do 30 damage to this pokemon.'
      const energyZoneAttach = text?.match(/^once during your turn, if this pokemon is in the active spot, you may take a \{([grwlpmdycf])\} energy from your energy zone and attach it to 1 of your \{([grwlpmdycf])\} pokemon\.$/) || (giratinaBrokenSpaceBellow || gardevoirPsyShadow || magnetonEnergyZoneAttach || hydreigonEnergyZoneAttach ? [giratinaBrokenSpaceBellow ? 'broken-space-bellow' : gardevoirPsyShadow ? 'psy-shadow' : magnetonEnergyZoneAttach ? 'magneton-energy-zone-attach' : 'hydreigon-energy-zone-attach', magnetonEnergyZoneAttach ? 'l' : hydreigonEnergyZoneAttach ? 'd' : 'p', magnetonEnergyZoneAttach ? 'l' : hydreigonEnergyZoneAttach ? 'd' : 'p'] as RegExpMatchArray : null)
      const energySearchMatch = text?.match(/^once during your turn, if this pokemon is (?:in the active spot|your active pokemon), you may search your deck for up to (\d+) basic \{([grwlpmdycf])\} energy cards?, reveal them, and put them into your hand\. then, shuffle your deck\.$/) || (galarianBirdBenchPower ? ['galarian bird bench energy', '2', ({ psychic: 'p', fighting: 'f', darkness: 'd' } as Record<string, string>)[galarianBirdEnergy!] ] as RegExpMatchArray : ribombeeHoneyGather ? ['ribombee honey gather', '2', ({ grass: 'g', fire: 'r', water: 'w', lightning: 'l', psychic: 'p', metal: 'm', darkness: 'd', fairy: 'y', colorless: 'c', fighting: 'f' } as Record<string, string>)[side.selectedEnergy?.toLowerCase() || ''] || 'c'] as RegExpMatchArray : energyAttachFromDeck ? [energyAttachFromDeck[0], '1', energyAttachFromDeck[1]] as RegExpMatchArray : energyZoneAttach ? [energyZoneAttach[0], hydreigonEnergyZoneAttach ? '2' : '1', energyZoneAttach[1]] as RegExpMatchArray : delphoxEnergySearch ? ['delphox energy acceleration', '1', 'r'] as RegExpMatchArray : leafeonEnergySearch ? ['leafeon energy acceleration', '1', 'g'] as RegExpMatchArray : charizardEnergySearch ? ['charizard energy acceleration', '2', 'r'] as RegExpMatchArray : incineroarEnergySearch ? ['incineroar energy acceleration', '3', 'd'] as RegExpMatchArray : rillaboomEnergySearch ? ['rillaboom energy acceleration', '2', 'g'] as RegExpMatchArray : forretressEnergySearch ? ['forretress energy acceleration', '5', 'g'] as RegExpMatchArray : null)
        const energySearch = useEnergySearch ? energySearchMatch || (aromatissePsychicEnergySearch ? ['aromatisse psychic pool energy', '2', 'p'] as RegExpMatchArray : eldegossBasicEnergySearch ? ['eldegoss cotton lift', '2', 'c'] as RegExpMatchArray : solgaleoMetalEnergySearch ? ['solgaleo metal pool energy', '2', 'm'] as RegExpMatchArray : null) : null
      const energyAttachEffect = useEnergySearch ? getTcgBattleDiscardEnergyAttachEffect(text) : null
      if (energyAttachEffect) {
        energyAttachEffect.requiredHandEnergy = undefined
        energyAttachEffect.requiredHandBasicEnergy = undefined
        energyAttachEffect.recoverBasicEnergy = undefined
        energyAttachEffect.requiredDiscardEnergy = undefined
      }
      const floatzelWaterAttach = source?.name.toLowerCase() === 'floatzel' && text === "once during your turn (before your attack), you may attach a water energy card from your hand to floatzel. this power can't be used if floatzel is affected by a special condition."
      const celebiGrassAttach = source?.name.toLowerCase() === 'celebi' && text === "once during your turn (before your attack), if celebi is your active pokemon, you may attach a grass energy card from your hand to 1 of your pokemon. this power can't be used if celebi is affected by a special condition."
      const energyHandDraw = useEnergyHandDraw && (/^once during your turn, you may attach a basic \{g\} energy card from your hand to this pokemon\. if you attached energy to a pokemon in this way, draw a card\.$/.test(text || '') || /^once during your turn, you may attach a psychic energy card from your hand to 1 of your benched psychic pokemon\. if you attached energy to a pokemon in this way, draw 2 cards\.$/.test(text || '') || /^once during your turn, you may attach a basic \{p\} energy card from your hand to 1 of your benched pokemon\. if you attached energy to a pokemon in this way, draw 2 cards\.$/.test(text || '') || floatzelWaterAttach || celebiGrassAttach)
      const discardFightingAttach = useDiscardFightingAttach ? text?.match(/^once during your turn, you may attach up to (\d+) basic \{f\} energy cards? from your discard pile to your basic \{f\} pokemon in any way you like\. if you use this ability, your turn ends\.$/) : null
      const energySearchCount = Number(energySearch?.[1] || 0)
      const benchSearchMatch = text?.match(/^once during your turn, you may search your deck for up to (\d+) basic \{([grwlpmdycf])\} pokemon and put them onto your bench\. then, shuffle your deck\.$/)
      const unownIncrease = Boolean(useBenchSearch && source && (isTcgBattleUnownIncrease(source.name, text) && state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === sourceId || isTcgBattleUnownCSearch(source.name, text) && side.back.some((card) => card.instanceId === sourceId) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber))
      const kabutoReviveFriends = Boolean(useBenchSearch && source && isTcgBattleKabutoReviveFriends(source.name, text) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
      const omanyteFossil = Boolean(useBenchSearch && source && isTcgBattleOmanyteFossil(source.name, text) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
      const beldumMagneticCall = Boolean(useBenchSearch && source && isTcgBattleBeldumMagneticCall(source.name, text) && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
        const restoredBenchSearch = Boolean(useBenchSearch && source?.name.toLowerCase() === 'omastar' && text === 'once during your turn (before your attack), you may search your deck for a restored pokemon and put it onto your bench. shuffle your deck afterward.' && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber)
      const fossilBenchSearchPower = kabutoReviveFriends || omanyteFossil || beldumMagneticCall || isTcgBattleUnownCSearch(source?.name, text)
        const benchSearch = useBenchSearch ? benchSearchMatch || (unownIncrease || fossilBenchSearchPower || restoredBenchSearch ? ['Named Pokémon Bench Search', '1', ''] as unknown as RegExpMatchArray : null) : null
        const benchSearchCount = unownIncrease || fossilBenchSearchPower || restoredBenchSearch ? 1 : Number(benchSearch?.[1] || 0)
        const benchSearchType = unownIncrease ? 'unown' : kabutoReviveFriends ? 'kabuto' : omanyteFossil ? 'mysteriousfossil' : beldumMagneticCall ? 'metal' : restoredBenchSearch ? 'restored' : ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'fighting', d: 'darkness', y: 'metal', c: 'colorless', f: 'fairy' } as Record<string, string>)[benchSearch?.[2] || '']
      const refillDrawEnergyCost = text?.match(/^you must discard (?:a basic \{l\} energy from this pokemon|an energy card from your hand) in order to use this ability\./)?.[0]
      const activeDrawToSeven = /^once during your turn, if this pokemon is in the active spot, you may draw cards until you have 7 cards in your hand\. if you use this ability, your turn ends\.$/.test(text || '')
        const excitingStage = /^once during your turn, you may draw cards until you have 3 cards in your hand\. if this pokemon is in the active spot, you may draw cards until you have 4 cards in your hand instead\. you can't use more than 1 exciting stage ability each turn\.$/.test(text || '')
      const fusionStrikeRefill = /^once during your turn, you may draw cards until you have as many cards in your hand as you have fusion strike pokemon in play\.$/.test(text || '')
      const porygon2Refill = source?.name.toLowerCase() === 'porygon2' && /^once during each of your turns \(before your attack\), if you have 2 or fewer cards in your hand, you may draw cards from your deck until you have 3 cards in your hand\. this power can't be used if porygon2 is affected by a special condition\.$/.test(text || '')
      const fusionStrikeCount = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'fusion strike')).length
      const refillDrawTarget = porygon2Refill ? '3' : fusionStrikeRefill ? String(fusionStrikeCount) : excitingStage ? '3' : directDraw?.refillTarget !== undefined ? String(directDraw.refillTarget) : text?.match(/^(?:you must discard (?:a basic \{l\} energy from this pokemon|an energy card from your hand) in order to use this ability\. )?once during your turn(?: \(before your attack\))?, you may draw cards until you have (\d+) cards in your hand\.$/)?.[1] || text?.match(/^once during your turn, if this pokemon is in the active spot, you may draw cards until you have (\d+) cards in your hand\. if you use this ability, your turn ends\.$/)?.[1] || text?.match(/^when you play this pokemon from your hand onto your bench during your turn, you may draw cards until you have (\d+) cards in your hand\. you can't use more than 1 dark asset ability each turn\.$/)?.[1]
      const refillDraw = Boolean(refillDrawTarget)
      const effectiveRefillTarget = Number(refillDrawTarget) + (excitingStage && source && side.front.some((card) => card.instanceId === source.instanceId) ? 1 : 0)
      const darkAsset = Boolean(text?.includes("can't use more than 1 dark asset ability each turn"))
      const topDeckPickCount = getTcgBattleTopDeckPickCount(text)
      const metagrossDeltaTopPick = source?.name.toLowerCase() === 'metagross δ' && topDeckPickCount === 4 && text?.includes('put the 3 other cards on the bottom of your deck in any order')
      const jirachiWishMaker = isTcgBattleJirachiWishMaker(source?.name, text)
      const uxieLvXTradeOff = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'uxielvx' && topDeckPickCount === 2
      const topDeckSearchSubtype = getTcgBattleTopDeckSearchSubtype(text)
      const dragoniteDrawTop = normalizeTcgBattleAbilityCardName(source?.name || '') === 'dragonite' && text === "once during your turn (before your attack), you may draw a card. if you do, choose a card from your hand and put it on top of your deck. this power can't be used if dragonite is asleep, confused, or paralyzed."
      const handDeckSwap = ['once during your turn, you may switch a card from your hand with the top card of your deck.', 'once during your turn, you may use this ability. switch a card from your hand with the top card of your deck.'].includes(text || '') || dragoniteDrawTop
      const delibirdGiftExchange = source?.name.toLowerCase() === 'delibird' && text === "once during your turn (before your attack), if delibird is your active pokemon, you may shuffle 1 card from your hand into your deck. then, draw a card. this power can't be used if delibird is affected by a special condition."
        const shuffleHandDraw = text === 'once during your turn, you may shuffle your hand and put it on the bottom of your deck. if you put any cards on the bottom of your deck in this way, draw a card.'
      const unownTell = useHandReveal && isTcgBattleUnownTell(source?.name, text)
      const unownLaugh = useHandReveal && isTcgBattleUnownLaugh(source?.name, text)
      const unownHelp = useHandReveal && isTcgBattleUnownHelp(source?.name, text)
      const unownQuicken = useHandReveal && isTcgBattleUnownQuicken(source?.name, text)
      const unownGive = useHandReveal && isTcgBattleUnownGive(source?.name, text)
      const unownObserve = useHandReveal && isTcgBattleUnownObserve(source?.name, text)
      const unownXray = useHandReveal && isTcgBattleUnownXray(source?.name, text)
      const darkSlowkingCunning = useHandReveal && isTcgBattleDarkSlowkingCunning(source?.name, text)
      const darkSlowkingCunningNoFlip = useHandReveal && isTcgBattleDarkSlowkingCunningNoFlip(source?.name, text)
      const mankeyPeek = useHandReveal && isTcgBattleMankeyPeek(source?.name, text)
      const sableyeTopDeckDiscard = mankeyPeekChoice === 'sableyeTopDeckDiscard' && (normalizeTcgBattleAbilityCardName(source?.name || '') === 'sableye' && text === 'once during your turn (before your attack), you may look at the top card of your deck. you may discard that card.' || normalizeTcgBattleAbilityCardName(source?.name || '') === 'morpeko' && text === 'once during your turn, you may look at the top card of your deck. you may discard that card.')
      const chandelureDeckDiscard = mankeyPeekChoice === 'chandelureDeckDiscard' && normalizeTcgBattleAbilityCardName(source?.name || '') === 'chandelure' && text === "once during your turn, you may discard the top card of your opponent's deck."
      const opponentHandTrim = useHandReveal && text === 'once during your turn, you may have your opponent discard cards from their hand until they have 4 cards in their hand.'
      const mewExHandPeek = normalizeTcgBattleAbilityCardName(source?.name || '').replace(/[^a-z0-9]/g, '') === 'mewex' && text === "once during your turn (before your attack), if mew ex is on your bench, you may look at your opponent's hand." && side.back.some((card) => card.instanceId === source?.instanceId)
      const bwpMewPsyscan = normalizeTcgBattleAbilityCardName(source?.name || '') === 'mew' && text === 'once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent reveal his or her hand.' && side.front.some((card) => card.instanceId === source?.instanceId)
      const sableyeHandPeek = useHandReveal && source?.name.toLowerCase() === 'sableye' && text === "once during your turn (before your attack), if sableye is your active pokemon, you may look at your opponent's hand. this power can't be used if sableye is affected by a special condition." && side.front.some((card) => card.instanceId === source?.instanceId) && !source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) && source.abilityUses?.[`${abilityIndex}:${ability?.name || ''}`] !== state.turnNumber
      const revealOpponentHand = useHandReveal && (opponentHandTrim || mewExHandPeek || bwpMewPsyscan || sableyeHandPeek || /^once during your turn(?: \(before your attack\))?, you may have your opponent reveal their hand\.$/.test(text || '') || unownTell || unownLaugh || unownHelp || unownQuicken || unownGive || unownObserve || unownXray || darkSlowkingCunning || darkSlowkingCunningNoFlip || mankeyPeek || sableyeTopDeckDiscard)
      const orbeetleBugRadar = source?.name.toLowerCase() === 'orbeetle' && text === "once during your turn, you may look at the top 3 cards of your opponent's deck and put them back in any order."
      const machampTerraforming = source?.name.toLowerCase() === 'machamp' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may look at the top 4 cards of your deck and rearrange them as you like. this power can't be used if machamp is affected by a special condition."
      const lunatonePremonition = source?.name.toLowerCase() === 'lunatone' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put them back on top of your deck in any order.'
      const laprasGoForASwim = source?.name.toLowerCase() === 'lapras' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put them back in any order.' || source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'unowna' && text === 'once during your turn (before your attack), if unown a is on your bench, you may look at the top 2 cards of your deck and put them back on top of your deck in any order.' && side.back.some((card) => card.instanceId === source?.instanceId)
      const galladePremonition = source?.name.toLowerCase() === 'gallade' && text?.replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 5 cards of your deck and put them back on top of your deck in any order.'
      const solrockPremonition = source?.name.toLowerCase() === 'solrock' && text?.replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if you have lunatone in play, you may look at the top 3 cards of your deck and put them back on top of your deck in any order. this power can't be used if solrock is affected by a special condition."
      const slowkingTemporalBackflow = source?.name.toLowerCase() === 'slowking' && text?.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), you may look at the top 3 cards of that player's deck and put them back on top of that player's deck in any order. this power can't be used if slowking is affected by a special condition."
      if (!source || !ability || !(pitchPyukumuku || krookodileEnergyDiscard || unownEEntryDraw || opponentHandShuffleDraw || claydolHandDraw || electabuzzBottomDraw || directDraw || eachPlayerDraw || sandFlap || discardAndDraw || discardHandDraw || refillDraw || searchDeck || energySearch || energyAttachEffect || energyHandDraw || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || handDeckSwap || delibirdGiftExchange || shuffleHandDraw || revealOpponentHand || chandelureDeckDiscard || sableyeTopDeckDiscard || orbeetleBugRadar || machampTerraforming || lunatonePremonition || laprasGoForASwim || galladePremonition || solrockPremonition || slowkingTemporalBackflow) || sourceIsInHand && !pitchPyukumuku || pitchPyukumuku && !sourceIsInHand) {
        return { success: false, error: 'That draw ability cannot be used here.' }
      }
      if (jirachiWishMaker && (!side.front.some((card) => card.instanceId === sourceId) || source.statusConditions?.length)) return { success: false, error: 'Jirachi must be Active and free of Special Conditions to use Wish Maker.' }
      if (krookodileEnergyDiscard && !side.front.some((card) => card.instanceId === sourceId)) return { success: false, error: 'This Ability requires its Pokémon to be Active.' }
      if (chandelureDeckDiscard) {
        if (!state.opponent.deck.length) return { success: false, error: 'The opponent has no cards left in their deck.' }
        const usageKey = `${abilityIndex}:${ability.name}`
        if (source.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'Chandelure has already used this Ability this turn.' }
        const discarded = state.opponent.deck.shift()!
        state.opponent.discard.push(createTcgBattleCardState(discarded, state.opponent.discard.length))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} discarded ${discarded.name} from the top of the opponent's deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
        await saveState(state)
        return { success: true, state }
      }
      if (sableyeTopDeckDiscard) {
        if (source.statusConditions?.length) return { success: false, error: 'Sableye cannot use this Ability while affected by a Special Condition.' }
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Sableye has already used this Ability this turn.' }
        const discarded = side.deck.shift()
        if (!discarded) return { success: false, error: 'Your deck has no cards left.' }
        side.discard.push(createTcgBattleCardState(discarded, side.discard.length))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} discarded ${discarded.name} from the top of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
        await saveState(state)
        return { success: true, state }
      }
      if (pitchPyukumuku) {
        const usageKey = 'shared:pitch a pyukumuku'
        if (side.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'Pitch a Pyukumuku has already been used this turn.' }
        side.hand = side.hand.filter((card) => card.instanceId !== source.instanceId)
        side.deck.push(toTcgBattleCardSummary(source))
        const drawnCard = side.deck.shift()
        if (drawnCard) side.hand.push(createTcgBattleCardState(drawnCard, side.hand.length))
        side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} was revealed, put on the bottom of the deck, and drew a card.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
        await saveState(state)
        return { success: true, state }
      }
      if (opponentHandTrim && state.opponent.hand.length <= 4) return { success: false, error: 'The opposing hand must contain more than 4 cards.' }
      if (orbeetleBugRadar && state.battleMode === 'pvp') return { success: false, error: 'Use Bug’s Radar through the PvP deck inspection flow.' }
      if (machampTerraforming) {
        if (source.statusConditions?.length) return { success: false, error: 'Machamp cannot use Terraforming while affected by a Special Condition.' }
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Terraforming has already been used this turn.' }
        const count = Math.min(4, state.player.deck.length)
        const indices = searchDeckIndices || []
        if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: 'Choose a complete order for the cards at the top of your deck.' }
        const topCards = state.player.deck.splice(0, count)
        state.player.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${count} cards of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        await saveState(state)
        return { success: true, state }
      }
      if (slowkingTemporalBackflow) {
        if (source.statusConditions?.length) return { success: false, error: 'Slowking cannot use Temporal Backflow while affected by a Special Condition.' }
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Temporal Backflow has already been used this turn.' }
        if (!['slowkingOwnOrder', 'slowkingOpponentOrder'].includes(mankeyPeekChoice || '')) return { success: false, error: 'Choose whose deck Slowking rearranges.' }
        const targetSide = mankeyPeekChoice === 'slowkingOwnOrder' ? state.player : state.opponent
        const count = Math.min(3, targetSide.deck.length)
        const indices = searchDeckIndices || []
        if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: 'Choose a complete order for the top cards of that deck.' }
        const topCards = targetSide.deck.splice(0, count)
        targetSide.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Slowking's ${ability.name} rearranged the top ${count} cards of ${targetSide === state.player ? 'your' : 'the opponent’s'} deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        await saveState(state)
        return { success: true, state }
      }
      if (lunatonePremonition || laprasGoForASwim) {
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Premonition has already been used this turn.' }
        const count = Math.min(2, side.deck.length)
        const indices = searchDeckIndices || []
        if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: 'Choose a complete order for the cards at the top of your deck.' }
        const topCards = side.deck.splice(0, count)
        side.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${count} cards of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        await saveState(state)
        return { success: true, state }
      }
      if (galladePremonition) {
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Premonition has already been used this turn.' }
        const count = Math.min(5, state.player.deck.length)
        const indices = searchDeckIndices || []
        if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: 'Choose a complete order for the cards at the top of your deck.' }
        const topCards = state.player.deck.splice(0, count)
        state.player.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${count} cards of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        await saveState(state)
        return { success: true, state }
      }
      if (solrockPremonition) {
        if (source.statusConditions?.length) return { success: false, error: 'Solrock cannot use Premonition while affected by a Special Condition.' }
        if (![...state.player.front, ...state.player.back].some((card) => card.name.toLowerCase() === 'lunatone' && card.currentHp > 0)) return { success: false, error: 'Solrock requires Lunatone in play.' }
        if (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Premonition has already been used this turn.' }
        const count = Math.min(3, state.player.deck.length)
        const indices = searchDeckIndices || []
        if (!count || indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: 'Choose a complete order for the cards at the top of your deck.' }
        const topCards = state.player.deck.splice(0, count)
        state.player.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${count} cards of your deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        await saveState(state)
        return { success: true, state }
      }
      if (mankeyPeek && (source.name.toLowerCase() === 'mankey' && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || !mankeyPeekChoice || mankeyPeekChoice === 'ownDeck' && side.deck.length === 0 || mankeyPeekChoice === 'opponentDeck' && state.opponent.deck.length === 0 || mankeyPeekChoice === 'randomOpponentHand' && state.opponent.hand.length === 0 || source.name.toLowerCase() === 'unown' && !['ownDeck', 'opponentDeck'].includes(mankeyPeekChoice))) return { success: false, error: 'Choose an available deck Peek option; Mankey must also be free of Asleep, Confused, and Paralyzed.' }
      if (delibirdGiftExchange && (!side.front.some((card) => card.instanceId === sourceId) || source.statusConditions?.length)) return { success: false, error: 'Gift Exchange requires an Active Delibird without a Special Condition.' }
      if (unownHelp && !hasTcgBattleUnownHelpBench(side)) return { success: false, error: 'Unown H needs Unown H, E, L, and P on your Bench to use Help.' }
      if (unownGive && !hasTcgBattleUnownGiveBench(side)) return { success: false, error: 'Unown G needs Unown G, I, V, and E on your Bench to use Give.' }
      if (unownGive && (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || !['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'metal', 'darkness', 'fairy', 'colorless'].includes(side.selectedEnergy?.toLowerCase() || ''))) return { success: false, error: 'Select a Basic Energy type with room in the shared Energy pool to use Give.' }
      if (unownObserve && state.opponent.deck.length === 0) return { success: false, error: 'There are no cards in the opposing deck to inspect.' }
      if (unownXray && (state.opponent.deck.length === 0 || !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'unownx'))) return { success: false, error: 'X-RAY requires an Unown X on your Bench and a card in the opposing deck.' }
      if (darkSlowkingCunning && (state.opponent.deck.length === 0 || source?.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return { success: false, error: 'Cunning needs a card in the opposing deck and cannot be used while Dark Slowking is Asleep, Confused, or Paralyzed.' }
      if (darkSlowkingCunningNoFlip && (state.opponent.deck.length === 0 || source?.statusConditions?.length)) return { success: false, error: 'Cunning needs a card in the opposing deck and a Dark Slowking without a Special Condition.' }
      if (topDeckPickCount && text?.includes("this power can't be used if") && source.statusConditions?.length) return { success: false, error: 'This Pokémon cannot use this Power while affected by a Special Condition.' }
      if (metagrossDeltaTopPick && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Metagross has already used this Power this turn.' }
      if ((topDeckSearchSubtype || topDeckPickCount && text?.includes('if this pokemon is in the active spot')) && !side.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'That Pokémon must be Active to use this Ability.' }
      const charizardEnergyCount = charizardEnergySearch || incineroarEnergySearch ? Math.min(incineroarEnergySearch ? 3 : 2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy) : 0
      if (abilityDeckSearch?.selfDamageCost && source.currentHp <= abilityDeckSearch.selfDamageCost * 10) return { success: false, error: `${source.name} must survive the damage counters to use this Ability.` }
      if (abilityDeckSearch?.benchOnly && !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return { success: false, error: `${source.name} must be on your Bench to use this Ability.` }
      if ((charizardEnergySearch || incineroarEnergySearch) && source.currentHp <= (incineroarEnergySearch ? 30 : 20)) return { success: false, error: `${source.name} must survive the damage counters to use this Ability.` }
      if (charizardEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return { success: false, error: 'Select Fire Energy to use this Ability.' }
      if (incineroarEnergySearch && side.selectedEnergy?.toLowerCase() !== 'darkness') return { success: false, error: 'Select Darkness Energy to use this Ability.' }
      if (delphoxEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return { success: false, error: 'Select Fire Energy to use Flare Witch.' }
      if (discardHandEffect?.benchPlayOnly && source.playedToBenchTurn !== state.turnNumber) return { success: false, error: 'Dedechange can only be used when this Pokémon is played from hand onto the Bench.' }
      if ((handDeckSwap || delibirdGiftExchange) && (!side.deck.length || !side.hand.some((card) => card.instanceId === handDeckSwapCardId))) return { success: false, error: delibirdGiftExchange ? 'Choose a card from your hand to shuffle into your deck.' : 'Choose a card from your hand to swap with the deck top.' }
      if (dragoniteDrawTop && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return { success: false, error: 'Dragonite must be Active and free of Special Conditions to use this Power.' }
      if (directDraw?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) {
        return { success: false, error: 'That Pokémon must be Active to use this ability.' }
      }
      if (directDraw?.benchPlayOnly && source.playedToBenchTurn !== state.turnNumber) return { success: false, error: `${source.name}'s bench-entry draw can only be used when it is played from hand onto the Bench.` }
      if (abilityDeckSearch?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'That Pokémon must be Active to use this Ability.' }
      if (abilityDeckSearch?.requiresEmptyHand && side.hand.length > 0) return { success: false, error: 'You must have no cards in your hand to use this Ability.' }
      if (abilityDeckSearch?.requiredBenchNames && abilityDeckSearch.requiredBenchNames.some((name) => !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === name))) return { success: false, error: 'Unown I needs Unown I, T, E, and M on your Bench to use ITEM.' }
      if (activeDrawToSeven && !side.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'That Pokémon must be Active to use this Ability.' }
        if (energySearch && !energyAttachFromDeck && !delphoxEnergySearch && !leafeonEnergySearch && !charizardEnergySearch && !incineroarEnergySearch && !rillaboomEnergySearch && !forretressEnergySearch && !aromatissePsychicEnergySearch && !eldegossBasicEnergySearch && !solgaleoMetalEnergySearch && !ribombeeHoneyGather && !galarianBirdBenchPower && !magnetonEnergyZoneAttach && !hydreigonEnergyZoneAttach && !side.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'That Pokémon must be Active to use this ability.' }
      if (solgaleoMetalEnergySearch && !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return { success: false, error: 'Solgaleo must be on your Bench to use this Ability.' }
      if (ribombeeHoneyGather && !side.selectedEnergy) return { success: false, error: 'Select an Energy type for Honey Gather.' }
      if (delphoxEnergySearch && side.selectedEnergy?.toLowerCase() !== 'fire') return { success: false, error: 'Select Fire Energy to use Flare Witch.' }
      if (energyAttachFromDeck && side.selectedEnergy?.toLowerCase() !== ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyAttachFromDeck[1]]) return { success: false, error: 'Select the matching Energy type for this attachment.' }
      if (energyAttachFromDeck && text?.includes('this power can\'t be used if starmie is affected by a special condition') && source.statusConditions?.length) return { success: false, error: 'This Ability cannot be used while Starmie is affected by a Special Condition.' }
      if (energyZoneAttach && (side.selectedEnergy?.toLowerCase() !== ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyZoneAttach[1]] || ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === ({ g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' } as Record<string, string>)[energyZoneAttach[2]])))) return { success: false, error: 'You need a matching Pokémon in play and the matching Energy selected.' }
        if (giratinaBrokenSpaceBellow && source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) return { success: false, error: 'Giratina ex has already used Broken-Space Bellow this turn.' }
        if (gardevoirPsyShadow && (source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber || !side.front.some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic')))) return { success: false, error: 'Psy Shadow requires an unused Ability and an Active Psychic Pokémon.' }
      if (energyAttachEffect?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(energyAttachEffect.requiredName!))) return { success: false, error: `You need ${energyAttachEffect.requiredName} in play for this attachment.` }
      if (energyAttachEffect?.requiredDiscardEnergy && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.requiredDiscardEnergy) return { success: false, error: `Select ${energyAttachEffect.requiredDiscardEnergy} Energy in the shared pool.` }
      if (energyAttachEffect?.requiredDiscardEnergy === 'lightning' && (side.selectedEnergy?.toLowerCase() !== 'lightning' || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return { success: false, error: 'Select Lightning Energy and make sure there is room in your shared Energy pool.' }
      if (energyAttachEffect?.requiredDiscardBasicEnergy && (side.energy < 1 || !side.selectedEnergy || !side.discard.some((card) => /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)))) return { success: false, error: 'Select an attached Energy type present in your shared pool and matching Basic Energy in your discard pile for Togetic.' }
      if (energyAttachEffect?.recoverBasicEnergy && (!side.selectedEnergy || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return { success: false, error: 'Select a Basic Energy type and make sure there is room in your shared Energy pool.' }
      if (energyAttachEffect?.requiredHandBasicEnergy && !side.selectedEnergy) return { success: false, error: 'Select a Basic Energy type for this Ability.' }
      if (energyAttachEffect?.requiredHandEnergy && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.energyType) return { success: false, error: `Select ${energyAttachEffect.energyType} Energy in the shared pool.` }
      if (energyAttachEffect?.coinFlip && !energyAttachEffect.requiredHandBasicEnergy && !side.selectedEnergy) return { success: false, error: 'Select an Energy type before using Energy Color.' }
      if (energyAttachEffect?.noRuleBoxTarget && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && !hasTcgBattleRuleBox(card))) return { success: false, error: 'Choose a Pokémon without a Rule Box for Spring Bloom.' }
      if (energyAttachEffect?.specialConditionGate && source.statusConditions?.length) return { success: false, error: 'This Pokémon cannot use its Ability while affected by a Special Condition.' }
      if (energyAttachEffect?.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) return { success: false, error: 'Trapinch must be Active to use Gather Sand.' }
      if (energyAttachEffect?.benchToActiveOnly && !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === 'player' && event.targetId === source.instanceId)) return { success: false, error: 'Libero can only be used when Cinderace moves from the Bench to the Active Spot.' }
      if (energyAttachEffect?.allowedTypes && !energyAttachEffect.allowedTypes.includes(side.selectedEnergy?.toLowerCase() || '')) return { success: false, error: 'Select Fire or Fighting Energy for Tar Generator.' }
      if (energyAttachEffect?.opponentRemainingPrizesAtMost !== undefined && getTcgBattleRemainingPrizeCount(state, 'opponent') > energyAttachEffect.opponentRemainingPrizesAtMost) return { success: false, error: 'Your opponent has too many Prize cards remaining for this Ability.' }
      if (floatzelWaterAttach && source?.statusConditions?.length) return { success: false, error: 'Floatzel cannot use its Power while affected by a Special Condition.' }
      if (celebiGrassAttach && (source?.statusConditions?.length || !side.front.some((card) => card.instanceId === source.instanceId && card.currentHp > 0))) return { success: false, error: 'Celebi must be Active and free of Special Conditions to use its Power.' }
      if (energyAttachEffect?.recoverBasicEnergy) energyAttachEffect.recoverBasicEnergy = false
      if (useEnergySearch && ((!energySearchMatch && !aromatissePsychicEnergySearch && !eldegossBasicEnergySearch && !solgaleoMetalEnergySearch && !energyAttachEffect && !energyHandDraw && !discardFightingAttach) || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap && !energyAttachEffect?.discardAttachedEnergy || (rillaboomEnergySearch || forretressEnergySearch || leafeonEnergySearch) && side.selectedEnergy?.toLowerCase() !== 'grass' || energyAttachEffect && energyAttachEffect.energyType !== 'any' && side.selectedEnergy?.toLowerCase() !== energyAttachEffect.energyType && !energyAttachEffect.requiredHandEnergy && !energyAttachEffect.requiredHandBasicEnergy || energyAttachEffect?.target === 'bench' && !side.back.some((card) => card.currentHp > 0 && (!energyAttachEffect.requiredTargetType || card.types.some((type) => type.toLowerCase() === energyAttachEffect.requiredTargetType))) || energyAttachEffect?.requiredTargetType && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === energyAttachEffect.requiredTargetType)) || energyAttachEffect?.requiredMegaFirePokemon && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ex') && card.name.toLowerCase().includes('mega') && card.types.some((type) => type.toLowerCase() === 'fire')) || energyAttachEffect?.requiredEthanBench && !side.back.some((card) => card.currentHp > 0 && card.name.toLowerCase().replace(/[’']/g, '').startsWith('ethans')) || energyHandDraw && side.selectedEnergy?.toLowerCase() !== (floatzelWaterAttach ? 'water' : text?.includes('benched') ? 'psychic' : 'grass') || energyHandDraw && text?.includes('benched psychic pokemon') && !side.back.some((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'psychic')) || energyHandDraw && text?.includes('benched pokemon') && !text.includes('benched psychic pokemon') && !side.back.some((card) => card.currentHp > 0) || discardFightingAttach && side.selectedEnergy?.toLowerCase() !== 'fighting')) return { success: false, error: 'That Energy search or attachment is not available.' }
      if (discardFightingAttach && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'fighting'))) return { success: false, error: 'You need a Basic Fighting Pokémon in play for this attachment.' }
      if (useBenchSearch && ((!benchSearchMatch && !unownIncrease && !fossilBenchSearchPower && !restoredBenchSearch) || getOpenTcgBattleBenchSlots(side) === 0 || restoredBenchSearch && !side.deck.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'restored') && canTcgBattlePutPokemonOnBench(side, card)) || kabutoReviveFriends && !side.deck.some((card) => card.name.toLowerCase() === 'kabuto' && canTcgBattlePutPokemonOnBench(side, card)) || omanyteFossil && !side.deck.some((card) => normalizeTcgBattleAbilityCardName(card.evolvesFrom || '').replace(/[^a-z0-9]/g, '') === 'mysteriousfossil' && canTcgBattlePutPokemonOnBench(side, card)) || beldumMagneticCall && !side.deck.some((card) => card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'metal') && canTcgBattlePutPokemonOnBench(side, card)))) return { success: false, error: 'That Bench search is not available.' }
      const sharedUse = directDraw?.shared || discardHandEffect?.shared || Boolean(abilityDeckSearch && abilityDeckSearch.sharedLimit !== false) || Boolean(energyAttachEffect?.sharedKey) || darkAsset || unownQuicken || uxieLvXTradeOff
      const usageKey = uxieLvXTradeOff ? 'shared:trade off' : unownQuicken ? 'shared:quicken' : abilityDeckSearch ? `shared:${abilityDeckSearch.sharedKey}` : energyAttachEffect?.sharedKey ? `shared:${energyAttachEffect.sharedKey}` : darkAsset ? 'shared:dark asset' : discardHandEffect?.benchPlayOnly ? 'shared:dedechange' : sharedUse ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      const repeatablePeek = mankeyPeek && source.name.toLowerCase() === 'lanturn'
      const alreadyUsed = energyAttachEffect?.repeatable || repeatablePeek ? false : sharedUse
        ? [...state.player.front, ...state.player.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
        : source.abilityUses?.[usageKey] === state.turnNumber
      if (alreadyUsed) return { success: false, error: 'That ability has already been used this turn.' }
      if (uxieLvXTradeOff && source.statusConditions?.length) return { success: false, error: 'Uxie LV.X cannot use Trade Off while affected by a Special Condition.' }
      if (discardHandEffect?.firstTurnOnly && state.turnNumber !== 1) return { success: false, error: 'This Ability can only be used during your first turn.' }
      if (abilityDeckSearch?.firstTurnOnly && state.turnNumber !== 1) return { success: false, error: 'This Ability can only be used during your first turn.' }
      if (abilityDeckSearch?.onlyIfGoesSecond && state.playerGoesSecond !== true) return { success: false, error: 'This Ability can only be used when you go second.' }
      if (abilityDeckSearch?.knockoutGate && !hasTcgBattleRecentRuleBoxKnockout(state, 'player')) return { success: false, error: 'A Pokémon-GX or Pokémon-EX must have been Knocked Out during the opponent’s last turn.' }
      if (abilityDeckSearch?.knockoutAnyGate && !(state.lastOpponentAttackKnockout?.player?.knockedOut && state.lastOpponentAttackKnockout.player.turnNumber === state.turnNumber)) return { success: false, error: 'One of your Pokémon must have been Knocked Out during the opponent’s last turn.' }
      if (abilityDeckSearch?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(abilityDeckSearch.requiredName!))) return { success: false, error: `You need ${abilityDeckSearch.requiredName} in play to use this Ability.` }
      if (abilityDeckSearch?.requiredActiveAbilityName && !side.front.some((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) && card.abilities?.some((entry) => entry.name.toLowerCase() === abilityDeckSearch.requiredActiveAbilityName))) return { success: false, error: 'Your Active Pokémon must have an unsuppressed Festival Lead Ability.' }
      if (abilityDeckSearch?.requiredNames && abilityDeckSearch.requiredNames.some((name) => !side.deck.some((card) => card.name.toLowerCase() === name))) return { success: false, error: 'Your deck must contain both Spewpa and Vivillon.' }
        if (abilityDeckSearch?.specialConditionGate && source.statusConditions?.length || abilityDeckSearch?.blockedStatuses && source.statusConditions?.some((status) => abilityDeckSearch.blockedStatuses!.includes(status))) return { success: false, error: 'This Pokémon cannot use its Ability while affected by this Special Condition.' }
        if (abilityDeckSearch?.evolutionOnly && !side.deck.some((card) => Boolean(card.evolvesFrom))) return { success: false, error: 'There are no Evolution Pokémon in your deck.' }
      if (discardHandEffect?.vstar && side.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (directDraw?.vstarPower && side.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (vstarSearchCount !== null && side.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (discardBenchSearch && !gentleFin && side.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (directDraw?.knockoutGate && !(state.lastOpponentAttackKnockout?.player?.knockedOut && state.lastOpponentAttackKnockout.player.turnNumber === state.turnNumber)) return { success: false, error: 'A Pokémon must have been Knocked Out during the opponent’s last turn.' }
      if (directDraw?.specialConditionGate && source.statusConditions?.length) return { success: false, error: 'That Pokémon cannot use this Ability while affected by a Special Condition.' }
      const directDrawEnergyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' }
      if (directDraw?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(directDraw.requiredName!))) return { success: false, error: `You need ${directDraw.requiredName} in play to use this Ability.` }
      if (directDraw?.energyType && (side.energy < 1 || directDraw.energyType !== 'any' && side.selectedEnergy?.toLowerCase() !== directDrawEnergyTypes[directDraw.energyType])) return { success: false, error: `You need ${directDraw.energyType === 'any' ? 'any' : directDrawEnergyTypes[directDraw.energyType]} Energy in the shared pool to use this Ability.` }
      if (side.deck.length === 0 && !unownEEntryDraw && !directDraw?.discardHandToBottom && !electabuzzBottomDraw && !opponentHandShuffleDraw && !claydolHandDraw && !giratinaLetLoose && !marshadowLetLoose && !searchDeck && !energySearch && !energyAttachEffect && !discardFightingAttach && !benchSearch && !discardBenchSearch && !topDeckPickCount && !handDeckSwap && !delibirdGiftExchange && !shuffleHandDraw && !revealOpponentHand && !mindHat && !wingBuzz && !floatzelWaterAttach && !celebiGrassAttach && !krookodileEnergyDiscard && !orbeetleBugRadar && (!eachPlayerDraw || state.opponent.deck.length === 0 && (!marshadowLetLoose || state.opponent.hand.length === 0)) && !metagrossExHandShuffle) return { success: false, error: 'There are no cards left to draw.' }
      if (handDeckSwap) {
        const chosen = side.hand.find((card) => card.instanceId === handDeckSwapCardId)!
        const top = side.deck.shift()!
        side.hand = side.hand.filter((card) => card.instanceId !== chosen.instanceId)
        side.deck.unshift(toTcgBattleCardSummary(chosen))
        side.hand.push(createTcgBattleCardState(top, side.hand.length))
      }
      if (delibirdGiftExchange) {
        const chosen = side.hand.find((card) => card.instanceId === handDeckSwapCardId)!
        side.hand = side.hand.filter((card) => card.instanceId !== chosen.instanceId)
        side.deck.push(toTcgBattleCardSummary(chosen))
        shuffleTcgBattleDeck(side)
      }
      if (shuffleHandDraw) {
        if (side.hand.length === 0) return { success: false, error: 'You need at least one card in your hand to use this Ability.' }
        side.deck.push(...side.hand.map(toTcgBattleCardSummary))
        side.hand = []
      }
      if (discardAndDraw) {
        const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
        const paysSharedEnergy = radiantGreninjaDiscard || salazzleFireDraw || ninetalesFireDraw
        if (mindHat && state.opponent.hand.length === 0) return { success: false, error: 'Mind Hat requires at least one card in the opponent’s hand.' }
        if (!paysSharedEnergy && (selectedIds.length !== discardCount || new Set(selectedIds).size !== selectedIds.length)) return { success: false, error: `Choose ${discardCount} different cards from your hand to discard.` }
        const discardCards = selectedIds.map((id) => side.hand.find((card) => card.instanceId === id))
        if (!paysSharedEnergy && discardCards.some((card) => !card)) return { success: false, error: 'Choose cards from your hand to discard.' }
        if (paysSharedEnergy && (side.energy < 1 || (salazzleFireDraw || ninetalesFireDraw) && side.selectedEnergy?.toLowerCase() !== 'fire')) return { success: false, error: salazzleFireDraw || ninetalesFireDraw ? 'Select Fire Energy in your shared pool to pay this Ability cost.' : 'You need Energy in your shared pool to use this Ability.' }
        if (ultraBeastDiscard && discardCards.some((card) => !card!.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast'))) return { success: false, error: 'Choose an Ultra Beast card to discard.' }
        if (madPartyDiscard && discardCards.some((card) => !card!.attacks.some((attack) => attack.name.toLowerCase() === 'mad party'))) return { success: false, error: 'Choose a Pokémon with the Mad Party attack to discard.' }
        if (mindHat && state.opponent.hand.length) {
          const opponentDiscardIndex = Math.floor(Math.random() * state.opponent.hand.length)
          state.opponent.discard.push(...state.opponent.hand.splice(opponentDiscardIndex, 1))
        }
        if (paysSharedEnergy) side.energy -= 1
        else {
          side.discard.push(...discardCards as TcgBattleCardState[])
          side.hand = side.hand.filter((card) => !selectedIds.includes(card.instanceId))
        }
        if (wingBuzz) {
          const milledCard = state.opponent.deck.shift()
          if (milledCard) state.opponent.discard.push(createTcgBattleCardState(milledCard, state.opponent.discard.length))
        }
      }
      if (discardHandDraw) side.discard.push(...side.hand.splice(0))
      const energyBeforeSearch = side.energy
      const energyAttachAmount = Math.min(energyAttachEffect?.count || 1, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
      const energyAttachCoinResult = energyAttachEffect?.coinFlip ? (flipTcgBattleCoinForSide(state, state.activeSide)) : undefined
      if (energyAttachCoinResult) recordCoinFlipEvent(state, { sourceId, side: 'player', results: [energyAttachCoinResult], heads: energyAttachCoinResult === 'heads' ? 1 : 0, tails: energyAttachCoinResult === 'tails' ? 1 : 0, purpose: 'effect' })
      if (delphoxEnergySearch) {
        side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
      } else if (charizardEnergySearch || incineroarEnergySearch) {
        source.currentHp -= incineroarEnergySearch ? 30 : 20
        side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + charizardEnergyCount)
      } else if (leafeonEnergySearch) {
        side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
        shuffleTcgBattleDeck(side)
      } else if (energySearch) {
        side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + energySearchCount)
        if (giratinaBrokenSpaceBellow || gardevoirPsyShadow || magnetonEnergyZoneAttach || hydreigonEnergyZoneAttach) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        if (hydreigonEnergyZoneAttach) source.currentHp -= 30
        if (clefairyMoonWatch || aromatissePsychicEnergySearch) side.selectedEnergy = 'Psychic'
        if (galarianBirdBenchPower) side.selectedEnergy = normalizeTcgBattleEnergyType(galarianBirdEnergy) || side.selectedEnergy || 'Colorless'
          if (solgaleoMetalEnergySearch) side.selectedEnergy = 'Metal'
        if (aromatissePsychicEnergySearch) side.selectedEnergy = 'Psychic'
        if (rillaboomEnergySearch) shuffleTcgBattleDeck(side)
        if (forretressEnergySearch) {
          source.currentHp = 0
          shuffleTcgBattleDeck(side)
        }
      }
        else if (energyAttachEffect && (!energyAttachEffect.coinFlip || energyAttachCoinResult === 'heads')) {
          if (energyAttachEffect.requiredDiscardEnergy) {
            const discardIndex = side.discard.findIndex((card) => card.name.toLowerCase().includes(`${energyAttachEffect.requiredDiscardEnergy} energy`))
            if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
          }
          if (energyAttachEffect.requiredDiscardBasicEnergy) {
            const discardIndex = side.discard.findIndex((card) => /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`))
            if (discardIndex >= 0) side.discard.splice(discardIndex, 1)
          }
          if (energyAttachEffect.recoverBasicEnergy) {
            let remaining = energyAttachAmount
            side.discard = side.discard.filter((card) => {
              if (remaining > 0 && /^(?:basic )?(?:grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/.test(card.name.toLowerCase()) && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)) { remaining -= 1; return false }
              return true
            })
          }
          if (energyAttachEffect.requiredHandBasicEnergy) {
            let remaining = energyAttachAmount
            side.hand = side.hand.filter((card) => {
              if (remaining > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes(`${side.selectedEnergy?.toLowerCase()} energy`)) { remaining -= 1; return false }
              return true
            })
          }
          if (energyAttachEffect.requiredHandEnergy) {
            const handIndex = side.hand.findIndex((card) => card.name.toLowerCase().includes(`${energyAttachEffect.energyType} energy`))
            if (handIndex >= 0) side.hand.splice(handIndex, 1)
          }
          if (!energyAttachEffect.discardAttachedEnergy) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + (energyAttachEffect.requiredHandBasicEnergy || energyAttachEffect.recoverBasicEnergy ? energyAttachAmount : energyAttachEffect.count || 1))
          if (energyAttachEffect.selfKnockout) source.currentHp = 0
        }
      else if (energyHandDraw) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
      else if (discardFightingAttach) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + Math.min(Number(discardFightingAttach[1]), TCG_BATTLE_FORMATS[state.format].energyCap - side.energy))
      if (energyZoneAttach || delphoxEnergySearch || leafeonEnergySearch || charizardEnergySearch || energyAttachEffect) applyTcgBattleOpponentEnergyAttachmentDamage(state, 'player', side.energy - energyBeforeSearch)
      let searchedCards: TcgBattleCardSummary[] = []
      let abilityDeckSearchCoinResult: 'heads' | 'tails' | undefined
      let kabutoReviveResult: 'heads' | 'tails' | undefined
      let lookedAtCount = 0
      if (orbeetleBugRadar) {
        const count = Math.min(3, state.opponent.deck.length)
        const indices = searchDeckIndices || []
        if (indices.length !== count || new Set(indices).size !== count || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) return { success: false, error: `Choose a complete order for the top ${count} cards of the opponent's deck.` }
        const lookedAt = state.opponent.deck.splice(0, count)
        state.opponent.deck.unshift(...indices.map((index) => lookedAt[index]))
        lookedAtCount = count
      } else if (discardBenchSearch) {
        const indices = searchDeckIndices || []
        const searchLimit = Math.min(gentleFin ? 1 : 2, getOpenTcgBattleBenchSlots(side))
        const hasRuleBox = (card: TcgBattleCardState) => card.subtypes.some((subtype) => ['ex', 'pokemon-ex', 'gx', 'pokemon-gx', 'v', 'pokemon v', 'vmax', 'pokemon vmax', 'vstar', 'pokemon vstar'].includes(subtype.toLowerCase()))
        if (indices.length < 1 || indices.length > searchLimit || new Set(indices).size !== indices.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= side.discard.length || (gentleFin ? !side.discard[index]?.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') || side.discard[index].hp > 70 : !side.discard[index]?.types.some((type) => type.toLowerCase() === 'colorless') || hasRuleBox(side.discard[index])))) return { success: false, error: gentleFin ? 'Choose a Basic Pokémon with 70 HP or less from your discard pile.' : `Choose 1 or 2 Colorless Pokémon without a Rule Box, up to ${searchLimit}, from your discard pile.` }
        const selected = [...indices].sort((a, b) => b - a).map((index) => side.discard.splice(index, 1)[0]).reverse()
        side.back.push(...selected.map((card, index) => createTcgBattleCardState(card, side.back.length + index)))
        if (!gentleFin) side.usedVstarPower = true
        searchedCards = selected
      } else if (topDeckPickCount) {
        const indices = searchDeckIndices || []
        lookedAtCount = Math.min(topDeckPickCount, side.deck.length)
        if (topDeckSearchSubtype) {
          if (indices.length > 1 || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= lookedAtCount || topDeckSearchSubtype !== 'pokemon' && !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === topDeckSearchSubtype))) return { success: false, error: `Choose up to one ${topDeckSearchSubtype} from the top ${lookedAtCount} cards.` }
          const lookedAt = side.deck.splice(0, lookedAtCount)
          const chosen = indices.length ? lookedAt.splice(indices[0], 1)[0] : undefined
          if (chosen) {
            searchedCards = [chosen]
            side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
          }
          side.deck.push(...lookedAt)
          shuffleTcgBattleDeck(side)
        } else {
          if (indices.length !== 1 || !Number.isInteger(indices[0]) || indices[0] < 0 || indices[0] >= lookedAtCount) return { success: false, error: `Choose one of the top ${lookedAtCount} cards.` }
          const lookedAt = side.deck.splice(0, lookedAtCount)
          const chosen = lookedAt.splice(indices[0], 1)[0]
          searchedCards = [chosen]
          side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
          if (jirachiWishMaker) {
            side.deck.push(...lookedAt)
            shuffleTcgBattleDeck(side)
          } else if (/put the other card back on top of your deck\.$/.test(text || '')) side.deck.unshift(...lookedAt)
          else if (/put the other card in the lost zone\.$/.test(text || '')) side.lostZone = [...(side.lostZone || []), ...lookedAt]
          else if (/put the other cards? on the bottom of your deck\.$/.test(text || '')) side.deck.push(...lookedAt)
          else side.discard.push(...lookedAt.map((card, index) => createTcgBattleCardState(card, side.discard.length + index)))
        }
      } else if (searchDeck || benchSearch) {
        const indices = searchDeckIndices || []
        const searchLimit = benchSearch || abilityDeckSearch?.putOnBench ? Math.min(benchSearch ? benchSearchCount : abilityDeckSearch!.count, getOpenTcgBattleBenchSlots(side)) : searchCount || 0
      if (indices.length > searchLimit || (benchSearch && indices.length === 0 && !fossilBenchSearchPower) || new Set(indices).size !== indices.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= side.deck.length)) return { success: false, error: `Choose up to ${searchLimit} different cards from your deck.` }
        if (lilligantVstarSearch && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === 'grass') && !side.deck[index].name.toLowerCase().includes('grass energy'))) return { success: false, error: 'Choose only Grass Pokémon and Grass Energy.' }
        if (abilityDeckSearch?.requiredNames && (indices.length !== abilityDeckSearch.requiredNames.length || abilityDeckSearch.requiredNames.some((name) => !indices.some((index) => side.deck[index]?.name.toLowerCase() === name)))) return { success: false, error: 'Choose one Spewpa and one Vivillon.' }
        if (abilityDeckSearch?.requiredBenchNames && abilityDeckSearch.requiredBenchNames.some((name) => !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === name))) return { success: false, error: 'Unown I needs Unown I, T, E, and M on your Bench to use ITEM.' }
        if (abilityDeckSearch?.handDiscardCount) {
          const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
          if (selectedIds.length !== abilityDeckSearch.handDiscardCount || new Set(selectedIds).size !== selectedIds.length || selectedIds.some((id) => !side.hand.some((card) => card.instanceId === id))) return { success: false, error: 'Choose two cards from your hand to return to your deck.' }
          if (!abilityDeckSearch.energyCard && indices.some((index) => !side.deck[index]?.name.toLowerCase().includes('energy'))) return { success: false, error: 'Choose an Energy card from your deck.' }
        }
        if (abilityDeckSearch?.energyCard && ((!abilityDeckSearch.selfDamageCost && !side.selectedEnergy) || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || side.selectedEnergy && abilityDeckSearch.requiredEnergyType && side.selectedEnergy.toLowerCase() !== abilityDeckSearch.requiredEnergyType)) return { success: false, error: `Select ${abilityDeckSearch.requiredEnergyType || 'an'} Energy type and make sure there is room in the shared Energy pool.` }
        if (abilityDeckSearch?.selfDamageCost && abilityDeckSearch.requiredEnergyType) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[abilityDeckSearch.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless']
        if (abilityDeckSearch?.requiredOpponentEnergyLead && state.opponent.energy <= side.energy) return { success: false, error: 'Your opponent must have more Energy in the shared pool for Typhlosion to use Evolutionary Thunder.' }
        if (abilityDeckSearch?.attachEnergyFromDeck && (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || (abilityDeckSearch.benchToActiveOnly ? !side.front.some((card) => card.instanceId === source.instanceId && card.currentHp > 0) || !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === 'player' && event.targetId === source.instanceId) && !(state.lastAction?.kind === 'retreat' && state.lastAction.side === 'player' && state.lastAction.backId === source.instanceId) : !side.back.some((card) => card.currentHp > 0)))) return { success: false, error: abilityDeckSearch.benchToActiveOnly ? 'Buzzing Boost requires Yanmega ex to move from the Bench to the Active Spot.' : 'Bouncy-Bounce Charge requires a Benched Pokémon and room in the shared Energy pool.' }
        if (abilityDeckSearch && !abilityDeckSearch.energyCard && !abilityDeckSearch.requiredNames && (abilityDeckSearch.upToCount ? indices.length > abilityDeckSearch.count : abilityDeckSearch.maxHp ? indices.length < 1 || indices.length > abilityDeckSearch.count : indices.length !== 1)) return { success: false, error: abilityDeckSearch.upToCount || abilityDeckSearch.maxHp ? `Choose up to ${abilityDeckSearch.count} qualifying Pokémon.` : `Choose one ${abilityDeckSearch.subtype ? `${abilityDeckSearch.subtype} ` : ''}card from your deck.` }
        if (abilityDeckSearch?.subtype === 'colorless' && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === 'colorless'))) return { success: false, error: 'Choose Colorless Pokémon.' }
        if (abilityDeckSearch?.subtype && abilityDeckSearch.subtype !== 'colorless' && abilityDeckSearch.subtype !== 'pokemon' && !abilityDeckSearch.energyCard && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') === abilityDeckSearch.subtype))) return { success: false, error: `Choose a ${abilityDeckSearch.subtype} card.` }
        if (abilityDeckSearch?.requiredType && indices.some((index) => !side.deck[index].types.some((type) => type.toLowerCase() === abilityDeckSearch.requiredType))) return { success: false, error: `Choose ${abilityDeckSearch.requiredType} Pokémon.` }
        if (abilityDeckSearch?.requiredTypes && indices.some((index) => !abilityDeckSearch.requiredTypes!.some((requiredType) => side.deck[index].types.some((type) => type.toLowerCase() === requiredType)))) return { success: false, error: `Choose a ${abilityDeckSearch.requiredTypes.join(' or ')} Pokémon.` }
        if (abilityDeckSearch?.evolutionOnly && indices.some((index) => !side.deck[index].evolvesFrom)) return { success: false, error: 'Choose Evolution Pokémon.' }
        if (abilityDeckSearch?.maxHp && indices.some((index) => side.deck[index].hp > abilityDeckSearch.maxHp!)) return { success: false, error: `Choose Pokémon with ${abilityDeckSearch.maxHp} HP or less.` }
        if (abilityDeckSearch?.nameContains && indices.some((index) => !side.deck[index].name.toLowerCase().includes(abilityDeckSearch.nameContains!))) return { success: false, error: `Choose a Pokémon with ${abilityDeckSearch.nameContains} in its name.` }
        if (abilityDeckSearch?.requiredNames && indices.some((index) => !abilityDeckSearch.requiredNames!.includes(side.deck[index].name.toLowerCase()))) return { success: false, error: 'Choose one Spewpa and one Vivillon.' }
        if (abilityDeckSearch?.requiredSubtype && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === abilityDeckSearch.requiredSubtype) || abilityDeckSearch.excludedName && side.deck[index].name.toLowerCase().includes(abilityDeckSearch.excludedName))) return { success: false, error: abilityDeckSearch.requiredSubtype === 'ex' ? 'Choose Pokémon-EX other than Hoopa-EX.' : `Choose Pokémon ${abilityDeckSearch.requiredSubtype.toUpperCase()}.` }
        if (abilityDeckSearch?.putOnBench && indices.some((index) => !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return { success: false, error: 'Choose Pokémon that can be put onto your Bench.' }
        if (abilityDeckSearch?.attackNameContains && indices.some((index) => !side.deck[index].attacks.some((attack) => attack.name.toLowerCase().includes(abilityDeckSearch.attackNameContains!)))) return { success: false, error: `Choose a Pokémon with a ${abilityDeckSearch.attackNameContains} attack.` }
        if (abilityDeckSearch?.noRuleBox && indices.some((index) => hasTcgBattleRuleBox(side.deck[index]))) return { success: false, error: 'Choose a Pokémon without a Rule Box.' }
        if (kabutoReviveFriends && indices.some((index) => side.deck[index].name.toLowerCase() !== 'kabuto' || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return { success: false, error: 'Choose a Kabuto card from your deck.' }
        if (omanyteFossil && indices.some((index) => normalizeTcgBattleAbilityCardName(side.deck[index].evolvesFrom || '').replace(/[^a-z0-9]/g, '') !== 'mysteriousfossil' || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return { success: false, error: 'Choose an Evolution card that evolves from Mysterious Fossil.' }
      if (beldumMagneticCall && indices.some((index) => !side.deck[index].subtypes.includes('Basic') || !side.deck[index].types.some((type) => type.toLowerCase() === 'metal') || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return { success: false, error: 'Choose a Metal Basic Pokémon.' }
        if (restoredBenchSearch && indices.some((index) => !side.deck[index].subtypes.some((subtype) => subtype.toLowerCase() === 'restored') || !canTcgBattlePutPokemonOnBench(side, side.deck[index]))) return { success: false, error: 'Choose a Restored Pokémon from your deck.' }
        if (benchSearch && !fossilBenchSearchPower && !restoredBenchSearch && indices.some((index) => {
          const card = side.deck[index]
        return unownIncrease ? !card.name.toLowerCase().includes('unown') || !card.subtypes.includes('Basic') || !canTcgBattlePutPokemonOnBench(side, card) : !card.subtypes.includes('Basic') || !card.types.some((type) => type.toLowerCase() === benchSearchType) || !canTcgBattlePutPokemonOnBench(side, card)
        })) return { success: false, error: 'Choose only matching Basic Pokémon for the Bench.' }
        if (fossilBenchSearchPower) {
          kabutoReviveResult = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId, side: 'player', results: [kabutoReviveResult], heads: kabutoReviveResult === 'heads' ? 1 : 0, tails: kabutoReviveResult === 'tails' ? 1 : 0, purpose: 'effect' })
          if (kabutoReviveResult === 'heads') {
              const isValidFossilTarget = (card: TcgBattleCardSummary | undefined) => Boolean(card && canTcgBattlePutPokemonOnBench(side, card) && (kabutoReviveFriends ? card.name.toLowerCase() === 'kabuto' : omanyteFossil ? normalizeTcgBattleAbilityCardName(card.evolvesFrom || '').replace(/[^a-z0-9]/g, '') === 'mysteriousfossil' : isTcgBattleUnownCSearch(source.name, text) ? card.name.toLowerCase().includes('unown') && card.subtypes.includes('Basic') : card.subtypes.includes('Basic') && card.types.some((type) => type.toLowerCase() === 'metal')))
            const index = indices[0] ?? side.deck.findIndex(isValidFossilTarget)
            if (index < 0 || !isValidFossilTarget(side.deck[index])) return { success: false, error: kabutoReviveFriends ? 'Choose a Kabuto card from your deck.' : omanyteFossil ? 'Choose an Evolution card that evolves from Mysterious Fossil.' : 'Choose a Metal Basic Pokémon.' }
            const [card] = side.deck.splice(index, 1)
            searchedCards = [card]
            const played = createTcgBattleCardState(card, side.back.length + side.hand.length + side.discard.length)
            played.subtypes = [...new Set([...played.subtypes, 'Basic'])]
            played.playedToBenchTurn = state.turnNumber
            side.back.push(played)
            shuffleTcgBattleDeck(side)
          }
        } else {
          abilityDeckSearchCoinResult = abilityDeckSearch?.coinFlip ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
          if (abilityDeckSearchCoinResult) recordCoinFlipEvent(state, { sourceId, side: 'player', results: [abilityDeckSearchCoinResult], heads: abilityDeckSearchCoinResult === 'heads' ? 1 : 0, tails: abilityDeckSearchCoinResult === 'tails' ? 1 : 0, purpose: 'effect' })
          searchedCards = abilityDeckSearchCoinResult === 'tails' ? [] : [...indices].sort((a, b) => b - a).map((index) => side.deck.splice(index, 1)[0]).reverse()
          if (benchSearch || abilityDeckSearch?.putOnBench) side.back.push(...searchedCards.map((card, index) => ({ ...createTcgBattleCardState(card, side.back.length + index), playedToBenchTurn: state.turnNumber })))
          else if (abilityDeckSearch?.energyCard) {
            if (abilityDeckSearch.selfDamageCost && abilityDeckSearch.requiredEnergyType) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[abilityDeckSearch.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless']
            if (!side.selectedEnergy || abilityDeckSearch.requiredEnergyType && side.selectedEnergy.toLowerCase() !== abilityDeckSearch.requiredEnergyType) return { success: false, error: `Select ${abilityDeckSearch.requiredEnergyType || 'an'} Energy type in the shared pool.` }
            const energyCount = Math.min(abilityDeckSearch.count, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
            side.energy += energyCount
            if (energyCount > 0 && abilityDeckSearch.requiredEnergyType) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[abilityDeckSearch.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless']
            if (abilityDeckSearch.selfDamageCost) source.currentHp -= abilityDeckSearch.selfDamageCost * 10
            if (abilityDeckSearch.selfKnockoutIfEnergyAdded && energyCount > 0) source.currentHp = 0
          }
          else if (abilityDeckSearch?.attachEnergyFromDeck) { side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + abilityDeckSearch.count); if (abilityDeckSearch.requiredEnergyType) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[abilityDeckSearch.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless'] }
          else if (!abilityDeckSearch?.putOnTop) side.hand.push(...searchedCards.map((card) => ({ ...card, instanceId: randomUUID(), currentHp: card.hp })))
          if (abilityDeckSearch?.handDiscardCount) {
            const selectedIds = Array.isArray(discardCardIds) ? discardCardIds : discardCardIds ? [discardCardIds] : []
            side.deck.push(...side.hand.filter((card) => selectedIds.includes(card.instanceId)).map(toTcgBattleCardSummary))
            side.hand = side.hand.filter((card) => !selectedIds.includes(card.instanceId))
          }
          if (abilityDeckSearch?.putOnTop) {
            shuffleTcgBattleDeck(side)
            side.deck.unshift(...searchedCards)
          } else if (abilityDeckSearchCoinResult !== 'tails') shuffleTcgBattleDeck(side)
        }
      }
      if (jirachiWishMaker) {
        const asleepNames = applyTcgBattleJirachiWishMakerSleep(state, 'player', sourceId)
        if (asleepNames.length) state.log.unshift(`${asleepNames.join(' and ')} became Asleep from ${source.name}'s Wish Maker.`)
      }
      const handCardToBottom = Array.isArray(discardCardIds) ? discardCardIds[0] : discardCardIds
      if (directDraw?.discardHandToBottom && (!handCardToBottom || !side.hand.some((card) => card.instanceId === handCardToBottom))) return { success: false, error: 'Choose a card from your hand to put on the bottom of your deck.' }
      if (refillDraw && side.hand.length - (directDraw?.discardHandToBottom ? 1 : 0) >= effectiveRefillTarget) return { success: false, error: `Your hand already has ${effectiveRefillTarget} or more cards.` }
      if (directDraw?.discardHandToBottom) {
        const index = side.hand.findIndex((card) => card.instanceId === handCardToBottom)
        const [card] = side.hand.splice(index, 1)
        side.deck.push(toTcgBattleCardSummary(card))
      }
      if (darkAsset && source.playedToBenchTurn !== state.turnNumber) return { success: false, error: 'Dark Asset can only be used when this Pokémon is played from hand onto the Bench.' }
      if (refillDrawEnergyCost && (side.energy < 1 || text?.includes('basic {l}') && side.selectedEnergy?.toLowerCase() !== 'lightning')) return { success: false, error: 'You need the required Energy in the shared Energy pool to use this Ability.' }
      if (refillDrawEnergyCost) side.energy -= 1
      if (directDraw?.energyType) side.energy -= 1
      const unownDDrawResult = unownDDraw ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
      if (unownDDrawResult) recordCoinFlipEvent(state, { sourceId, side: 'player', results: [unownDDrawResult], heads: unownDDrawResult === 'heads' ? 1 : 0, tails: unownDDrawResult === 'tails' ? 1 : 0, purpose: 'effect' })
      if (opponentHandShuffleDraw) {
        state.opponent.deck.push(...state.opponent.hand.map(toTcgBattleCardSummary))
        state.opponent.hand = []
          shuffleTcgBattleDeck(state.opponent)
      }
      const claydolDrawCount = claydolHandDraw ? state.opponent.hand.length : 0
      if (claydolHandDraw) {
        side.deck.push(...side.hand.map(toTcgBattleCardSummary))
        side.hand = []
        shuffleTcgBattleDeck(side)
      }
      const directDrawCount = krookodileEnergyDiscard ? 0 : directDraw ? directDraw.count + (side.front.some((card) => card.instanceId === source.instanceId) ? directDraw.activeBonus : 0) : 1
      if (unownEEntryDraw) {
        side.deck.push(...side.hand.map(toTcgBattleCardSummary))
        side.hand = []
        shuffleTcgBattleDeck(side)
      }
      if (giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle) for (const owner of [side, state.opponent]) {
        owner.deck.push(...owner.hand.map(toTcgBattleCardSummary))
        owner.hand = []
        shuffleTcgBattleDeck(owner)
      }
      const resolvedDrawSide = sandFlap ? state[sandFlapTargetSideKey] : side
      if (sandFlap) {
        resolvedDrawSide.deck.push(...resolvedDrawSide.hand.map((card) => toTcgBattleCardSummary(card)))
        resolvedDrawSide.hand = []
        shuffleTcgBattleDeck(resolvedDrawSide)
      }
      const drawCount = unownEEntryDraw ? Math.min(4, side.deck.length) : electabuzzBottomDraw ? 0 : opponentHandShuffleDraw ? 0 : claydolHandDraw ? Math.min(claydolDrawCount, side.deck.length) : unownDDraw ? unownDDrawResult === 'heads' ? Math.min(1, side.deck.length) : 0 : giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle ? Math.min(4, side.deck.length) : sandFlap ? Math.min(4, resolvedDrawSide.deck.length) : searchDeck || energySearch || energyAttachEffect || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || handDeckSwap || revealOpponentHand || orbeetleBugRadar ? 0 : shuffleHandDraw ? Math.min(1, side.deck.length) : discardAndDraw ? Math.min(discardDrawCount, side.deck.length) : discardHandDraw ? Math.min(discardHandEffect?.count || 0, side.deck.length) : refillDraw ? Math.min(effectiveRefillTarget - side.hand.length, side.deck.length) : floatzelWaterAttach || celebiGrassAttach ? 0 : energyHandDraw && text?.includes('draw 2 cards') ? Math.min(2, side.deck.length) : Math.min(directDrawCount, side.deck.length)
      const drawn = sandFlap ? drawTcgBattleCards(resolvedDrawSide.deck, drawCount) : searchDeck || energySearch || energyAttachEffect || discardFightingAttach || benchSearch || discardBenchSearch || topDeckPickCount || handDeckSwap || revealOpponentHand || orbeetleBugRadar ? [] : drawTcgBattleCards(side.deck, drawCount)
      if (electabuzzBottomDraw) {
        const card = side.deck.pop()
        if (card) drawn.push({ ...card, instanceId: randomUUID(), currentHp: card.hp })
      }
      for (const card of drawn) {
        const index = resolvedDrawSide.deck.findIndex((deckCard) => deckCard.id === card.id)
        if (index >= 0) resolvedDrawSide.deck.splice(index, 1)
      }
      resolvedDrawSide.hand.push(...drawn)
      if (directDraw) applyTcgBattleDirectDrawAftermath(state, 'player', source, directDraw, drawn.length)
      let otherDrawnCount = 0
      if (opponentHandShuffleDraw && state.opponent.deck.length > 0) {
        const opponentDrawn = drawTcgBattleCards(state.opponent.deck, Math.min(3, state.opponent.deck.length))
        for (const card of opponentDrawn) {
          const index = state.opponent.deck.findIndex((deckCard) => deckCard.id === card.id)
          if (index >= 0) state.opponent.deck.splice(index, 1)
        }
        state.opponent.hand.push(...opponentDrawn)
        otherDrawnCount = opponentDrawn.length
      }

      if (eachPlayerDraw && (!unownDDraw || unownDDrawResult === 'heads') && state.opponent.deck.length > 0) {
        const otherDrawn = drawTcgBattleCards(state.opponent.deck, giratinaLetLoose || marshadowLetLoose || metagrossExHandShuffle ? Math.min(4, state.opponent.deck.length) : 1)
        for (const card of otherDrawn) {
          const index = state.opponent.deck.findIndex((deckCard) => deckCard.id === card.id)
          if (index >= 0) state.opponent.deck.splice(index, 1)
        }
        state.opponent.hand.push(...otherDrawn)
        otherDrawnCount = otherDrawn.length
      }
      if (!energyAttachEffect?.repeatable && !(mankeyPeek && source.name.toLowerCase() === 'lanturn')) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      const tellResult = unownTell || unownLaugh || unownQuicken || unownGive || darkSlowkingCunning || krookodileEnergyDiscard ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
      if (tellResult) recordCoinFlipEvent(state, { sourceId, side: 'player', results: [tellResult], heads: tellResult === 'heads' ? 1 : 0, tails: tellResult === 'tails' ? 1 : 0, purpose: 'effect' })
      const krookodileEnergyDiscarded = krookodileEnergyDiscard && tellResult === 'heads' ? Math.min(1, state.opponent.energy) : 0
      if (krookodileEnergyDiscarded) state.opponent.energy -= krookodileEnergyDiscarded
      const unownGiveAttached = unownGive && tellResult === 'heads'
      const cunningTopCard = darkSlowkingCunning && tellResult === 'heads' || darkSlowkingCunningNoFlip ? state.opponent.deck[0]?.name : undefined
      const mankeyPeekCardName = mankeyPeek ? mankeyPeekChoice === 'ownDeck' ? side.deck[0]?.name : mankeyPeekChoice === 'opponentDeck' ? state.opponent.deck[0]?.name : state.opponent.hand[Math.floor(Math.random() * state.opponent.hand.length)]?.name : undefined
      if (darkSlowkingCunning && cunningTopCard && shuffleOpponentDeckForCunning) shuffleTcgBattleDeck(state.opponent)
      if (darkSlowkingCunningNoFlip && shuffleOpponentDeckForCunning) shuffleTcgBattleDeck(state.opponent)
      if (unownGiveAttached) side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
      const helpResult = unownHelp ? resolveTcgBattleUnownHelp(side) : undefined
      if (unownLaugh && tellResult === 'heads') {
        shuffleTcgBattleDeck(side)
        shuffleTcgBattleDeck(state.opponent)
      }
      const trimmedOpponentCards = opponentHandTrim ? state.opponent.hand.splice(4) : []
      if (opponentHandTrim) state.opponent.discard.push(...trimmedOpponentCards)
      const protectedNames = unownQuicken && tellResult === 'heads' ? applyTcgBattleUnownQuicken(side) : []
      if (discardHandEffect?.vstar) side.usedVstarPower = true
      if (directDraw?.vstarPower) side.usedVstarPower = true
      if (metagrossDeltaTopPick) source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      if (vstarSearchCount !== null) side.usedVstarPower = true
      if (discardBenchSearch && !gentleFin) side.usedVstarPower = true
      if (sandFlap) state.log.unshift(`${source.name}'s ${ability.name} shuffled ${sandFlapTargetSideKey === 'player' ? 'your' : "your opponent's"} hand into its deck and drew ${drawn.length} Pokémon.`)
      else if (unownHelp) state.log.unshift(`${source.name}'s ${ability.name} shuffled your hand into your deck and drew ${helpResult?.drawnCount || 0} Pokémon.`)
      else if (fossilBenchSearchPower) state.log.unshift(kabutoReviveResult === 'heads' ? `${source.name}'s ${ability.name} flipped heads and put ${searchedCards[0]?.name || 'a Pokémon'} onto the Bench as a Basic Pokémon.` : `${source.name}'s ${ability.name} flipped tails; no Pokémon was put onto the Bench.`)
      else if (unownQuicken) state.log.unshift(tellResult === 'heads'
        ? `${source.name}'s ${ability.name} flipped heads. Your Unown Pokémon are protected from all attack damage and effects during your opponent's next turn: ${protectedNames.join(', ')}.`
        : `${source.name}'s ${ability.name} flipped tails. No Unown Pokémon gained protection.`)
      else if (unownTell) state.log.unshift(tellResult === 'heads'
        ? `${source.name}'s ${ability.name} flipped heads. Your hand was revealed to your opponent: ${state.player.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}. Your opponent's hand was revealed to you: ${state.opponent.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`
        : `${source.name}'s ${ability.name} flipped tails. Neither hand was revealed.`)
      else if (unownLaugh) state.log.unshift(tellResult === 'heads'
        ? `${source.name}'s ${ability.name} flipped heads. Both Pokémon decks were shuffled.`
        : `${source.name}'s ${ability.name} flipped tails. Neither deck was shuffled.`)
      else if (unownGive) state.log.unshift(unownGiveAttached
        ? `${source.name}'s ${ability.name} flipped heads and attached 1 ${side.selectedEnergy} Energy (+1 shared Energy).`
        : `${source.name}'s ${ability.name} flipped tails. No Energy was attached.`)
      else if (darkSlowkingCunning) state.log.unshift(tellResult === 'heads'
        ? `${source.name}'s ${ability.name} flipped heads. The top opposing deck card was ${cunningTopCard || 'unknown'}${shuffleOpponentDeckForCunning ? ', then that deck was shuffled' : ', and that deck was left in order'}.`
        : `${source.name}'s ${ability.name} flipped tails. The opposing deck was not inspected.`)
      else if (darkSlowkingCunningNoFlip) state.log.unshift(`${source.name}'s ${ability.name} inspected the top opposing deck card${shuffleOpponentDeckForCunning ? ' and shuffled that deck' : ' and left that deck in order'}.`)
      else if (orbeetleBugRadar) state.log.unshift(`${source.name}'s ${ability.name} rearranged the top ${lookedAtCount} cards of the opponent's Pokémon deck.`)
      else if (mankeyPeek) state.log.unshift(`${source.name}'s ${ability.name} inspected a private card.`)
      else if (unownObserve) state.log.unshift(`${source.name}'s ${ability.name} inspected the top ${Math.min(5, state.opponent.deck.length)} opposing deck cards in order: ${state.opponent.deck.slice(0, 5).map((card) => card.name).join(', ')}.`)
      else if (unownXray) state.log.unshift(`${source.name}'s ${ability.name} inspected the top opposing deck card: ${state.opponent.deck[0]?.name || 'no card'}.`)
      else if (opponentHandTrim) state.log.unshift(`${source.name}'s ${ability.name} made your opponent discard ${trimmedOpponentCards.length} Pokémon card${trimmedOpponentCards.length === 1 ? '' : 's'} from their hand.`)
      else if (revealOpponentHand) state.log.unshift(`${source.name}'s ${ability.name} revealed your opponent's hand: ${state.opponent.hand.map((card) => card.name).join(', ') || 'no Pokémon cards'}.`)
      else if (wingBuzz) state.log.unshift(`${source.name}'s Wing Buzz discarded a card from your hand and the top card of your opponent's deck.`)
      else if (opponentHandShuffleDraw) state.log.unshift(`Gothitelle's ${ability.name} made your opponent shuffle their hand into their deck and draw ${otherDrawnCount} cards.`)
      else if (claydolHandDraw) state.log.unshift(`Claydol's ${ability.name} shuffled your hand into your deck and drew ${drawn.length} cards.`)
      else if (unownEEntryDraw) state.log.unshift(`Unown E's ${ability.name} shuffled your hand into your deck and drew ${drawn.length} cards.`)
      else if (mindHat) state.log.unshift(`${source.name}'s ${ability.name} made both players discard a card from their hand.`)
      else state.log.unshift(`${source.name}'s ${ability.name}${forretressEnergySearch ? ` added up to ${side.energy - energyBeforeSearch} Grass Energy to the shared pool and Knocked Out ${source.name}` : discardBenchSearch ? ` put ${searchedCards.length} Colorless Pokémon from the discard pile onto the Bench` : discardFightingAttach ? ` attached up to ${side.energy - energyBeforeSearch} Fighting Energy (+${side.energy - energyBeforeSearch} shared Energy)` : energyHandDraw ? floatzelWaterAttach ? ` attached Water Energy to Floatzel (+${side.energy - energyBeforeSearch} shared Energy)` : ` attached Grass Energy (+${side.energy - energyBeforeSearch} shared Energy) and drew ${drawn.length}` : energyAttachEffect ? energyAttachEffect.coinFlip ? ` flipped ${energyAttachCoinResult}; ${energyAttachCoinResult === 'heads' ? `added 1 ${side.selectedEnergy} Energy to the shared pool` : 'no Energy was added'}` : ` attached ${energyAttachEffect.energyType === 'any' ? side.selectedEnergy : energyAttachEffect.energyType} Energy (+${side.energy - energyBeforeSearch} shared Energy)` : benchSearch ? ` put ${searchedCards.length} Pokémon on the Bench` : energySearch ? ` searched for up to ${side.energy - energyBeforeSearch} Energy` : searchDeck ? ` searched for ${searchedCards.length} card${searchedCards.length === 1 ? '' : 's'}` : eachPlayerDraw ? ` made each player draw ${drawn.length} and ${otherDrawnCount} cards` : discardAndDraw ? ` discarded ${discardCount} card${discardCount === 1 ? '' : 's'} and drew ${drawn.length} cards` : discardHandDraw ? ` discarded the hand and drew ${drawn.length} cards` : refillDraw ? ` drew ${drawn.length} cards` : directDraw?.energyType ? ` discarded 1 shared Fighting Energy and drew ${drawn.length} cards` : ` drew ${drawn.length} card${drawn.length === 1 ? '' : 's'}`}.`)
      if (abilityDeckSearchCoinResult) state.log[0] = `${source.name}'s ${ability.name} flipped ${abilityDeckSearchCoinResult}${abilityDeckSearchCoinResult === 'heads' ? ` and found ${searchedCards[0]?.name || 'no Pokémon'}` : ', so it found nothing'}.`
      if (directDraw?.energyType === 'any' && !revealOpponentHand) state.log[0] = state.log[0].replace('shared Fighting Energy', 'shared Energy')
      if (directDraw?.energyType === 'g' && !revealOpponentHand) state.log[0] = state.log[0].replace('shared Fighting Energy', 'shared Grass Energy')
      if (krookodileEnergyDiscard) state.log[0] = `${source.name}'s ${ability.name} flipped ${tellResult}; ${krookodileEnergyDiscarded ? '1 opposing shared Energy was discarded' : tellResult === 'heads' ? 'no opposing shared Energy was available to discard' : 'no Energy was discarded'}.`
      if (celebiGrassAttach) state.log[0] = `Celebi's ${ability.name} added 1 Grass Energy to the shared Energy pool.`
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityIndex, abilityEffect: jellicentDeepSeaDraw && drawn.length > 0 ? 'handBottomPending' : orbeetleBugRadar ? 'deckOrder' : unownHelp ? 'draw' : unownGive ? 'energyAttach' : revealOpponentHand ? 'reveal' : energyAttachEffect || energyHandDraw || discardFightingAttach ? 'energyAttach' : handDeckSwap ? 'deckSwap' : benchSearch || discardBenchSearch ? 'benchSearch' : energySearch ? 'energySearch' : searchDeck ? 'search' : discardAndDraw ? 'discardDraw' : discardHandDraw ? 'discardHandDraw' : refillDraw ? 'refillDraw' : 'draw', ...((darkSlowkingCunningNoFlip || mankeyPeek) ? { privateRevealedCardName: darkSlowkingCunningNoFlip ? cunningTopCard : mankeyPeekCardName } : {}) }
      if (krookodileEnergyDiscard) state.lastAction.abilityEffect = 'energyDiscard'
      if (giratinaBrokenSpaceBellow || leafeonEnergySearch) afterPlayerAction(state)
      else if (abilityDeckSearch?.endsTurn) afterPlayerAction(state)
      else afterPlayerFreeEvolution(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that draw ability.' }
  }
}
