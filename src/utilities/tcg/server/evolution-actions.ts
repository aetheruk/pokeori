import 'server-only'
import { withTcgBattleLock } from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import {
  applyTcgBattleEvolution,
  getTcgBattleEvolutionDamageEffect,
  getTcgBattleEvolutionStatusEffect,
  getTcgBattleEvolutionAttackProtectionEffect,
  getTcgBattleEvolutionDevolutionEffect,
  getTcgBattleEvolutionShuffleEffect,
  getTcgBattleEvolutionDiscardEffect,
  getTcgBattleEvolutionDiscardRecoveryCount,
  getTcgBattleEvolutionBenchSearchCount,
  hasTcgBattleEvolutionOpponentDiscardBenchSearch,
  hasTcgBattleEvolutionMassHealEffect,
  hasTcgBattleEvolutionTargetedFullHealEffect,
  hasTcgBattleEvolutionCardSearchEffect,
  getTcgBattleEvolutionOptions,
  getTcgBattleEvolutionEnergyEffect,
  getTcgBattleEvolutionAttackBoost,
  getTcgBattleEvolutionCoinHealingEffect,
  hasTcgBattleEvolutionSwitchEffect,
  hasTcgBattleEvolutionReturnPokemonEffect,
  hasTcgBattleEvolutionOnlySwitchEffect,
  hasTcgBattleEvolutionSelfSwitchEffect,
  getTcgBattleRemainingPrizeCount,
  hasTcgBattleKlinklangEmergencyRotation,
  hasTcgBattleLuxrayPrizeBenchAbility,
  createTcgBattleCardState,
  drawTcgBattleCards,
  getOpenTcgBattleBenchSlots,
  canTcgBattlePutPokemonOnBench,
  isTcgBattleHealingPrevented,
  isTcgBattleHealingPreventedForTarget,
  isTcgBattleAbilitySuppressedByShadyTail,
  isTcgBattleAbilitySuppressed,
  normalizeTcgBattleAbilityText,
} from '@/utilities/tcg/tcg-battle'
import { getUser } from '@/app/(frontend)/game/_shared/activity-actions'
import { type TcgBattleActionResult } from './battle-types'
import {
  clearDamageEvents,
  normalizeTcgBattleAbilityCardName,
  getLastCardBenchDrawAbilityIndex,
} from './card-events'
import { applyTcgBattleFlareonStarBenchEntry, applyTcgBattleJolteonStarBenchEntry } from './energy-abilities'
import {
  afterPlayerFreeEvolution,
  applyTcgBattleAzumarillFroth,
  applyTcgBattleDarkestImpulse,
  applyTcgBattleMeganiumHerbalScent,
  applyTcgBattleFeraligatrBerserk,
  applyTcgBattleEvolutionEnergyEffect,
  canApplyTcgBattleEvolutionEnergyEffect,
  applyTcgBattleBlisseySoftboiled,
  applyTcgBattleAmoongussSporprise,
  applyTcgBattleAmoongussSporeTrigger,
  applyTcgBattleServineSerpentineStrangle,
} from './evolution'
import { getTcgPvpSideName, settleTcgPvpAction } from './pvp-turns'
import {
  applyTcgBattleEmperorAura,
  applyTcgBattleEvolutionaryGas,
  applyTcgBattleEvolutionStatusEffect,
  applyTcgBattleEvolutionAttackProtection,
  applyTcgBattleEvolutionDevolution,
  applyTcgBattleEvolutionShuffle,
  applyTcgBattleEvolutionDiscard,
  applyTcgBattleEvolutionDamageAbility,
  getTcgBattleEvolutionDeckDiscardAbilityIndex,
  applyTcgBattleEvolutionDeckDiscardAbility,
  getTcgBattleEvolutionRandomHandDiscardAbilityIndex,
  applyTcgBattleEvolutionRandomHandDiscard,
  applyTcgBattleEvolutionDiscardRecovery,
  applyTcgBattleEvolutionBenchSearch,
  hasTcgBattleMiloticDiscardBenchAbility,
  applyTcgBattleMiloticDiscardBench,
  applyTcgBattleEvolutionDrawAbility,
  applyTcgBattleEvolutionAttackBoost,
  applyTcgBattleEvolutionFullHealAbility,
  applyTcgBattleEvolutionTargetedFullHealAbility,
  applyTcgBattleMiloticHealingShower,
  applyTcgBattleEvolutionSwitchAbility,
  applyTcgBattleEvolutionReturnPokemon,
  applyTcgBattleEvolutionCardSearch,
  applyTcgBattleEvolutionSelfSwitchAbility,
  applyTcgBattleLightMachampTagTeam,
} from './evolution-triggers'
import { applyDarkMagcargoHotPlate } from './opponent-abilities'
import { getActiveTcgBattleEncounter, loadState, saveState } from './match-state'
import { isTcgPvpEncounter } from './matchmaking'
import { runTcgPvpMutation } from './pvp-mutations'

export async function executeTcgBattleEvolve(
  targetId: string,
  evolutionCardId: string,
  expectedRevision?: number,
  effectTargetId?: string | string[],
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (state.phase !== 'battle' || state.activeSide !== viewerSide) {
            return 'It is not your turn.'
          }
          const opposingSide = state[viewerSide === 'player' ? 'opponent' : 'player']
          const evolutionOption = getTcgBattleEvolutionOptions(state[viewerSide], state.turnNumber, viewerSide, opposingSide, state.playerGoesSecond).find(
            (option) => option.targetId === targetId && (option.card.instanceId === evolutionCardId || option.card.id === evolutionCardId),
          )
          const hasEvolutionHealPower = evolutionOption?.effect === 'pichuHeal' || evolutionOption?.effect === 'eeveeHeal' || evolutionOption?.effect === 'babyHeal'
          const usesEvolutionHealPower = effectTargetId === 'pichuHeal' || effectTargetId === 'eeveeHeal' || effectTargetId === 'babyHeal'
          const hasMiloticHealPower = Boolean(evolutionOption && hasTcgBattleEvolutionMassHealEffect(evolutionOption.card))
          const usesMiloticHealPower = effectTargetId === 'miloticHeal'
          const hasMiloticDiscardBench = Boolean(evolutionOption && hasTcgBattleMiloticDiscardBenchAbility(evolutionOption.card))
          const usesMiloticDiscardBench = effectTargetId === 'miloticDiscardBench'
          const hasDragoniteHealPower = Boolean(evolutionOption && hasTcgBattleEvolutionTargetedFullHealEffect(evolutionOption.card))
          const usesDragoniteHealPower = typeof effectTargetId === 'string' && effectTargetId.startsWith('dragoniteHeal:')
          const dragoniteHealTargetId = usesDragoniteHealPower && typeof effectTargetId === 'string' ? effectTargetId.slice('dragoniteHeal:'.length) : ''
          const hasDeckDiscardAbility = Boolean(evolutionOption && getTcgBattleEvolutionDeckDiscardAbilityIndex(evolutionOption.card) >= 0)
          const mustDiscardOwnDeck = Boolean(evolutionOption && (evolutionOption.card.abilities || []).some((ability) => /^when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you must discard the top \d+ cards of your deck\.$/.test(normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim())))
          const hasRandomHandDiscardAbility = Boolean(evolutionOption && getTcgBattleEvolutionRandomHandDiscardAbilityIndex(evolutionOption.card) >= 0)
          const hasCoinHealingAbility = Boolean(evolutionOption && getTcgBattleEvolutionCoinHealingEffect(evolutionOption.card))
          const hasCardSearchAbility = Boolean(evolutionOption && hasTcgBattleEvolutionCardSearchEffect(evolutionOption.card))
          const hasEvolutionStatusEffect = Boolean(evolutionOption && getTcgBattleEvolutionStatusEffect(evolutionOption.card))
          const evolutionStatusTargetId = typeof effectTargetId === 'string' && effectTargetId.startsWith('evolutionStatus:') ? effectTargetId.slice('evolutionStatus:'.length) : ''
          const usesEvolutionStatusEffect = effectTargetId === 'evolutionStatus' || Boolean(evolutionStatusTargetId)
          const evolutionStatusEffect = evolutionOption ? getTcgBattleEvolutionStatusEffect(evolutionOption.card) : null
          const hasEvolutionAttackProtection = Boolean(evolutionOption && getTcgBattleEvolutionAttackProtectionEffect(evolutionOption.card))
          const hasEvolutionDevolution = Boolean(evolutionOption && getTcgBattleEvolutionDevolutionEffect(evolutionOption.card))
          const evolutionShuffleTargetId = typeof effectTargetId === 'string' && effectTargetId.startsWith('evolutionShuffle:') ? effectTargetId.slice('evolutionShuffle:'.length) : ''
          const hasEvolutionShuffle = Boolean(evolutionOption && getTcgBattleEvolutionShuffleEffect(evolutionOption.card))
          const hasEvolutionDiscard = Boolean(evolutionOption && getTcgBattleEvolutionDiscardEffect(evolutionOption.card))
          const hasEvolutionAttackBoost = Boolean(evolutionOption && getTcgBattleEvolutionAttackBoost(evolutionOption.card))
          const usesEvolutionAttackBoost = effectTargetId === 'evolutionAttackBoost'
          const cardSearchIndex = typeof effectTargetId === 'string' ? Number(/^cardSearch:(\d+)$/.exec(effectTargetId)?.[1]) : NaN
          const usesCardSearchAbility = Number.isInteger(cardSearchIndex)
          if (!evolutionOption || hasEvolutionHealPower !== usesEvolutionHealPower || (usesEvolutionHealPower && effectTargetId !== evolutionOption.effect) || usesEvolutionAttackBoost && !hasEvolutionAttackBoost || usesMiloticHealPower && !hasMiloticHealPower || usesMiloticDiscardBench && !hasMiloticDiscardBench || effectTargetId === 'deckDiscard' && !hasDeckDiscardAbility || mustDiscardOwnDeck && effectTargetId !== 'deckDiscard' || effectTargetId === 'evolutionHandDiscard' && !hasRandomHandDiscardAbility || hasCoinHealingAbility !== (effectTargetId === 'softboiled') || hasCardSearchAbility !== usesCardSearchAbility || effectTargetId === 'azumarillFroth' && evolutionOption.effect !== 'azumarillFroth') return 'That evolution Ability is unavailable.'
          if (usesDragoniteHealPower) {
            const isWhimsicott = evolutionOption.card.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'whimsicott'
            const isMiloticHealingRipples = evolutionOption.card.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may heal 60 damage from 1 of your {w} pokemon.')
            const healTarget = [...state[viewerSide].front, ...state[viewerSide].back].find((card) => card.instanceId === dragoniteHealTargetId && card.currentHp > 0 && card.currentHp < card.hp && (!isWhimsicott || state[viewerSide].front.some((active) => active.instanceId === card.instanceId) && card.types.some((type) => type.toLowerCase() === 'grass')) && (!isMiloticHealingRipples || card.types.some((type) => type.toLowerCase() === 'water')))
            if (!healTarget || isTcgBattleHealingPreventedForTarget(state, viewerSide, healTarget)) return isWhimsicott ? 'Choose a damaged Active Grass Pokémon that can be healed.' : 'Choose one of your damaged Pokémon that can be healed.'
          }
          if (usesEvolutionStatusEffect && !hasEvolutionStatusEffect) return 'That evolution status Ability is unavailable.'
          if (evolutionStatusTargetId && !evolutionStatusEffect?.chooseDefending) return 'That evolution status Ability does not accept a target.'
          if (usesEvolutionStatusEffect && evolutionStatusEffect?.chooseDefending && (!evolutionStatusTargetId || !opposingSide.front.some((card) => card.instanceId === evolutionStatusTargetId && card.currentHp > 0))) return 'Choose an opposing Active Pokémon for this Ability.'
          if (effectTargetId === 'evolutionProtection' && !hasEvolutionAttackProtection) return 'That evolution protection Ability is unavailable.'
          if (effectTargetId === 'evolutionDevolution' && !hasEvolutionDevolution) return 'That evolution devolution Ability is unavailable.'
          if (evolutionShuffleTargetId && (!hasEvolutionShuffle || !opposingSide.front.concat(opposingSide.back).some((card) => card.instanceId === evolutionShuffleTargetId && card.currentHp > 0))) return 'Choose an opposing Pokémon to shuffle into its deck.'
          if (effectTargetId === 'evolutionDiscard' && (!hasEvolutionDiscard || !opposingSide.front.some((card) => card.currentHp > 0))) return 'That Pokémon discard Ability is unavailable without a Defending Pokémon.'
          if (Array.isArray(effectTargetId) && evolutionOption.card.name.toLowerCase() === 'gallade e4 lv.x' && !state[viewerSide].front.some((card) => card.instanceId === targetId && card.name.toLowerCase() === 'gallade e4')) return 'Blade Storm can only be used when Gallade E4 LV.X evolves your Active Gallade E4.'
          if (typeof effectTargetId === 'string' && !['draw', 'energy', 'deckDiscard', 'softboiled', 'miloticHeal', 'azumarillFroth'].includes(effectTargetId) && normalizeTcgBattleAbilityCardName(evolutionOption.card.name) === 'luxray gl lv.x' && (!state[viewerSide].front.some((card) => card.instanceId === targetId && normalizeTcgBattleAbilityCardName(card.name) === 'luxray gl') || !state[viewerSide].front.some((card) => card.instanceId === targetId))) return 'Bright Look only activates when Luxray GL LV.X evolves your Active Luxray GL.'
          if (usesDragoniteHealPower && ![...state[viewerSide].front, ...state[viewerSide].back].some((card) => card.instanceId === dragoniteHealTargetId && card.currentHp > 0 && card.currentHp < card.hp)) return 'Choose a damaged Pokémon to heal.'
          if (usesCardSearchAbility && (!hasCardSearchAbility || cardSearchIndex < 0 || cardSearchIndex >= state[viewerSide].deck.length)) return 'Choose a card from your deck.'
          const recoveryCount = getTcgBattleEvolutionDiscardRecoveryCount(evolutionOption.card)
          const evolutionBenchSearchCount = getTcgBattleEvolutionBenchSearchCount(evolutionOption.card)
          if (typeof effectTargetId === 'string' && effectTargetId.startsWith('redEyes:')) {
            const selectedBasic = opposingSide.discard.find((card) => card.instanceId === effectTargetId.slice('redEyes:'.length) && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
            if (!hasTcgBattleEvolutionOpponentDiscardBenchSearch(evolutionOption.card) || !selectedBasic || getOpenTcgBattleBenchSlots(opposingSide) < 1 || !canTcgBattlePutPokemonOnBench(opposingSide, selectedBasic)) return 'Choose a Basic Pokémon from the opponent’s discard pile and an open Bench slot.'
          }
          if (recoveryCount && Array.isArray(effectTargetId) && (effectTargetId.length < 1 || effectTargetId.length > recoveryCount || new Set(effectTargetId).size !== effectTargetId.length || effectTargetId.some((id) => !state[viewerSide].discard.some((card) => card.instanceId === id)))) return 'Choose up to the allowed number of Pokémon from your discard pile.'
          const evolutionEnergyEffect = getTcgBattleEvolutionEnergyEffect(evolutionOption.card)
          if (effectTargetId === 'energy' && (!evolutionEnergyEffect || !canApplyTcgBattleEvolutionEnergyEffect(state, viewerSide, evolutionEnergyEffect))) return 'That Energy effect is unavailable for the current Energy state.'
          if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionOnlySwitchEffect(evolutionOption.card) && !opposingSide.back.some((card) => card.instanceId === effectTargetId && card.currentHp > 0 && card.evolvesFrom)) return 'Choose an opposing Benched Evolution Pokémon.'
          if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionReturnPokemonEffect(evolutionOption.card)) {
            const returnTarget = [...state[viewerSide].front, ...state[viewerSide].back].find((card) => card.instanceId === effectTargetId && card.currentHp > 0 && card.instanceId !== evolutionOption.targetId && !normalizeTcgBattleAbilityCardName(card.name).startsWith('corviknight'))
            const returnTargetIsActive = returnTarget && state[viewerSide].front.some((card) => card.instanceId === returnTarget.instanceId)
            if (!returnTarget || returnTargetIsActive && !state[viewerSide].back.some((card) => card.currentHp > 0)) return 'Choose a Pokémon that can legally return to your hand.'
          }
          const evolved = applyTcgBattleEvolution(
            state[viewerSide],
            targetId,
            evolutionCardId,
            state.turnNumber,
            viewerSide,
            opposingSide,
            state.playerGoesSecond,
            state,
          )
          if (!evolved) {
            return 'That Pokémon cannot evolve with the selected card yet.'
          }
          applyTcgBattleAmoongussSporeTrigger(state, viewerSide, evolved.target)
          applyTcgBattleEmperorAura(state, viewerSide, evolved.target)
          applyTcgBattleEvolutionaryGas(state, viewerSide, evolved.target)
          if (usesCardSearchAbility && !applyTcgBattleEvolutionCardSearch(state, viewerSide, evolved.target, cardSearchIndex)) return 'That evolution search Ability is unavailable.'
          applyTcgBattleMeganiumHerbalScent(state, viewerSide, evolved.target)
          applyTcgBattleFeraligatrBerserk(state, viewerSide, evolved.target)
          applyTcgBattleLightMachampTagTeam(state, viewerSide, evolved.target)
          applyTcgBattleAmoongussSporprise(state, viewerSide, evolved.target)
      applyTcgBattleServineSerpentineStrangle(state, viewerSide, evolved.target)
          if (usesEvolutionStatusEffect) applyTcgBattleEvolutionStatusEffect(state, viewerSide, evolved.target, evolutionStatusTargetId || undefined)
          if (effectTargetId === 'evolutionProtection') applyTcgBattleEvolutionAttackProtection(state, evolved.target)
          if (effectTargetId === 'evolutionDevolution') applyTcgBattleEvolutionDevolution(state, viewerSide, evolved.target)
          if (evolutionShuffleTargetId && !applyTcgBattleEvolutionShuffle(state, viewerSide, evolved.target, evolutionShuffleTargetId)) return 'That evolution shuffle Ability is unavailable.'
          if (effectTargetId === 'evolutionDiscard' && !applyTcgBattleEvolutionDiscard(state, viewerSide, evolved.target)) return 'That Pokémon discard Ability is unavailable.'
          if (usesEvolutionAttackBoost && !applyTcgBattleEvolutionAttackBoost(state, viewerSide, evolved.target)) return 'That evolution damage Ability is unavailable.'
          if (effectTargetId === 'softboiled') applyTcgBattleBlisseySoftboiled(state, viewerSide, evolved.target)
          if (usesMiloticHealPower) applyTcgBattleMiloticHealingShower(state, viewerSide, evolved.target)
          if (usesMiloticDiscardBench && !applyTcgBattleMiloticDiscardBench(state, viewerSide, evolved.target)) return 'Milotic’s Recover has no legal Basic Pokémon to put on a Bench.'
          if (usesDragoniteHealPower) applyTcgBattleEvolutionTargetedFullHealAbility(state, viewerSide, evolved.target, dragoniteHealTargetId)
          if (!isTcgBattleHealingPrevented(state) && applyTcgBattleEvolutionFullHealAbility(state, viewerSide, evolved.target)) {
            // The evolution Ability resolves automatically when the new Pokémon enters play.
          } else if (!isTcgBattleHealingPrevented(state) && (evolutionOption.effect === 'pichuHeal' || evolutionOption.effect === 'eeveeHeal' || evolutionOption.effect === 'babyHeal') && evolutionOption.abilityIndex !== undefined && evolutionOption.abilityName) {
            evolved.target.currentHp = evolved.target.hp
            evolved.target.abilityUses = { ...evolved.target.abilityUses, [`${evolutionOption.abilityIndex}:${evolutionOption.abilityName}`]: state.turnNumber }
          }
          if (effectTargetId === 'deckDiscard') applyTcgBattleEvolutionDeckDiscardAbility(state, viewerSide, evolved.target)
          if (effectTargetId === 'evolutionHandDiscard' && !applyTcgBattleEvolutionRandomHandDiscard(state, viewerSide, evolved.target)) return 'That evolution Ability is unavailable.'
          if (recoveryCount && Array.isArray(effectTargetId) && !applyTcgBattleEvolutionDiscardRecovery(state, viewerSide, evolved.target, effectTargetId)) return 'That evolution Ability is unavailable.'
          if (evolutionBenchSearchCount && (Array.isArray(effectTargetId) || typeof effectTargetId === 'string' && effectTargetId.startsWith('redEyes:')) && !applyTcgBattleEvolutionBenchSearch(state, viewerSide, evolved.target, Array.isArray(effectTargetId) ? effectTargetId : [`opponent-discard:${effectTargetId.slice('redEyes:'.length)}`])) return 'Choose legal Pokémon for this Evolution Ability.'
          if (effectTargetId === 'energy' && evolutionEnergyEffect) applyTcgBattleEvolutionEnergyEffect(state, viewerSide, evolved.target)

          if (effectTargetId === 'draw' && !applyTcgBattleEvolutionDrawAbility(state, viewerSide, evolved.target)) {
            return 'That evolution draw Ability is unavailable.'
          }
          if (typeof effectTargetId === 'string' && effectTargetId !== 'draw' && effectTargetId !== 'energy' && hasTcgBattleEvolutionSwitchEffect(evolved.target) && !applyTcgBattleEvolutionSwitchAbility(state, viewerSide, evolved.target, effectTargetId)) {
            return 'That evolution switch target is invalid.'
          }
          if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionReturnPokemonEffect(evolved.target) && !applyTcgBattleEvolutionReturnPokemon(state, viewerSide, evolved.target, effectTargetId)) return 'That evolution return target is invalid.'
          if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionSelfSwitchEffect(evolved.target) && !applyTcgBattleEvolutionSelfSwitchAbility(state, viewerSide, evolved.target, effectTargetId)) return 'That Flame Dash target is invalid.'
          if (getTcgBattleEvolutionDamageEffect(evolved.target) && effectTargetId && effectTargetId !== 'draw' && effectTargetId !== 'energy' && !hasTcgBattleEvolutionSwitchEffect(evolved.target) && !applyTcgBattleEvolutionDamageAbility(state, viewerSide, evolved.target, effectTargetId)) {
            return 'That evolution Ability target is invalid.'
          }
          if (effectTargetId === 'azumarillFroth' && !applyTcgBattleAzumarillFroth(state, viewerSide, evolved.target)) return 'Azumarill’s Froth is unavailable.'

          clearDamageEvents(state)
          applyTcgBattleDarkestImpulse(state, viewerSide, evolved.target)
          state.consecutivePasses = 0
          state.log.unshift(
            `${getTcgPvpSideName(state, viewerSide)} evolved ${evolved.previousName} into ${evolved.evolution.name}.`,
          )
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'evolve',
            frontId: evolved.target.instanceId,
            evolutionCardId: evolved.evolution.id,
          }
          settleTcgPvpAction(state, viewerSide, false, true)
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') {
        return { success: false, error: 'It is not your turn.' }
      }
      const evolutionOption = getTcgBattleEvolutionOptions(state.player, state.turnNumber, 'player', state.opponent, state.playerGoesSecond).find(
        (option) => option.targetId === targetId && (option.card.instanceId === evolutionCardId || option.card.id === evolutionCardId),
      )
      const hasEvolutionHealPower = evolutionOption?.effect === 'pichuHeal' || evolutionOption?.effect === 'eeveeHeal' || evolutionOption?.effect === 'babyHeal'
      const usesEvolutionHealPower = effectTargetId === 'pichuHeal' || effectTargetId === 'eeveeHeal' || effectTargetId === 'babyHeal'
      const hasMiloticHealPower = Boolean(evolutionOption && hasTcgBattleEvolutionMassHealEffect(evolutionOption.card))
      const usesMiloticHealPower = effectTargetId === 'miloticHeal'
      const hasMiloticDiscardBench = Boolean(evolutionOption && hasTcgBattleMiloticDiscardBenchAbility(evolutionOption.card))
      const usesMiloticDiscardBench = effectTargetId === 'miloticDiscardBench'
      const hasDragoniteHealPower = Boolean(evolutionOption && hasTcgBattleEvolutionTargetedFullHealEffect(evolutionOption.card))
      const usesDragoniteHealPower = typeof effectTargetId === 'string' && effectTargetId.startsWith('dragoniteHeal:')
      const dragoniteHealTargetId = usesDragoniteHealPower && typeof effectTargetId === 'string' ? effectTargetId.slice('dragoniteHeal:'.length) : ''
      const hasDeckDiscardAbility = Boolean(evolutionOption && getTcgBattleEvolutionDeckDiscardAbilityIndex(evolutionOption.card) >= 0)
      const mustDiscardOwnDeck = Boolean(evolutionOption && (evolutionOption.card.abilities || []).some((ability) => /^when you play this pokemon from your hand to evolve 1 of your pokemon during your turn, you must discard the top \d+ cards of your deck\.$/.test(normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim())))
      const hasRandomHandDiscardAbility = Boolean(evolutionOption && getTcgBattleEvolutionRandomHandDiscardAbilityIndex(evolutionOption.card) >= 0)
      const hasCoinHealingAbility = Boolean(evolutionOption && getTcgBattleEvolutionCoinHealingEffect(evolutionOption.card))
      const hasCardSearchAbility = Boolean(evolutionOption && hasTcgBattleEvolutionCardSearchEffect(evolutionOption.card))
      const hasEvolutionStatusEffect = Boolean(evolutionOption && getTcgBattleEvolutionStatusEffect(evolutionOption.card))
      const evolutionStatusTargetId = typeof effectTargetId === 'string' && effectTargetId.startsWith('evolutionStatus:') ? effectTargetId.slice('evolutionStatus:'.length) : ''
      const usesEvolutionStatusEffect = effectTargetId === 'evolutionStatus' || Boolean(evolutionStatusTargetId)
      const evolutionStatusEffect = evolutionOption ? getTcgBattleEvolutionStatusEffect(evolutionOption.card) : null
      const hasEvolutionAttackProtection = Boolean(evolutionOption && getTcgBattleEvolutionAttackProtectionEffect(evolutionOption.card))
      const hasEvolutionDevolution = Boolean(evolutionOption && getTcgBattleEvolutionDevolutionEffect(evolutionOption.card))
      const evolutionShuffleTargetId = typeof effectTargetId === 'string' && effectTargetId.startsWith('evolutionShuffle:') ? effectTargetId.slice('evolutionShuffle:'.length) : ''
      const hasEvolutionShuffle = Boolean(evolutionOption && getTcgBattleEvolutionShuffleEffect(evolutionOption.card))
      const hasEvolutionDiscard = Boolean(evolutionOption && getTcgBattleEvolutionDiscardEffect(evolutionOption.card))
      const hasEvolutionAttackBoost = Boolean(evolutionOption && getTcgBattleEvolutionAttackBoost(evolutionOption.card))
      const usesEvolutionAttackBoost = effectTargetId === 'evolutionAttackBoost'
      const cardSearchIndex = typeof effectTargetId === 'string' ? Number(/^cardSearch:(\d+)$/.exec(effectTargetId)?.[1]) : NaN
      const usesCardSearchAbility = Number.isInteger(cardSearchIndex)
      if (!evolutionOption || hasEvolutionHealPower !== usesEvolutionHealPower || (usesEvolutionHealPower && effectTargetId !== evolutionOption.effect) || usesEvolutionAttackBoost && !hasEvolutionAttackBoost || usesMiloticHealPower && !hasMiloticHealPower || usesMiloticDiscardBench && !hasMiloticDiscardBench || effectTargetId === 'deckDiscard' && !hasDeckDiscardAbility || mustDiscardOwnDeck && effectTargetId !== 'deckDiscard' || effectTargetId === 'evolutionHandDiscard' && !hasRandomHandDiscardAbility || hasCoinHealingAbility !== (effectTargetId === 'softboiled') || hasCardSearchAbility !== usesCardSearchAbility || effectTargetId === 'azumarillFroth' && evolutionOption.effect !== 'azumarillFroth') return { success: false, error: 'That evolution Ability is unavailable.' }
      if (usesDragoniteHealPower) {
        const isWhimsicott = evolutionOption.card.name.toLowerCase().replace(/[^a-z0-9]/g, '') === 'whimsicott'
        const isMiloticHealingRipples = evolutionOption.card.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === 'once during your turn, when you play this pokemon from your hand to evolve 1 of your pokemon, you may heal 60 damage from 1 of your {w} pokemon.')
        const healTarget = [...state.player.front, ...state.player.back].find((card) => card.instanceId === dragoniteHealTargetId && card.currentHp > 0 && card.currentHp < card.hp && (!isWhimsicott || state.player.front.some((active) => active.instanceId === card.instanceId) && card.types.some((type) => type.toLowerCase() === 'grass')) && (!isMiloticHealingRipples || card.types.some((type) => type.toLowerCase() === 'water')))
        if (!healTarget || isTcgBattleHealingPreventedForTarget(state, 'player', healTarget)) return { success: false, error: isWhimsicott ? 'Choose a damaged Active Grass Pokémon that can be healed.' : 'Choose one of your damaged Pokémon that can be healed.' }
      }
      if (usesEvolutionStatusEffect && !hasEvolutionStatusEffect) return { success: false, error: 'That evolution status Ability is unavailable.' }
      if (evolutionStatusTargetId && !evolutionStatusEffect?.chooseDefending) return { success: false, error: 'That evolution status Ability does not accept a target.' }
      if (effectTargetId === 'evolutionDiscard' && (!hasEvolutionDiscard || !state.opponent.front.some((card) => card.currentHp > 0))) return { success: false, error: 'That Pokémon discard Ability is unavailable without a Defending Pokémon.' }
      if (usesEvolutionStatusEffect && evolutionStatusEffect?.chooseDefending && (!evolutionStatusTargetId || !state.opponent.front.some((card) => card.instanceId === evolutionStatusTargetId && card.currentHp > 0))) return { success: false, error: 'Choose an opposing Active Pokémon for this Ability.' }
      if (effectTargetId === 'evolutionProtection' && !hasEvolutionAttackProtection) return { success: false, error: 'That evolution protection Ability is unavailable.' }
      if (effectTargetId === 'evolutionDevolution' && !hasEvolutionDevolution) return { success: false, error: 'That evolution devolution Ability is unavailable.' }
      if (evolutionShuffleTargetId && (!hasEvolutionShuffle || !state.opponent.front.concat(state.opponent.back).some((card) => card.instanceId === evolutionShuffleTargetId && card.currentHp > 0))) return { success: false, error: 'Choose an opposing Pokémon to shuffle into its deck.' }
      if (Array.isArray(effectTargetId) && evolutionOption.card.name.toLowerCase() === 'gallade e4 lv.x' && !state.player.front.some((card) => card.instanceId === targetId && card.name.toLowerCase() === 'gallade e4')) return { success: false, error: 'Blade Storm can only be used when Gallade E4 LV.X evolves your Active Gallade E4.' }
      if (typeof effectTargetId === 'string' && !['draw', 'energy', 'deckDiscard', 'softboiled', 'miloticHeal', 'azumarillFroth'].includes(effectTargetId) && normalizeTcgBattleAbilityCardName(evolutionOption.card.name) === 'luxray gl lv.x' && (!state.player.front.some((card) => card.instanceId === targetId && normalizeTcgBattleAbilityCardName(card.name) === 'luxray gl') || !state.player.front.some((card) => card.instanceId === targetId))) return { success: false, error: 'Bright Look only activates when Luxray GL LV.X evolves your Active Luxray GL.' }
      if (usesDragoniteHealPower && ![...state.player.front, ...state.player.back].some((card) => card.instanceId === dragoniteHealTargetId && card.currentHp > 0 && card.currentHp < card.hp)) return { success: false, error: 'Choose a damaged Pokémon to heal.' }
      if (usesCardSearchAbility && (!hasCardSearchAbility || cardSearchIndex < 0 || cardSearchIndex >= state.player.deck.length)) return { success: false, error: 'Choose a card from your deck.' }
      const recoveryCount = getTcgBattleEvolutionDiscardRecoveryCount(evolutionOption.card)
      const evolutionBenchSearchCount = getTcgBattleEvolutionBenchSearchCount(evolutionOption.card)
      if (typeof effectTargetId === 'string' && effectTargetId.startsWith('redEyes:')) {
        const selectedBasic = state.opponent.discard.find((card) => card.instanceId === effectTargetId.slice('redEyes:'.length) && card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic'))
        if (!hasTcgBattleEvolutionOpponentDiscardBenchSearch(evolutionOption.card) || !selectedBasic || getOpenTcgBattleBenchSlots(state.opponent) < 1 || !canTcgBattlePutPokemonOnBench(state.opponent, selectedBasic)) return { success: false, error: 'Choose a Basic Pokémon from the opponent’s discard pile and an open Bench slot.' }
      }
      if (recoveryCount && Array.isArray(effectTargetId) && (effectTargetId.length < 1 || effectTargetId.length > recoveryCount || new Set(effectTargetId).size !== effectTargetId.length || effectTargetId.some((id) => !state.player.discard.some((card) => card.instanceId === id)))) return { success: false, error: 'Choose up to the allowed number of Pokémon from your discard pile.' }
      const evolutionEnergyEffect = getTcgBattleEvolutionEnergyEffect(evolutionOption.card)
      if (effectTargetId === 'energy' && (!evolutionEnergyEffect || !canApplyTcgBattleEvolutionEnergyEffect(state, 'player', evolutionEnergyEffect))) return { success: false, error: 'That Energy effect is unavailable for the current Energy state.' }
      if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionOnlySwitchEffect(evolutionOption.card) && !state.opponent.back.some((card) => card.instanceId === effectTargetId && card.currentHp > 0 && card.evolvesFrom)) return { success: false, error: 'Choose an opposing Benched Evolution Pokémon.' }
      if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionReturnPokemonEffect(evolutionOption.card)) {
        const returnTarget = [...state.player.front, ...state.player.back].find((card) => card.instanceId === effectTargetId && card.currentHp > 0 && card.instanceId !== evolutionOption.targetId && !normalizeTcgBattleAbilityCardName(card.name).startsWith('corviknight'))
        const returnTargetIsActive = returnTarget && state.player.front.some((card) => card.instanceId === returnTarget.instanceId)
        if (!returnTarget || returnTargetIsActive && !state.player.back.some((card) => card.currentHp > 0)) return { success: false, error: 'Choose a Pokémon that can legally return to your hand.' }
      }
      const evolved = applyTcgBattleEvolution(
        state.player,
        targetId,
        evolutionCardId,
        state.turnNumber,
        'player',
        state.opponent,
        state.playerGoesSecond,
        state,
      )
      if (!evolved) {
        return {
          success: false,
          error: 'That Pokémon cannot evolve with the selected card yet.',
        }
      }
      applyTcgBattleAmoongussSporeTrigger(state, 'player', evolved.target)
      applyTcgBattleEmperorAura(state, 'player', evolved.target)
      applyTcgBattleEvolutionaryGas(state, 'player', evolved.target)
      if (usesCardSearchAbility && !applyTcgBattleEvolutionCardSearch(state, 'player', evolved.target, cardSearchIndex)) return { success: false, error: 'That evolution search Ability is unavailable.' }
      applyTcgBattleMeganiumHerbalScent(state, 'player', evolved.target)
      applyTcgBattleFeraligatrBerserk(state, 'player', evolved.target)
      applyTcgBattleLightMachampTagTeam(state, 'player', evolved.target)
      applyTcgBattleAmoongussSporprise(state, 'player', evolved.target)
      applyTcgBattleServineSerpentineStrangle(state, 'player', evolved.target)
      if (usesEvolutionStatusEffect) applyTcgBattleEvolutionStatusEffect(state, 'player', evolved.target, evolutionStatusTargetId || undefined)
      if (effectTargetId === 'evolutionProtection') applyTcgBattleEvolutionAttackProtection(state, evolved.target)
      if (effectTargetId === 'evolutionDevolution') applyTcgBattleEvolutionDevolution(state, 'player', evolved.target)
      if (evolutionShuffleTargetId && !applyTcgBattleEvolutionShuffle(state, 'player', evolved.target, evolutionShuffleTargetId)) return { success: false, error: 'That evolution shuffle Ability is unavailable.' }
      if (effectTargetId === 'evolutionDiscard' && !applyTcgBattleEvolutionDiscard(state, 'player', evolved.target)) return { success: false, error: 'That Pokémon discard Ability is unavailable.' }
      if (usesEvolutionAttackBoost && !applyTcgBattleEvolutionAttackBoost(state, 'player', evolved.target)) return { success: false, error: 'That evolution damage Ability is unavailable.' }
      if (effectTargetId === 'softboiled') applyTcgBattleBlisseySoftboiled(state, 'player', evolved.target)
      if (usesMiloticHealPower) applyTcgBattleMiloticHealingShower(state, 'player', evolved.target)
      if (usesMiloticDiscardBench && !applyTcgBattleMiloticDiscardBench(state, 'player', evolved.target)) return { success: false, error: 'Milotic’s Recover has no legal Basic Pokémon to put on a Bench.' }
      if (usesDragoniteHealPower) applyTcgBattleEvolutionTargetedFullHealAbility(state, 'player', evolved.target, dragoniteHealTargetId)
      if (!isTcgBattleHealingPrevented(state) && applyTcgBattleEvolutionFullHealAbility(state, 'player', evolved.target)) {
        // The evolution Ability resolves automatically when the new Pokémon enters play.
      } else if (!isTcgBattleHealingPrevented(state) && (evolutionOption.effect === 'pichuHeal' || evolutionOption.effect === 'eeveeHeal' || evolutionOption.effect === 'babyHeal') && evolutionOption.abilityIndex !== undefined && evolutionOption.abilityName) {
        evolved.target.currentHp = evolved.target.hp
        evolved.target.abilityUses = { ...evolved.target.abilityUses, [`${evolutionOption.abilityIndex}:${evolutionOption.abilityName}`]: state.turnNumber }
      }
      if (effectTargetId === 'deckDiscard') applyTcgBattleEvolutionDeckDiscardAbility(state, 'player', evolved.target)
      if (effectTargetId === 'evolutionHandDiscard' && !applyTcgBattleEvolutionRandomHandDiscard(state, 'player', evolved.target)) return { success: false, error: 'That evolution Ability is unavailable.' }
      if (recoveryCount && Array.isArray(effectTargetId) && !applyTcgBattleEvolutionDiscardRecovery(state, 'player', evolved.target, effectTargetId)) return { success: false, error: 'That evolution Ability is unavailable.' }
      if (evolutionBenchSearchCount && (Array.isArray(effectTargetId) || typeof effectTargetId === 'string' && effectTargetId.startsWith('redEyes:')) && !applyTcgBattleEvolutionBenchSearch(state, 'player', evolved.target, Array.isArray(effectTargetId) ? effectTargetId : [`opponent-discard:${effectTargetId.slice('redEyes:'.length)}`])) return { success: false, error: 'Choose legal Pokémon for this Evolution Ability.' }
      if (effectTargetId === 'energy' && evolutionEnergyEffect) applyTcgBattleEvolutionEnergyEffect(state, 'player', evolved.target)

      if (effectTargetId === 'draw' && !applyTcgBattleEvolutionDrawAbility(state, 'player', evolved.target)) {
        return { success: false, error: 'That evolution draw Ability is unavailable.' }
      }
      if (typeof effectTargetId === 'string' && effectTargetId !== 'draw' && effectTargetId !== 'energy' && hasTcgBattleEvolutionSwitchEffect(evolved.target) && !applyTcgBattleEvolutionSwitchAbility(state, 'player', evolved.target, effectTargetId)) {
        return { success: false, error: 'That evolution switch target is invalid.' }
      }
      if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionReturnPokemonEffect(evolved.target) && !applyTcgBattleEvolutionReturnPokemon(state, 'player', evolved.target, effectTargetId)) return { success: false, error: 'That evolution return target is invalid.' }
      if (typeof effectTargetId === 'string' && hasTcgBattleEvolutionSelfSwitchEffect(evolved.target) && !applyTcgBattleEvolutionSelfSwitchAbility(state, 'player', evolved.target, effectTargetId)) return { success: false, error: 'That Flame Dash target is invalid.' }
      if (getTcgBattleEvolutionDamageEffect(evolved.target) && effectTargetId && effectTargetId !== 'draw' && effectTargetId !== 'energy' && !hasTcgBattleEvolutionSwitchEffect(evolved.target) && !applyTcgBattleEvolutionDamageAbility(state, 'player', evolved.target, effectTargetId)) {
        return { success: false, error: 'That evolution Ability target is invalid.' }
      }
      if (effectTargetId === 'azumarillFroth' && !applyTcgBattleAzumarillFroth(state, 'player', evolved.target)) return { success: false, error: 'Azumarill’s Froth is unavailable.' }

      clearDamageEvents(state)
      applyTcgBattleDarkestImpulse(state, 'player', evolved.target)
      state.consecutivePasses = 0
      state.log.unshift(
        `You evolved ${evolved.previousName} into ${evolved.evolution.name}.`,
      )
      state.lastAction = {
        id: randomUUID(),
        side: 'player',
        kind: 'evolve',
        frontId: evolved.target.instanceId,
        evolutionCardId: evolved.evolution.id,
      }
      afterPlayerFreeEvolution(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to evolve.',
    }
  }
}

export async function executeTcgBattlePlayBasicToBench(cardInstanceId: string, expectedRevision?: number): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }
    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(user.id, expectedRevision, (state, viewerSide) => {
        if (state.phase !== 'battle' || state.activeSide !== viewerSide) return 'It is not your turn.'
        const side = state[viewerSide]
        const card = side.hand.find((entry) => entry.instanceId === cardInstanceId)
        const emergencyRotation = Boolean(card && hasTcgBattleKlinklangEmergencyRotation(card))
        const lastCardBenchDrawIndex = getLastCardBenchDrawAbilityIndex(card)
        const lastCardBenchDraw = lastCardBenchDrawIndex >= 0
        const opposingSide = state[viewerSide === 'player' ? 'opponent' : 'player']
        const prizeAdvantageBench = Boolean(card && hasTcgBattleLuxrayPrizeBenchAbility(card) && !isTcgBattleAbilitySuppressed(card, [state.player, state.opponent]) &&
          getTcgBattleRemainingPrizeCount(state, viewerSide) > getTcgBattleRemainingPrizeCount(state, viewerSide === 'player' ? 'opponent' : 'player'))
        const teamRocketArbok = opposingSide.front.some((pokemon) => pokemon.currentHp > 0 && normalizeTcgBattleAbilityCardName(pokemon.name).startsWith("team rocket's arbok") && !isTcgBattleAbilitySuppressedByShadyTail(pokemon, [state.player, state.opponent]) && pokemon.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "as long as this pokemon is in the active spot, your opponent can't play any pokemon that has an ability from their hand, except for team rocket's pokemon."))
        if (card && teamRocketArbok && card.abilities?.length && !normalizeTcgBattleAbilityCardName(card.name).includes("team rocket's")) return "Team Rocket's Arbok prevents playing Pokémon with Abilities from your hand."
        const opponentHasStage2 = [...opposingSide.front, ...opposingSide.back].some((pokemon) => pokemon.currentHp > 0 && pokemon.subtypes.some((subtype) => subtype.toLowerCase() === 'stage 2'))
        const handToBenchAbility = Boolean(emergencyRotation && opponentHasStage2) || prizeAdvantageBench
        if (!card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && !handToBenchAbility && !lastCardBenchDraw) return 'Choose a Basic Pokémon from your hand, or use a legal hand-play Ability.'
        if (lastCardBenchDraw && (side.hand.length !== 1 || side.front.filter((pokemon) => pokemon.currentHp > 0).length < 3 || getOpenTcgBattleBenchSlots(side) < 1 || !canTcgBattlePutPokemonOnBench(side, card) || isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) return 'This Ability requires this to be your only hand card, three occupied front slots, and an open Bench slot.'
        if (handToBenchAbility && (side.front.filter((pokemon) => pokemon.currentHp > 0).length < 3 || getOpenTcgBattleBenchSlots(side) < 1 || !canTcgBattlePutPokemonOnBench(side, card))) return 'This hand-play Ability requires all 3 front slots filled and an open legal Bench slot.'
        const goesToFront = !handToBenchAbility && !lastCardBenchDraw && side.front.length < 3
        if (!goesToFront && (getOpenTcgBattleBenchSlots(side) < 1 || !canTcgBattlePutPokemonOnBench(side, card))) return 'Fill all 3 front slots before playing Pokémon onto the Bench.'
        side.hand = side.hand.filter((entry) => entry.instanceId !== cardInstanceId)
        const played = createTcgBattleCardState(card, side.front.length + side.back.length + side.discard.length + side.hand.length)
        if (goesToFront) {
          played.playedToFrontTurn = state.turnNumber
          side.front.push(played)
        }
        else {
          played.playedToBenchTurn = state.turnNumber
          if (lastCardBenchDraw) {
            const ability = played.abilities?.[lastCardBenchDrawIndex]
            if (ability) played.abilityUses = { ...played.abilityUses, [`${lastCardBenchDrawIndex}:${ability.name}`]: state.turnNumber }
          }
          if (handToBenchAbility) {
            const abilityIndex = played.abilities?.findIndex((ability) => hasTcgBattleKlinklangEmergencyRotation({ ...played, abilities: [ability] }) || hasTcgBattleLuxrayPrizeBenchAbility({ ...played, abilities: [ability] })) ?? -1
            const ability = abilityIndex >= 0 ? played.abilities?.[abilityIndex] : undefined
            if (ability) played.abilityUses = { ...played.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
          }
          side.back.push(played)
          applyDarkMagcargoHotPlate(state, viewerSide, played)
        }
        applyTcgBattleAmoongussSporeTrigger(state, viewerSide, played)
        applyTcgBattleFlareonStarBenchEntry(state, viewerSide, played)
        applyTcgBattleJolteonStarBenchEntry(state, viewerSide, played)
        state.consecutivePasses = 0
        state.log.unshift(`${getTcgPvpSideName(state, viewerSide)} played ${played.name} from hand into the ${goesToFront ? 'front row' : 'Bench'}.`)
        if (lastCardBenchDraw) {
          const drawn = drawTcgBattleCards(side.deck, Math.min(3, side.deck.length))
          for (const drawnCard of drawn) {
            const deckIndex = side.deck.findIndex((deckCard) => deckCard.id === drawnCard.id)
            if (deckIndex >= 0) side.deck.splice(deckIndex, 1)
          }
          side.hand.push(...drawn)
          state.log.unshift(`${played.name}'s ${played.abilities?.[lastCardBenchDrawIndex]?.name || 'Ability'} drew ${drawn.length} cards.`)
        }
        state.lastAction = { id: randomUUID(), side: viewerSide, kind: 'bench', frontId: played.instanceId }
        settleTcgPvpAction(state, viewerSide, false, true)
      }, true)
    }
    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'battle' || state.activeSide !== 'player') return { success: false, error: 'It is not your turn.' }
      const card = state.player.hand.find((entry) => entry.instanceId === cardInstanceId)
      const emergencyRotation = Boolean(card && hasTcgBattleKlinklangEmergencyRotation(card))
      const prizeAdvantageBench = Boolean(card && hasTcgBattleLuxrayPrizeBenchAbility(card) && !isTcgBattleAbilitySuppressed(card, [state.player, state.opponent]) &&
        getTcgBattleRemainingPrizeCount(state, 'player') > getTcgBattleRemainingPrizeCount(state, 'opponent'))
      const lastCardBenchDrawIndex = getLastCardBenchDrawAbilityIndex(card)
      const lastCardBenchDraw = lastCardBenchDrawIndex >= 0
      const teamRocketArbok = state.opponent.front.some((pokemon) => pokemon.currentHp > 0 && normalizeTcgBattleAbilityCardName(pokemon.name).startsWith("team rocket's arbok") && !isTcgBattleAbilitySuppressedByShadyTail(pokemon, [state.player, state.opponent]) && pokemon.abilities?.some((ability) => normalizeTcgBattleAbilityText(ability.text).replace(/\s+/g, ' ').trim() === "as long as this pokemon is in the active spot, your opponent can't play any pokemon that has an ability from their hand, except for team rocket's pokemon."))
      if (card && teamRocketArbok && card.abilities?.length && !normalizeTcgBattleAbilityCardName(card.name).includes("team rocket's")) return { success: false, error: "Team Rocket's Arbok prevents playing Pokémon with Abilities from your hand." }
      const opponentHasStage2 = [...state.opponent.front, ...state.opponent.back].some((pokemon) => pokemon.currentHp > 0 && pokemon.subtypes.some((subtype) => subtype.toLowerCase() === 'stage 2'))
      const handToBenchAbility = Boolean(emergencyRotation && opponentHasStage2) || prizeAdvantageBench
      if (!card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && !handToBenchAbility && !lastCardBenchDraw) return { success: false, error: 'Choose a Basic Pokémon from your hand, or use a legal hand-play Ability.' }
      if (lastCardBenchDraw && (state.player.hand.length !== 1 || state.player.front.filter((pokemon) => pokemon.currentHp > 0).length < 3 || getOpenTcgBattleBenchSlots(state.player) < 1 || !canTcgBattlePutPokemonOnBench(state.player, card) || isTcgBattleAbilitySuppressedByShadyTail(card, [state.player, state.opponent]))) return { success: false, error: 'This Ability requires this to be your only hand card, three occupied front slots, and an open Bench slot.' }
      if (handToBenchAbility && (state.player.front.filter((pokemon) => pokemon.currentHp > 0).length < 3 || getOpenTcgBattleBenchSlots(state.player) < 1 || !canTcgBattlePutPokemonOnBench(state.player, card))) return { success: false, error: 'This hand-play Ability requires all 3 front slots filled and an open legal Bench slot.' }
      const goesToFront = !handToBenchAbility && !lastCardBenchDraw && state.player.front.length < 3
      if (!goesToFront && (getOpenTcgBattleBenchSlots(state.player) < 1 || !canTcgBattlePutPokemonOnBench(state.player, card))) return { success: false, error: 'Fill all 3 front slots before playing Pokémon onto the Bench.' }
      state.player.hand = state.player.hand.filter((entry) => entry.instanceId !== cardInstanceId)
      const played = createTcgBattleCardState(card, state.player.front.length + state.player.back.length + state.player.discard.length + state.player.hand.length)
      if (goesToFront) {
        played.playedToFrontTurn = state.turnNumber
        state.player.front.push(played)
      }
      else {
        played.playedToBenchTurn = state.turnNumber
        if (lastCardBenchDraw) {
          const ability = played.abilities?.[lastCardBenchDrawIndex]
          if (ability) played.abilityUses = { ...played.abilityUses, [`${lastCardBenchDrawIndex}:${ability.name}`]: state.turnNumber }
        }
        if (handToBenchAbility) {
          const abilityIndex = played.abilities?.findIndex((ability) => hasTcgBattleKlinklangEmergencyRotation({ ...played, abilities: [ability] }) || hasTcgBattleLuxrayPrizeBenchAbility({ ...played, abilities: [ability] })) ?? -1
          const ability = abilityIndex >= 0 ? played.abilities?.[abilityIndex] : undefined
          if (ability) played.abilityUses = { ...played.abilityUses, [`${abilityIndex}:${ability.name}`]: state.turnNumber }
        }
        state.player.back.push(played)
        applyDarkMagcargoHotPlate(state, 'player', played)
      }
      applyTcgBattleAmoongussSporeTrigger(state, 'player', played)
      applyTcgBattleFlareonStarBenchEntry(state, 'player', played)
      applyTcgBattleJolteonStarBenchEntry(state, 'player', played)
      state.consecutivePasses = 0
      state.log.unshift(`You played ${played.name} from hand into the ${goesToFront ? 'front row' : 'Bench'}.`)
      if (lastCardBenchDraw) {
        const drawn = drawTcgBattleCards(state.player.deck, Math.min(3, state.player.deck.length))
        for (const drawnCard of drawn) {
          const deckIndex = state.player.deck.findIndex((deckCard) => deckCard.id === drawnCard.id)
          if (deckIndex >= 0) state.player.deck.splice(deckIndex, 1)
        }
        state.player.hand.push(...drawn)
        state.log.unshift(`${played.name}'s ${played.abilities?.[lastCardBenchDrawIndex]?.name || 'Ability'} drew ${drawn.length} cards.`)
      }
      state.lastAction = { id: randomUUID(), side: 'player', kind: 'bench', frontId: played.instanceId }
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unable to play that Basic Pokémon.' }
  }
}
