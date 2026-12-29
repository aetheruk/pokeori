import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import {
  applyTcgBattleStatusConditions,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  getTcgBattleWinner,
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import {
  toTcgBattleCardSummary,
  shuffleTcgBattleDeck,
  clearDamageEvents,
  recordDamageEvent,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  applyTcgBattleBothActiveStatuses,
  isEspeonStarBenchPower,
  swapTcgBattleCards,
} from './energy-abilities'
import { finishByStallIfNeeded } from './turn-effects'
import { afterPlayerFreeEvolution } from './evolution'
import {
  hasTcgBattleMegaEvolutionEx,
  isTcgBattleBenchEntrySwitchAbility,
  isTcgBattleBenchToActiveAbility,
} from './ability-effects'
import { getTcgPvpSideName, settleTcgPvpAction } from './pvp-turns'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleUseBenchEntryAbility(sourceId: string, abilityIndex: number, expectedRevision?: number, targetId?: string | string[]): Promise<TcgBattleActionResult> {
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
        const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const captivatingWink = source?.name.toLowerCase() === 'mawile-gx' && text === "when you play this pokemon from your hand onto your bench during your turn, you may have your opponent reveal their hand and put any number of basic pokemon you find there onto their bench."
        const darkInvitation = source?.name.toLowerCase() === 'dusknoir' && text === "once during your turn (before your attack), you may have your opponent reveal their hand. put a basic pokemon you find there onto your opponent's bench, and put 3 damage counters on that pokemon."
        const mandibuzzHandBench = source?.name.toLowerCase() === 'mandibuzz' && text === "once during your turn, you may use this ability. your opponent reveals their hand, and you put a basic pokemon with 70 hp or less that you find there onto your opponent's bench."
        const gloomHandBench = source?.name.toLowerCase() === 'gloom' && text === "once during your turn (before your attack), if your opponent's bench isn't full, you may flip a coin. if heads, your opponent reveals their hand. put a basic pokemon you find there onto their bench."
        const hawluchaSpread = text === "when you play this pokemon from your hand onto your bench during your turn, you may choose 2 of your opponent's benched pokemon and put 1 damage counter on each of them."
        const dragonitePullUp = source?.name.toLowerCase() === 'dragonite-ex' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may put 2 basic pokemon (except for dragonite-ex) from your discard pile into your hand.'
        const snorlaxLeftovers = source?.name.toLowerCase() === 'snorlax' && text === 'once during your turn, you may put up to 2 leftovers cards from your discard pile into your hand.'
        const darkraiVstarItems = source?.name.toLowerCase() === 'darkrai vstar' && text === "during your turn, you may put up to 2 item cards from your discard pile into your hand. (you can't use more than 1 vstar power in a game.)"
        const rayquazaStormyWinds = source?.name.toLowerCase() === 'rayquaza-gx' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may discard the top 3 cards of your deck. if you do, attach a basic energy card from your discard pile to this pokemon.'
        const spiritombCurseBreath = text === "once during your turn, when you put spiritomb from your hand onto your bench, you may put 1 damage counter on all pokemon that already have any damage counters on them (both yours and your opponent's). you can't use more than 1 curse breath poke-power each turn."
        const unownBang = source?.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'unown' && text === "once during your turn, when you put unown ! from your hand onto your bench, you may flip a coin. if heads, put 2 damage counters on 1 of your opponent's pokemon. if tails, put 2 damage counters on 1 of your pokemon."
        const hawluchaSuddenCyclone = text === "when you play this pokemon from your hand onto your bench, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon."
        const headbuttTantrum = text === "when you play this pokemon from your hand onto your bench during your turn, you may put 1 damage counter on 1 of your opponent's pokemon." || source?.name.toLowerCase() === 'crobat g' && text === "once during your turn, when you put crobat g from your hand onto your bench, you may put 1 damage counter on 1 of your opponent's pokemon."
        const tropicalHeal = text === 'once during your turn, when you put tropius from your hand onto your bench, you may remove all special conditions, imprison markers, and shock-wave markers from your pokemon.'
        const vaporeonStar = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'vaporeon' && text === "once during your turn, when you put vaporeon ☆ from your hand onto your bench, you may remove all special conditions and 3 damage counters from each active pokemon (both yours and your opponent's)."
        const unownActiveClean = source?.name.toLowerCase() === 'unown' && text === 'once during your turn, when you put unown from your hand onto your bench, remove all special conditions from your active pokemon.'
        const darkraiDarknessShade = source?.name.toLowerCase() === 'darkrai' && text === 'once during your turn, when you put darkrai from your hand onto your bench, you may choose 1 of the defending pokemon. that pokemon is now asleep.'
        const spiritombSpookyWhirlpool = source?.name.toLowerCase() === 'spiritomb' && text === "once during your turn, when you put spiritomb from your hand onto your bench, you may use this power. your opponent shuffles his or her hand into his or her deck and draws 6 cards."
        const articunoFreezingScreech = source?.name.toLowerCase() === 'articuno' && text === 'once during your turn, when you put articuno from your hand onto your bench, you may flip a coin. if heads, choose 1 of the defending pokemon. that pokemon is now paralyzed.'
        const torkoalHotSnort = source?.name.toLowerCase() === 'torkoal' && text === 'once during your turn, when you put torkoal from your hand onto your bench, you may flip a coin. if heads, the defending pokemon is now burned.'
        const zapdosSheetLightning = source?.name.toLowerCase() === 'zapdos' && text === "once during your turn, when you put zapdos from your hand onto your bench, you may flip a coin. if heads, put 1 damage counter on each of your opponent's pokemon."
        const magneticReversal = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'metagross' && text === "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if metagross is affected by a special condition."
        const healMatch = text?.match(/^when you play this pokemon from your hand onto your bench during your turn, you may heal (\d+) damage from your active pokemon(?: and have it recover from a special condition)?\.$/)
        const espeonStarConfusion = isEspeonStarBenchPower(source, text)
        const effect = darkraiVstarItems ? 'darkraiVstarItems' : snorlaxLeftovers ? 'snorlaxLeftovers' : gloomHandBench ? 'gloomHandBench' : mandibuzzHandBench ? 'mandibuzzHandBench' : darkInvitation ? 'darkInvitation' : captivatingWink ? 'captivatingWink' : dragonitePullUp ? 'dragonitePullUp' : rayquazaStormyWinds ? 'rayquazaStormyWinds' : zapdosSheetLightning ? 'coinSpreadDamage' : torkoalHotSnort ? 'coinBurn' : articunoFreezingScreech ? 'coinParalyze' : darkraiDarknessShade ? 'asleep' : spiritombSpookyWhirlpool ? 'handShuffleDraw' : magneticReversal ? 'magneticReversal' : unownBang ? 'coinDamage' : spiritombCurseBreath ? 'curseBreath' : text === "once during your turn, when you put mesprit from your hand onto your bench, you may use this power. your opponent can't use any poke-powers on his or her pokemon during your opponent's next turn."
          ? 'powerLock' : espeonStarConfusion || text === 'when you play this pokemon from your hand onto your bench during your turn, you may leave both active pokemon confused and poisoned.'
          ? 'status'
          : tropicalHeal || unownActiveClean || vaporeonStar ? 'statusRecovery' : healMatch ? 'heal' : hawluchaSpread ? 'spreadDamage' : hawluchaSuddenCyclone ? 'opponentSwitch' : headbuttTantrum ? 'damage' : text === "when you play this pokemon from your hand onto your bench during your turn, you may discard the top card of your opponent's deck." ? 'deckDiscard' : isTcgBattleBenchEntrySwitchAbility(text) ? 'switch' : null
        if (!source || effect !== 'magneticReversal' && effect !== 'darkInvitation' && effect !== 'mandibuzzHandBench' && effect !== 'gloomHandBench' && effect !== 'snorlaxLeftovers' && effect !== 'darkraiVstarItems' && source.playedToBenchTurn !== state.turnNumber || !ability || !effect) return 'That Ability is unavailable.'
        if (effect === 'asleep' && !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId)) return 'Darkness Shade can only be used when Darkrai is played from hand onto the Bench.'
        if (effect === 'magneticReversal' && (!magneticReversal || source.statusConditions?.length)) return 'Magnetic Reversal is unavailable while Metagross has a Special Condition.'
        if (effect === 'spreadDamage' && !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId)) return 'Hawlucha can only use this Ability when played from hand onto the Bench.'
        if (effect === 'coinDamage' && (!unownBang || state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== source.instanceId)) return 'Unown [!] can only use this Power when played from hand onto the Bench.'
        if (effect === 'curseBreath' && (state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== source.instanceId || [...side.front, ...side.back].some((card) => card.abilityUses?.['shared:curse breath'] === state.turnNumber))) return 'Curse Breath can only be used once per turn when Spiritomb is played from hand onto the Bench.'
        if (effect === 'opponentSwitch' && (source.name.toLowerCase() !== 'hawlucha' || !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId))) return 'Sudden Cyclone can only be used when Hawlucha is played from hand onto the Bench.'
        if (effect === 'switch' && source.name.toLowerCase() === 'tapu koko-gx' && (state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== source.instanceId || side.selectedEnergy?.toLowerCase() !== 'lightning' || side.energy < 1)) return 'Aero Trail requires Tapu Koko-GX to be played from hand onto the Bench with Lightning Energy selected and available.'
        const active = side.front.find((card) => card.currentHp > 0)
        const opponent = state[viewerSide === 'player' ? 'opponent' : 'player']
        if ((effect === 'heal' || effect === 'status') && !active || effect === 'status' && !opponent.front.some((card) => card.currentHp > 0)) return 'The required Active Pokémon are unavailable.'
        if (effect === 'deckDiscard' && opponent.deck.length === 0) return 'The opponent has no card left to discard.'
      const requestedTargets = Array.isArray(targetId) ? targetId : targetId ? [targetId] : []
        const rayquazaEnergy = effect === 'rayquazaStormyWinds' && requestedTargets.length === 1 ? side.discard.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'energy')) : undefined
        if (effect === 'rayquazaStormyWinds' && (!rayquazaStormyWinds || state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== source.instanceId || requestedTargets.length !== 1 || !rayquazaEnergy || side.deck.length === 0 || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return 'Stormy Winds needs a Basic Energy in your discard pile and room in your Energy pool.'
        const winkCards = effect === 'captivatingWink' ? requestedTargets.length ? requestedTargets.map((id) => opponent.hand.find((card) => card.instanceId === id)) : opponent.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')).slice(0, getOpenTcgBattleBenchSlots(opponent)) : []
        const invitationCard = effect === 'darkInvitation' ? opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : undefined
        const mandibuzzCard = effect === 'mandibuzzHandBench' ? opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.hp <= 70) : undefined
        const gloomCard = effect === 'gloomHandBench' ? opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : undefined
        const revealedHandNames = opponent.hand.map((card) => card.name).join(', ') || 'an empty hand'
        if (effect === 'captivatingWink' && (!captivatingWink || state.lastAction?.kind !== 'bench' || state.lastAction.side !== viewerSide || state.lastAction.frontId !== source?.instanceId || winkCards.length < 1 || new Set(requestedTargets).size !== requestedTargets.length || winkCards.some((card) => !card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) || winkCards.length > getOpenTcgBattleBenchSlots(opponent))) return 'There are no Basic Pokémon in the revealed hand that fit on the Bench.'
        if (effect === 'darkInvitation' && (!darkInvitation || ![...side.front, ...side.back].some((card) => card.instanceId === source.instanceId) || requestedTargets.length !== 1 || !invitationCard || getOpenTcgBattleBenchSlots(opponent) < 1)) return 'Choose a Basic Pokémon from the opponent’s hand and make room on their Bench.'
        if (effect === 'mandibuzzHandBench' && (!mandibuzzHandBench || ![...side.front, ...side.back].some((card) => card.instanceId === source.instanceId) || requestedTargets.length !== 1 || !mandibuzzCard || getOpenTcgBattleBenchSlots(opponent) < 1)) return 'Choose a Basic Pokémon with 70 HP or less from the opponent’s hand and make room on their Bench.'
        if (effect === 'gloomHandBench' && (!gloomHandBench || ![...side.front, ...side.back].some((card) => card.instanceId === source.instanceId) || requestedTargets.length > 1 || requestedTargets.length === 1 && !gloomCard || requestedTargets.length === 0 && opponent.hand.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) || getOpenTcgBattleBenchSlots(opponent) < 1)) return 'Choose a Basic Pokémon from the opponent’s hand and make room on their Bench.'
        const damageTarget = effect === 'damage' ? [...opponent.front, ...opponent.back].find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
        const coinDamageOpponentTarget = effect === 'coinDamage' ? [...opponent.front, ...opponent.back].find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
        const coinDamageOwnTarget = effect === 'coinDamage' ? [...side.front, ...side.back].find((card) => card.instanceId === requestedTargets[1] && card.currentHp > 0) : undefined
        const magneticActiveTarget = effect === 'magneticReversal' ? opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
        const magneticBenchTarget = effect === 'magneticReversal' ? opponent.back.find((card) => card.instanceId === requestedTargets[1] && card.currentHp > 0) : undefined
        const spreadTargets = effect === 'spreadDamage' ? requestedTargets.map((id) => opponent.back.find((card) => card.instanceId === id && card.currentHp > 0)) : []
        const opponentSwitchTarget = effect === 'opponentSwitch' ? opponent.back.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
        const sleepTarget = effect === 'asleep' ? opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('asleep')) : undefined
        const paralyzeTarget = effect === 'coinParalyze' ? opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('paralyzed')) : undefined
        const burnTarget = effect === 'coinBurn' ? opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('burned')) : undefined
        if (effect === 'damage' && (!headbuttTantrum || !['galarian zigzagoon', 'crobat g'].includes(source.name.toLowerCase()) || !damageTarget)) return 'Choose an opposing Pokémon for this Bench Ability.'
        if (effect === 'coinDamage' && (!unownBang || requestedTargets.length !== 2 || !coinDamageOpponentTarget || !coinDamageOwnTarget)) return 'Choose one Pokémon for heads and one for tails.'
        if (effect === 'magneticReversal' && (!magneticReversal || requestedTargets.length !== 2 || !magneticActiveTarget || !magneticBenchTarget)) return 'Choose one opposing Active Pokémon and one opposing Benched Pokémon for Magnetic Reversal.'
        if (effect === 'spreadDamage' && (!hawluchaSpread || source.name.toLowerCase() !== 'hawlucha' || requestedTargets.length !== 2 || new Set(requestedTargets).size !== 2 || spreadTargets.some((target) => !target))) return 'Choose two different Benched Pokémon for Hawlucha.'
        const leftoversTargets = effect === 'snorlaxLeftovers' ? requestedTargets.map((id) => side.discard.find((card) => card.instanceId === id && card.name.toLowerCase() === 'leftovers')) : []
        if (effect === 'snorlaxLeftovers' && (!snorlaxLeftovers || requestedTargets.length < 1 || requestedTargets.length > 2 || new Set(requestedTargets).size !== requestedTargets.length || leftoversTargets.some((card) => !card) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber)) return 'Choose up to two Leftovers cards from your discard pile.'
        const darkraiItemTargets = effect === 'darkraiVstarItems' ? requestedTargets.map((id) => side.discard.find((card) => card.instanceId === id && card.subtypes.some((subtype) => subtype.toLowerCase() === 'item'))) : []
        if (effect === 'darkraiVstarItems' && (!darkraiVstarItems || ![...side.front, ...side.back].some((card) => card.instanceId === source.instanceId) || side.usedVstarPower || requestedTargets.length < 1 || requestedTargets.length > 2 || new Set(requestedTargets).size !== requestedTargets.length || darkraiItemTargets.some((card) => !card))) return 'Choose up to two Item cards from your discard pile; you can use only one VSTAR Power per game.'
        const curseBreathTargets = effect === 'curseBreath' ? [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp) : []
        if (effect === 'curseBreath' && (!spiritombCurseBreath || source.name.toLowerCase() !== 'spiritomb' || curseBreathTargets.length === 0)) return 'Curse Breath needs a damaged Pokémon in play.'
        if (effect === 'opponentSwitch' && (!hawluchaSuddenCyclone || requestedTargets.length !== 1 || !opponentSwitchTarget || !opponent.front.some((card) => card.currentHp > 0))) return 'Choose one of your opponent’s Benched Pokémon for Sudden Cyclone.'
        if (effect === 'asleep' && (!darkraiDarknessShade || requestedTargets.length !== 1 || !sleepTarget)) return 'Choose an opposing Active Pokémon that is not already Asleep.'
        if (effect === 'coinParalyze' && (!articunoFreezingScreech || requestedTargets.length !== 1 || !paralyzeTarget || !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId))) return 'Freezing Screech needs Articuno played from hand and one opposing Active Pokémon that is not already Paralyzed.'
        if (effect === 'coinBurn' && (!torkoalHotSnort || requestedTargets.length !== 1 || !burnTarget || !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId))) return 'Hot Snort needs Torkoal played from hand and an opposing Active Pokémon that is not already Burned.'
        if (effect === 'statusRecovery' && unownActiveClean && !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId)) return 'Unown can only remove the Active Pokémon’s Special Conditions when it is played from hand onto the Bench.'
        if (effect === 'statusRecovery' && vaporeonStar && !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId)) return 'Vaporeon Star can only use Refreshing Veil when played from hand onto the Bench.'
        const coinSpreadTargets = effect === 'coinSpreadDamage' ? [...opponent.front, ...opponent.back].filter((card) => card.currentHp > 0) : []
        if (effect === 'coinSpreadDamage' && (!zapdosSheetLightning || !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId) || coinSpreadTargets.length === 0)) return 'Sheet Lightning needs Zapdos played from hand and an opposing Pokémon in play.'
        const damageHealed = effect === 'heal' && active && !isTcgBattleHealingPreventedForTarget(state, viewerSide, active) ? Math.min(Number(healMatch?.[1] || 0), active.hp - active.currentHp) : 0
        const recovered = effect === 'heal' && text?.includes('recover from a special condition') && active?.statusConditions?.length ? [...active.statusConditions] : []
        if (effect === 'heal' && damageHealed <= 0 && recovered.length === 0) return 'That Ability has no damage or Special Condition to heal.'
        const usageKey = effect === 'curseBreath' ? 'shared:curse breath' : `${abilityIndex}:${ability.name}`
        if (source.abilityUses?.[usageKey] === state.turnNumber) return 'That ability has already been used this turn.'
        if (effect === 'gloomHandBench') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          if (result === 'heads' && gloomCard) {
            opponent.hand = opponent.hand.filter((card) => card.instanceId !== gloomCard!.instanceId)
            const benched = createTcgBattleCardState(toTcgBattleCardSummary(gloomCard!), opponent.back.length)
            benched.playedToBenchTurn = state.turnNumber
            opponent.back.push(benched)
            state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Gloom's ${ability.name}; heads revealed the opponent's hand (${revealedHandNames}) and put ${gloomCard!.name} onto their Bench.`)
            state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
          } else {
            state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Gloom's ${ability.name}; ${result === 'heads' ? 'heads, but there was no Basic Pokémon in the opponent’s hand to put onto the Bench.' : 'the coin flip was tails.'}`)
            state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
          }
        } else if (effect === 'mandibuzzHandBench') {
          opponent.hand = opponent.hand.filter((card) => card.instanceId !== mandibuzzCard!.instanceId)
          const benched = createTcgBattleCardState(toTcgBattleCardSummary(mandibuzzCard!), opponent.back.length)
          benched.playedToBenchTurn = state.turnNumber
          opponent.back.push(benched)
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Mandibuzz's ${ability.name}; the opponent revealed ${revealedHandNames}, and ${mandibuzzCard!.name} was put onto their Bench.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
        } else if (effect === 'darkInvitation') {
          opponent.hand = opponent.hand.filter((card) => card.instanceId !== invitationCard!.instanceId)
          const benched = createTcgBattleCardState(toTcgBattleCardSummary(invitationCard!), opponent.back.length)
          benched.playedToBenchTurn = state.turnNumber
          benched.currentHp -= 30
          opponent.back.push(benched)
          clearDamageEvents(state)
          recordDamageEvent(state, { sourceId: source.instanceId, targetId: benched.instanceId, targetSide: viewerSide === 'player' ? 'opponent' : 'player', damage: 30, reason: 'ability' })
          compactTcgBattleBoard(opponent)
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Dusknoir's ${ability.name}; ${invitationCard!.name} was revealed, put onto the opponent's Bench, and took 30 damage.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
          const winner = getTcgBattleWinner(state)
          if (winner) { state.phase = 'finished'; state.winner = winner; state.outcomeReason = 'knockout' }
        } else if (effect === 'captivatingWink') {
          const selected = winkCards as TcgBattleCardState[]
          const selectedIds = new Set(requestedTargets)
          opponent.hand = opponent.hand.filter((card) => !selectedIds.has(card.instanceId))
          opponent.back.push(...selected.map((card, index) => ({ ...createTcgBattleCardState(toTcgBattleCardSummary(card), opponent.back.length + index), playedToBenchTurn: state.turnNumber })))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Mawile-GX's ${ability.name}; the opponent revealed ${revealedHandNames}, and ${selected.map((card) => card.name).join(', ')} were put onto their Bench.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
        } else if (effect === 'dragonitePullUp') {
          const recoveredBasics = requestedTargets.map((id) => side.discard.find((card) => card.instanceId === id)!)
          side.discard = side.discard.filter((card) => !requestedTargets.includes(card.instanceId))
          side.hand.push(...recoveredBasics)
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Dragonite-EX's ${ability.name} to return ${recoveredBasics.map((card) => card.name).join(' and ')} to hand.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
        } else if (effect === 'curseBreath') {
          clearDamageEvents(state)
          for (const target of curseBreathTargets) {
            target.currentHp = Math.max(0, target.currentHp - 10)
            const targetSide: TcgBattleSide = side.front.concat(side.back).some((card) => card.instanceId === target.instanceId) ? viewerSide : viewerSide === 'player' ? 'opponent' : 'player'
            recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide, damage: 10, reason: 'ability' })
          }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${source.name}'s ${ability.name} put 1 damage counter on ${curseBreathTargets.length} damaged Pokémon.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
        } else if (effect === 'coinDamage') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          const target = result === 'heads' ? coinDamageOpponentTarget! : coinDamageOwnTarget!
          const targetSide: TcgBattleSide = result === 'heads' ? viewerSide === 'player' ? 'opponent' : 'player' : viewerSide
          clearDamageEvents(state)
          target.currentHp = Math.max(0, target.currentHp - 20)
          recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide, damage: 20, reason: 'ability' })
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}: ${result} put 2 damage counters on ${target.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
          settleTcgPvpAction(state, viewerSide, false, true)
        } else if (effect === 'magneticReversal') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'heads' && !swapTcgBattleCards(state, viewerSide === 'player' ? 'opponent' : 'player', magneticActiveTarget!, magneticBenchTarget!.instanceId, true)) return 'The opponent cannot switch Pokémon right now.'
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Metagross's Magnetic Reversal and flipped ${result}${result === 'heads' ? `, switching ${magneticBenchTarget!.name} with ${magneticActiveTarget!.name}` : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, ...(result === 'heads' ? { targetId: magneticBenchTarget!.instanceId } : {}), abilityName: ability.name, abilityEffect: 'switch' }
          settleTcgPvpAction(state, viewerSide, false, true)
        } else if (effect === 'opponentSwitch') {
          const opposingActive = opponent.front.find((card) => card.currentHp > 0)
          if (!opposingActive || !swapTcgBattleCards(state, viewerSide === 'player' ? 'opponent' : 'player', opposingActive, opponentSwitchTarget!.instanceId, true)) return 'The opponent cannot switch Pokémon right now.'
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to switch the opponent's Active Pokémon with ${opponentSwitchTarget!.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: opponentSwitchTarget!.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
        } else if (effect === 'asleep') {
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, sleepTarget!.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Darkrai's ${ability.name} to make ${sleepTarget!.name} Asleep.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: sleepTarget!.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
        } else if (effect === 'coinParalyze') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          const events = result === 'heads' ? applyTcgBattleStatusConditions(state, viewerSide, sourceId, paralyzeTarget!.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true) : []
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Articuno's ${ability.name}; ${result}${events.length ? ` made ${paralyzeTarget!.name} Paralyzed` : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: events.length ? paralyzeTarget!.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'paralyzed' }
        } else if (effect === 'coinBurn') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          const events = result === 'heads' ? applyTcgBattleStatusConditions(state, viewerSide, sourceId, burnTarget!.instanceId, [{ target: 'opponent', statuses: ['burned'] }], true) : []
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Torkoal's ${ability.name}; ${result}${events.length ? ` Burned ${burnTarget!.name}` : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: events.length ? burnTarget!.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
        } else if (effect === 'switch') {
          if (!active || !swapTcgBattleCards(state, viewerSide, active, sourceId)) return 'That Pokémon cannot switch into the Active Spot.'
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to switch it into the Active Spot.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'switch' }
        } else if (effect === 'handShuffleDraw') {
          if (!spiritombSpookyWhirlpool) return 'Spooky Whirlpool is unavailable for this Pokémon.'
          opponent.deck.push(...opponent.hand.splice(0))
          shuffleTcgBattleDeck(opponent)
          const drawn = drawTcgBattleCards(opponent.deck, Math.min(6, opponent.deck.length))
          opponent.hand.push(...drawn)
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Spiritomb's ${ability.name}; the opponent shuffled their hand into their deck and drew ${drawn.length} cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
        } else if (effect === 'powerLock') {
          for (const pokemon of [...opponent.front, ...opponent.back]) pokemon.temporaryEffects = { ...pokemon.temporaryEffects, pokemonPowerSuppression: { remainingTurns: 2 } }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; the opponent's Pokémon cannot use Poké-Powers during their next turn.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'abilitySuppression' }
        } else if (effect === 'status') {
          if (espeonStarConfusion && !(state.lastAction?.kind === 'bench' && state.lastAction.side === viewerSide && state.lastAction.frontId === source.instanceId)) return 'Espeon Star can only use this Power when played from hand onto the Bench.'
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          const events = applyTcgBattleBothActiveStatuses(state, viewerSide, espeonStarConfusion ? ['confused'] : undefined)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to ${espeonStarConfusion ? 'Confuse' : 'Confuse and Poison'} both Active Pokémon.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'status' }
        } else if (effect === 'statusRecovery') {
          const recoveryTargets = vaporeonStar ? [...side.front, ...opponent.front] : unownActiveClean ? side.front : [...side.front, ...side.back]
          const recovered = recoveryTargets.filter((card) => card.statusConditions?.length)
          for (const card of recoveryTargets) {
            card.statusConditions = undefined
            if (vaporeonStar) {
              const cardOwner = [...side.front, ...side.back].some((pokemon) => pokemon.instanceId === card.instanceId) ? viewerSide : viewerSide === 'player' ? 'opponent' : 'player'
              if (!isTcgBattleHealingPreventedForTarget(state, cardOwner, card)) card.currentHp = Math.min(card.hp, card.currentHp + 30)
            }
          }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(vaporeonStar
            ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to remove all Special Conditions and heal up to 30 damage from both Active Pokémon.`
            : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to remove all Special Conditions from ${recovered.length ? recovered.map((card) => card.name).join(', ') : 'their Pokémon'}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'status' }
        } else if (effect === 'heal') {
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          const damageHealed = isTcgBattleHealingPreventedForTarget(state, viewerSide, active!) ? 0 : Math.min(Number(healMatch?.[1] || 0), active!.hp - active!.currentHp)
          const recovered = text?.includes('recover from a special condition') && active!.statusConditions?.length ? [...active!.statusConditions] : []
          active!.currentHp += damageHealed
          if (text?.includes('recover from a special condition')) active!.statusConditions = undefined
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}: ${active!.name} healed ${damageHealed} damage${recovered.length ? ' and recovered from all Special Conditions' : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: active!.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
        } else if (effect === 'damage') {
          clearDamageEvents(state)
          damageTarget!.currentHp = Math.max(0, damageTarget!.currentHp - 10)
          recordDamageEvent(state, { sourceId: source.instanceId, targetId: damageTarget!.instanceId, targetSide: viewerSide === 'player' ? 'opponent' : 'player', damage: 10, reason: 'ability' })
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to put 1 damage counter on ${damageTarget!.name}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: damageTarget!.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
          settleTcgPvpAction(state, viewerSide, false, true)
        } else if (effect === 'spreadDamage') {
          clearDamageEvents(state)
          for (const target of spreadTargets as TcgBattleCardState[]) {
            target.currentHp = Math.max(0, target.currentHp - 10)
            recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: viewerSide === 'player' ? 'opponent' : 'player', damage: 10, reason: 'ability' })
          }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to put 1 damage counter on each of ${spreadTargets.map((target) => target!.name).join(' and ')}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: requestedTargets[0], abilityName: ability.name, abilityEffect: 'directDamage' }
          settleTcgPvpAction(state, viewerSide, false, true)
        } else if (effect === 'coinSpreadDamage') {
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          if (result === 'heads') {
            clearDamageEvents(state)
            for (const target of coinSpreadTargets) {
              target.currentHp = Math.max(0, target.currentHp - 10)
              recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: viewerSide === 'player' ? 'opponent' : 'player', damage: 10, reason: 'ability' })
            }
          }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Zapdos's ${ability.name}; ${result}${result === 'heads' ? ` put 1 damage counter on ${coinSpreadTargets.length} opposing Pokémon` : ''}.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'directDamage' }
          settleTcgPvpAction(state, viewerSide, false, true)
        } else if (effect === 'darkraiVstarItems') {
          const recovered = darkraiItemTargets as TcgBattleCardState[]
          const selectedIds = new Set(requestedTargets)
          side.discard = side.discard.filter((card) => !selectedIds.has(card.instanceId))
          side.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), side.hand.length)))
          side.usedVstarPower = true
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Darkrai VSTAR's ${ability.name} to return ${recovered.map((card) => card.name).join(' and ')} to hand.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
        } else if (effect === 'snorlaxLeftovers') {
          const recovered = leftoversTargets as TcgBattleCardState[]
          const selectedIds = new Set(requestedTargets)
          side.discard = side.discard.filter((card) => !selectedIds.has(card.instanceId))
          side.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), side.hand.length)))
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Snorlax's ${ability.name} to return ${recovered.map((card) => card.name).join(' and ')} to hand.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
        } else if (effect === 'rayquazaStormyWinds') {
          const energyType = rayquazaEnergy!.name.replace(/^basic\s+/i, '').replace(/\s+energy$/i, '').toLowerCase()
          const selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', metal: 'Metal', darkness: 'Darkness', fairy: 'Fairy', colorless: 'Colorless' } as Record<string, string>)[energyType]
          if (!selectedEnergy) return 'Stormy Winds can only attach a supported Basic Energy type.'
          const discarded = side.deck.splice(0, 3).map((card) => createTcgBattleCardState(card, side.discard.length))
          side.discard = side.discard.filter((card) => card.instanceId !== rayquazaEnergy!.instanceId)
          side.discard.push(...discarded)
          side.energy += 1
          side.selectedEnergy = selectedEnergy as NonNullable<typeof side.selectedEnergy>
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Rayquaza-GX's ${ability.name}; ${discarded.length} cards were discarded and 1 ${selectedEnergy} Energy was added to the shared pool.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        } else {
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          const discarded = opponent.deck.shift()!
          opponent.discard.push(createTcgBattleCardState(discarded, opponent.discard.length))
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to discard ${discarded.name} from the top of the opponent's deck.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
        }
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const source = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      if (source && isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const ability = source?.abilities?.[abilityIndex]
      const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const hawluchaSpread = text === "when you play this pokemon from your hand onto your bench during your turn, you may choose 2 of your opponent's benched pokemon and put 1 damage counter on each of them."
      const dragonitePullUp = source?.name.toLowerCase() === 'dragonite-ex' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may put 2 basic pokemon (except for dragonite-ex) from your discard pile into your hand.'
      const darkraiVstarItems = source?.name.toLowerCase() === 'darkrai vstar' && text === "during your turn, you may put up to 2 item cards from your discard pile into your hand. (you can't use more than 1 vstar power in a game.)"
      const snorlaxLeftovers = source?.name.toLowerCase() === 'snorlax' && text === 'once during your turn, you may put up to 2 leftovers cards from your discard pile into your hand.'
      const rayquazaStormyWinds = source?.name.toLowerCase() === 'rayquaza-gx' && text === 'when you play this pokemon from your hand onto your bench during your turn, you may discard the top 3 cards of your deck. if you do, attach a basic energy card from your discard pile to this pokemon.'
      const captivatingWink = source?.name.toLowerCase() === 'mawile-gx' && text === "when you play this pokemon from your hand onto your bench during your turn, you may have your opponent reveal their hand and put any number of basic pokemon you find there onto their bench."
      const darkInvitation = source?.name.toLowerCase() === 'dusknoir' && text === "once during your turn (before your attack), you may have your opponent reveal their hand. put a basic pokemon you find there onto your opponent's bench, and put 3 damage counters on that pokemon."
      const mandibuzzHandBench = source?.name.toLowerCase() === 'mandibuzz' && text === "once during your turn, you may use this ability. your opponent reveals their hand, and you put a basic pokemon with 70 hp or less that you find there onto your opponent's bench."
      const gloomHandBench = source?.name.toLowerCase() === 'gloom' && text === "once during your turn (before your attack), if your opponent's bench isn't full, you may flip a coin. if heads, your opponent reveals their hand. put a basic pokemon you find there onto their bench."
      const spiritombCurseBreath = text === "once during your turn, when you put spiritomb from your hand onto your bench, you may put 1 damage counter on all pokemon that already have any damage counters on them (both yours and your opponent's). you can't use more than 1 curse breath poke-power each turn."
      const unownBang = source?.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'unown' && text === "once during your turn, when you put unown ! from your hand onto your bench, you may flip a coin. if heads, put 2 damage counters on 1 of your opponent's pokemon. if tails, put 2 damage counters on 1 of your pokemon."
      const hawluchaSuddenCyclone = text === "when you play this pokemon from your hand onto your bench, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon."
      const headbuttTantrum = text === "when you play this pokemon from your hand onto your bench during your turn, you may put 1 damage counter on 1 of your opponent's pokemon." || source?.name.toLowerCase() === 'crobat g' && text === "once during your turn, when you put crobat g from your hand onto your bench, you may put 1 damage counter on 1 of your opponent's pokemon."
      const tropicalHeal = text === 'once during your turn, when you put tropius from your hand onto your bench, you may remove all special conditions, imprison markers, and shock-wave markers from your pokemon.'
        const vaporeonStar = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'vaporeon' && text === "once during your turn, when you put vaporeon ☆ from your hand onto your bench, you may remove all special conditions and 3 damage counters from each active pokemon (both yours and your opponent's)."
      const unownActiveClean = source?.name.toLowerCase() === 'unown' && text === 'once during your turn, when you put unown from your hand onto your bench, remove all special conditions from your active pokemon.'
      const darkraiDarknessShade = source?.name.toLowerCase() === 'darkrai' && text === 'once during your turn, when you put darkrai from your hand onto your bench, you may choose 1 of the defending pokemon. that pokemon is now asleep.'
        const spiritombSpookyWhirlpool = source?.name.toLowerCase() === 'spiritomb' && text === "once during your turn, when you put spiritomb from your hand onto your bench, you may use this power. your opponent shuffles his or her hand into his or her deck and draws 6 cards."
      const articunoFreezingScreech = source?.name.toLowerCase() === 'articuno' && text === 'once during your turn, when you put articuno from your hand onto your bench, you may flip a coin. if heads, choose 1 of the defending pokemon. that pokemon is now paralyzed.'
      const torkoalHotSnort = source?.name.toLowerCase() === 'torkoal' && text === "once during your turn, when you put torkoal from your hand onto your bench, you may flip a coin. if heads, the defending pokemon is now burned."
      const zapdosSheetLightning = source?.name.toLowerCase() === 'zapdos' && text === "once during your turn, when you put zapdos from your hand onto your bench, you may flip a coin. if heads, put 1 damage counter on each of your opponent's pokemon."
      const magneticReversal = source?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'metagross' && text === "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if metagross is affected by a special condition."
      const healMatch = text?.match(/^when you play this pokemon from your hand onto your bench during your turn, you may heal (\d+) damage from your active pokemon(?: and have it recover from a special condition)?\.$/)
      const espeonStarConfusion = isEspeonStarBenchPower(source, text)
      const effect = darkraiVstarItems ? 'darkraiVstarItems' : snorlaxLeftovers ? 'snorlaxLeftovers' : gloomHandBench ? 'gloomHandBench' : mandibuzzHandBench ? 'mandibuzzHandBench' : darkInvitation ? 'darkInvitation' : captivatingWink ? 'captivatingWink' : dragonitePullUp ? 'dragonitePullUp' : zapdosSheetLightning ? 'coinSpreadDamage' : torkoalHotSnort ? 'coinBurn' : articunoFreezingScreech ? 'coinParalyze' : darkraiDarknessShade ? 'asleep' : spiritombSpookyWhirlpool ? 'handShuffleDraw' : magneticReversal ? 'magneticReversal' : unownBang ? 'coinDamage' : spiritombCurseBreath ? 'curseBreath' : text === "once during your turn, when you put mesprit from your hand onto your bench, you may use this power. your opponent can't use any poke-powers on his or her pokemon during your opponent's next turn."
        ? 'powerLock' : espeonStarConfusion || text === 'when you play this pokemon from your hand onto your bench during your turn, you may leave both active pokemon confused and poisoned.'
        ? 'status'
        : rayquazaStormyWinds ? 'rayquazaStormyWinds' : tropicalHeal || unownActiveClean || vaporeonStar ? 'statusRecovery' : healMatch ? 'heal' : hawluchaSpread ? 'spreadDamage' : hawluchaSuddenCyclone ? 'opponentSwitch' : headbuttTantrum ? 'damage' : text === "when you play this pokemon from your hand onto your bench during your turn, you may discard the top card of your opponent's deck." ? 'deckDiscard' : isTcgBattleBenchEntrySwitchAbility(text) ? 'switch' : null
      if (!source || effect !== 'magneticReversal' && effect !== 'darkInvitation' && effect !== 'mandibuzzHandBench' && effect !== 'gloomHandBench' && effect !== 'snorlaxLeftovers' && effect !== 'darkraiVstarItems' && source.playedToBenchTurn !== state.turnNumber || !ability || !effect) return { success: false, error: 'That Ability is unavailable.' }
      if (effect === 'asleep' && !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId)) return { success: false, error: 'Darkness Shade can only be used when Darkrai is played from hand onto the Bench.' }
      if (effect === 'magneticReversal' && (!magneticReversal || source.statusConditions?.length)) return { success: false, error: 'Magnetic Reversal is unavailable while Metagross has a Special Condition.' }
      if (effect === 'spreadDamage' && !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId)) return { success: false, error: 'Hawlucha can only use this Ability when played from hand onto the Bench.' }
      if (effect === 'coinDamage' && (!unownBang || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId)) return { success: false, error: 'Unown [!] can only use this Power when played from hand onto the Bench.' }
      if (effect === 'curseBreath' && (state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId || [...state.player.front, ...state.player.back].some((card) => card.abilityUses?.['shared:curse breath'] === state.turnNumber))) return { success: false, error: 'Curse Breath can only be used once per turn when Spiritomb is played from hand onto the Bench.' }
      if (effect === 'opponentSwitch' && (source.name.toLowerCase() !== 'hawlucha' || !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId))) return { success: false, error: 'Sudden Cyclone can only be used when Hawlucha is played from hand onto the Bench.' }
      if (effect === 'switch' && source.name.toLowerCase() === 'tapu koko-gx' && (state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId || state.player.selectedEnergy?.toLowerCase() !== 'lightning' || state.player.energy < 1)) return { success: false, error: 'Aero Trail requires Tapu Koko-GX to be played from hand onto the Bench with Lightning Energy selected and available.' }
      if (!source || effect !== 'mandibuzzHandBench' && effect !== 'gloomHandBench' && source.playedToBenchTurn !== state.turnNumber || !ability || !effect) return { success: false, error: 'That Bench Ability is unavailable.' }
      const active = state.player.front.find((card) => card.currentHp > 0)
      if ((effect === 'heal' || effect === 'status') && !active || effect === 'status' && !state.opponent.front.some((card) => card.currentHp > 0)) return { success: false, error: 'The required Active Pokémon are unavailable.' }
      if (effect === 'deckDiscard' && state.opponent.deck.length === 0) return { success: false, error: 'The opponent has no card left to discard.' }
      const requestedTargets = Array.isArray(targetId) ? targetId : targetId ? [targetId] : []
      const leftoversTargets = effect === 'snorlaxLeftovers' ? requestedTargets.map((id) => state.player.discard.find((card) => card.instanceId === id && card.name.toLowerCase() === 'leftovers')) : []
      if (effect === 'snorlaxLeftovers' && (!snorlaxLeftovers || requestedTargets.length < 1 || requestedTargets.length > 2 || new Set(requestedTargets).size !== requestedTargets.length || leftoversTargets.some((card) => !card) || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber)) return { success: false, error: 'Choose up to two Leftovers cards from your discard pile.' }
      const darkraiItemTargets = effect === 'darkraiVstarItems' ? requestedTargets.map((id) => state.player.discard.find((card) => card.instanceId === id && card.subtypes.some((subtype) => subtype.toLowerCase() === 'item'))) : []
      if (effect === 'darkraiVstarItems' && (!darkraiVstarItems || ![...state.player.front, ...state.player.back].some((card) => card.instanceId === source.instanceId) || state.player.usedVstarPower || requestedTargets.length < 1 || requestedTargets.length > 2 || new Set(requestedTargets).size !== requestedTargets.length || darkraiItemTargets.some((card) => !card))) return { success: false, error: 'Choose up to two Item cards from your discard pile; you can use only one VSTAR Power per game.' }
      const rayquazaEnergy = effect === 'rayquazaStormyWinds' && requestedTargets.length === 1 ? state.player.discard.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.subtypes.some((subtype) => subtype.toLowerCase() === 'energy')) : undefined
      if (effect === 'rayquazaStormyWinds' && (!rayquazaStormyWinds || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId || requestedTargets.length !== 1 || !rayquazaEnergy || state.player.deck.length === 0 || state.player.energy >= TCG_BATTLE_FORMATS[state.format].energyCap)) return { success: false, error: 'Stormy Winds needs a Basic Energy in your discard pile and room in your Energy pool.' }
      const winkCards = effect === 'captivatingWink' ? requestedTargets.length ? requestedTargets.map((id) => state.opponent.hand.find((card) => card.instanceId === id)) : state.opponent.hand.filter((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')).slice(0, getOpenTcgBattleBenchSlots(state.opponent)) : []
      const invitationCard = effect === 'darkInvitation' ? requestedTargets.length === 1 ? state.opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : undefined : undefined
      const mandibuzzCard = effect === 'mandibuzzHandBench' ? requestedTargets.length === 1 ? state.opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.hp <= 70) : undefined : undefined
      const gloomCard = effect === 'gloomHandBench' ? requestedTargets.length === 1 ? state.opponent.hand.find((card) => card.instanceId === requestedTargets[0] && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : undefined : undefined
      const revealedHandNames = state.opponent.hand.map((card) => card.name).join(', ') || 'an empty hand'
      if (effect === 'captivatingWink' && (!captivatingWink || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId || winkCards.length < 1 || new Set(requestedTargets).size !== requestedTargets.length || winkCards.some((card) => !card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) || winkCards.length > getOpenTcgBattleBenchSlots(state.opponent))) return { success: false, error: 'There are no Basic Pokémon in the revealed hand that fit on the Bench.' }
      if (effect === 'darkInvitation' && (!darkInvitation || requestedTargets.length !== 1 || !invitationCard || getOpenTcgBattleBenchSlots(state.opponent) < 1)) return { success: false, error: 'Choose a Basic Pokémon from the opponent’s hand and make room on their Bench.' }
      if (effect === 'mandibuzzHandBench' && (!mandibuzzHandBench || ![...state.player.front, ...state.player.back].some((card) => card.instanceId === source.instanceId) || requestedTargets.length !== 1 || !mandibuzzCard || getOpenTcgBattleBenchSlots(state.opponent) < 1)) return { success: false, error: 'Choose a Basic Pokémon with 70 HP or less from the opponent’s hand and make room on their Bench.' }
      if (effect === 'gloomHandBench' && (!gloomHandBench || ![...state.player.front, ...state.player.back].some((card) => card.instanceId === source.instanceId) || requestedTargets.length > 1 || requestedTargets.length === 1 && !gloomCard || requestedTargets.length === 0 && state.opponent.hand.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) || getOpenTcgBattleBenchSlots(state.opponent) < 1)) return { success: false, error: 'Choose a Basic Pokémon from the opponent’s hand and make room on their Bench.' }
      if (effect === 'dragonitePullUp' && (!dragonitePullUp || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'player' || state.lastAction.frontId !== source.instanceId || requestedTargets.length < 1 || requestedTargets.length > 2 || new Set(requestedTargets).size !== requestedTargets.length || requestedTargets.some((id) => !state.player.discard.some((card) => card.instanceId === id && card.name.toLowerCase() !== 'dragonite-ex' && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))))) return { success: false, error: 'Choose up to two Basic Pokémon other than Dragonite-EX from your discard pile.' }
      const damageTarget = effect === 'damage' ? [...state.opponent.front, ...state.opponent.back].find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
      const coinDamageOpponentTarget = effect === 'coinDamage' ? [...state.opponent.front, ...state.opponent.back].find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
      const coinDamageOwnTarget = effect === 'coinDamage' ? [...state.player.front, ...state.player.back].find((card) => card.instanceId === requestedTargets[1] && card.currentHp > 0) : undefined
      const magneticActiveTarget = effect === 'magneticReversal' ? state.opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
      const magneticBenchTarget = effect === 'magneticReversal' ? state.opponent.back.find((card) => card.instanceId === requestedTargets[1] && card.currentHp > 0) : undefined
      const spreadTargets = effect === 'spreadDamage' ? requestedTargets.map((id) => state.opponent.back.find((card) => card.instanceId === id && card.currentHp > 0)) : []
      const opponentSwitchTarget = effect === 'opponentSwitch' ? state.opponent.back.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0) : undefined
      const sleepTarget = effect === 'asleep' ? state.opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('asleep')) : undefined
      const paralyzeTarget = effect === 'coinParalyze' ? state.opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('paralyzed')) : undefined
      const burnTarget = effect === 'coinBurn' ? state.opponent.front.find((card) => card.instanceId === requestedTargets[0] && card.currentHp > 0 && !card.statusConditions?.includes('burned')) : undefined
      if (effect === 'damage' && (!headbuttTantrum || !['galarian zigzagoon', 'crobat g'].includes(source.name.toLowerCase()) || !damageTarget)) return { success: false, error: 'Choose an opposing Pokémon for this Bench Ability.' }
      if (effect === 'coinDamage' && (!unownBang || requestedTargets.length !== 2 || !coinDamageOpponentTarget || !coinDamageOwnTarget)) return { success: false, error: 'Choose one Pokémon for heads and one for tails.' }
      if (effect === 'magneticReversal' && (!magneticReversal || requestedTargets.length !== 2 || !magneticActiveTarget || !magneticBenchTarget)) return { success: false, error: 'Choose one opposing Active Pokémon and one opposing Benched Pokémon for Magnetic Reversal.' }
      if (effect === 'spreadDamage' && (!hawluchaSpread || source.name.toLowerCase() !== 'hawlucha' || requestedTargets.length !== 2 || new Set(requestedTargets).size !== 2 || spreadTargets.some((target) => !target))) return { success: false, error: 'Choose two different Benched Pokémon for Hawlucha.' }
      const curseBreathTargets = effect === 'curseBreath' ? [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp) : []
      if (effect === 'curseBreath' && (!spiritombCurseBreath || source.name.toLowerCase() !== 'spiritomb' || curseBreathTargets.length === 0)) return { success: false, error: 'Curse Breath needs a damaged Pokémon in play.' }
      if (effect === 'opponentSwitch' && (!hawluchaSuddenCyclone || requestedTargets.length !== 1 || !opponentSwitchTarget || !state.opponent.front.some((card) => card.currentHp > 0))) return { success: false, error: 'Choose one of the opponent’s Benched Pokémon for Sudden Cyclone.' }
      if (effect === 'asleep' && (!darkraiDarknessShade || requestedTargets.length !== 1 || !sleepTarget)) return { success: false, error: 'Choose an opposing Active Pokémon that is not already Asleep.' }
      if (effect === 'coinParalyze' && (!articunoFreezingScreech || requestedTargets.length !== 1 || !paralyzeTarget || !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId))) return { success: false, error: 'Freezing Screech needs Articuno played from hand and one opposing Active Pokémon that is not already Paralyzed.' }
      if (effect === 'coinBurn' && (!torkoalHotSnort || requestedTargets.length !== 1 || !burnTarget || !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId))) return { success: false, error: 'Hot Snort needs Torkoal played from hand and an opposing Active Pokémon that is not already Burned.' }
      if (effect === 'statusRecovery' && unownActiveClean && !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId)) return { success: false, error: 'Unown can only remove the Active Pokémon’s Special Conditions when it is played from hand onto the Bench.' }
      if (effect === 'statusRecovery' && vaporeonStar && !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId)) return { success: false, error: 'Vaporeon Star can only use Refreshing Veil when played from hand onto the Bench.' }
      const coinSpreadTargets = effect === 'coinSpreadDamage' ? [...state.opponent.front, ...state.opponent.back].filter((card) => card.currentHp > 0) : []
      if (effect === 'coinSpreadDamage' && (!zapdosSheetLightning || !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId) || coinSpreadTargets.length === 0)) return { success: false, error: 'Sheet Lightning needs Zapdos played from hand and an opposing Pokémon in play.' }
      const damageHealed = effect === 'heal' && active && !isTcgBattleHealingPreventedForTarget(state, 'player', active) ? Math.min(Number(healMatch?.[1] || 0), active.hp - active.currentHp) : 0
      const recovered = effect === 'heal' && text?.includes('recover from a special condition') && active?.statusConditions?.length ? [...active.statusConditions] : []
      if (effect === 'heal' && damageHealed <= 0 && recovered.length === 0) return { success: false, error: 'That Ability has no damage or Special Condition to heal.' }
      const usageKey = effect === 'curseBreath' ? 'shared:curse breath' : `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'That ability has already been used this turn.' }
      if (effect === 'gloomHandBench') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        if (result === 'heads' && gloomCard) {
          state.opponent.hand = state.opponent.hand.filter((card) => card.instanceId !== gloomCard!.instanceId)
          const benched = createTcgBattleCardState(toTcgBattleCardSummary(gloomCard!), state.opponent.back.length)
          benched.playedToBenchTurn = state.turnNumber
          state.opponent.back.push(benched)
          state.log.unshift(`You used Gloom's ${ability.name}; heads revealed the opponent's hand (${revealedHandNames}) and put ${gloomCard!.name} onto their Bench.`)
          state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
        } else {
          state.log.unshift(`You used Gloom's ${ability.name}; ${result === 'heads' ? 'heads, but there was no Basic Pokémon in the opponent’s hand to put onto the Bench.' : 'the coin flip was tails.'}`)
          state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
        }
      } else if (effect === 'mandibuzzHandBench') {
        state.opponent.hand = state.opponent.hand.filter((card) => card.instanceId !== mandibuzzCard!.instanceId)
        const benched = createTcgBattleCardState(toTcgBattleCardSummary(mandibuzzCard!), state.opponent.back.length)
        benched.playedToBenchTurn = state.turnNumber
        state.opponent.back.push(benched)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`You used Mandibuzz's ${ability.name}; the opponent revealed ${revealedHandNames}, and ${mandibuzzCard!.name} was put onto their Bench.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
      } else if (effect === 'darkInvitation') {
        state.opponent.hand = state.opponent.hand.filter((card) => card.instanceId !== invitationCard!.instanceId)
        const benched = createTcgBattleCardState(toTcgBattleCardSummary(invitationCard!), state.opponent.back.length)
        benched.playedToBenchTurn = state.turnNumber
        benched.currentHp -= 30
        state.opponent.back.push(benched)
        clearDamageEvents(state)
        recordDamageEvent(state, { sourceId: source.instanceId, targetId: benched.instanceId, targetSide: 'opponent', damage: 30, reason: 'ability' })
        compactTcgBattleBoard(state.opponent)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`You used Dusknoir's ${ability.name}; ${invitationCard!.name} was revealed, put onto the opponent's Bench, and took 30 damage.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: benched.instanceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
        const winner = getTcgBattleWinner(state)
        if (winner) { state.phase = 'finished'; state.winner = winner; state.outcomeReason = 'knockout' }
      } else if (effect === 'captivatingWink') {
        const selected = winkCards as TcgBattleCardState[]
        const selectedIds = new Set(requestedTargets)
        state.opponent.hand = state.opponent.hand.filter((card) => !selectedIds.has(card.instanceId))
        state.opponent.back.push(...selected.map((card, index) => ({ ...createTcgBattleCardState(toTcgBattleCardSummary(card), state.opponent.back.length + index), playedToBenchTurn: state.turnNumber })))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Mawile-GX's ${ability.name} revealed ${revealedHandNames}, and ${selected.map((card) => card.name).join(', ')} were put onto the opponent's Bench.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'benchSearch' }
      } else if (effect === 'dragonitePullUp') {
        const recoveredBasics = requestedTargets.map((id) => state.player.discard.find((card) => card.instanceId === id)!)
        state.player.discard = state.player.discard.filter((card) => !requestedTargets.includes(card.instanceId))
        state.player.hand.push(...recoveredBasics)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`You used Dragonite-EX's ${ability.name} to return ${recoveredBasics.map((card) => card.name).join(' and ')} to your hand.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
      } else if (effect === 'curseBreath') {
        clearDamageEvents(state)
        for (const target of curseBreathTargets) {
          target.currentHp = Math.max(0, target.currentHp - 10)
          const targetSide = state.player.front.concat(state.player.back).some((card) => card.instanceId === target.instanceId) ? 'player' : 'opponent'
          recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide, damage: 10, reason: 'ability' })
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} put 1 damage counter on ${curseBreathTargets.length} damaged Pokémon.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'counterDamage' }
      } else if (effect === 'coinDamage') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const target = result === 'heads' ? coinDamageOpponentTarget! : coinDamageOwnTarget!
        const targetSide = result === 'heads' ? 'opponent' : 'player'
        clearDamageEvents(state)
        target.currentHp = Math.max(0, target.currentHp - 20)
        recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide, damage: 20, reason: 'ability' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} flipped ${result}; ${target.name} took 2 damage counters.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: target.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
        afterPlayerFreeEvolution(state)
        finishByStallIfNeeded(state)
      } else if (effect === 'magneticReversal') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'heads' && !swapTcgBattleCards(state, 'opponent', magneticActiveTarget!, magneticBenchTarget!.instanceId, true)) return { success: false, error: 'The opponent cannot switch Pokémon right now.' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Metagross's Magnetic Reversal flipped ${result}${result === 'heads' ? `, switching ${magneticBenchTarget!.name} with ${magneticActiveTarget!.name}` : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, ...(result === 'heads' ? { targetId: magneticBenchTarget!.instanceId } : {}), abilityName: ability.name, abilityEffect: 'switch' }
      } else if (effect === 'opponentSwitch') {
        const opposingActive = state.opponent.front.find((card) => card.currentHp > 0)
        if (!opposingActive || !swapTcgBattleCards(state, 'opponent', opposingActive, opponentSwitchTarget!.instanceId, true)) return { success: false, error: 'The opponent cannot switch Pokémon right now.' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} switched the opponent's Active Pokémon with ${opponentSwitchTarget!.name}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: opponentSwitchTarget!.instanceId, abilityName: ability.name, abilityEffect: 'switch' }
      } else if (effect === 'asleep') {
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, sleepTarget!.instanceId, [{ target: 'opponent', statuses: ['asleep'] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Darkrai's ${ability.name} made ${sleepTarget!.name} Asleep.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: sleepTarget!.instanceId, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'asleep' }
      } else if (effect === 'coinParalyze') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'player', sourceId, paralyzeTarget!.instanceId, [{ target: 'opponent', statuses: ['paralyzed'] }], true) : []
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Articuno's ${ability.name} flipped ${result}${events.length ? ` and made ${paralyzeTarget!.name} Paralyzed` : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: events.length ? paralyzeTarget!.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'paralyzed' }
      } else if (effect === 'coinBurn') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const events = result === 'heads' ? applyTcgBattleStatusConditions(state, 'player', sourceId, burnTarget!.instanceId, [{ target: 'opponent', statuses: ['burned'] }], true) : []
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Torkoal's ${ability.name} flipped ${result}${events.length ? ` and Burned ${burnTarget!.name}` : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: events.length ? burnTarget!.instanceId : undefined, abilityName: ability.name, abilityEffect: 'status', abilityStatus: 'burned' }
      } else if (effect === 'switch') {
        if (!active || !swapTcgBattleCards(state, 'player', active, sourceId)) return { success: false, error: 'That Pokémon cannot switch into the Active Spot.' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} switched it into the Active Spot.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'switch' }
      } else if (effect === 'handShuffleDraw') {
        if (!spiritombSpookyWhirlpool) return { success: false, error: 'Spooky Whirlpool is unavailable for this Pokémon.' }
        state.opponent.deck.push(...state.opponent.hand.splice(0))
        shuffleTcgBattleDeck(state.opponent)
        const drawn = drawTcgBattleCards(state.opponent.deck, Math.min(6, state.opponent.deck.length))
        state.opponent.hand.push(...drawn)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Spiritomb's ${ability.name} made the opponent shuffle their hand into their deck and draw ${drawn.length} cards.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'draw' }
      } else if (effect === 'powerLock') {
        for (const pokemon of [...state.opponent.front, ...state.opponent.back]) pokemon.temporaryEffects = { ...pokemon.temporaryEffects, pokemonPowerSuppression: { remainingTurns: 2 } }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`You used ${source.name}'s ${ability.name}; the opponent's Pokémon cannot use Poké-Powers during their next turn.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'abilitySuppression' }
      } else if (effect === 'status') {
        if (espeonStarConfusion && !(state.lastAction?.kind === 'bench' && state.lastAction.side === 'player' && state.lastAction.frontId === source.instanceId)) return { success: false, error: 'Espeon Star can only use this Power when played from hand onto the Bench.' }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        const events = applyTcgBattleBothActiveStatuses(state, 'player', espeonStarConfusion ? ['confused'] : undefined)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        state.log.unshift(`${source.name}'s ${ability.name} ${espeonStarConfusion ? 'Confused' : 'Confused and Poisoned'} both Active Pokémon.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'status' }
      } else if (effect === 'statusRecovery') {
        const recoveryTargets = vaporeonStar ? [...state.player.front, ...state.opponent.front] : unownActiveClean ? state.player.front : [...state.player.front, ...state.player.back]
        const recovered = recoveryTargets.filter((card) => card.statusConditions?.length)
        for (const card of recoveryTargets) {
          card.statusConditions = undefined
          if (vaporeonStar) {
            const cardOwner = state.player.front.some((pokemon) => pokemon.instanceId === card.instanceId) ? 'player' : 'opponent'
            if (!isTcgBattleHealingPreventedForTarget(state, cardOwner, card)) card.currentHp = Math.min(card.hp, card.currentHp + 30)
          }
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(vaporeonStar
          ? `${source.name}'s ${ability.name} removed all Special Conditions and healed up to 30 damage from both Active Pokémon.`
          : `${source.name}'s ${ability.name} removed all Special Conditions from ${recovered.length ? recovered.map((card) => card.name).join(', ') : 'your Pokémon'}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'status' }
      } else if (effect === 'heal') {
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        active!.currentHp += damageHealed
        if (text?.includes('recover from a special condition')) active!.statusConditions = undefined
        state.log.unshift(`${source.name}'s ${ability.name} healed ${active!.name} by ${damageHealed} damage${recovered.length ? ' and removed all of its Special Conditions' : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: active!.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      } else if (effect === 'damage') {
        clearDamageEvents(state)
        damageTarget!.currentHp = Math.max(0, damageTarget!.currentHp - 10)
        recordDamageEvent(state, { sourceId: source.instanceId, targetId: damageTarget!.instanceId, targetSide: 'opponent', damage: 10, reason: 'ability' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} put 1 damage counter on ${damageTarget!.name}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: damageTarget!.instanceId, abilityName: ability.name, abilityEffect: 'directDamage' }
        afterPlayerFreeEvolution(state)
        finishByStallIfNeeded(state)
      } else if (effect === 'spreadDamage') {
        clearDamageEvents(state)
        for (const target of spreadTargets as TcgBattleCardState[]) {
          target.currentHp = Math.max(0, target.currentHp - 10)
          recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'opponent', damage: 10, reason: 'ability' })
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} put 1 damage counter on each of ${spreadTargets.map((target) => target!.name).join(' and ')}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: requestedTargets[0], abilityName: ability.name, abilityEffect: 'directDamage' }
        afterPlayerFreeEvolution(state)
        finishByStallIfNeeded(state)
      } else if (effect === 'coinSpreadDamage') {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        if (result === 'heads') {
          clearDamageEvents(state)
          for (const target of coinSpreadTargets) {
            target.currentHp = Math.max(0, target.currentHp - 10)
            recordDamageEvent(state, { sourceId: source.instanceId, targetId: target.instanceId, targetSide: 'opponent', damage: 10, reason: 'ability' })
          }
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Zapdos's ${ability.name} flipped ${result}${result === 'heads' ? ` and put 1 damage counter on ${coinSpreadTargets.length} opposing Pokémon` : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'directDamage' }
        afterPlayerFreeEvolution(state)
        finishByStallIfNeeded(state)
      } else if (effect === 'darkraiVstarItems') {
        const recovered = darkraiItemTargets as TcgBattleCardState[]
        const selectedIds = new Set(requestedTargets)
        state.player.discard = state.player.discard.filter((card) => !selectedIds.has(card.instanceId))
        state.player.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), state.player.hand.length)))
        state.player.usedVstarPower = true
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Darkrai VSTAR's ${ability.name} returned ${recovered.map((card) => card.name).join(' and ')} to your hand.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
      } else if (effect === 'snorlaxLeftovers') {
        const recovered = leftoversTargets as TcgBattleCardState[]
        const selectedIds = new Set(requestedTargets)
        state.player.discard = state.player.discard.filter((card) => !selectedIds.has(card.instanceId))
        state.player.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), state.player.hand.length)))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Snorlax's ${ability.name} returned ${recovered.map((card) => card.name).join(' and ')} to your hand.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'search' }
      } else if (effect === 'rayquazaStormyWinds') {
        const energyType = rayquazaEnergy!.name.replace(/^basic\s+/i, '').replace(/\s+energy$/i, '').toLowerCase()
        const selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', metal: 'Metal', darkness: 'Darkness', fairy: 'Fairy' } as Record<string, string>)[energyType]
        if (!selectedEnergy) return { success: false, error: 'Stormy Winds can only attach a supported Basic Energy type.' }
        const discarded = state.player.deck.splice(0, 3).map((card) => createTcgBattleCardState(card, state.player.discard.length))
        state.player.discard = state.player.discard.filter((card) => card.instanceId !== rayquazaEnergy!.instanceId)
        state.player.discard.push(...discarded)
        state.player.energy += 1
        state.player.selectedEnergy = selectedEnergy as NonNullable<typeof state.player.selectedEnergy>
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Rayquaza-GX's ${ability.name} discarded ${discarded.length} card${discarded.length === 1 ? '' : 's'} from your deck and added 1 ${selectedEnergy} Energy to your pool.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
      } else {
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        const discarded = state.opponent.deck.shift()!
        state.opponent.discard.push(createTcgBattleCardState(discarded, state.opponent.discard.length))
        state.log.unshift(`${source.name}'s ${ability.name} discarded ${discarded.name} from the top of your opponent's deck.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'deckDiscard' }
      }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that Bench Ability.' }
  }
}

export async function executeTcgBattleUseBenchSwitchAbility(
  sourceId: string,
  abilityIndex: number,
  activeId: string,
  expectedRevision?: number,
  discardCardIds?: string[],
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const sourceCard = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
        if (sourceCard && isTcgBattleAbilitySuppressedByShadyTail(sourceCard, [state.player, state.opponent])) return 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.'
        const ability = sourceCard?.abilities?.[abilityIndex]
        const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const waterActiveSourceSwitch = text === 'once during your turn, you may switch your active {w} pokemon with 1 of your benched pokemon.'
        const ultraBeastActiveSwitch = text === 'once during your turn, you may switch your active ultra beast with 1 of your benched ultra beasts.'
        const tagTeamActiveSwitch = sourceCard?.name.toLowerCase() === 'drifblim' && text === 'once during your turn (before your attack), you may switch your active tag team pokemon with 1 of your benched pokemon.'
        const linooneMegaSwitch = sourceCard?.name.toLowerCase() === 'linoone' && text === 'once during your turn, if this pokemon is on your bench, and if you have any mega evolution pokemon ex in play, you may use this ability. switch this pokemon with your active pokemon.'
        const politoedLeapFrog = sourceCard?.name.toLowerCase() === 'politoed' && text === 'once during your turn (before your attack), you may choose a water pokemon on your bench and switch it with your active pokemon. this power can\'t be used if politoed is affected by a special condition.'
        const magneticWarp = text === 'once during your turn (before your attack), you may switch your active pokemon with 1 of your benched pokemon. if you do, your opponent switches his or her active pokemon with 1 of his or her benched pokemon.' || text === 'once during your turn, you may switch your active pokemon with 1 of your benched pokemon. if you do, your opponent switches their active pokemon with 1 of their benched pokemon.'
        const decidueyeTotalFreedom = normalizeTcgBattleAbilityCardName(sourceCard?.name || '') === 'decidueye ex' && text === 'once during your turn, you may use this ability. if this pokemon is on the bench, switch it with your active pokemon. or, if this pokemon is in the active spot, switch it with 1 of your benched pokemon.'
        const mawileStarRondo = normalizeTcgBattleAbilityCardName(sourceCard?.name || '') === 'mawile vstar' && text === "during your turn, if this pokemon is on your bench, you may switch it with your active pokemon. if you do, switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
        const activeSourceSwitch = Boolean(text && (/^once during your turn(?: \(before your attack\))?, (?:you may use this ability\. switch|you may switch) your active pokemon with 1 of your benched pokemon\.$/.test(text) || waterActiveSourceSwitch || ultraBeastActiveSwitch || tagTeamActiveSwitch)) || decidueyeTotalFreedom
        const gardevoirTeleportation = text === "once during your turn (before your attack), choose 1 of your active pokemon or 1 of your benched pokemon and switch gardevoir with that pokemon. this power can't be used if gardevoir is affected by a special condition."
        const lumineonGust = sourceCard?.name.toLowerCase() === 'lumineon' && text === "once during your turn (before your attack), if lumineon is your active pokemon, you may choose 1 of your opponent's benched pokemon that has maximum hp of 100 or more and switch it with 1 of the defending pokemon. this power can't be used if lumineon is affected by a special condition."
        const weavileDarkCut = sourceCard?.name.toLowerCase() === 'weavile' && text === "once during your turn, when this pokemon moves from your bench to the active spot, you may switch in 1 of your opponent's benched basic pokemon to the active spot."
        const opponentGust = lumineonGust || weavileDarkCut || Boolean(text && /^once during your turn, if this pokemon is in the active spot, you may switch in 1 of your opponent's benched pokemon(?: that (?:has damage on it|is basic))? to the active spot\.$/.test(text))
        const dragonWind = sourceCard?.name.toLowerCase() === 'salamence' && text === "if this pokemon is your active pokemon, once during your turn (before your attack), you may switch 1 of your opponent's benched pokemon with their active pokemon."
        const ironBundleSwitch = text === "once during your turn, if this pokemon is on your bench, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.) if you do, discard this pokemon and all attached cards."
        const arbolivaDriveOff = sourceCard?.name.toLowerCase() === 'arboliva' && text === "once during your turn, you may use this ability. switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)"
        const swellowBasicForcedSwitch = sourceCard?.name.toLowerCase() === 'swellow' && text === "once during your turn, you may switch out your opponent's active basic pokemon to the bench. (your opponent chooses the new active pokemon.)"
        const driveOff = text === "as long as light arcanine is your active pokemon, once during your turn (before your attack), if your opponent has any benched pokemon, he or she chooses 1 of them and switches it with the defending pokemon. this power can't be used while light arcanine is asleep, confused, or paralyzed."
        const swellowDriveOff = text === "once during your turn (before your attack), you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn, you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch their active pokemon with 1 of their benched pokemon."
        const opponentForcedSwitch = ironBundleSwitch || driveOff || swellowDriveOff || swellowBasicForcedSwitch || text === "once during your turn, you may use this ability. switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)" || text === "once during your turn, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)" || text === "once during your turn, if this pokemon is in the active spot, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)"
        const opponentVstarSwitch = text === "during your turn, you may switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
        const bigWing = text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "if this pokemon is your active pokemon, once during your turn (before your attack), you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn (before your attack), you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon. this power can't be used if infernape e4 is affected by a special condition."
        const intimidatingRoar = sourceCard?.name.toLowerCase() === 'infernape e4 lv.x' && bigWing
        const unownMGust = sourceCard?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'unownm' && text === "once during your turn (before your attack), if unown m is your active pokemon, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if unown m is affected by a special condition."
        const fragranceTrap = unownMGust || text === "once during your turn (before your attack), you may flip a coin. if heads, and if your opponent has any benched pokemon, choose 1 of them and switch it with his or her active pokemon. this power can't be used if erika's victreebel is asleep, confused, or paralyzed." || text === "once during your turn (before your attack), you may flip a coin. if heads, choose 1 of your opponent's benched pokemon and switch the defending pokemon with it. this power can't be used if victreebel is affected by a special condition."
        const nidoqueenMaternalCall = sourceCard?.name.toLowerCase() === 'nidoqueen' && text === "once during your turn, you may use this ability. flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot."
        const venusaurSleepPoison = sourceCard?.name.toLowerCase() === 'venusaur' && text === "once during your turn, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon, and the new active pokemon is now asleep and poisoned."
        const florgesConfusionSwitch = sourceCard?.name.toLowerCase() === 'florges' && text === "once during your turn, you may flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot, and the new active pokemon is now confused."
        const appletunAroma = text === "once during your turn, you may flip a coin. if heads, switch 1 of your opponent's benched basic pokemon with their active pokemon." || sourceCard?.name.toLowerCase() === 'rillaboom' && text === "once during your turn, you may flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot." || nidoqueenMaternalCall || venusaurSleepPoison || florgesConfusionSwitch
        const captivatingRhythm = sourceCard?.name.toLowerCase() === 'ludicolo' && ability?.name === 'Captivating Rhythm' && ["once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon.", "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with his or her active pokemon."].includes(text || '')
        const regiMove = sourceCard?.name.toLowerCase() === 'regice' && text === "once during your turn (before your attack), you may use this power. discard 2 cards from your hand and choose 1 of your opponent's active pokemon that isn't an evolved pokemon. then, your opponent switches that pokemon with 1 of his or her benched pokemon. this power can't be used if regice is affected by a special condition."
        const subjugatingChains = text === "once during your turn, you may switch 1 of your benched {d} pokemon, except any pecharunt ex, with your active pokemon. if you do, the new active pokemon is now poisoned. you can't use more than 1 subjugating chains ability each turn."
        const opponentSideKey = viewerSide === 'player' ? 'opponent' : 'player'
        const source = mawileStarRondo || decidueyeTotalFreedom || politoedLeapFrog || regiMove || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm || magneticWarp || gardevoirTeleportation || swellowDriveOff || arbolivaDriveOff || swellowBasicForcedSwitch ? [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0) : ironBundleSwitch ? side.back.find((card) => card.instanceId === sourceId && card.currentHp > 0) : activeSourceSwitch || opponentGust || dragonWind || opponentForcedSwitch ? side.front.find((card) => card.instanceId === sourceId && card.currentHp > 0) : side.back.find((card) => card.instanceId === sourceId && card.currentHp > 0)
        const other = mawileStarRondo ? state[opponentSideKey].back.find((card) => card.instanceId === activeId && card.currentHp > 0) : decidueyeTotalFreedom ? (side.front.some((card) => card.instanceId === sourceId) ? side.back : side.front).find((card) => card.instanceId === activeId && card.currentHp > 0) : politoedLeapFrog || activeSourceSwitch || magneticWarp ? side.back.find((card) => card.instanceId === activeId && card.currentHp > 0) : gardevoirTeleportation ? [...side.front, ...side.back].find((card) => card.instanceId === activeId && card.currentHp > 0) : regiMove ? state[opponentSideKey].front.find((card) => card.instanceId === activeId && card.currentHp > 0) : opponentGust || dragonWind || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm ? state[opponentSideKey].back.find((card) => card.instanceId === activeId && card.currentHp > 0) : opponentForcedSwitch ? state[opponentSideKey].back.find((card) => card.currentHp > 0) : side.front.find((card) => card.instanceId === activeId && card.currentHp > 0)
        const isSupported = isTcgBattleBenchToActiveAbility(text, sourceCard?.name || '') || linooneMegaSwitch || activeSourceSwitch || decidueyeTotalFreedom || mawileStarRondo || opponentGust || dragonWind || opponentForcedSwitch || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm || magneticWarp || subjugatingChains || gardevoirTeleportation || regiMove || politoedLeapFrog
        if (!source || !other || !ability || !isSupported) return 'That switching ability cannot be used here.'
        if (magneticWarp && (!side.front.some((card) => card.currentHp > 0) || !state[opponentSideKey].front.some((card) => card.currentHp > 0) || !state[opponentSideKey].back.some((card) => card.currentHp > 0))) return 'Magnetic Warp requires an Active Pokémon and a Benched Pokémon on each side.'
        if (appletunAroma && !['appletun', 'rillaboom', 'nidoqueen', 'venusaur', 'florges'].includes(source.name.toLowerCase())) return 'This coin switch Ability has an invalid source Pokémon.'
        if (appletunAroma && text?.includes('benched basic pokemon') && !other.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) return 'Choose an opposing Benched Basic Pokémon.'
        if (captivatingRhythm && (source.name.toLowerCase() !== 'ludicolo' || !source.abilities?.[abilityIndex] || source.abilities[abilityIndex].name !== 'Captivating Rhythm')) return 'Captivating Rhythm requires Ludicolo and an opposing Benched Pokémon.'
        const regiMoveDiscard = regiMove ? side.hand.filter((card) => discardCardIds?.includes(card.instanceId)) : []
        if (regiMove && (source.statusConditions?.length || !other || other.subtypes.some((subtype) => ['stage 1', 'stage 2', 'stage 3', 'level-up'].includes(subtype.toLowerCase())) || state[opponentSideKey].back.filter((card) => card.currentHp > 0).length === 0 || regiMoveDiscard.length !== 2 || new Set(discardCardIds).size !== 2)) return 'Regi Move needs two cards in hand, an eligible opposing Active Pokémon, and an opposing Benched Pokémon.'
        if (gardevoirTeleportation && (source.name.toLowerCase() !== 'gardevoir lv.x' || source.statusConditions?.length || side.front.some((card) => card.instanceId === source.instanceId) === side.front.some((card) => card.instanceId === other.instanceId))) return 'Teleportation requires Gardevoir LV.X and a Pokémon in the opposite row, while Gardevoir is free of Special Conditions.'
        if (waterActiveSourceSwitch && !source.types.some((type) => type.toLowerCase() === 'water')) return 'Only an Active Water Pokémon can use this Ability.'
        if (ultraBeastActiveSwitch && (!side.front.some((card) => card.instanceId === sourceId && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast')) || !side.back.some((card) => card.instanceId === activeId && card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast')))) return 'Ultra Beast Switch requires an Active Ultra Beast and a Benched Ultra Beast.'
        if (tagTeamActiveSwitch && (!side.front.some((card) => card.instanceId === source.instanceId && card.subtypes.some((subtype) => subtype.toLowerCase() === 'tag team')) || !side.back.some((card) => card.instanceId === other.instanceId && card.currentHp > 0))) return 'Drifblim can switch only an Active TAG TEAM Pokémon with a living Benched Pokémon.'
        if (politoedLeapFrog && (source.statusConditions?.length || !other.types.some((type) => type.toLowerCase() === 'water'))) return 'Leap Frog requires Politoed to be free of Special Conditions and a Benched Water Pokémon.'
        if (linooneMegaSwitch && (!state[viewerSide].back.some((card) => card.instanceId === source.instanceId) || !hasTcgBattleMegaEvolutionEx(state[viewerSide]))) return 'Linoone can use this Ability from the Bench only while you have a Mega Evolution Pokémon ex in play.'
        if ((opponentVstarSwitch || mawileStarRondo) && side.usedVstarPower) return 'A VSTAR Power has already been used this game.'
        if (mawileStarRondo && (side.front.some((card) => card.instanceId === source.instanceId) || !side.front.some((card) => card.currentHp > 0) || !state[opponentSideKey].front.some((card) => card.currentHp > 0) || !other || !state[opponentSideKey].back.some((card) => card.instanceId === other.instanceId))) return 'Star Rondo requires Mawile VSTAR on the Bench and a Benched Pokémon on your opponent’s side.'
        if (bigWing && !side.front.some((card) => card.instanceId === source.instanceId)) return 'Big Wing requires Braviary to be Active.'
        if (intimidatingRoar && source.statusConditions?.length) return 'Infernape E4 cannot use Intimidating Roar while affected by a Special Condition.'
        if (opponentGust && text?.includes('has damage on it') && other.currentHp >= other.hp) return 'Choose an opposing Benched Pokémon with damage on it.'
        if (lumineonGust && (source.statusConditions?.length || other.hp < 100)) return 'Lumineon must be free of Special Conditions and target a Benched Pokémon with at least 100 HP.'
        if (opponentGust && text?.includes('benched basic pokemon') && !other.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) return 'Choose an opposing Benched Basic Pokémon.'
        if (weavileDarkCut && (state.lastAction?.kind !== 'retreat' || state.lastAction.side !== viewerSide || state.lastAction.backId !== source.instanceId)) return 'Dark Cut is available only when Weavile moves from the Bench to the Active Spot.'
        if (swellowBasicForcedSwitch && !state[opponentSideKey].front.some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))) return 'Drive Off can only switch an opposing Active Basic Pokémon.'
        if (fragranceTrap && (unownMGust && (!side.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length) || text?.includes('victreebel is affected by a special condition') && source.statusConditions?.length || !unownMGust && !text?.includes('victreebel is affected by a special condition') && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return unownMGust ? 'Unown M must be Active and free of Special Conditions to use this Power.' : 'Victreebel cannot use this Power while affected by a Special Condition.'
        if (driveOff && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return 'Light Arcanine cannot use Drive Off while Asleep, Confused, or Paralyzed.'
        if (swellowDriveOff && text?.includes('if this pokemon is your active pokemon') && !side.front.some((card) => card.instanceId === source.instanceId)) return 'This Ability requires its Pokémon to be Active.'
        if (subjugatingChains && (!source.types.some((type) => type.toLowerCase() === 'darkness') || source.name.toLowerCase().includes('pecharunt ex'))) return 'That Pokémon cannot use this ability.'
        const sharedUse = subjugatingChains
        const usageKey = sharedUse ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
        const alreadyUsed = sharedUse
          ? [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
          : source.abilityUses?.[usageKey] === state.turnNumber
        if (alreadyUsed) return 'That ability has already been used this turn.'
        if (fragranceTrap || appletunAroma || captivatingRhythm) {
          clearDamageEvents(state)
          const result = flipTcgBattleCoinForSide(state, state.activeSide)
          recordCoinFlipEvent(state, { sourceId: source.instanceId, side: viewerSide, results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          if (result === 'tails') {
            state.log.unshift(`${source.name}'s ${ability.name} flipped tails; no Pokémon switched.`)
            state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'switch' }
            return undefined
          }
        }
        const switched = mawileStarRondo
          ? Boolean(state[opponentSideKey].back.some((card) => card.instanceId === other.instanceId) && side.back.some((card) => card.instanceId === source.instanceId) && side.front[0] && state[opponentSideKey].front[0] && swapTcgBattleCards(state, viewerSide, side.front.find((card) => card.currentHp > 0)!, source.instanceId) && swapTcgBattleCards(state, opponentSideKey, state[opponentSideKey].front.find((card) => card.currentHp > 0)!, other.instanceId, true))
          : magneticWarp
          ? Boolean(side.front.find((card) => card.currentHp > 0) && state[opponentSideKey].front.find((card) => card.currentHp > 0) && state[opponentSideKey].back.find((card) => card.currentHp > 0) && swapTcgBattleCards(state, viewerSide, side.front.find((card) => card.currentHp > 0)!, other.instanceId) && swapTcgBattleCards(state, opponentSideKey, state[opponentSideKey].front.find((card) => card.currentHp > 0)!, state[opponentSideKey].back.find((card) => card.currentHp > 0)!.instanceId, true))
          : politoedLeapFrog
          ? side.front[0] && swapTcgBattleCards(state, viewerSide, side.front[0], other.instanceId)
          : regiMove
          ? state[opponentSideKey].back.find((card) => card.currentHp > 0) && swapTcgBattleCards(state, opponentSideKey, other, state[opponentSideKey].back.find((card) => card.currentHp > 0)!.instanceId, true)
          : opponentGust || dragonWind || opponentForcedSwitch || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm
          ? state[opponentSideKey].front[0] && swapTcgBattleCards(state, opponentSideKey, state[opponentSideKey].front[0], other.instanceId, true)
          : swapTcgBattleCards(state, viewerSide, gardevoirTeleportation ? source : activeSourceSwitch ? source : other, gardevoirTeleportation ? other.instanceId : activeSourceSwitch ? other.instanceId : sourceId)
        if (!switched) return 'That Pokémon cannot switch right now.'
        if (regiMoveDiscard.length) {
          const discardedIds = new Set(regiMoveDiscard.map((card) => card.instanceId))
          side.hand = side.hand.filter((card) => !discardedIds.has(card.instanceId))
          side.discard.push(...regiMoveDiscard)
        }
        if (!(fragranceTrap || appletunAroma)) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        if (opponentVstarSwitch || mawileStarRondo) side.usedVstarPower = true
        if (subjugatingChains) {
          const events = applyTcgBattleStatusConditions(state, viewerSide, sourceId, sourceId, [{ target: 'self', statuses: ['poisoned'] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        }
        if (venusaurSleepPoison || florgesConfusionSwitch) {
          const statuses = venusaurSleepPoison ? ['asleep', 'poisoned'] as const : ['confused'] as const
          const events = applyTcgBattleStatusConditions(state, viewerSide, source.instanceId, other.instanceId, [{ target: 'opponent', statuses: [...statuses] }], true)
          state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
        }
        if (ironBundleSwitch) {
          const sourceIndex = side.back.findIndex((card) => card.instanceId === source.instanceId)
          if (sourceIndex >= 0) side.discard.push(...side.back.splice(sourceIndex, 1))
        }
        const poisonResult = source.statusConditions?.includes('poisoned') ? ', and it is Poisoned' : ', but Poison was prevented'
        state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to ${magneticWarp ? `switch ${other.name} into their Active Spot, then the opponent switched their Active Pokémon with a Benched Pokémon` : (fragranceTrap || appletunAroma || captivatingRhythm) ? `flip heads and switch ${other.name} into the opponent's Active Spot` : bigWing ? `have the opponent switch ${other.name} into the Active Spot` : opponentVstarSwitch ? `switch ${other.name} into the opponent's Active Spot` : opponentForcedSwitch ? `switch the opponent’s Active Pokémon to the Bench; ${other.name} became Active${ironBundleSwitch ? `, then discarded ${source.name}` : ''}` : opponentGust ? `bring ${other.name} into the opponent's Active Spot` : politoedLeapFrog ? `switch ${other.name} with the Active Pokémon` : `switch ${activeSourceSwitch ? `in ${other.name}` : 'it'} into the Active Spot${subjugatingChains ? poisonResult : ''}`}.`)
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: activeId, abilityName: ability.name, abilityEffect: 'switch' }
      })
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const sourceCard = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      if (sourceCard && isTcgBattleAbilitySuppressedByShadyTail(sourceCard, [state.player, state.opponent])) return { success: false, error: 'This Pokémon has no usable Abilities while an opposing Ability suppresses it.' }
      const ability = sourceCard?.abilities?.[abilityIndex]
      const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const waterActiveSourceSwitch = text === 'once during your turn, you may switch your active {w} pokemon with 1 of your benched pokemon.'
      const ultraBeastActiveSwitch = text === 'once during your turn, you may switch your active ultra beast with 1 of your benched ultra beasts.'
        const tagTeamActiveSwitch = sourceCard?.name.toLowerCase() === 'drifblim' && text === 'once during your turn (before your attack), you may switch your active tag team pokemon with 1 of your benched pokemon.'
        const linooneMegaSwitch = sourceCard?.name.toLowerCase() === 'linoone' && text === 'once during your turn, if this pokemon is on your bench, and if you have any mega evolution pokemon ex in play, you may use this ability. switch this pokemon with your active pokemon.'
      const politoedLeapFrog = sourceCard?.name.toLowerCase() === 'politoed' && text === 'once during your turn (before your attack), you may choose a water pokemon on your bench and switch it with your active pokemon. this power can\'t be used if politoed is affected by a special condition.'
      const magneticWarp = text === 'once during your turn (before your attack), you may switch your active pokemon with 1 of your benched pokemon. if you do, your opponent switches his or her active pokemon with 1 of his or her benched pokemon.' || text === 'once during your turn, you may switch your active pokemon with 1 of your benched pokemon. if you do, your opponent switches their active pokemon with 1 of their benched pokemon.'
      const decidueyeTotalFreedom = normalizeTcgBattleAbilityCardName(sourceCard?.name || '') === 'decidueye ex' && text === 'once during your turn, you may use this ability. if this pokemon is on the bench, switch it with your active pokemon. or, if this pokemon is in the active spot, switch it with 1 of your benched pokemon.'
      const mawileStarRondo = normalizeTcgBattleAbilityCardName(sourceCard?.name || '') === 'mawile vstar' && text === "during your turn, if this pokemon is on your bench, you may switch it with your active pokemon. if you do, switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
      const activeSourceSwitch = Boolean(text && (/^once during your turn(?: \(before your attack\))?, (?:you may use this ability\. switch|you may switch) your active pokemon with 1 of your benched pokemon\.$/.test(text) || waterActiveSourceSwitch || ultraBeastActiveSwitch || tagTeamActiveSwitch)) || decidueyeTotalFreedom
      const gardevoirTeleportation = text === "once during your turn (before your attack), choose 1 of your active pokemon or 1 of your benched pokemon and switch gardevoir with that pokemon. this power can't be used if gardevoir is affected by a special condition."
        const lumineonGust = sourceCard?.name.toLowerCase() === 'lumineon' && text === "once during your turn (before your attack), if lumineon is your active pokemon, you may choose 1 of your opponent's benched pokemon that has maximum hp of 100 or more and switch it with 1 of the defending pokemon. this power can't be used if lumineon is affected by a special condition."
        const weavileDarkCut = sourceCard?.name.toLowerCase() === 'weavile' && text === "once during your turn, when this pokemon moves from your bench to the active spot, you may switch in 1 of your opponent's benched basic pokemon to the active spot."
        const opponentGust = lumineonGust || weavileDarkCut || Boolean(text && /^once during your turn, if this pokemon is in the active spot, you may switch in 1 of your opponent's benched pokemon(?: that (?:has damage on it|is basic))? to the active spot\.$/.test(text))
      const ironBundleSwitch = text === "once during your turn, if this pokemon is on your bench, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.) if you do, discard this pokemon and all attached cards."
      const arbolivaDriveOff = sourceCard?.name.toLowerCase() === 'arboliva' && text === "once during your turn, you may use this ability. switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)"
      const swellowBasicForcedSwitch = sourceCard?.name.toLowerCase() === 'swellow' && text === "once during your turn, you may switch out your opponent's active basic pokemon to the bench. (your opponent chooses the new active pokemon.)"
      const driveOff = text === "as long as light arcanine is your active pokemon, once during your turn (before your attack), if your opponent has any benched pokemon, he or she chooses 1 of them and switches it with the defending pokemon. this power can't be used while light arcanine is asleep, confused, or paralyzed."
      const swellowDriveOff = text === "once during your turn (before your attack), you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn (before your attack), you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn, you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch their active pokemon with 1 of their benched pokemon."
      const opponentForcedSwitch = ironBundleSwitch || driveOff || swellowDriveOff || swellowBasicForcedSwitch || text === "once during your turn, you may use this ability. switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)" || text === "once during your turn, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)" || text === "once during your turn, if this pokemon is in the active spot, you may switch out your opponent's active pokemon to the bench. (your opponent chooses the new active pokemon.)"
      const opponentVstarSwitch = text === "during your turn, you may switch 1 of your opponent's benched pokemon with their active pokemon. (you can't use more than 1 vstar power in a game.)"
      const bigWing = text === "once during your turn (before your attack), if this pokemon is your active pokemon, you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon." || text === "if this pokemon is your active pokemon, once during your turn (before your attack), you may have your opponent switch their active pokemon with 1 of their benched pokemon." || text === "once during your turn (before your attack), you may have your opponent switch his or her active pokemon with 1 of his or her benched pokemon. this power can't be used if infernape e4 is affected by a special condition."
      const intimidatingRoar = sourceCard?.name.toLowerCase() === 'infernape e4 lv.x' && bigWing
      const unownMGust = sourceCard?.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === 'unownm' && text === "once during your turn (before your attack), if unown m is your active pokemon, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with 1 of the defending pokemon. this power can't be used if unown m is affected by a special condition."
      const fragranceTrap = unownMGust || text === "once during your turn (before your attack), you may flip a coin. if heads, and if your opponent has any benched pokemon, choose 1 of them and switch it with his or her active pokemon. this power can't be used if erika's victreebel is asleep, confused, or paralyzed." || text === "once during your turn (before your attack), you may flip a coin. if heads, choose 1 of your opponent's benched pokemon and switch the defending pokemon with it. this power can't be used if victreebel is affected by a special condition."
      const nidoqueenMaternalCall = sourceCard?.name.toLowerCase() === 'nidoqueen' && text === "once during your turn, you may use this ability. flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot."
      const venusaurSleepPoison = sourceCard?.name.toLowerCase() === 'venusaur' && text === "once during your turn, you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon, and the new active pokemon is now asleep and poisoned."
      const florgesConfusionSwitch = sourceCard?.name.toLowerCase() === 'florges' && text === "once during your turn, you may flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot, and the new active pokemon is now confused."
      const appletunAroma = text === "once during your turn, you may flip a coin. if heads, switch 1 of your opponent's benched basic pokemon with their active pokemon." || sourceCard?.name.toLowerCase() === 'rillaboom' && text === "once during your turn, you may flip a coin. if heads, switch in 1 of your opponent's benched pokemon to the active spot." || nidoqueenMaternalCall || venusaurSleepPoison || florgesConfusionSwitch
      const captivatingRhythm = sourceCard?.name.toLowerCase() === 'ludicolo' && ability?.name === 'Captivating Rhythm' && ["once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with their active pokemon.", "once during your turn (before your attack), you may flip a coin. if heads, switch 1 of your opponent's benched pokemon with his or her active pokemon."].includes(text || '')
      const regiMove = sourceCard?.name.toLowerCase() === 'regice' && text === "once during your turn (before your attack), you may use this power. discard 2 cards from your hand and choose 1 of your opponent's active pokemon that isn't an evolved pokemon. then, your opponent switches that pokemon with 1 of his or her benched pokemon. this power can't be used if regice is affected by a special condition."
      const subjugatingChains = text === "once during your turn, you may switch 1 of your benched {d} pokemon, except any pecharunt ex, with your active pokemon. if you do, the new active pokemon is now poisoned. you can't use more than 1 subjugating chains ability each turn."
      const dragonWind = sourceCard?.name.toLowerCase() === 'salamence' && text === "if this pokemon is your active pokemon, once during your turn (before your attack), you may switch 1 of your opponent's benched pokemon with their active pokemon."
        const source = mawileStarRondo || decidueyeTotalFreedom || politoedLeapFrog || regiMove || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm || magneticWarp || gardevoirTeleportation || swellowDriveOff || arbolivaDriveOff || swellowBasicForcedSwitch ? [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId && card.currentHp > 0) : ironBundleSwitch ? state.player.back.find((card) => card.instanceId === sourceId && card.currentHp > 0) : activeSourceSwitch || opponentGust || dragonWind || opponentForcedSwitch ? state.player.front.find((card) => card.instanceId === sourceId && card.currentHp > 0) : state.player.back.find((card) => card.instanceId === sourceId && card.currentHp > 0)
      const other = mawileStarRondo ? state.opponent.back.find((card) => card.instanceId === activeId && card.currentHp > 0) : decidueyeTotalFreedom ? (state.player.front.some((card) => card.instanceId === sourceId) ? state.player.back : state.player.front).find((card) => card.instanceId === activeId && card.currentHp > 0) : politoedLeapFrog || activeSourceSwitch || magneticWarp ? state.player.back.find((card) => card.instanceId === activeId && card.currentHp > 0) : gardevoirTeleportation ? [...state.player.front, ...state.player.back].find((card) => card.instanceId === activeId && card.currentHp > 0) : regiMove ? state.opponent.front.find((card) => card.instanceId === activeId && card.currentHp > 0) : opponentGust || dragonWind || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm ? state.opponent.back.find((card) => card.instanceId === activeId && card.currentHp > 0) : opponentForcedSwitch ? state.opponent.back.find((card) => card.currentHp > 0) : state.player.front.find((card) => card.instanceId === activeId && card.currentHp > 0)
      const isSupported = isTcgBattleBenchToActiveAbility(text, sourceCard?.name || '') || linooneMegaSwitch || activeSourceSwitch || decidueyeTotalFreedom || mawileStarRondo || opponentGust || dragonWind || opponentForcedSwitch || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm || magneticWarp || subjugatingChains || gardevoirTeleportation || regiMove || politoedLeapFrog
      if (!source || !other || !ability || !isSupported) return { success: false, error: 'That switching ability cannot be used here.' }
      if (magneticWarp && (!state.player.front.some((card) => card.currentHp > 0) || !state.opponent.front.some((card) => card.currentHp > 0) || !state.opponent.back.some((card) => card.currentHp > 0))) return { success: false, error: 'Magnetic Warp requires an Active Pokémon and a Benched Pokémon on each side.' }
      if (appletunAroma && !['appletun', 'rillaboom', 'nidoqueen', 'venusaur', 'florges'].includes(source.name.toLowerCase())) return { success: false, error: 'This coin switch Ability has an invalid source Pokémon.' }
      if (appletunAroma && text?.includes('benched basic pokemon') && !other.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) return { success: false, error: 'Choose an opposing Benched Basic Pokémon.' }
      if (captivatingRhythm && (source.name.toLowerCase() !== 'ludicolo' || !source.abilities?.[abilityIndex] || source.abilities[abilityIndex].name !== 'Captivating Rhythm')) return { success: false, error: 'Captivating Rhythm requires Ludicolo and an opposing Benched Pokémon.' }
      const regiMoveDiscard = regiMove ? state.player.hand.filter((card) => discardCardIds?.includes(card.instanceId)) : []
      if (regiMove && (source.statusConditions?.length || !other || other.subtypes.some((subtype) => ['stage 1', 'stage 2', 'stage 3', 'level-up'].includes(subtype.toLowerCase())) || state.opponent.back.filter((card) => card.currentHp > 0).length === 0 || regiMoveDiscard.length !== 2 || new Set(discardCardIds).size !== 2)) return { success: false, error: 'Regi Move needs two cards in hand, an eligible opposing Active Pokémon, and an opposing Benched Pokémon.' }
      if (gardevoirTeleportation && (source.name.toLowerCase() !== 'gardevoir lv.x' || source.statusConditions?.length || state.player.front.some((card) => card.instanceId === source.instanceId) === state.player.front.some((card) => card.instanceId === other.instanceId))) return { success: false, error: 'Teleportation requires Gardevoir LV.X and a Pokémon in the opposite row, while Gardevoir is free of Special Conditions.' }
      if (waterActiveSourceSwitch && !source.types.some((type) => type.toLowerCase() === 'water')) return { success: false, error: 'Only an Active Water Pokémon can use this Ability.' }
      if (ultraBeastActiveSwitch && (!state.player.front.some((card) => card.instanceId === sourceId && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast')) || !state.player.back.some((card) => card.instanceId === activeId && card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast')))) return { success: false, error: 'Ultra Beast Switch requires an Active Ultra Beast and a Benched Ultra Beast.' }
      if (tagTeamActiveSwitch && (!state.player.front.some((card) => card.instanceId === source.instanceId && card.subtypes.some((subtype) => subtype.toLowerCase() === 'tag team')) || !state.player.back.some((card) => card.instanceId === other.instanceId && card.currentHp > 0))) return { success: false, error: 'Drifblim can switch only an Active TAG TEAM Pokémon with a living Benched Pokémon.' }
      if (politoedLeapFrog && (source.statusConditions?.length || !other.types.some((type) => type.toLowerCase() === 'water'))) return { success: false, error: 'Leap Frog requires Politoed to be free of Special Conditions and a Benched Water Pokémon.' }
      if (linooneMegaSwitch && (!state.player.back.some((card) => card.instanceId === source.instanceId) || !hasTcgBattleMegaEvolutionEx(state.player))) return { success: false, error: 'Linoone can use this Ability from the Bench only while you have a Mega Evolution Pokémon ex in play.' }
      if ((opponentVstarSwitch || mawileStarRondo) && state.player.usedVstarPower) return { success: false, error: 'A VSTAR Power has already been used this game.' }
      if (mawileStarRondo && (state.player.front.some((card) => card.instanceId === source.instanceId) || !state.player.front.some((card) => card.currentHp > 0) || !state.opponent.front.some((card) => card.currentHp > 0) || !other || !state.opponent.back.some((card) => card.instanceId === other.instanceId))) return { success: false, error: 'Star Rondo requires Mawile VSTAR on the Bench and a Benched Pokémon on your opponent’s side.' }
      if (bigWing && !state.player.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'Big Wing requires Braviary to be Active.' }
      if (swellowDriveOff && text?.includes('if this pokemon is your active pokemon') && !state.player.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'This Ability requires its Pokémon to be Active.' }
      if (dragonWind && !state.player.front.some((card) => card.instanceId === source.instanceId)) return { success: false, error: 'Dragon Wind requires Salamence to be Active.' }
      if (intimidatingRoar && source.statusConditions?.length) return { success: false, error: 'Infernape E4 cannot use Intimidating Roar while affected by a Special Condition.' }
      if (opponentGust && text?.includes('has damage on it') && other.currentHp >= other.hp) return { success: false, error: 'Choose an opposing Benched Pokémon with damage on it.' }
      if (lumineonGust && (source.statusConditions?.length || other.hp < 100)) return { success: false, error: 'Lumineon must be free of Special Conditions and target a Benched Pokémon with at least 100 HP.' }
      if (opponentGust && text?.includes('benched basic pokemon') && !other.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) return { success: false, error: 'Choose an opposing Benched Basic Pokémon.' }
      if (weavileDarkCut && (state.lastAction?.kind !== 'retreat' || state.lastAction.side !== 'player' || state.lastAction.backId !== source.instanceId)) return { success: false, error: 'Dark Cut is available only when Weavile moves from the Bench to the Active Spot.' }
      if (swellowBasicForcedSwitch && !state.opponent.front.some((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))) return { success: false, error: 'Drive Off can only switch an opposing Active Basic Pokémon.' }
      if (fragranceTrap && (unownMGust && (!state.player.front.some((card) => card.instanceId === source.instanceId) || source.statusConditions?.length) || text?.includes('victreebel is affected by a special condition') && source.statusConditions?.length || !unownMGust && !text?.includes('victreebel is affected by a special condition') && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)))) return { success: false, error: unownMGust ? 'Unown M must be Active and free of Special Conditions to use this Power.' : "Victreebel cannot use this Power while affected by a Special Condition." }
      if (driveOff && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status))) return { success: false, error: 'Light Arcanine cannot use Drive Off while Asleep, Confused, or Paralyzed.' }
      if (subjugatingChains && (!source.types.some((type) => type.toLowerCase() === 'darkness') || source.name.toLowerCase().includes('pecharunt ex'))) return { success: false, error: 'That Pokémon cannot use this ability.' }
      const sharedUse = subjugatingChains
      const usageKey = sharedUse ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      const alreadyUsed = sharedUse
        ? [...state.player.front, ...state.player.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
        : source.abilityUses?.[usageKey] === state.turnNumber
      if (alreadyUsed) return { success: false, error: 'That ability has already been used this turn.' }
      if (fragranceTrap || appletunAroma || captivatingRhythm) {
        clearDamageEvents(state)
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'player', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        if (result === 'tails') {
          state.log.unshift(`${source.name}'s ${ability.name} flipped tails; no Pokémon switched.`)
          state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'switch' }
          await saveState(state)
          return { success: true, state }
        }
      }
      const switched = mawileStarRondo
        ? Boolean(state.opponent.back.some((card) => card.instanceId === other.instanceId) && state.player.back.some((card) => card.instanceId === source.instanceId) && state.player.front.some((card) => card.currentHp > 0) && state.opponent.front.some((card) => card.currentHp > 0) && swapTcgBattleCards(state, 'player', state.player.front.find((card) => card.currentHp > 0)!, source.instanceId) && swapTcgBattleCards(state, 'opponent', state.opponent.front.find((card) => card.currentHp > 0)!, other.instanceId, true))
        : magneticWarp
        ? Boolean(state.player.front.find((card) => card.currentHp > 0) && state.opponent.front.find((card) => card.currentHp > 0) && state.opponent.back.find((card) => card.currentHp > 0) && swapTcgBattleCards(state, 'player', state.player.front.find((card) => card.currentHp > 0)!, other.instanceId) && swapTcgBattleCards(state, 'opponent', state.opponent.front.find((card) => card.currentHp > 0)!, state.opponent.back.find((card) => card.currentHp > 0)!.instanceId, true))
        : politoedLeapFrog
        ? state.player.front[0] && swapTcgBattleCards(state, 'player', state.player.front[0], other.instanceId)
        : regiMove
        ? state.opponent.back.find((card) => card.currentHp > 0) && swapTcgBattleCards(state, 'opponent', other, state.opponent.back.find((card) => card.currentHp > 0)!.instanceId, true)
        : opponentGust || dragonWind || opponentForcedSwitch || opponentVstarSwitch || bigWing || fragranceTrap || appletunAroma || captivatingRhythm
        ? state.opponent.front[0] && swapTcgBattleCards(state, 'opponent', state.opponent.front[0], other.instanceId, true)
        : swapTcgBattleCards(state, 'player', gardevoirTeleportation ? source : activeSourceSwitch ? source : other, gardevoirTeleportation ? other.instanceId : activeSourceSwitch ? other.instanceId : sourceId)
      if (!switched) return { success: false, error: 'That Pokémon cannot switch right now.' }
      if (regiMoveDiscard.length) {
        const discardedIds = new Set(regiMoveDiscard.map((card) => card.instanceId))
        state.player.hand = state.player.hand.filter((card) => !discardedIds.has(card.instanceId))
        state.player.discard.push(...regiMoveDiscard)
      }
      if (!(fragranceTrap || appletunAroma || captivatingRhythm)) source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      if (opponentVstarSwitch || mawileStarRondo) state.player.usedVstarPower = true
      if (subjugatingChains) {
        const events = applyTcgBattleStatusConditions(state, 'player', sourceId, sourceId, [{ target: 'self', statuses: ['poisoned'] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      }
      if (venusaurSleepPoison || florgesConfusionSwitch) {
        const statuses = venusaurSleepPoison ? ['asleep', 'poisoned'] as const : ['confused'] as const
        const events = applyTcgBattleStatusConditions(state, 'player', source.instanceId, other.instanceId, [{ target: 'opponent', statuses: [...statuses] }], true)
        state.lastStatusEvents = events.map((event) => ({ ...event, id: randomUUID() }))
      }
      if (ironBundleSwitch) {
        const sourceIndex = state.player.back.findIndex((card) => card.instanceId === source.instanceId)
        if (sourceIndex >= 0) state.player.discard.push(...state.player.back.splice(sourceIndex, 1))
      }
      const poisonResult = source.statusConditions?.includes('poisoned') ? ', and it is Poisoned' : ', but Poison was prevented'
      state.log.unshift(`${source.name}'s ${ability.name} ${magneticWarp ? `switched ${other.name} into the player's Active Spot, then the opponent switched their Active Pokémon with a Benched Pokémon` : (fragranceTrap || appletunAroma || captivatingRhythm) ? `flipped heads and switched ${other.name} into the opponent's Active Spot` : bigWing ? `had the opponent switch ${other.name} into the Active Spot` : opponentVstarSwitch ? `switched ${other.name} into the opponent's Active Spot` : opponentForcedSwitch ? `switched the opponent’s Active Pokémon to the Bench; ${other.name} became Active${ironBundleSwitch ? `, then discarded ${source.name}` : ''}` : opponentGust ? `brought ${other.name} into the opponent's Active Spot` : politoedLeapFrog ? `switched ${other.name} with the Active Pokémon` : `switched ${activeSourceSwitch ? other.name : 'it'} into the Active Spot${subjugatingChains ? poisonResult : ''}`}.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: activeId, abilityName: ability.name, abilityEffect: 'switch' }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that switching ability.' }
  }
}
