import 'server-only'
import { TCG_BATTLE_PERFORMANCE_LOGS, logTcgBattlePerformance } from '@/utilities/tcg/battle-session.server'
import { randomInt, randomUUID } from 'node:crypto'
import {
  getTcgBattleEnergyChargeBonus,
  markTcgBattleEnergyChargeBonusUsed,
  applyTcgBattleEvolution,
  getTcgBattleEvolutionDamageEffect,
  getTcgBattleEvolutionShuffleEffect,
  getTcgBattleEvolutionDiscardEffect,
  getTcgBattleEvolutionDamageTargetCount,
  getTcgBattleEvolutionDrawCount,
  getTcgBattleEvolutionBenchSearchCount,
  hasTcgBattleEvolutionOpponentDiscardBenchSearch,
  getTcgBattleEvolutionNamedBenchSearchNames,
  hasTcgBattleEvolutionShedinjaSearch,
  hasTcgBattleEvolutionShedinjaHandDiscard,
  hasTcgBattleEvolutionShedinjaDiscardSearch,
  getTcgBattleEvolutionEnergyEffect,
  getTcgBattleEvolutionCoinHealingEffect,
  hasTcgBattleEvolutionSwitchEffect,
  hasTcgBattleEvolutionReturnPokemonEffect,
  hasTcgBattleEvolutionOnlySwitchEffect,
  getTcgBattleEvolutionSwitchMaxRemainingHp,
  hasTcgBattleEvolutionSelfSwitchEffect,
  chooseOpponentTcgBattleAction,
  chooseOpponentTcgBattleAttack,
  compactTcgBattleBoard,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  hasTcgBattleRecentRuleBoxKnockout,
  canTcgBattlePutPokemonOnBench,
  getTcgBattleAbilityHealingAmount,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  getTcgBattleWinner,
  TCG_BATTLE_FORMATS,
  type TcgBattleStatusCondition,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import {
  toTcgBattleCardSummary,
  syncTcgBattleDittoTransform,
  shuffleTcgBattleDeck,
  recordCoinFlipEvent,
  flipTcgBattleCoinForSide,
  normalizeTcgBattleAbilityCardName,
} from './card-events'
import {
  applyTcgBattleOpponentEnergyAttachmentDamage,
  applyTcgBattleDarkraiEnergyZoneDamage,
  applyTcgBattleEnergyAttachmentAbilities,
  applyTcgBattleRadiantCharjabugEnergyAttachmentDamage,
  applyTcgBattleEnergyZoneAsleepAbility,
} from './energy-abilities'
import {
  promoteOpponentIfNeeded,
  requirePlayerPromotionIfNeeded,
  finishByStallIfNeeded,
  advanceTurn,
  applyEndOfRoundStatusDamage,
  applyWishiwashiTidalWaveAtOpponentTurnEnd,
  applyTcgBattleDarkGengarDeepSleep,
  applyTcgBattleSnorlaxStirAndSnooze,
  applyEndOfTurnAbilityDraw,
  applyEndOfTurnAbilityDiscard,
  applyEndOfTurnAbilityHealing,
  applyEndOfRoundAbilityHealing,
} from './turn-effects'
import { applyAttack } from './attack'
import {
  getTcgBattleDirectAbilityDraw,
  hasTcgBattleRuleBox,
  getTcgBattleAbilityDeckSearchEffect,
  getTcgBattleTopDeckPickCount,
  getTcgBattleTopDeckSearchSubtype,
  applyTcgBattleZacianIntrepidSword,
  applyTcgBattleClaydolCosmicPower,
  applyTcgBattleToxtricitySinisterSurge,
} from './draw-abilities'
import {
  applyTcgBattleAzumarillFroth,
  applyTcgBattleDarkestImpulse,
  applyTcgBattleMeganiumHerbalScent,
  applyTcgBattleFeraligatrBerserk,
  applyTcgBattleEvolutionEnergyEffect,
  applyTcgBattleBlisseySoftboiled,
  applyTcgBattleAmoongussSporeTrigger,
  applyTcgBattleServineSerpentineStrangle,
} from './evolution'
import { hasTcgBattleMegaGrassEx, getTcgBattleAbilityHealEffect } from './ability-effects'
import {
  hasTcgBattleAttackTwiceAbility,
  hasTcgBattleRaichuLinkLightning,
  hasTcgBattleKnockoutGatedAttackTwiceAbility,
  applyTcgBattleEmperorAura,
  applyTcgBattleEvolutionaryGas,
  applyTcgBattleEvolutionStatusEffect,
  applyTcgBattleEvolutionAttackProtection,
  applyTcgBattleEvolutionDevolution,
  applyTcgBattleEvolutionShuffle,
  applyTcgBattleEvolutionDiscard,
  applyTcgBattleEvolutionDamageAbility,
  applyTcgBattleEvolutionDeckDiscardAbility,
  applyTcgBattleEvolutionBenchSearch,
  applyTcgBattleMiloticDiscardBench,
  applyTcgBattleEvolutionDrawAbility,
  applyTcgBattleEvolutionAttackBoost,
  isTcgBattleSlakingLazyBlowAbility,
  applyTcgBattleSlakingLazyBlow,
  isTcgBattleBlisseyKindEggAbility,
  applyTcgBattleBlisseyKindEgg,
  applyTcgBattleEvolutionFullHealAbility,
  applyTcgBattleMiloticHealingShower,
  applyTcgBattleEvolutionSwitchAbility,
  applyTcgBattleEvolutionReturnPokemon,
  applyTcgBattleEvolutionSelfSwitchAbility,
  applyTcgBattleLightMachampTagTeam,
} from './evolution-triggers'
import {
  tryOpponentPokemonSwapPower,
  tryOpponentMetagrossMagneticReversal,
  tryOpponentBenchSearchAbility,
  tryOpponentKabutoReviveFriends,
  tryOpponentOmanyteFossil,
  tryOpponentBeldumMagneticCall,
  tryOpponentIgglybuffGaze,
  tryOpponentIgglybuffDreamDance,
  tryOpponentElekidPlayfulPunch,
  tryOpponentDarkCrobatBlackBeam,
  tryOpponentDarkHoundoomFireBreath,
  tryOpponentBlazikenFireBreath,
  tryOpponentHisuianTyphlosionHex,
  tryOpponentDelphoxMysticalTorch,
  tryOpponentMareepFluffyPillow,
  tryOpponentVanilluxeBitterCold,
  tryOpponentVenusaurMiracleAroma,
  tryOpponentVileplumeChoiceStatus,
  tryOpponentXatuPsychicShift,
  tryOpponentBenchShuffleAbility,
  tryOpponentDiscardRecoveryAbility,
  tryOpponentLugiaVstarAbility,
  tryOpponentAlomomolaGentleFin,
  tryOpponentLeafeonVstarSwitch,
  tryOpponentMawileStarRondo,
  tryOpponentDynamotor,
} from './opponent-setup'
import {
  tryOpponentMetalLinks,
  tryOpponentRegidragoVstar,
  tryOpponentRotomVstar,
  tryOpponentHandDeckSwapAbility,
  tryOpponentDamagedBenchGustAbility,
  tryOpponentFragranceTrapAbility,
  tryOpponentAzumarillFrolic,
  tryOpponentHattereneAbility,
  tryOpponentFeraligatrDoubleSwitch,
  tryOpponentForcedSwitchAbility,
  tryOpponentSalamenceDragonWind,
  tryOpponentWaterActiveSwitchAbility,
  tryOpponentUltraBeastActiveSwitchAbility,
  tryOpponentLinooneMegaSwitchAbility,
  tryOpponentDrifblimTagTeamSwitch,
  tryOpponentRegiMove,
  tryOpponentHandTrimAbility,
  tryOpponentKogaKakunaEmerge,
  tryOpponentHandRevealAbility,
  tryOpponentEnergyDiscardRefillAbility,
  tryOpponentActiveEnergyDiscardAbility,
  tryOpponentDiscardEnergyAttachAbility,
  tryOpponentPawmotEnergyAttachAbility,
  tryOpponentEnergyZoneAttachAbility,
  tryOpponentCoinHealAbility,
  tryOpponentDiscardPokemonHealAbility,
  tryOpponentNamedSelfHealAbility,
  tryOpponentUnownHeal,
  tryOpponentUxieLvXTradeOff,
  tryOpponentActiveStatusRecoveryAbility,
  tryOpponentFightingEnergyAcceleration,
  tryOpponentPsychicDiscardEnergyAbility,
  tryOpponentIonoEnergyAbility,
  tryOpponentHydrappleEnergyAbility,
  tryOpponentHoundoomEnergyAbility,
  tryOpponentRillaboomEnergyAbility,
  tryOpponentRibombeeHoneyGather,
  tryOpponentGalarianBirdBenchEnergy,
  tryOpponentDelphoxFlareWitch,
  tryOpponentForretressEnergyAbility,
  tryOpponentFrosmothEnergyAbility,
  tryOpponentBaxcaliburEnergyAbility,
  tryOpponentEmboarEnergyAbility,
  tryOpponentGardevoirGxEnergyAbility,
  tryOpponentShadowRiderEnergyAbility,
  tryOpponentVolcanionExDamageBoost,
  tryOpponentLudicoloCheerfulVoice,
  tryOpponentPalkiaVstarEnergyAbility,
  tryOpponentElectrodeGxEnergyAbility,
  tryOpponentDiscardRevivalEnergyAbility,
  tryOpponentPorygonZDiscardEnergyAbility,
  tryOpponentFlareonEnergyAbility,
  tryOpponentDamageCounterMoveAbility,
  tryOpponentSwitchDamageCounterAbility,
  tryOpponentRequiredSubtypeDamageCounterAbility,
  tryOpponentShuffleDamageCounterAbility,
  playOpponentBasicToBench,
  tryOpponentHawluchaBenchEntry,
  tryOpponentSuicuneAquaRecovery,
  tryOpponentMawileCaptivatingWink,
  tryOpponentDarkInvitation,
  tryOpponentMandibuzzHandBench,
  tryOpponentGloomHandBench,
  tryOpponentCrobatGFlashBite,
  tryOpponentTentacoolCowardice,
  tryOpponentDedechange,
  tryOpponentVenomothShift,
  tryOpponentBenchEntrySwitchAbility,
  tryOpponentBenchHealAbility,
  tryOpponentMantineHealAbility,
  tryOpponentWigglytuffAssistance,
  tryOpponentBenchDeckDiscardAbility,
  tryOpponentNihilegoBenchAbility,
  tryOpponentEspeonStarConfusion,
  tryOpponentUnownVanish,
  tryOpponentUnownUndo,
  tryOpponentUnownIncrease,
  tryOpponentMespritPsychicBind,
  tryOpponentDarkraiDarknessShade,
  tryOpponentArticunoFreezingScreech,
  tryOpponentZapdosSheetLightning,
  tryOpponentSpiritombCurseBreath,
  tryOpponentGiratinaLetLoose,
  tryOpponentDrapionPoisonClaws,
  tryOpponentPoliwagFirstTurn,
  tryOpponentSableyeExcavation,
  tryOpponentKarrablastShellOn,
  opponentTurnSteps,
  MAX_OPPONENT_TURN_STEPS,
  tryOpponentZacianPsychicEnergy,
  tryOpponentLatiasPsychicAttach,
  tryOpponentMagnezoneMetalAcceleration,
  tryOpponentZamazentaShieldStar,
} from './opponent-abilities'

function finishOpponentTurn(state: TcgBattleState, preserveExtraAttack = false) {
  if (!preserveExtraAttack) {
    applyWishiwashiTidalWaveAtOpponentTurnEnd(state, 'player')
    applyEndOfTurnAbilityDraw(state, 'opponent')
    applyEndOfTurnAbilityDiscard(state, 'opponent')
    applyEndOfTurnAbilityHealing(state, 'opponent')
    applyEndOfRoundStatusDamage(state)
    applyEndOfRoundAbilityHealing(state)
    const globalTwoCoinSleepActive = applyTcgBattleDarkGengarDeepSleep(state, 'opponent')
    applyTcgBattleSnorlaxStirAndSnooze(state, 'opponent', globalTwoCoinSleepActive)
  }
  promoteOpponentIfNeeded(state)
  const winner = getTcgBattleWinner(state)
  if (winner) {
    state.extraAttackPending = undefined
    state.phase = 'finished'
    state.winner = winner
    return
  }
  requirePlayerPromotionIfNeeded(state)
  if (state.pendingPromotion) return
  if (preserveExtraAttack) {
    state.activeSide = 'opponent'
    runOpponentTurn(state)
    return
  }
  state.extraAttackPending = undefined
  advanceTurn(state, 'player')
  finishByStallIfNeeded(state)
}

function tryOpponentAbilityDeckSearch(state: TcgBattleState): boolean {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const abilityText = ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\{m\}/g, 'metal').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      if (source.name.toLowerCase() === 'eldegoss' && abilityText === 'once during your turn, you may search your deck for up to 2 basic energy cards, reveal them, and put them into your hand. then, shuffle your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const amount = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
        if (amount < 1 || source.abilityUses?.[usageKey] === state.turnNumber) continue
        side.energy += amount
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Eldegoss's ${ability.name} to add ${amount} Energy to the shared pool.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        return true
      }
      if (source.name.toLowerCase() === 'solgaleo' && abilityText === 'once during your turn, if this pokemon is on your bench, you may use this ability. search your deck for up to 2 basic metal energy cards and attach them to this pokemon. then, shuffle your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const amount = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
        if (amount < 1 || source.abilityUses?.[usageKey] === state.turnNumber || !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) continue
        side.energy += amount
        side.selectedEnergy = 'Metal'
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Solgaleo's ${ability.name} to add ${amount} Metal Energy to the shared pool.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        return true
      }
      if (source.name.toLowerCase() === 'aromatisse' && abilityText === 'once during your turn, you may use this ability. search your deck for up to 2 basic {p} energy cards, reveal them, and put them into your hand. then, shuffle your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const amount = Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
        if (amount < 1 || source.abilityUses?.[usageKey] === state.turnNumber) continue
        side.energy += amount
        side.selectedEnergy = 'Psychic'
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Aromatisse's ${ability.name} to add ${amount} Psychic Energy to the shared pool.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        return true
      }
      if (normalizeTcgBattleAbilityCardName(source.name) === 'zacian v' && abilityText === "once during your turn, you may look at the top 3 cards of your deck and attach any number of metal energy cards you find there to this pokemon. put the other cards into your hand. if you use this ability, your turn ends." && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber && side.deck.length > 0) {
        const error = applyTcgBattleZacianIntrepidSword(state, 'opponent', source.instanceId, abilityIndex)
        if (!error) return true
      }
      if (normalizeTcgBattleAbilityCardName(source.name) === 'aipom' && abilityText === "once during your turn, you may put the top card of your opponent's deck on the bottom of their deck without looking at it." && state.player.deck.length > 0 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        state.player.deck.push(state.player.deck.shift()!)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Aipom's ${ability.name} to put the top card of your deck on the bottom.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckBottom' }
        return true
      }
      if (normalizeTcgBattleAbilityCardName(source.name).replace(/[^a-z0-9]/g, '') === 'hisuianlilligantvstar' && abilityText === "during your turn, you may search your deck for up to 5 in any combination of grass pokemon and grass energy cards, reveal them, and put them into your hand. then, shuffle your deck. (you can't use more than 1 vstar power in a game)." && !side.usedVstarPower) {
        const selectedIndices = side.deck.map((card, index) => ({ card, index }))
          .filter(({ card }) => card.types.some((type) => type.toLowerCase() === 'grass') || card.name.toLowerCase().includes('grass energy'))
          .slice(0, 5)
          .map(({ index }) => index)
        if (!selectedIndices.length) continue
        const selectedCards = selectedIndices.sort((a, b) => b - a).map((index) => side.deck.splice(index, 1)[0]).reverse()
        side.hand.push(...selectedCards.map((card, index) => createTcgBattleCardState(card, side.hand.length + index)))
        shuffleTcgBattleDeck(side)
        side.usedVstarPower = true
        state.log.unshift(`Opponent used Hisuian Lilligant VSTAR's ${ability.name} to add ${selectedCards.length} Grass cards to its hand.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return true
      }
      if (normalizeTcgBattleAbilityCardName(source.name) === 'incineroar-gx' && abilityText === 'once during your turn (before your attack), you may put 3 damage counters on this pokemon. if you do, search your deck for up to 3 darkness energy cards and attach them to this pokemon. then, shuffle your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const energyIndices = side.deck.map((card, index) => ({ card, index })).filter(({ card }) => card.name.toLowerCase() === 'darkness energy')
          .slice(0, Math.min(3, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy))
          .map(({ index }) => index)
        if (source.currentHp <= 30 || !energyIndices.length || side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || source.abilityUses?.[usageKey] === state.turnNumber) continue
        source.currentHp -= 30
        for (const index of energyIndices.sort((a, b) => b - a)) side.deck.splice(index, 1)
        side.energy += energyIndices.length
        shuffleTcgBattleDeck(side)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Incineroar-GX's ${ability.name}, taking 30 damage and adding ${energyIndices.length} Darkness Energy to the shared pool.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        return true
      }
      const salamenceTopEnergy = normalizeTcgBattleAbilityCardName(source.name) === 'salamence' && abilityText === "once during your turn (before your attack), you may reveal the top card of your deck. if that card is a basic energy card, attach it to 1 of your pokemon. if that card isn't a basic energy card, discard it. this power can't be used if salamence is affected by a special condition."
      const magcargoTopEnergy = normalizeTcgBattleAbilityCardName(source.name) === 'magcargo-gx' && abilityText === "once during your turn (before your attack), you may discard the top card of your deck. if it's a basic energy card, attach it to 1 of your pokemon."
      if (salamenceTopEnergy || magcargoTopEnergy) {
        const usageKey = `${abilityIndex}:${ability.name}`
        const revealed = side.deck[0]
        const energyType = revealed?.name.toLowerCase().replace(/^basic\s+/, '').match(/^(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy|colorless) energy$/)?.[1]
        const basicEnergy = Boolean(energyType && (revealed?.name.toLowerCase().startsWith('basic ') || revealed?.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')))
        if (!revealed || salamenceTopEnergy && source.statusConditions?.length || source.abilityUses?.[usageKey] === state.turnNumber) continue
        side.deck.shift()
        if (energyType && basicEnergy) {
          side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + 1)
          side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[energyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless']
          state.log.unshift(`Opponent used ${source.name}'s ${ability.name} and added ${revealed.name} to the shared Energy pool.`)
        } else {
          side.discard.push(createTcgBattleCardState(revealed, side.discard.length))
          state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${revealed.name} from the top of its deck.`)
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: energyType && basicEnergy ? 'energyAttach' : 'deckDiscard' }
        return true
      }
      const laprasGoForASwim = source.name.toLowerCase() === 'lapras' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put them back in any order.'
      const solrockPremonition = source.name.toLowerCase() === 'solrock' && ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === "once during your turn (before your attack), if you have lunatone in play, you may look at the top 3 cards of your deck and put them back on top of your deck in any order. this power can't be used if solrock is affected by a special condition."
      if (solrockPremonition) {
        const usageKey = `${abilityIndex}:${ability.name}`
        const count = Math.min(3, side.deck.length)
        const indices = [2, 1, 0].slice(0, count)
        if (!count || source.statusConditions?.length || ![...side.front, ...side.back].some((card) => card.name.toLowerCase() === 'lunatone' && card.currentHp > 0) || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const topCards = side.deck.splice(0, count)
        side.deck.unshift(...indices.map((index) => topCards[index]))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Solrock's ${ability.name} to rearrange the top ${count} cards of its deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        return true
      }
      if (laprasGoForASwim) {
        const usageKey = `${abilityIndex}:${ability.name}`
        const topCards = side.deck.slice(0, 2)
        const basicIndex = topCards.findIndex((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
        if (source.abilityUses?.[usageKey] === state.turnNumber || basicIndex !== 1) continue
        const [first, second] = side.deck.splice(0, 2)
        side.deck.unshift(second, first)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to move ${second.name} to the top of its deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'deckOrder' }
        return true
      }
      const topDeckSearchSubtype = getTcgBattleTopDeckSearchSubtype(ability.text)
      const topDeckPickCount = getTcgBattleTopDeckPickCount(ability.text)
      const airMail = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'once during your turn (before your attack), you may look at the top 2 cards of your deck and put 1 of them into your hand. put the other card on the bottom of your deck.'
      if (airMail) {
        const usageKey = `${abilityIndex}:${ability.name}`
        const lookedAt = side.deck.slice(0, 2)
        if (!lookedAt.length || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const chosenIndex = lookedAt.reduce((best, card, index) => card.hp > lookedAt[best].hp ? index : best, 0)
        const [chosen, ...other] = side.deck.splice(0, lookedAt.length)
        const selected = chosenIndex === 0 ? chosen : other.shift()!
        side.hand.push(createTcgBattleCardState(selected, side.hand.length))
        side.deck.push(...(chosenIndex === 0 ? other : [chosen, ...other]))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(lookedAt.length > 1 ? `Opponent used ${source.name}'s ${ability.name} to add ${selected.name} to its hand and put the other card on the bottom of its deck.` : `Opponent used ${source.name}'s ${ability.name} to add ${selected.name} to its hand.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
        return true
      }
      const comfeyLostZonePick = ability.text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() === "once during your turn, if this pokemon is in the active spot, you may look at the top 2 cards of your deck and put 1 of them into your hand. put the other card in the lost zone."
      if (comfeyLostZonePick) {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (!side.front.some((card) => card.instanceId === source.instanceId) || !side.deck.length || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const lookedAt = side.deck.splice(0, Math.min(2, side.deck.length))
        const chosenIndex = lookedAt.reduce((best, card, index) => card.hp > lookedAt[best].hp ? index : best, 0)
        const chosen = lookedAt.splice(chosenIndex, 1)[0]
        side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
        side.lostZone = [...(side.lostZone || []), ...lookedAt]
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to add ${chosen.name} to its hand and put 1 card in the Lost Zone.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
        return true
      }
      if (topDeckSearchSubtype) {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (!side.front.some((card) => card.instanceId === source.instanceId) || !side.deck.length || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const lookedAt = side.deck.splice(0, Math.min(6, side.deck.length))
        const chosenIndex = lookedAt.findIndex((card) => topDeckSearchSubtype === 'pokemon' || card.subtypes.some((subtype) => subtype.toLowerCase() === topDeckSearchSubtype))
        const chosen = chosenIndex >= 0 ? lookedAt.splice(chosenIndex, 1)[0] : undefined
        if (chosen) side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
        side.deck.push(...lookedAt)
        shuffleTcgBattleDeck(side)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name}${chosen ? ` to find ${chosen.name}` : ' and found no matching card'} from the top six cards of the deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
        return true
      }
      const effect = getTcgBattleAbilityDeckSearchEffect(ability.text)
      if (!effect) continue
      const mapsEnergyToPool = Boolean(effect.energyCard)
      if (mapsEnergyToPool) effect.energyCard = false
      if (effect.benchOnly && !side.back.some((card) => card.instanceId === source.instanceId && card.currentHp > 0)) continue
      if (mapsEnergyToPool && effect.selfKnockoutIfEnergyAdded && side.energy === 0) side.selectedEnergy = 'Lightning'
      if (effect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId) || effect.requiresEmptyHand && side.hand.length > 0 || effect.putOnBench && getOpenTcgBattleBenchSlots(side) < 1) continue
      if (effect.requiredActiveAbilityName && !side.front.some((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]) && card.abilities?.some((entry) => entry.name.toLowerCase() === effect.requiredActiveAbilityName))) continue
      const usageKey = `shared:${effect.sharedKey}`
      if (!mapsEnergyToPool && side.deck.length === 0 || mapsEnergyToPool && (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || effect.selfDamageCost ? side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || source.currentHp <= (effect.selfDamageCost || 0) * 10 : !side.selectedEnergy || effect.requiredEnergyType && side.selectedEnergy.toLowerCase() !== effect.requiredEnergyType) || effect.handDiscardCount && side.hand.length < effect.handDiscardCount || effect.attachEnergyFromDeck && (side.energy >= TCG_BATTLE_FORMATS[state.format].energyCap || (effect.benchToActiveOnly ? !side.front.some((card) => card.instanceId === source.instanceId) || !state.lastEffectEvents?.some((event) => event.kind === 'switch' && event.side === 'opponent' && event.targetId === source.instanceId) && !(state.lastAction?.kind === 'retreat' && state.lastAction.side === 'opponent' && state.lastAction.backId === source.instanceId) : !side.back.some((card) => card.currentHp > 0))) || effect.firstTurnOnly && state.turnNumber !== 1 || effect.onlyIfGoesSecond && state.playerGoesSecond === true || effect.requiredNames && effect.requiredNames.some((name) => !side.deck.some((card) => card.name.toLowerCase() === name)) || effect.knockoutGate && !hasTcgBattleRecentRuleBoxKnockout(state, 'opponent') || effect.knockoutAnyGate && !(state.lastOpponentAttackKnockout?.opponent?.knockedOut && state.lastOpponentAttackKnockout.opponent.turnNumber === state.turnNumber) || effect.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(effect.requiredName!)) || effect.nameContains && !side.deck.some((card) => card.name.toLowerCase().includes(effect.nameContains!)) || effect.requiredSubtype && !side.deck.some((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === effect.requiredSubtype) && (!effect.excludedName || !card.name.toLowerCase().includes(effect.excludedName))) || effect.attackNameContains && !side.deck.some((card) => card.attacks.some((attack) => attack.name.toLowerCase().includes(effect.attackNameContains!))) || effect.specialConditionGate && source.statusConditions?.length || effect.blockedStatuses && source.statusConditions?.some((status) => effect.blockedStatuses!.includes(status)) || effect.sharedLimit !== false && [...side.front, ...side.back].some((pokemon) => pokemon.abilityUses?.[usageKey] === state.turnNumber) || effect.sharedLimit === false && source.abilityUses?.[usageKey] === state.turnNumber) continue
      if (effect.requiredOpponentEnergyLead && state.player.energy <= state.opponent.energy || effect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId)) continue
      if (effect.benchPlayOnly && (source.playedToBenchTurn !== state.turnNumber || state.lastAction?.kind !== 'bench' || state.lastAction.side !== 'opponent' || state.lastAction.frontId !== source.instanceId)) continue
      const indices = mapsEnergyToPool ? [] : effect.requiredNames
        ? effect.requiredNames.map((name) => side.deck.findIndex((card) => card.name.toLowerCase() === name))
        : effect.upToCount
        ? side.deck.map((card, index) => ({ card, index })).filter(({ card }) => (!effect.requiredType || card.types.some((type) => type.toLowerCase() === effect.requiredType)) && (!effect.requiredTypes || effect.requiredTypes.some((requiredType) => card.types.some((type) => type.toLowerCase() === requiredType))) && (!effect.requiredSubtype || card.subtypes.some((subtype) => subtype.toLowerCase() === effect.requiredSubtype)) && (!effect.excludedName || !card.name.toLowerCase().includes(effect.excludedName)) && (!effect.evolutionOnly || Boolean(card.evolvesFrom)) && (!effect.subtype || (effect.energyCard ? card.name.toLowerCase().includes(`${effect.requiredEnergyType || ''} energy`) && (!effect.requiredEnergyType || card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : card.subtypes.some((subtype) => subtype.toLowerCase() === effect.subtype)))).slice(0, effect.attachEnergyFromDeck ? Math.min(effect.count, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy) : effect.putOnBench ? Math.min(effect.count, getOpenTcgBattleBenchSlots(side)) : effect.count).map(({ index }) => index)
        : effect.maxHp
        ? side.deck.map((card, index) => ({ card, index })).filter(({ card }) => card.hp <= effect.maxHp! && card.types.some((type) => type.toLowerCase() === effect.subtype)).slice(0, effect.count).map(({ index }) => index)
        : [side.deck.findIndex((candidate) => (!effect.subtype || (effect.energyCard ? candidate.name.toLowerCase().includes(`${effect.requiredEnergyType || ''} energy`) && (!effect.basicEnergyOnly || candidate.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) : effect.subtype === 'pokemon' ? candidate.types.length > 0 : candidate.subtypes.some((subtype) => subtype.toLowerCase() === effect.subtype))) && (!effect.evolutionOnly || Boolean(candidate.evolvesFrom)) && (!effect.requiredType || candidate.types.some((type) => type.toLowerCase() === effect.requiredType)) && (!effect.requiredTypes || effect.requiredTypes.some((requiredType) => candidate.types.some((type) => type.toLowerCase() === requiredType))) && (!effect.nameContains || candidate.name.toLowerCase().includes(effect.nameContains)) && (!effect.attackNameContains || candidate.attacks.some((attack) => attack.name.toLowerCase().includes(effect.attackNameContains!))) && (!effect.noRuleBox || !hasTcgBattleRuleBox(candidate)))]
      if (!mapsEnergyToPool && (indices.length === 0 || indices.some((index) => index < 0))) continue
      const searchCoinResult = effect.coinFlip ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
      if (searchCoinResult) recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [searchCoinResult], heads: searchCoinResult === 'heads' ? 1 : 0, tails: searchCoinResult === 'tails' ? 1 : 0, purpose: 'effect' })
      const selected = mapsEnergyToPool || searchCoinResult === 'tails' ? [] : [...indices].sort((a, b) => b - a).map((index) => side.deck.splice(index, 1)[0]).reverse()
      if (effect.handDiscardCount) {
        const returned = side.hand.splice(0, effect.handDiscardCount)
        side.deck.push(...returned.map(toTcgBattleCardSummary))
      }
      const energyBeforeSearch = side.energy
      if (effect.putOnBench) side.back.push(...selected.map((card, index) => ({ ...createTcgBattleCardState(card, side.back.length + index), playedToBenchTurn: state.turnNumber })))
      else if (mapsEnergyToPool) { side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + effect.count); if (effect.requiredEnergyType) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[effect.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless'] }
      else if (effect.attachEnergyFromDeck) { side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + selected.length); if (effect.requiredEnergyType && selected.length) side.selectedEnergy = ({ grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', metal: 'Metal', fairy: 'Fairy', colorless: 'Colorless' } as const)[effect.requiredEnergyType as 'grass' | 'fire' | 'water' | 'lightning' | 'psychic' | 'fighting' | 'darkness' | 'metal' | 'fairy' | 'colorless'] }
      else if (effect.putOnTop) {
        shuffleTcgBattleDeck(side)
        side.deck.unshift(...selected)
      } else side.hand.push(...selected.map((card) => createTcgBattleCardState(card, side.hand.length)))
      if (effect.selfDamageCost) source.currentHp -= effect.selfDamageCost * 10
      if (effect.selfKnockoutIfEnergyAdded && side.energy > energyBeforeSearch) source.currentHp = 0
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      if (searchCoinResult !== 'tails' && !effect.putOnTop) shuffleTcgBattleDeck(side)
      state.log.unshift(searchCoinResult ? `Opponent used ${source.name}'s ${ability.name}; the coin landed ${searchCoinResult}${searchCoinResult === 'heads' ? ` and it found ${selected[0]?.name || 'no Pokémon'}` : ', so it found nothing'}.` : effect.putOnBench ? `Opponent used ${source.name}'s ${ability.name} to put ${selected.length} Pokémon VMAX from its deck onto the Bench.` : mapsEnergyToPool ? `Opponent used ${source.name}'s ${ability.name} to add ${side.energy - energyBeforeSearch} ${effect.requiredEnergyType || side.selectedEnergy || ''} Energy to the shared pool.` : effect.attachEnergyFromDeck ? `Opponent used ${source.name}'s ${ability.name} to attach ${selected.length} Energy to the shared pool for its Bench.` : effect.putOnTop ? `Opponent used ${source.name}'s ${ability.name} to put ${selected[0].name} on top of its deck.` : `Opponent used ${source.name}'s ${ability.name} to search ${selected.length} ${effect.subtype ? `${effect.subtype} ` : ''}Pokémon into hand.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
      if (effect.endsTurn) finishOpponentTurn(state)
      return true
    }
  }
  return false
}

function tryOpponentDirectDrawAbility(state: TcgBattleState): 'used' | false {
  const side = state.opponent
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) {
    const sourceIsActive = side.front.some((card) => card.instanceId === source.instanceId)
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const claydolCosmicPower = source.name.toLowerCase() === 'claydol' && text === "once during your turn (before your attack), you may choose up to 2 cards from your hand and put them on the bottom of your deck in any order. if you do, draw cards until you have 6 cards in your hand. this power can't be used if claydol is affected by a special condition."
      if (claydolCosmicPower && side.hand.length > 0 && !source.statusConditions?.length && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const chosenIds = side.hand.slice(0, Math.min(2, side.hand.length)).map((card) => card.instanceId)
        if (!applyTcgBattleClaydolCosmicPower(state, 'opponent', source.instanceId, abilityIndex, chosenIds)) return 'used'
      }
      const toxtricitySinisterSurge = normalizeTcgBattleAbilityCardName(source.name) === 'toxtricity' && text === 'once during your turn, you may use this ability. search your deck for a basic {d} energy card and attach it to 1 of your benched {d} pokemon. then, shuffle your deck. if you attached energy to a pokemon in this way, place 2 damage counters on that pokemon.'
      if (toxtricitySinisterSurge && side.energy < TCG_BATTLE_FORMATS[state.format].energyCap && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const target = side.back.filter((card) => card.currentHp > 0 && card.types.some((type) => type.toLowerCase() === 'darkness')).sort((a, b) => b.currentHp - a.currentHp)[0]
        if (target && !applyTcgBattleToxtricitySinisterSurge(state, 'opponent', source.instanceId, target.instanceId, abilityIndex)) return 'used'
      }
      if (isTcgBattleBlisseyKindEggAbility(source, abilityIndex) && source.evolutionStack?.some((card) => normalizeTcgBattleAbilityCardName(card.name) === 'happiny') && !source.statusConditions?.length && side.energy > 0 && side.hand.length > 0 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        applyTcgBattleBlisseyKindEgg(state, 'opponent', source, abilityIndex, ability.name, side.hand.slice(0, Math.min(side.energy, side.hand.length)).map((card) => card.instanceId))
        return 'used'
      }
      if (isTcgBattleSlakingLazyBlowAbility(source, abilityIndex) && sourceIsActive && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        applyTcgBattleSlakingLazyBlow(state, 'opponent', source, abilityIndex, ability.name)
        return 'used'
      }
      if (source.name.toLowerCase() === 'jirachi' && text === 'once during your turn, if this pokemon is in the active spot, you may look at the top 2 cards of your deck and put 1 of them into your hand. put the other card back on top of your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const lookedAt = side.deck.slice(0, 2)
        if (!sourceIsActive || !lookedAt.length || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const chosenIndex = lookedAt.reduce((best, card, index) => card.hp > lookedAt[best].hp ? index : best, 0)
        const [first, second] = side.deck.splice(0, Math.min(2, side.deck.length))
        const chosen = chosenIndex === 0 ? first : second
        const remaining = chosenIndex === 0 ? [second] : [first]
        side.hand.push(createTcgBattleCardState(chosen, side.hand.length))
        side.deck.unshift(...remaining.filter((card): card is NonNullable<typeof card> => Boolean(card)))
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to add ${chosen.name} to its hand and put the other card back on top of its deck.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'search' }
        return 'used'
      }
      if (source.name.toLowerCase() === 'leafeon v' && text === 'once during your turn, you may search your deck for a grass energy card and attach it to 1 of your pokemon. then, shuffle your deck. if you use this ability, your turn ends.' && side.selectedEnergy?.toLowerCase() === 'grass' && side.energy < TCG_BATTLE_FORMATS[state.format].energyCap && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const attachedEnergy = Math.min(1, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)
        side.energy += attachedEnergy
        applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', attachedEnergy)
        applyTcgBattleDarkraiEnergyZoneDamage(state, 'opponent', attachedEnergy)
        applyTcgBattleEnergyAttachmentAbilities(state, 'opponent', attachedEnergy)
        applyTcgBattleEnergyZoneAsleepAbility(state, 'opponent', attachedEnergy)
        shuffleTcgBattleDeck(side)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Leafeon V's ${ability.name} to add 1 Grass Energy to the shared Energy pool and end the turn.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        finishOpponentTurn(state)
        return 'used'
      }
      const talonflameSkyHunt = normalizeTcgBattleAbilityCardName(source.name) === 'talonflame' && text === "once during your turn, you may use this ability. flip a coin. if heads, discard a random card from your opponent's hand."
      if (talonflameSkyHunt && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const result = flipTcgBattleCoinForSide(state, state.activeSide)
        recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [result], heads: result === 'heads' ? 1 : 0, tails: result === 'tails' ? 1 : 0, purpose: 'effect' })
        const discarded = result === 'heads' && state.player.hand.length ? state.player.hand.splice(randomInt(0, state.player.hand.length), 1)[0] : undefined
        if (discarded) state.player.discard.push(discarded)
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used Talonflame's Sky Hunt and flipped ${result}${discarded ? `, discarding ${discarded.name} from your hand` : result === 'heads' ? ', but you had no cards to discard' : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return 'used'
      }
      const jellicentDeepSeaDraw = normalizeTcgBattleAbilityCardName(source.name) === 'jellicent' && text === 'once during your turn, you may use this ability. draw a card. if you do, you may put a card from your hand on the bottom of your deck.'
      if (jellicentDeepSeaDraw && side.deck.length > 0 && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const drawn = drawTcgBattleCards(side.deck, 1)
        if (!drawn.length) continue
        const drawnCounts = new Map<string, number>()
        for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
        side.deck = side.deck.filter((card) => {
          const remaining = drawnCounts.get(card.id) || 0
          if (!remaining) return true
          drawnCounts.set(card.id, remaining - 1)
          return false
        })
        side.hand.push(...drawn)
        const bottomCard = side.hand.splice(0, 1)[0]
        if (bottomCard) side.deck.push(toTcgBattleCardSummary(bottomCard))
        source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to draw a card${bottomCard ? ' and put a card from its hand on the bottom of its deck' : ''}.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return 'used'
      }
      const directDraw = getTcgBattleDirectAbilityDraw(ability.text)
      if (directDraw?.benchPlayOnly && source.playedToBenchTurn === state.turnNumber && side.hand.length < (directDraw.refillTarget || 0) && side.deck.length > 0) {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (source.abilityUses?.[usageKey] === state.turnNumber) continue
        const drawn = drawTcgBattleCards(side.deck, Math.min((directDraw.refillTarget || 0) - side.hand.length, side.deck.length))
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
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to draw ${drawn.length} cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return 'used'
      }
      if (text === "once during your turn (before your attack), you may discard a card from your hand in order to draw a card. this power can't be used if dark kadabra is asleep, confused, or paralyzed.") {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (!side.hand.length || !side.deck.length || source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const handIndex = side.hand.reduce((best, card, index, hand) => card.cost < hand[best].cost ? index : best, 0)
        const discarded = side.hand.splice(handIndex, 1)[0]
        side.discard.push(discarded)
        const drawn = drawTcgBattleCards(side.deck, 1)
        if (drawn.length) {
          const drawnCounts = new Map<string, number>()
          for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
          side.deck = side.deck.filter((card) => {
            const remaining = drawnCounts.get(card.id) || 0
            if (!remaining) return true
            drawnCounts.set(card.id, remaining - 1)
            return false
          })
          side.hand.push(...drawn)
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard ${discarded.name} and draw ${drawn.length} card.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'discardDraw' }
        return 'used'
      }
      if (text === 'once during your turn (before your attack), you may put 2 damage counters on this pokemon. if you do, search your deck for up to 2 fire energy cards and attach them to this pokemon. then, shuffle your deck.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const energyIndices = side.deck.map((card, index) => ({ card, index })).filter(({ card }) => card.name.toLowerCase() === 'fire energy').slice(0, Math.min(2, TCG_BATTLE_FORMATS[state.format].energyCap - side.energy)).map(({ index }) => index)
        if (source.currentHp <= 20 || energyIndices.length === 0 || source.abilityUses?.[usageKey] === state.turnNumber) continue
        source.currentHp -= 20
        for (const index of energyIndices.sort((a, b) => b - a)) side.deck.splice(index, 1)
        side.energy = Math.min(TCG_BATTLE_FORMATS[state.format].energyCap, side.energy + energyIndices.length)
        applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', energyIndices.length)
        shuffleTcgBattleDeck(side)
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name}, put 2 damage counters on it, and attached ${energyIndices.length} Fire Energy from the deck (+${energyIndices.length} shared Energy).`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'energyAttach' }
        return 'used'
      }
      if (text === 'once during your turn (before your attack), you may discard an ultra beast card from your hand. if you do, draw 3 cards.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        const discardedIndex = side.hand.findIndex((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'ultra beast'))
        if (discardedIndex < 0 || side.deck.length === 0 || source.abilityUses?.[usageKey] === state.turnNumber) continue
        const discarded = side.hand.splice(discardedIndex, 1)[0]
        side.discard.push(discarded)
        const drawn = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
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
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to discard an Ultra Beast and draw ${drawn.length} cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'discardDraw' }
        return 'used'
      }
      if (text === 'once during your turn, you may shuffle your hand and put it on the bottom of your deck. if you put any cards on the bottom of your deck in this way, draw a card.') {
        const usageKey = `${abilityIndex}:${ability.name}`
        if (side.hand.length === 0 || source.abilityUses?.[usageKey] === state.turnNumber) continue
        side.deck.push(...side.hand.map(toTcgBattleCardSummary))
        side.hand = []
        const drawn = drawTcgBattleCards(side.deck, Math.min(1, side.deck.length))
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
        state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to shuffle their hand into the deck and draw ${drawn.length} card.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return 'used'
      }
      const marshadowLetLoose = normalizeTcgBattleAbilityCardName(source.name) === 'marshadow' && ability.text.replace(/[’]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim() === 'when you play this pokemon from your hand onto your bench during your turn, you may have each player shuffle their hand into their deck and draw 4 cards.'
      if (marshadowLetLoose && source.playedToBenchTurn === state.turnNumber && side.back.some((card) => card.instanceId === source.instanceId) && (side.deck.length > 0 || side.hand.length > 0) && (state.player.deck.length > 0 || state.player.hand.length > 0) && source.abilityUses?.[`${abilityIndex}:${ability.name}`] !== state.turnNumber) {
        const usageKey = `${abilityIndex}:${ability.name}`
        for (const owner of [side, state.player]) {
          owner.deck.push(...owner.hand.map(toTcgBattleCardSummary))
          owner.hand = []
          shuffleTcgBattleDeck(owner)
        }
        for (const owner of [side, state.player]) {
          const drawn = drawTcgBattleCards(owner.deck, Math.min(4, owner.deck.length))
          const drawnCounts = new Map<string, number>()
          for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
          owner.deck = owner.deck.filter((card) => {
            const remaining = drawnCounts.get(card.id) || 0
            if (!remaining) return true
            drawnCounts.set(card.id, remaining - 1)
            return false
          })
          owner.hand.push(...drawn)
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Opponent used Marshadow's Let Loose to shuffle both hands into their decks and draw up to 4 cards.`)
        state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
        return 'used'
      }
      const effect = getTcgBattleDirectAbilityDraw(ability.text)
      const darkAsset = ability.text.toLowerCase().includes("can't use more than 1 dark asset ability each turn")
      const energyTypes: Record<string, string> = { g: 'grass', r: 'fire', w: 'water', l: 'lightning', p: 'psychic', m: 'metal', d: 'darkness', y: 'fairy', c: 'colorless', f: 'fighting' }
      if (effect?.energyType && (side.energy < 1 || effect.energyType !== 'any' && side.selectedEnergy?.toLowerCase() !== energyTypes[effect.energyType])) continue
      if (effect?.requiredName && ![...side.front, ...side.back].some((card) => card.currentHp > 0 && card.name.toLowerCase().includes(effect.requiredName!))) continue
      if (effect?.requiredHandSize !== undefined && side.hand.length !== effect.requiredHandSize) continue
      if (effect?.maximumHandSize !== undefined && side.hand.length > effect.maximumHandSize) continue
      if (effect?.requiredBenchNames?.some((requiredName) => !side.back.some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === requiredName))) continue
      if (darkAsset && source.playedToBenchTurn !== state.turnNumber) continue
      const effectiveRefillTarget = effect?.refillBySubtype ? [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.subtypes.some((subtype) => subtype.toLowerCase() === effect.refillBySubtype)).length : effect?.activeRefillTarget && sourceIsActive ? effect.activeRefillTarget : effect?.refillTarget
      if (effectiveRefillTarget !== undefined && side.hand.length - (effect?.discardHandToBottom ? 1 : 0) >= effectiveRefillTarget) continue
      if (!effect || side.deck.length === 0 && !effect.discardHandToBottom || effect.discardHandToBottom && side.hand.length === 0 || effect.activeOnly && !sourceIsActive || effect.specialConditionGate && source.statusConditions?.length || effect.vstarPower && side.usedVstarPower) continue
      if (effect.knockoutGate && !(state.lastOpponentAttackKnockout?.opponent?.knockedOut && state.lastOpponentAttackKnockout.opponent.turnNumber === state.turnNumber)) continue
      const usageKey = effect.activeRefillTarget ? 'shared:exciting stage' : effect.shared ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      const alreadyUsed = effect.shared
        ? [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)
        : source.abilityUses?.[usageKey] === state.turnNumber
      if (alreadyUsed) continue
      if (effect.energyType) side.energy -= 1
      let bottomedCardName: string | undefined
      if (effect.discardHandToBottom) {
        const handIndex = side.hand.reduce((best, card, index, hand) => card.cost < hand[best].cost ? index : best, 0)
        const [bottomedCard] = side.hand.splice(handIndex, 1)
        bottomedCardName = bottomedCard.name
        side.deck.push(toTcgBattleCardSummary(bottomedCard))
      }
      const count = Math.min(effectiveRefillTarget !== undefined ? Math.max(0, effectiveRefillTarget - side.hand.length) : effect.count + (sourceIsActive ? effect.activeBonus : 0), side.deck.length)
      const drawn = drawTcgBattleCards(side.deck, count)
      const drawnCounts = new Map<string, number>()
      for (const card of drawn) drawnCounts.set(card.id, (drawnCounts.get(card.id) || 0) + 1)
      side.deck = side.deck.filter((card) => {
        const remaining = drawnCounts.get(card.id) || 0
        if (remaining === 0) return true
        drawnCounts.set(card.id, remaining - 1)
        return false
      })
      side.hand.push(...drawn)
      if (effect.asleepAfterDraw && drawn.length > 0) {
        source.statusConditions = [...new Set<TcgBattleStatusCondition>([...(source.statusConditions || []), 'asleep'])]
        state.log.unshift(`${source.name} became Asleep after using its Ability.`)
      }
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      if (effect.vstarPower) side.usedVstarPower = true
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name}${bottomedCardName ? `, put ${bottomedCardName} on the bottom of its deck,` : ''}${effect.energyType ? `, discarded 1 shared ${effect.energyType === 'any' ? '' : `${energyTypes[effect.energyType]} `}Energy,` : ''} to draw ${drawn.length} card${drawn.length === 1 ? '' : 's'}.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'draw' }
      return 'used'
    }
  }
  return false
}

function tryOpponentUnownVHeal(state: TcgBattleState): boolean {
  const side = state.opponent
  if (isTcgBattleHealingPrevented(state)) return false
  const damaged = [...side.front, ...side.back].filter((card) => card.currentHp > 0 && card.currentHp < card.hp && !isTcgBattleHealingPreventedForTarget(state, 'opponent', card))
  if (!damaged.length) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !card.statusConditions?.length && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const text = ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      if (normalizeTcgBattleAbilityCardName(source.name).replace(/[^a-z0-9]/g, '') !== 'unownv' || text !== "once during your turn (before your attack), you may remove 2 damage counters from each of your pokemon. if you do, your turn ends. this power can't be used if unown v is affected by a special condition." || source.abilityUses?.[`${abilityIndex}:${ability.name}`] === state.turnNumber) continue
      let healed = 0
      for (const target of damaged) {
        const amount = Math.min(20, target.hp - target.currentHp)
        target.currentHp += amount
        healed += amount
      }
      source.abilityUses = { ...source.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
      state.log.unshift(`Opponent used ${source.name}'s ${ability.name} to heal ${healed} damage across its Pokémon; its turn ended.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      finishOpponentTurn(state)
      return true
    }
  }
  return false
}

function tryOpponentDirectHealAbility(state: TcgBattleState): boolean {
  const side = state.opponent
  if (isTcgBattleHealingPrevented(state)) return false
  for (const source of [...side.front, ...side.back].filter((card) => card.currentHp > 0 && !isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, side]))) {
    for (const [abilityIndex, ability] of (source.abilities || []).entries()) {
      const effect = getTcgBattleAbilityHealEffect(ability.text, source.name)
      if (!effect || !(effect.each || effect.any) || effect.amount <= 0 || effect.discardPokemon || effect.discardEnergy || effect.discardEnergyFromHand || effect.specialConditionRecovery || effect.handSource) continue
      if (effect.requiredMegaGrassEx && !hasTcgBattleMegaGrassEx(side)) continue
      if (effect.activeOnly && !side.front.some((card) => card.instanceId === source.instanceId) || effect.opposingEnergyRequired && (state.player.energy < 1 || state.player.selectedEnergy?.toLowerCase() !== effect.energyType) || effect.specialConditionGate && source.statusConditions?.length || effect.basicStatusGate && source.statusConditions?.some((status) => ['asleep', 'confused', 'paralyzed'].includes(status)) || effect.energyRequired && (side.energy < 1 || effect.energyType && side.selectedEnergy?.toLowerCase() !== effect.energyType)) continue
      const fightingEnergyFromDiscard = effect.energyFromDiscard && side.selectedEnergy?.toLowerCase() === 'fighting' && side.energy < TCG_BATTLE_FORMATS[state.format].energyCap ? side.discard.find((card) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && card.name.toLowerCase().includes('fighting energy')) : undefined
      if (effect.energyFromDiscard && !fightingEnergyFromDiscard) continue
      const usageKey = effect.shared ? `shared:${ability.name}` : `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber || effect.shared && [...side.front, ...side.back].some((card) => card.abilityUses?.[usageKey] === state.turnNumber)) continue
      const candidates = (effect.selfOnly ? [source] : [...side.front, ...side.back]).filter((target) =>
        target.currentHp > 0 && (target.currentHp < target.hp || effect.energyFromDiscard) && (!effect.type || target.types.some((type) => normalizeTcgBattleAbilityCardName(type) === effect.type)) &&
        (!effect.excludedTargetName || !normalizeTcgBattleAbilityCardName(target.name).includes(normalizeTcgBattleAbilityCardName(effect.excludedTargetName))) &&
        (!effect.activeTargetOnly || side.front.some((card) => card.instanceId === target.instanceId)) &&
        (!effect.benchTargetOnly || side.back.some((card) => card.instanceId === target.instanceId)) &&
        (!effect.activeEvolutionOnly || side.front.some((card) => card.instanceId === target.instanceId) && Boolean(target.evolutionStack?.length)) &&
        !isTcgBattleHealingPreventedForTarget(state, 'opponent', target),
      )
      if (!candidates.length) continue
      const targets = effect.each ? candidates : [candidates.sort((a, b) => (b.hp - b.currentHp) - (a.hp - a.currentHp))[0]]
      const coinResult = effect.coin ? flipTcgBattleCoinForSide(state, state.activeSide) : undefined
      if (coinResult) recordCoinFlipEvent(state, { sourceId: source.instanceId, side: 'opponent', results: [coinResult], heads: coinResult === 'heads' ? 1 : 0, tails: coinResult === 'tails' ? 1 : 0, purpose: 'effect' })
      let totalHealed = 0
      if (fightingEnergyFromDiscard) {
        const energyIndex = side.discard.findIndex((card) => card.instanceId === fightingEnergyFromDiscard.instanceId)
        if (energyIndex >= 0) side.discard.splice(energyIndex, 1)
        side.energy += 1
      }
      for (const target of coinResult === 'tails' ? [] : targets) {
        const amount = effect.energyScaled ? side.energy * 10 : effect.amount
        const healed = Math.min(amount, getTcgBattleAbilityHealingAmount(target, amount), target.hp - target.currentHp)
        target.currentHp += healed
        totalHealed += healed
      }
      if (!totalHealed && !effect.coin && !effect.energyFromDiscard) continue
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(coinResult === 'tails'
        ? `Opponent used ${source.name}'s ${ability.name}; the coin landed tails, so it healed no damage.`
        : `Opponent used ${source.name}'s ${ability.name}${fightingEnergyFromDiscard ? ' to attach a Basic Fighting Energy from discard to the shared pool and' : ''} heal ${totalHealed} damage across ${targets.length} Pokémon.`)
      state.lastAction = { id: randomUUID(), side: 'opponent', kind: 'ability', frontId: source.instanceId, targetId: targets[0].instanceId, abilityName: ability.name, abilityEffect: 'heal' }
      if (effect.endsTurn) finishOpponentTurn(state)
      return true
    }
  }
  return false
}

export function runOpponentTurn(state: TcgBattleState) {
  if (state.phase !== 'battle' || state.activeSide !== 'opponent') return
  const steps = (opponentTurnSteps.get(state) || 0) + 1
  opponentTurnSteps.set(state, steps)
  if (steps > MAX_OPPONENT_TURN_STEPS) {
    opponentTurnSteps.delete(state)
    state.log.unshift('Opponent automatic actions reached the turn limit; the turn was ended safely.')
    finishOpponentTurn(state)
    return
  }
  if (tryOpponentUnownVHeal(state)) return
  if (tryOpponentUxieLvXTradeOff(state)) {
    runOpponentTurn(state)
    return
  }
  syncTcgBattleDittoTransform(state)
  if (tryOpponentAzumarillFrolic(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentGiratinaLetLoose(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentPoliwagFirstTurn(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDrapionPoisonClaws(state)) {
    runOpponentTurn(state)
    return
  }
  const pendingExtraAttack = state.extraAttackPending?.side === 'opponent' ? state.extraAttackPending : undefined
  if (pendingExtraAttack) {
    const extraAttack = chooseOpponentTcgBattleAttack(state, pendingExtraAttack.attackerId)
    if (!extraAttack) {
      state.extraAttackPending = undefined
      finishOpponentTurn(state)
      return
    }
    applyAttack(state, 'opponent', extraAttack.attacker, extraAttack.attackIndex, extraAttack.target, extraAttack.choice)
    state.extraAttackPending = undefined
    finishOpponentTurn(state)
    return
  }
  if (playOpponentBasicToBench(state)) {
    tryOpponentEspeonStarConfusion(state)
    tryOpponentHawluchaBenchEntry(state)
    tryOpponentSuicuneAquaRecovery(state)
    tryOpponentDarkInvitation(state)
    tryOpponentCrobatGFlashBite(state)
    tryOpponentDarkraiDarknessShade(state)
    tryOpponentArticunoFreezingScreech(state)
    tryOpponentZapdosSheetLightning(state)
    tryOpponentMespritPsychicBind(state)
    tryOpponentSpiritombCurseBreath(state)
    if (state.phase !== 'battle' || state.pendingPromotion) return
    tryOpponentUnownVanish(state)
    tryOpponentUnownIncrease(state)
    tryOpponentGalarianBirdBenchEnergy(state)
    runOpponentTurn(state)
    return
  }
  if (tryOpponentMagnezoneMetalAcceleration(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentLatiasPsychicAttach(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentUnownUndo(state) || tryOpponentKogaKakunaEmerge(state) || tryOpponentVenomothShift(state) || tryOpponentDiscardRecoveryAbility(state) || tryOpponentBenchShuffleAbility(state) || tryOpponentPokemonSwapPower(state) || tryOpponentMetagrossMagneticReversal(state) || tryOpponentBenchSearchAbility(state) || tryOpponentKabutoReviveFriends(state) || tryOpponentOmanyteFossil(state) || tryOpponentBeldumMagneticCall(state) || tryOpponentIgglybuffGaze(state) || tryOpponentIgglybuffDreamDance(state) || tryOpponentElekidPlayfulPunch(state) || tryOpponentDarkCrobatBlackBeam(state) || tryOpponentBlazikenFireBreath(state) || tryOpponentHisuianTyphlosionHex(state) || tryOpponentDelphoxMysticalTorch(state) || tryOpponentMareepFluffyPillow(state) || tryOpponentVanilluxeBitterCold(state) || tryOpponentDarkHoundoomFireBreath(state) || tryOpponentVenusaurMiracleAroma(state) || tryOpponentVileplumeChoiceStatus(state) || tryOpponentXatuPsychicShift(state) || tryOpponentAbilityDeckSearch(state) || tryOpponentLugiaVstarAbility(state) || tryOpponentAlomomolaGentleFin(state) || tryOpponentLeafeonVstarSwitch(state) || tryOpponentMawileStarRondo(state) || tryOpponentDynamotor(state) || tryOpponentMetalLinks(state) || tryOpponentRegidragoVstar(state) || tryOpponentRotomVstar(state) || tryOpponentZacianPsychicEnergy(state) || tryOpponentZamazentaShieldStar(state) || tryOpponentHandDeckSwapAbility(state) || tryOpponentDamagedBenchGustAbility(state) || tryOpponentFragranceTrapAbility(state) || tryOpponentSalamenceDragonWind(state) || tryOpponentFeraligatrDoubleSwitch(state) || tryOpponentHattereneAbility(state) || tryOpponentForcedSwitchAbility(state) || tryOpponentRegiMove(state) || tryOpponentWaterActiveSwitchAbility(state) || tryOpponentUltraBeastActiveSwitchAbility(state) || tryOpponentLinooneMegaSwitchAbility(state) || tryOpponentDrifblimTagTeamSwitch(state) || tryOpponentActiveStatusRecoveryAbility(state) || tryOpponentTentacoolCowardice(state) || tryOpponentKarrablastShellOn(state) || tryOpponentSableyeExcavation(state)) {
    if (state.lastAction?.abilityEffect === 'turnEnd') finishOpponentTurn(state)
    else runOpponentTurn(state)
    return
  }
  if (tryOpponentSwitchDamageCounterAbility(state)) {
    if (state.pendingPromotion) return
    runOpponentTurn(state)
    return
  }
  if (tryOpponentRequiredSubtypeDamageCounterAbility(state)) {
    if (state.pendingPromotion) return
    runOpponentTurn(state)
    return
  }
  const counterMoveResult = tryOpponentDamageCounterMoveAbility(state)
  if (counterMoveResult === 'pause') return
  if (counterMoveResult === 'used') {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDiscardEnergyAttachAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentActiveEnergyDiscardAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentPawmotEnergyAttachAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentEnergyZoneAttachAbility(state)) {
    if (state.lastAction?.abilityEffect === 'turnEnd') finishOpponentTurn(state)
    else runOpponentTurn(state)
    return
  }
  if (tryOpponentFightingEnergyAcceleration(state)) {
    runOpponentTurn(state)
    return
  }
  const shuffleCounterResult = tryOpponentShuffleDamageCounterAbility(state)
  if (shuffleCounterResult === 'pause') return
  if (shuffleCounterResult === 'used') {
    runOpponentTurn(state)
    return
  }
  tryOpponentPsychicDiscardEnergyAbility(state)
  while (tryOpponentIonoEnergyAbility(state)) {
    // This Ability has no once-per-turn limit; repeat while the shared pool can accept Energy.
  }
  while (tryOpponentHydrappleEnergyAbility(state)) {
    // Each Hydrapple ex can attach once and heal a damaged Pokémon while the pool has room.
  }
  if (tryOpponentHoundoomEnergyAbility(state)) {
    compactTcgBattleBoard(state.opponent)
    promoteOpponentIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
      return
    }
    requirePlayerPromotionIfNeeded(state)
    if (state.pendingPromotion) {
      state.resumeSideAfterPromotion = 'opponent'
      state.resumeTurnAfterPromotion = true
      state.activeSide = 'player'
      return
    }
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDelphoxFlareWitch(state)) {
    runOpponentTurn(state)
    return
  }
  while (tryOpponentRillaboomEnergyAbility(state)) {
    // Each Rillaboom can use this once per turn while the shared pool has capacity.
  }
  while (tryOpponentRibombeeHoneyGather(state)) {
    if (state.phase !== 'battle' || state.pendingPromotion) return
  }
  if (tryOpponentForretressEnergyAbility(state)) {
    compactTcgBattleBoard(state.opponent)
    promoteOpponentIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
      return
    }
    requirePlayerPromotionIfNeeded(state)
    if (state.pendingPromotion) {
      state.resumeSideAfterPromotion = 'opponent'
      state.resumeTurnAfterPromotion = true
      state.activeSide = 'player'
      return
    }
    runOpponentTurn(state)
    return
  }
  while (tryOpponentFrosmothEnergyAbility(state)) {
    // Frosmoth can accelerate repeatedly until the shared Energy pool reaches its cap.
  }
  while (tryOpponentBaxcaliburEnergyAbility(state)) {
    // Baxcalibur can accelerate repeatedly until the shared Energy pool reaches its cap.
  }
  while (tryOpponentEmboarEnergyAbility(state)) {
    // Emboar can accelerate repeatedly until the shared Energy pool reaches its cap.
  }
  while (tryOpponentGardevoirGxEnergyAbility(state)) {
    // Each Gardevoir-GX source can use this once-per-turn attachment independently.
  }
  tryOpponentShadowRiderEnergyAbility(state)
  while (tryOpponentVolcanionExDamageBoost(state)) {
    // Each Volcanion-EX can discard one Fire Energy to boost the team's current-turn damage.
  }
  tryOpponentPalkiaVstarEnergyAbility(state)
  tryOpponentElectrodeGxEnergyAbility(state)
  if (tryOpponentPorygonZDiscardEnergyAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDiscardRevivalEnergyAbility(state)) {
    compactTcgBattleBoard(state.opponent)
    promoteOpponentIfNeeded(state)
    const winner = getTcgBattleWinner(state)
    if (winner) {
      state.phase = 'finished'
      state.winner = winner
      state.outcomeReason = 'knockout'
      return
    }
    requirePlayerPromotionIfNeeded(state)
    if (state.pendingPromotion) {
      state.resumeSideAfterPromotion = 'opponent'
      state.resumeTurnAfterPromotion = true
      state.activeSide = 'player'
      return
    }
    if (state.lastAction?.abilityEffect === 'turnEnd') finishOpponentTurn(state)
    else runOpponentTurn(state)
    return
  }
  while (tryOpponentFlareonEnergyAbility(state)) {
    // Each Flareon source can use its once-per-turn self-damaging attachment once.
  }
  if (tryOpponentEnergyDiscardRefillAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentCoinHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDiscardPokemonHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentNamedSelfHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentUnownHeal(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentHandTrimAbility(state)) {
    runOpponentTurn(state)
    return
  }
  const drawResult = tryOpponentDirectDrawAbility(state)
  if (drawResult === 'used') {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentHandRevealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDedechange(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDarkInvitation(state) || tryOpponentMandibuzzHandBench(state) || tryOpponentGloomHandBench(state) || tryOpponentMawileCaptivatingWink(state) || tryOpponentBenchEntrySwitchAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentMantineHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentDirectHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentBenchHealAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentWigglytuffAssistance(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentBenchDeckDiscardAbility(state)) {
    runOpponentTurn(state)
    return
  }
  if (tryOpponentNihilegoBenchAbility(state)) {
    runOpponentTurn(state)
    return
  }
  const decision = chooseOpponentTcgBattleAction(state)

  if (decision.kind === 'charge' && state.opponent.energy >= TCG_BATTLE_FORMATS[state.format].energyCap && tryOpponentLudicoloCheerfulVoice(state)) {
    finishOpponentTurn(state)
    return
  }

  if (decision.kind === 'attack') {
    const { attacker, attackIndex, target, choice } = decision.option
    const canAttackTwice = hasTcgBattleAttackTwiceAbility(state, 'opponent', attacker)
    const targetWasActive = state.player.front.some((card) => card.instanceId === target.instanceId)
    applyAttack(state, 'opponent', attacker, attackIndex, target, choice)
    const grantsExtraAttack = attacker.currentHp > 0 && canAttackTwice && (!hasTcgBattleRaichuLinkLightning(attacker) || attacker.attacks[attackIndex]?.name === 'Voltage Shoot') && (!hasTcgBattleKnockoutGatedAttackTwiceAbility(attacker) || targetWasActive && target.currentHp <= 0)
    if (grantsExtraAttack) state.extraAttackPending = { side: 'opponent', attackerId: attacker.instanceId }
    finishOpponentTurn(state, grantsExtraAttack)
    return
  }

  if (decision.kind === 'evolve') {
    const evolved = applyTcgBattleEvolution(
      state.opponent,
      decision.option.targetId,
      decision.option.card.id,
      state.turnNumber,
      'opponent',
      state.player,
      state.playerGoesSecond,
      state,
    )
    if (evolved) {
      applyTcgBattleMiloticDiscardBench(state, 'opponent', evolved.target)
      applyTcgBattleAmoongussSporeTrigger(state, 'opponent', evolved.target)
      applyTcgBattleEmperorAura(state, 'opponent', evolved.target)
      applyTcgBattleEvolutionaryGas(state, 'opponent', evolved.target)
      applyTcgBattleDarkestImpulse(state, 'opponent', evolved.target)
      applyTcgBattleServineSerpentineStrangle(state, 'opponent', evolved.target)
      applyTcgBattleEvolutionStatusEffect(state, 'opponent', evolved.target)
      applyTcgBattleEvolutionAttackProtection(state, evolved.target)
      applyTcgBattleEvolutionDevolution(state, 'opponent', evolved.target)
      if (getTcgBattleEvolutionDiscardEffect(evolved.target)) applyTcgBattleEvolutionDiscard(state, 'opponent', evolved.target)
      const evolutionShuffleEffect = getTcgBattleEvolutionShuffleEffect(evolved.target)
      if (evolutionShuffleEffect) {
        const target = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
        if (target) applyTcgBattleEvolutionShuffle(state, 'opponent', evolved.target, target.instanceId)
      }
      applyTcgBattleEvolutionAttackBoost(state, 'opponent', evolved.target)
      if (applyTcgBattleMeganiumHerbalScent(state, 'opponent', evolved.target) || applyTcgBattleFeraligatrBerserk(state, 'opponent', evolved.target) || applyTcgBattleLightMachampTagTeam(state, 'opponent', evolved.target)) {
        // The on-play Ability resolved when the Evolution entered play.
      } else if (!isTcgBattleHealingPrevented(state) && applyTcgBattleEvolutionFullHealAbility(state, 'opponent', evolved.target)) {
        // The evolution Ability resolves automatically when the new Pokémon enters play.
      } else if (applyTcgBattleMiloticHealingShower(state, 'opponent', evolved.target)) {
        // Healing Shower resolves automatically for the NPC opponent.
      } else if (!isTcgBattleHealingPrevented(state) && (decision.option.effect === 'pichuHeal' || decision.option.effect === 'eeveeHeal' || decision.option.effect === 'babyHeal') && decision.option.abilityIndex !== undefined && decision.option.abilityName) {
        evolved.target.currentHp = evolved.target.hp
        evolved.target.abilityUses = { ...evolved.target.abilityUses, [`${decision.option.abilityIndex}:${decision.option.abilityName}`]: state.turnNumber }
      } else if (getTcgBattleEvolutionCoinHealingEffect(evolved.target)) {
        applyTcgBattleBlisseySoftboiled(state, 'opponent', evolved.target)
      } else if (getTcgBattleEvolutionEnergyEffect(evolved.target)) {
        applyTcgBattleEvolutionEnergyEffect(state, 'opponent', evolved.target)
      } else if (hasTcgBattleEvolutionSelfSwitchEffect(evolved.target)) {
        const activeTarget = [...state.opponent.front].filter((card) => card.currentHp > 0).sort((a, b) => a.currentHp - b.currentHp)[0]
        if (activeTarget) applyTcgBattleEvolutionSelfSwitchAbility(state, 'opponent', evolved.target, activeTarget.instanceId)
      } else if (hasTcgBattleEvolutionReturnPokemonEffect(evolved.target)) {
        const returnTarget = [...state.opponent.back, ...state.opponent.front].filter((card) => card.currentHp > 0 && !normalizeTcgBattleAbilityCardName(card.name).startsWith('corviknight') && (state.opponent.back.some((bench) => bench.instanceId === card.instanceId) || state.opponent.back.some((bench) => bench.currentHp > 0))).sort((a, b) => a.currentHp - b.currentHp)[0]
        if (returnTarget) applyTcgBattleEvolutionReturnPokemon(state, 'opponent', evolved.target, returnTarget.instanceId)
      } else if (hasTcgBattleEvolutionSwitchEffect(evolved.target) && (normalizeTcgBattleAbilityCardName(evolved.evolution.name) !== 'luxray gl lv.x' || normalizeTcgBattleAbilityCardName(evolved.previousName) === 'luxray gl' && state.opponent.front.some((card) => card.instanceId === evolved.target.instanceId))) {
        const maximumHp = getTcgBattleEvolutionSwitchMaxRemainingHp(evolved.target)
        const abilityTarget = state.player.back.find((card) => card.currentHp > 0 && (!hasTcgBattleEvolutionOnlySwitchEffect(evolved.target) || Boolean(card.evolvesFrom)) && (maximumHp === undefined || card.currentHp <= maximumHp))
        if (abilityTarget) applyTcgBattleEvolutionSwitchAbility(state, 'opponent', evolved.target, abilityTarget.instanceId)
      } else if (getTcgBattleEvolutionDrawCount(evolved.target) > 0) {
        applyTcgBattleEvolutionDrawAbility(state, 'opponent', evolved.target)
      } else if (applyTcgBattleEvolutionDeckDiscardAbility(state, 'opponent', evolved.target)) {
        // The optional discard trigger is resolved automatically for the PvE opponent.
      } else if (getTcgBattleEvolutionBenchSearchCount(evolved.target) > 0 && !isTcgBattleAbilitySuppressedByShadyTail(evolved.target, [state.player, state.opponent])) {
        const opponentDiscardSearch = hasTcgBattleEvolutionOpponentDiscardBenchSearch(evolved.target)
        const benchLimit = Math.min(getTcgBattleEvolutionBenchSearchCount(evolved.target), getOpenTcgBattleBenchSlots(opponentDiscardSearch ? state.player : state.opponent))
        const shedinjaSearch = hasTcgBattleEvolutionShedinjaSearch(evolved.target)
        const shedinjaHandDiscard = hasTcgBattleEvolutionShedinjaHandDiscard(evolved.target)
        const shedinjaDiscardSearch = hasTcgBattleEvolutionShedinjaDiscardSearch(evolved.target)
        const namedSearchNames = getTcgBattleEvolutionNamedBenchSearchNames(evolved.target)
        const benchIndices = opponentDiscardSearch
          ? state.player.discard.map((card) => ({ card, index: `opponent-discard:${card.instanceId}` })).filter(({ card }) => card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && canTcgBattlePutPokemonOnBench(state.player, card)).slice(0, benchLimit).map(({ index }) => index)
          : shedinjaHandDiscard
          ? [...state.opponent.hand.map((card) => ({ card, index: `hand:${card.instanceId}` })), ...state.opponent.discard.map((card) => ({ card, index: `discard:${card.instanceId}` }))].filter(({ card }) => normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'shedinja' && canTcgBattlePutPokemonOnBench(state.opponent, card)).slice(0, benchLimit).map(({ index }) => index)
          : shedinjaDiscardSearch
          ? state.opponent.discard.map((card) => ({ card, index: `discard:${card.instanceId}` })).filter(({ card }) => normalizeTcgBattleAbilityCardName(card.name).replace(/[^a-z0-9]/g, '') === 'shedinja' && canTcgBattlePutPokemonOnBench(state.opponent, card)).slice(0, benchLimit).map(({ index }) => index)
          : state.opponent.deck.map((card, index) => ({ card, index })).filter(({ card }) => (namedSearchNames.length ? namedSearchNames.includes(normalizeTcgBattleAbilityCardName(card.name)) : shedinjaSearch ? normalizeTcgBattleAbilityCardName(card.name) === 'shedinja' : card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')) && canTcgBattlePutPokemonOnBench(state.opponent, card)).slice(0, benchLimit).map(({ index }) => String(index))
        if (benchIndices.length > 0) applyTcgBattleEvolutionBenchSearch(state, 'opponent', evolved.target, benchIndices)
      } else {
        const damageEffect = getTcgBattleEvolutionDamageEffect(evolved.target)
        const targetCount = getTcgBattleEvolutionDamageTargetCount(evolved.target)
        const bladeStormEligible = normalizeTcgBattleAbilityCardName(evolved.evolution.name) === 'gallade e4 lv.x' && normalizeTcgBattleAbilityCardName(evolved.previousName) === 'gallade e4' && state.opponent.front.some((card) => card.instanceId === evolved.target.instanceId)
        const abilityTargets = [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0 && (damageEffect?.targetRule !== 'pokemonExOrGx' || card.subtypes.some((subtype) => /(?:pokemon[- ]?)?(?:ex|gx)/i.test(subtype)))).sort((a, b) => a.currentHp - b.currentHp).slice(0, targetCount)
        if (damageEffect?.allOpposing && (normalizeTcgBattleAbilityCardName(evolved.target.name) !== 'gallade e4 lv.x' || bladeStormEligible) || abilityTargets.length === targetCount && targetCount > 0) {
          applyTcgBattleEvolutionDamageAbility(state, 'opponent', evolved.target, damageEffect?.allOpposing ? [...state.player.front, ...state.player.back].filter((card) => card.currentHp > 0).map((card) => card.instanceId) : abilityTargets.map((card) => card.instanceId))
        }
      }
      if (decision.option.effect === 'azumarillFroth') applyTcgBattleAzumarillFroth(state, 'opponent', evolved.target)
      state.consecutivePasses = 0
      state.log.unshift(
        `Opponent evolved ${evolved.previousName} into ${evolved.evolution.name}.`,
      )
      state.lastAction = {
        id: randomUUID(),
        side: 'opponent',
        kind: 'evolve',
        frontId: evolved.target.instanceId,
        evolutionCardId: evolved.evolution.id,
      }
      compactTcgBattleBoard(state.opponent)
      compactTcgBattleBoard(state.player)
      promoteOpponentIfNeeded(state)
      const winner = getTcgBattleWinner(state)
      if (winner) {
        state.phase = 'finished'
        state.winner = winner
        state.outcomeReason = 'knockout'
        return
      }
      requirePlayerPromotionIfNeeded(state)
      if (state.pendingPromotion) {
        state.resumeSideAfterPromotion = 'opponent'
        state.resumeTurnAfterPromotion = true
        state.activeSide = 'player'
        return
      }
      runOpponentTurn(state)
      return
    }
  }

  if (decision.kind === 'charge') {
    const gain = TCG_BATTLE_FORMATS[state.format].chargeGain + getTcgBattleEnergyChargeBonus(state, 'opponent')
    const cap = TCG_BATTLE_FORMATS[state.format].energyCap
    const before = state.opponent.energy
    const blocked = state.energyChargeBlocked?.side === 'opponent' && state.energyChargeBlocked.turnNumber === state.turnNumber
    if (!blocked) {
      markTcgBattleEnergyChargeBonusUsed(state, 'opponent')
      state.opponent.energy = Math.min(cap, state.opponent.energy + gain)
    }
    applyTcgBattleOpponentEnergyAttachmentDamage(state, 'opponent', state.opponent.energy - before)
    applyTcgBattleDarkraiEnergyZoneDamage(state, 'opponent', state.opponent.energy - before)
    applyTcgBattleEnergyAttachmentAbilities(state, 'opponent', state.opponent.energy - before)
    applyTcgBattleRadiantCharjabugEnergyAttachmentDamage(state, 'opponent', state.opponent.energy - before)
    applyTcgBattleEnergyZoneAsleepAbility(state, 'opponent', state.opponent.energy - before)
    state.log.unshift(
      blocked ? `Opponent could not charge Energy this turn.` : `Opponent charged ${state.opponent.energy - before} energy.`,
    )
  } else {
    state.log.unshift('Opponent ended turn.')
  }
  state.consecutivePasses += 1
  finishOpponentTurn(state)
}

export function afterPlayerAction(state: TcgBattleState) {
  if (state.winner) {
    state.phase = 'finished'
    return
  }
  state.extraAttackPending = undefined
  applyWishiwashiTidalWaveAtOpponentTurnEnd(state, 'opponent')
  promoteOpponentIfNeeded(state)
  requirePlayerPromotionIfNeeded(state)
  const winner = getTcgBattleWinner(state)
  if (winner) {
    state.phase = 'finished'
    state.winner = winner
    return
  }
  applyEndOfTurnAbilityDraw(state, 'player')
  applyEndOfTurnAbilityDiscard(state, 'player')
  applyEndOfTurnAbilityHealing(state, 'player')
  const globalTwoCoinSleepActive = applyTcgBattleDarkGengarDeepSleep(state, 'player')
  applyTcgBattleSnorlaxStirAndSnooze(state, 'player', globalTwoCoinSleepActive)
  if (state.pendingPromotion) return
  advanceTurn(state, 'opponent')
  const opponentTurnStartedAt = performance.now()
  runOpponentTurn(state)
  const opponentTurnDurationMs = Math.round(performance.now() - opponentTurnStartedAt)
  if (opponentTurnDurationMs >= 1_000 || TCG_BATTLE_PERFORMANCE_LOGS) {
    const details = {
      durationMs: opponentTurnDurationMs,
      turnNumber: state.turnNumber,
      actionSteps: opponentTurnSteps.get(state) || 0,
      playerPokemon: state.player.front.length + state.player.back.length,
      opponentPokemon: state.opponent.front.length + state.opponent.back.length,
    }
    if (opponentTurnDurationMs >= 1_000) {
      console.warn('[tcg-battle] Slow NPC turn resolution', details)
    } else {
      logTcgBattlePerformance('npc-turn', details)
    }
  }
}
