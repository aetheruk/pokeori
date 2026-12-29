import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import {
  getTcgBattleEffectiveTypes,
  createTcgBattleCardState,
  drawTcgBattleCards,
  isTcgBattleAbilitySuppressedByShadyTail,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import { toTcgBattleCardSummary, normalizeTcgBattleAbilityCardName } from './card-events'
import {
  isTcgBattleDiscardToHandPrevented,
  resolveTcgBattleStarmieRecovery,
  getTcgBattleManualTypeChangePower,
} from './ability-effects'
import { getTcgPvpSideName } from './pvp-turns'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleUseDiscardRecoveryAbility(
  sourceId: string,
  abilityIndex: number,
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        if ([...side.front, ...side.back].some((card) => card.instanceId === sourceId && normalizeTcgBattleAbilityCardName(card.name) === 'starmie')) return resolveTcgBattleStarmieRecovery(state, viewerSide, sourceId, abilityIndex)
        const benchSource = side.back.find((card) => card.instanceId === sourceId && card.currentHp > 0)
        const benchAbility = benchSource?.abilities?.[abilityIndex]
        const benchText = benchAbility?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
        const suicuneRecovery = benchSource?.name.toLowerCase() === 'suicune' && benchText === 'once during your turn, when you put suicune from your hand onto your bench, you may search your discard pile for up to 3 water pokemon, show them to your opponent, and put them into your hand.'
        if (suicuneRecovery) {
          if (isTcgBattleDiscardToHandPrevented(state, viewerSide)) return 'An opposing Toedscruel prevents cards from this discard pile from returning to hand.'
          if (benchSource!.playedToBenchTurn !== state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(benchSource!, [state.player, state.opponent])) return 'Suicune can only use Aqua Recovery when it is played to the Bench and its Ability is active.'
          const usageKey = `${abilityIndex}:${benchAbility!.name}`
          if (benchSource!.abilityUses?.[usageKey] === state.turnNumber) return 'Suicune has already used Aqua Recovery this turn.'
          const recovered = side.discard.filter((card) => card.types.some((type) => type.toLowerCase() === 'water')).slice(0, 3)
          if (!recovered.length) return 'There are no Water Pokémon in your discard pile.'
          const ids = new Set(recovered.map((card) => card.instanceId))
          side.discard = side.discard.filter((card) => !ids.has(card.instanceId))
          side.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), side.hand.length)))
          benchSource!.abilityUses = { ...benchSource!.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Suicune's ${benchAbility!.name} to return ${recovered.length} Water Pokémon from the discard pile to hand.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: benchAbility!.name, abilityEffect: 'search' }
          return
        }
        const source = side.discard.find((card) => card.instanceId === sourceId)
        const ability = source?.abilities?.[abilityIndex]
        const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
        const empoleonRecall = source?.name.toLowerCase() === 'empoleon' && text === 'once during your turn, if this pokemon is in your discard pile and you have no cards in your hand, you may put this pokemon onto your bench. if you do, draw 3 cards.'
        if (empoleonRecall) {
          const usageKey = `discard:${source!.id}:${abilityIndex}:${ability!.name}`
          if (side.hand.length || side.back.length >= 5 || side.abilityUses?.[usageKey] === state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(source!, [state.player, state.opponent])) return 'Empoleon needs an empty hand, an open Bench slot, and an unused Recall this turn.'
          side.discard.splice(side.discard.findIndex((card) => card.instanceId === sourceId), 1)
          const empoleon = createTcgBattleCardState(toTcgBattleCardSummary(source!), side.back.length)
          empoleon.playedToBenchTurn = state.turnNumber
          side.back.push(empoleon)
          const drawn = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
          for (const card of drawn) {
            const deckIndex = side.deck.findIndex((deckCard) => deckCard.id === card.id)
            if (deckIndex >= 0) side.deck.splice(deckIndex, 1)
          }
          side.hand.push(...drawn)
          side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used Empoleon's ${ability!.name} to return it from the discard pile to the Bench and draw ${drawn.length} cards.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: empoleon.instanceId, abilityName: ability!.name, abilityEffect: 'draw' }
          return
        }
        const returnToHand = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon into your hand\.$/.test(text || '')
        const putOnBottom = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon on the bottom of your deck\.$/.test(text || '')
        if (!source || !ability || !returnToHand && !putOnBottom) return 'That discard-pile Ability is unavailable.'
        if (returnToHand && isTcgBattleDiscardToHandPrevented(state, viewerSide)) return 'An opposing Toedscruel prevents this Pokémon from returning to hand.'
        const usageKey = `discard:${source.id}:${abilityIndex}:${ability.name}`
        if (side.abilityUses?.[usageKey] === state.turnNumber) return 'That Ability has already been used this turn.'
        side.discard.splice(side.discard.findIndex((card) => card.instanceId === sourceId), 1)
        if (returnToHand) side.hand.push(createTcgBattleCardState(toTcgBattleCardSummary(source), side.hand.length))
        else side.deck.push(toTcgBattleCardSummary(source))
        side.abilityUses = { ...side.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to ${returnToHand ? 'return it to hand' : 'put it on the bottom of the deck'}.`)
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: returnToHand ? 'handReturn' : 'deckBottom' }
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      if ([...state.player.front, ...state.player.back].some((card) => card.instanceId === sourceId && normalizeTcgBattleAbilityCardName(card.name) === 'starmie')) {
        const error = resolveTcgBattleStarmieRecovery(state, 'player', sourceId, abilityIndex)
        if (error) return { success: false, error }
        await saveState(state)
        return { success: true, state }
      }
      const benchSource = state.player.back.find((card) => card.instanceId === sourceId && card.currentHp > 0)
      const benchAbility = benchSource?.abilities?.[abilityIndex]
      const benchText = benchAbility?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/pokémon/g, 'pokemon').replace(/\s+/g, ' ').trim()
      const suicuneRecovery = benchSource?.name.toLowerCase() === 'suicune' && benchText === 'once during your turn, when you put suicune from your hand onto your bench, you may search your discard pile for up to 3 water pokemon, show them to your opponent, and put them into your hand.'
      if (suicuneRecovery) {
        if (isTcgBattleDiscardToHandPrevented(state, 'player')) return { success: false, error: 'An opposing Toedscruel prevents cards from this discard pile from returning to hand.' }
        if (benchSource!.playedToBenchTurn !== state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(benchSource!, [state.player, state.opponent])) return { success: false, error: 'Suicune can only use Aqua Recovery when it is played to the Bench and its Ability is active.' }
        const usageKey = `${abilityIndex}:${benchAbility!.name}`
        if (benchSource!.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'Suicune has already used Aqua Recovery this turn.' }
        const recovered = state.player.discard.filter((card) => card.types.some((type) => type.toLowerCase() === 'water')).slice(0, 3)
        if (!recovered.length) return { success: false, error: 'There are no Water Pokémon in your discard pile.' }
        const ids = new Set(recovered.map((card) => card.instanceId))
        state.player.discard = state.player.discard.filter((card) => !ids.has(card.instanceId))
        state.player.hand.push(...recovered.map((card) => createTcgBattleCardState(toTcgBattleCardSummary(card), state.player.hand.length)))
        benchSource!.abilityUses = { ...benchSource!.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Suicune's ${benchAbility!.name} returned ${recovered.length} Water Pokémon from the discard pile to your hand.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: benchAbility!.name, abilityEffect: 'search' }
        await saveState(state)
        return { success: true, state }
      }
      const source = state.player.discard.find((card) => card.instanceId === sourceId)
      const ability = source?.abilities?.[abilityIndex]
      const text = ability?.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim()
      const empoleonRecall = source?.name.toLowerCase() === 'empoleon' && text === 'once during your turn, if this pokemon is in your discard pile and you have no cards in your hand, you may put this pokemon onto your bench. if you do, draw 3 cards.'
      if (empoleonRecall) {
        const usageKey = `discard:${source!.id}:${abilityIndex}:${ability!.name}`
        if (state.player.hand.length || state.player.back.length >= 5 || state.player.abilityUses?.[usageKey] === state.turnNumber || isTcgBattleAbilitySuppressedByShadyTail(source!, [state.player, state.opponent])) return { success: false, error: 'Empoleon needs an empty hand, an open Bench slot, and an unused Recall this turn.' }
        state.player.discard.splice(state.player.discard.findIndex((card) => card.instanceId === sourceId), 1)
        const empoleon = createTcgBattleCardState(toTcgBattleCardSummary(source!), state.player.back.length)
        empoleon.playedToBenchTurn = state.turnNumber
        state.player.back.push(empoleon)
        const drawn = drawTcgBattleCards(state.player.deck, Math.min(3, state.player.deck.length))
        for (const card of drawn) {
          const deckIndex = state.player.deck.findIndex((deckCard) => deckCard.id === card.id)
          if (deckIndex >= 0) state.player.deck.splice(deckIndex, 1)
        }
        state.player.hand.push(...drawn)
        state.player.abilityUses = { ...state.player.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`Empoleon's ${ability!.name} returned it from the discard pile to the Bench and drew ${drawn.length} cards.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: empoleon.instanceId, abilityName: ability!.name, abilityEffect: 'draw' }
        await saveState(state)
        return { success: true, state }
      }
      const returnToHand = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon into your hand\.$/.test(text || '')
      const putOnBottom = /^once during your turn \(before your attack\), if this pokemon is in your discard pile, you may put this pokemon on the bottom of your deck\.$/.test(text || '')
      if (!source || !ability || !returnToHand && !putOnBottom) return { success: false, error: 'That discard-pile Ability is unavailable.' }
      if (returnToHand && isTcgBattleDiscardToHandPrevented(state, 'player')) return { success: false, error: 'An opposing Toedscruel prevents this Pokémon from returning to hand.' }
      const usageKey = `discard:${source.id}:${abilityIndex}:${ability.name}`
      if (state.player.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'That Ability has already been used this turn.' }
      state.player.discard.splice(state.player.discard.findIndex((card) => card.instanceId === sourceId), 1)
      if (returnToHand) state.player.hand.push(createTcgBattleCardState(toTcgBattleCardSummary(source), state.player.hand.length))
      else state.player.deck.push(toTcgBattleCardSummary(source))
      state.player.abilityUses = { ...state.player.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(`${source.name}'s ${ability.name} ${returnToHand ? 'returned it to your hand' : 'put it on the bottom of your deck'}.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId: sourceId, abilityName: ability.name, abilityEffect: returnToHand ? 'handReturn' : 'deckBottom' }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use that discard-pile Ability.' }
  }
}

export async function executeTcgBattleUseVenomothShift(sourceId: string, abilityIndex: number, targetId: string, targetType: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const source = [...side.front, ...side.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
        const ability = source?.abilities?.[abilityIndex]
        const typeChangePower = getTcgBattleManualTypeChangePower(ability?.text)
        if (!source || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent]) || !ability || !typeChangePower) return 'That Pokémon Power is unavailable.'
        if (typeChangePower === 'ninetalesTypeCopy' || /affected by a special condition/i.test(ability.text) ? source.statusConditions?.length : source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition))) return `${source.name} cannot use this type-change Power while affected by a Special Condition.`
        const pairedEclipse = typeChangePower === 'lunatoneLunarEclipse' || typeChangePower === 'solrockSolarEclipse'
        const rotomType = ({ fanRotomShift: 'Colorless', frostRotomShift: 'Water', heatRotomShift: 'Fire', mowRotomShift: 'Grass', washRotomShift: 'Water' } as const)[typeChangePower as 'fanRotomShift' | 'frostRotomShift' | 'heatRotomShift' | 'mowRotomShift' | 'washRotomShift']
        const fixedType = rotomType || (typeChangePower === 'lanturnSubmerge' ? 'Water' : typeChangePower === 'lunatoneLunarEclipse' || typeChangePower === 'weavileDarkEngage' ? 'Darkness' : typeChangePower === 'solrockSolarEclipse' || typeChangePower === 'salamenceExFire' ? 'Fire' : typeChangePower === 'claydolExFighting' ? 'Fighting' : typeChangePower === 'rotomPsychicShift' ? 'Psychic' : undefined)
        const target = typeChangePower === 'lanturnSubmerge' || typeChangePower === 'weavileDarkEngage' || Boolean(rotomType) || Boolean(fixedType) || pairedEclipse
          ? targetId === sourceId && targetType === fixedType ? source : undefined
          : (typeChangePower === 'ninetalesTypeCopy' ? [...(viewerSide === 'player' ? state.opponent : state.player).front, ...(viewerSide === 'player' ? state.opponent : state.player).back] : [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]).find((card) => card.instanceId === targetId && card.instanceId !== sourceId && card.currentHp > 0)
        const requiredPartner = typeChangePower === 'lunatoneLunarEclipse' ? 'solrock' : typeChangePower === 'solrockSolarEclipse' ? 'lunatone' : undefined
        const partnerIsInPlay = !requiredPartner || [...side.front, ...side.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === requiredPartner)
        if (!partnerIsInPlay) return 'This Power requires its partner Pokémon in play.'
        const copiedTypes = typeChangePower === 'ninetalesTypeCopy' && target ? getTcgBattleEffectiveTypes(target, state) : []
        const type = fixedType
          ? target ? fixedType : undefined
          : target && (typeChangePower === 'ninetalesTypeCopy'
            ? copiedTypes.join(', ').toLowerCase() === targetType.toLowerCase() ? copiedTypes[0] : undefined
            : getTcgBattleEffectiveTypes(target, state).find((candidate) => candidate.toLowerCase() === targetType.toLowerCase() && candidate.toLowerCase() !== 'colorless'))
        if (!target || !type) return typeChangePower === 'lanturnSubmerge' ? 'Submerge changes Lanturn to Water type.' : 'Choose another Pokémon and one of its non-Colorless types.'
        const usageKey = `${abilityIndex}:${ability.name}`
        if (source.abilityUses?.[usageKey] === state.turnNumber) return 'Venomoth has already used Shift this turn.'
        if (typeChangePower === 'weavileDarkEngage') {
          if (!side.front.some((card) => card.currentHp > 0)) return 'Dark Engage needs at least one Active Pokémon.'
          for (const active of side.front.filter((card) => card.currentHp > 0)) {
            active.temporaryEffects = { ...active.temporaryEffects, typeOverride: 'Darkness', typeOverrides: undefined, typeOverrideOwner: viewerSide, typeOverrideActiveOnly: true }
          }
          source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
          state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name}; its Active Pokémon became Darkness type until the end of the turn.`)
          state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'typeChange' }
          return
        }
        source.temporaryEffects = typeChangePower === 'ninetalesTypeCopy'
          ? { ...source.temporaryEffects, typeOverride: undefined, typeOverrides: copiedTypes, typeOverrideOwner: viewerSide }
          : { ...source.temporaryEffects, typeOverrides: undefined, typeOverride: type, typeOverrideOwner: viewerSide }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(typeChangePower === 'ninetalesTypeCopy'
          ? `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to copy ${target!.name}'s type${copiedTypes.length > 1 ? 's' : ''}.`
          : `${getTcgPvpSideName(state, viewerSide)} used ${source.name}'s ${ability.name} to become ${type} type.`)
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'typeChange' }
      })
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const source = [...state.player.front, ...state.player.back].find((card) => card.instanceId === sourceId && card.currentHp > 0)
      const ability = source?.abilities?.[abilityIndex]
      const typeChangePower = getTcgBattleManualTypeChangePower(ability?.text)
      if (!source || isTcgBattleAbilitySuppressedByShadyTail(source, [state.player, state.opponent]) || !ability || !typeChangePower) return { success: false, error: 'That Pokémon Power is unavailable.' }
      if (typeChangePower === 'ninetalesTypeCopy' || /affected by a special condition/i.test(ability.text) ? source.statusConditions?.length : source.statusConditions?.some((condition) => ['asleep', 'confused', 'paralyzed'].includes(condition))) return { success: false, error: `${source.name} cannot use this type-change Power while affected by a Special Condition.` }
      const pairedEclipse = typeChangePower === 'lunatoneLunarEclipse' || typeChangePower === 'solrockSolarEclipse'
      const rotomType = ({ fanRotomShift: 'Colorless', frostRotomShift: 'Water', heatRotomShift: 'Fire', mowRotomShift: 'Grass', washRotomShift: 'Water' } as const)[typeChangePower as 'fanRotomShift' | 'frostRotomShift' | 'heatRotomShift' | 'mowRotomShift' | 'washRotomShift']
      const fixedType = rotomType || (typeChangePower === 'lanturnSubmerge' ? 'Water' : typeChangePower === 'lunatoneLunarEclipse' || typeChangePower === 'weavileDarkEngage' ? 'Darkness' : typeChangePower === 'solrockSolarEclipse' || typeChangePower === 'salamenceExFire' ? 'Fire' : typeChangePower === 'claydolExFighting' ? 'Fighting' : typeChangePower === 'rotomPsychicShift' ? 'Psychic' : undefined)
      const target = typeChangePower === 'lanturnSubmerge' || typeChangePower === 'weavileDarkEngage' || Boolean(rotomType) || Boolean(fixedType) || pairedEclipse
        ? targetId === sourceId && targetType === fixedType ? source : undefined
        : (typeChangePower === 'ninetalesTypeCopy' ? [...state.opponent.front, ...state.opponent.back] : [...state.player.front, ...state.player.back, ...state.opponent.front, ...state.opponent.back]).find((card) => card.instanceId === targetId && card.instanceId !== sourceId && card.currentHp > 0)
      const requiredPartner = typeChangePower === 'lunatoneLunarEclipse' ? 'solrock' : typeChangePower === 'solrockSolarEclipse' ? 'lunatone' : undefined
      const partnerIsInPlay = !requiredPartner || [...state.player.front, ...state.player.back].some((card) => card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === requiredPartner)
      if (!partnerIsInPlay) return { success: false, error: 'This Power requires its partner Pokémon in play.' }
      const copiedTypes = typeChangePower === 'ninetalesTypeCopy' && target ? getTcgBattleEffectiveTypes(target, state) : []
      const type = fixedType
        ? target ? fixedType : undefined
        : target && (typeChangePower === 'ninetalesTypeCopy'
          ? copiedTypes.join(', ').toLowerCase() === targetType.toLowerCase() ? copiedTypes[0] : undefined
          : getTcgBattleEffectiveTypes(target, state).find((candidate) => candidate.toLowerCase() === targetType.toLowerCase() && candidate.toLowerCase() !== 'colorless'))
      if (!target || !type) return { success: false, error: typeChangePower === 'lanturnSubmerge' ? 'Submerge changes Lanturn to Water type.' : 'Choose another Pokémon and one of its non-Colorless types.' }
      const usageKey = `${abilityIndex}:${ability.name}`
      if (source.abilityUses?.[usageKey] === state.turnNumber) return { success: false, error: 'Venomoth has already used Shift this turn.' }
      if (typeChangePower === 'weavileDarkEngage') {
        if (!state.player.front.some((card) => card.currentHp > 0)) return { success: false, error: 'Dark Engage needs at least one Active Pokémon.' }
        for (const active of state.player.front.filter((card) => card.currentHp > 0)) {
          active.temporaryEffects = { ...active.temporaryEffects, typeOverride: 'Darkness', typeOverrides: undefined, typeOverrideOwner: 'player', typeOverrideActiveOnly: true }
        }
        source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
        state.log.unshift(`${source.name}'s ${ability.name} changed your Active Pokémon to Darkness type until the end of the turn.`)
        state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, abilityName: ability.name, abilityEffect: 'typeChange' }
        await saveState(state)
        return { success: true, state }
      }
      source.temporaryEffects = typeChangePower === 'ninetalesTypeCopy'
        ? { ...source.temporaryEffects, typeOverride: undefined, typeOverrides: copiedTypes, typeOverrideOwner: 'player' }
        : { ...source.temporaryEffects, typeOverrides: undefined, typeOverride: type, typeOverrideOwner: 'player' }
      source.abilityUses = { ...source.abilityUses, [usageKey]: state.turnNumber }
      state.log.unshift(typeChangePower === 'ninetalesTypeCopy'
        ? `${source.name}'s ${ability.name} copied ${target!.name}'s type${copiedTypes.length > 1 ? 's' : ''}.`
        : `${source.name}'s ${ability.name} changed its type to ${type}.`)
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'ability', frontId: sourceId, targetId, abilityName: ability.name, abilityEffect: 'typeChange' }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to use Venomoth’s Shift.' }
  }
}
