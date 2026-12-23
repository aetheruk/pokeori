import type { BattlePokemon, BattleState, StatStages } from '@/utilities/battle/types'
import {
  DEFAULT_STAT_STAGES,
  resetBattleStatStages,
} from '@/utilities/battle/stats-calc'
import type { BattleEffect } from '@/data/items'
import { getBattleRestrictedPokemonRarityLabel } from '@/utilities/pokemon/rarity-effects'
import { formatBattleStatName } from './stat-labels'
import { getPokemonMoveUsesRemaining } from './move-uses'

export interface BattleItemEffectResult {
  applied: boolean
  message: string
  friendshipPenalty?: number
}

export function getBattleItemRarityRestriction(
  pokemon: BattlePokemon,
  effectType: BattleEffect['type'],
): string | null {
  const restrictedRarity = getBattleRestrictedPokemonRarityLabel(pokemon)
  return restrictedRarity && effectType !== 'reveal-stance'
    ? `Battle items have no effect on ${restrictedRarity} Pokemon.`
    : null
}

function formatMessages(messages: string[]): string {
  return messages.filter(Boolean).join('\n')
}

function clearMatchingStatus(
  pokemon: BattlePokemon,
  clearStatus: NonNullable<BattleEffect['clearStatus']>,
): BattleItemEffectResult {
  if (!pokemon.status)
    return { applied: false, message: `${pokemon.name} is already healthy!` }

  const currentStatus = pokemon.status.id
  const statusMatches =
    clearStatus === 'all' ||
    (Array.isArray(clearStatus)
      ? clearStatus.includes(currentStatus)
      : clearStatus === currentStatus)

  if (!statusMatches)
    return { applied: false, message: "It won't have any effect." }

  pokemon.status = undefined
  return {
    applied: true,
    message: `${pokemon.name} was cured of ${currentStatus}!`,
  }
}

export function applyBattleItemEffect(params: {
  pokemon: BattlePokemon
  battleEffect: BattleEffect
}): BattleItemEffectResult {
  const { pokemon, battleEffect } = params
  if (battleEffect.type === 'revive' && pokemon.disqualifiedByGymRule) {
    return { applied: false, message: `${pokemon.name} was disqualified and can't rejoin this battle.` }
  }
  const rarityRestriction = getBattleItemRarityRestriction(pokemon, battleEffect.type)
  if (rarityRestriction) return { applied: false, message: rarityRestriction }

  const messages: string[] = []
  let applied = false

  if (pokemon.status?.id === 'vanished' && !getBattleRestrictedPokemonRarityLabel(pokemon)) {
    pokemon.status = undefined
    messages.push(`${pokemon.name} returned to the battle!`)
    applied = true
  }

  if (battleEffect.type === 'revive') {
    if (pokemon.currentHp > 0) {
      return { applied: false, message: `${pokemon.name} is not fainted.` }
    }

    // A faint ends all temporary stat-stage changes even when the player
    // revives the Pokemon in place instead of switching it out.
    resetBattleStatStages(pokemon)

    const revivePercent = Math.max(1, Math.min(100, battleEffect.reviveHpPercent || 50))
    pokemon.currentHp = Math.max(1, Math.floor((pokemon.maxHp * revivePercent) / 100))
    return {
      applied: true,
      message: `${pokemon.name} was revived with ${pokemon.currentHp} HP!`,
    }
  }

  if (battleEffect.type === 'heal') {
    if (battleEffect.healFull) {
      const healedAmount = pokemon.maxHp - pokemon.currentHp
      if (healedAmount > 0) {
        pokemon.currentHp = pokemon.maxHp
        messages.push(`${pokemon.name} was fully healed! (+${healedAmount} HP)`)
        applied = true
      }
    }

    const healAmount =
      battleEffect.healAmount ??
      (battleEffect.healPercent !== undefined
        ? Math.max(
            1,
            Math.floor((pokemon.maxHp * battleEffect.healPercent) / 100),
          )
        : undefined)

    if (healAmount !== undefined && healAmount > 0) {
      const actualHeal = Math.min(healAmount, pokemon.maxHp - pokemon.currentHp)
      if (actualHeal > 0) {
        pokemon.currentHp = Math.min(
          pokemon.maxHp,
          pokemon.currentHp + healAmount,
        )
        messages.push(`${pokemon.name} was healed for ${actualHeal} HP!`)
        applied = true
      }
    }

    if (battleEffect.clearStatus) {
      const statusResult = clearMatchingStatus(
        pokemon,
        battleEffect.clearStatus,
      )
      if (statusResult.applied) {
        messages.push(statusResult.message)
        applied = true
      } else if (!applied) {
        return statusResult
      }
    }

    if (applied) return { applied: true, message: formatMessages(messages) }

    if (
      battleEffect.healFull ||
      battleEffect.healAmount ||
      battleEffect.healPercent !== undefined
    ) {
      return {
        applied: false,
        message: `${pokemon.name} is already at full HP.`,
      }
    }
  }

  if (battleEffect.type === 'buff') {
    pokemon.statStages ??= { ...DEFAULT_STAT_STAGES }
    if (battleEffect.buffStat && battleEffect.buffStages) {
      const statKey = battleEffect.buffStat as keyof StatStages
      const currentStage = pokemon.statStages[statKey] || 0
      const maxStage = statKey === 'crit' ? 3 : 6
      const newStage = Math.min(
        maxStage,
        currentStage + battleEffect.buffStages,
      )
      if (newStage === currentStage) {
        if (applied) return { applied: true, message: formatMessages(messages) }
        return {
          applied: false,
          message: `${pokemon.name}'s ${formatBattleStatName(battleEffect.buffStat)} won't go any higher.`,
        }
      }

      pokemon.statStages[statKey] = newStage
      messages.push(
        `${pokemon.name}'s ${formatBattleStatName(battleEffect.buffStat)} rose!`,
      )
      return { applied: true, message: formatMessages(messages) }
    }
  }

  if (battleEffect.type === 'tera' && battleEffect.teraType) {
    pokemon.teraTypeOverride = battleEffect.teraType
    messages.push(
      `${pokemon.name}'s next attack will be ${
        battleEffect.teraType.charAt(0).toUpperCase() +
        battleEffect.teraType.slice(1)
      } type!`,
    )
    return {
      applied: true,
      message: formatMessages(messages),
    }
  }

  if (battleEffect.type === 'reveal-stance') {
    messages.push('The enemy stance was revealed!')
    return { applied: true, message: formatMessages(messages) }
  }

  if (battleEffect.clearStatus) {
    const statusResult = clearMatchingStatus(pokemon, battleEffect.clearStatus)
    if (statusResult.applied) {
      messages.push(statusResult.message)
      return { applied: true, message: formatMessages(messages) }
    }
    if (applied) return { applied: true, message: formatMessages(messages) }
    return statusResult
  }

  return {
    applied,
    message: formatMessages(messages) || "It won't have any effect.",
  }
}

/** Shared move-use pool per Pokemon, capped at the encounter's initial allowance. */
export function getMoveUseRestorePlan(state: BattleState, pokemon: BattlePokemon, effect: BattleEffect) {
  const cap = state.config?.movesPerBattle
  if (typeof cap !== 'number' || !Number.isFinite(cap) || cap < 1) return []
  const activeIndices = state.format === 'double' ? state.activePlayerSlots ?? [] : [state.activePlayerIndex]
  if (!activeIndices.some(index => index !== null && state.playerTeam[index] === pokemon)) return []
  const targets = effect.restoreMoveUsesTeam ? state.playerTeam : [pokemon]
  return targets.flatMap(target => {
    if (target.disqualifiedByGymRule || getBattleItemRarityRestriction(target, effect.type)) return []
    const fallback = target === state.playerTeam[state.activePlayerIndex] ? state.powers?.moveUsesRemaining : cap
    const before = getPokemonMoveUsesRemaining(target, fallback)
    const amount = effect.restoreMoveUses === 'full' ? cap : effect.restoreMoveUses ?? 0
    const gained = Math.max(0, Math.min(amount, cap - before))
    return gained > 0 ? [{ target, after: before + gained, gained }] : []
  })
}

export function applyBattleMedicineEffect(params: {
  state: BattleState
  pokemon: BattlePokemon
  battleEffect: BattleEffect
}): BattleItemEffectResult {
  const {state, pokemon, battleEffect} = params
  if (battleEffect.type === 'restore-move-uses') {
    const plan = getMoveUseRestorePlan(state, pokemon, battleEffect)
    if (!plan.length) return {applied: false, message: 'No move uses need restoring.'}
    for (const entry of plan) {
      entry.target.moveUsesRemaining = entry.after
      if (entry.target === state.playerTeam[state.activePlayerIndex] && state.powers) state.powers.moveUsesRemaining = entry.after
    }
    return {applied:true, message:plan.map(entry => `${entry.target.name} recovered ${entry.gained} move uses!`).join('\n')}
  }
  if (battleEffect.bitterMedicine && battleEffect.type !== 'revive' && pokemon.currentHp <= 0)
    return {applied:false, message:'A fainted Pokemon needs a revival item.'}
  const result = applyBattleItemEffect({pokemon,battleEffect})
  if (!result.applied || !battleEffect.bitterMedicine) return result
  const friendship = typeof pokemon.friendship === 'number' ? pokemon.friendship : 70
  const friendshipPenalty = Math.min(friendship, friendship >= 200 ? 10 : 5)
  pokemon.friendship = Math.max(0, friendship - friendshipPenalty)
  return {...result, friendshipPenalty, message:result.message + (friendshipPenalty ? `\n${pokemon.name} disliked the bitter medicine.` : '')}
}
