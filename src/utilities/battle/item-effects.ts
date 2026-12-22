import type { BattlePokemon, StatStages } from '@/utilities/battle/types'
import {
  DEFAULT_STAT_STAGES,
  resetBattleStatStages,
} from '@/utilities/battle/stats-calc'
import type { BattleEffect } from '@/data/items'
import { getBattleRestrictedPokemonRarityLabel } from '@/utilities/pokemon/rarity-effects'
import { formatBattleStatName } from './stat-labels'

export interface BattleItemEffectResult {
  applied: boolean
  message: string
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
