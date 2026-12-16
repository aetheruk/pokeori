import { newRootsBattles } from '@/data/new-roots-challenge'
import type { User } from '@/payload-types'
import type { BattleState } from '@/utilities/battle/types'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { calculateCandyRewards } from '@/utilities/rewards/candy-logic'
import {
  buildArtisanMaterialRewards,
  buildBrokenBallRewards,
} from '@/utilities/artisan/material-drops'
import { getResearchObserver } from '@/utilities/battle/research-observer'
import { getInvolvedPlayerPokemon } from '@/utilities/battle/participants'
import {
  calculatePokemonContentSkillXp,
  resolveSkillXpConfig,
} from '@/data/skills/xp'
import { getBattleAbilityWinRewards } from '@/utilities/battle/abilities'
import { getWildBattleCandyMultiplier } from '@/utilities/battle/held-items'
import { getPokemonBattleExperience } from '@/utilities/pokemon/experience'
import { getPersistentPokemonId } from '@/utilities/battle/pokemon-metrics'
import { ALPHA_RESEARCH_XP } from '@/utilities/pokemon/alpha'
import { items } from '@/data/items'
import { rollNamedPokemonBattleRewards } from '@/utilities/pokemon/named-pokemon'

const SS_ANNE_EVENING_CRUISE_PAYOUT_MULTIPLIER = 0.2

function battleResearchXp(opponentLevel: number): number {
  if (opponentLevel >= 60) return 3
  if (opponentLevel >= 30) return 2
  return 1
}

function scalePokedollarRewardQuantity(
  quantity: unknown,
  multiplier: number,
): unknown {
  if (typeof quantity !== 'number') return quantity
  return Math.max(1, Math.round(quantity * multiplier))
}

function scaleRepeatBattleCashRewards(
  state: BattleState,
  rewards: any[],
): any[] {
  if (state.expeditionContext?.expeditionId !== 'ss-anne-evening-cruise') {
    return rewards
  }

  return rewards.map((reward) => {
    if (reward?.type !== 'currency' || reward.targetId !== 'pokedollars') {
      return reward
    }

    return {
      ...reward,
      quantity: scalePokedollarRewardQuantity(
        reward.quantity,
        SS_ANNE_EVENING_CRUISE_PAYOUT_MULTIPLIER,
      ),
    }
  })
}

export function buildBattleWinRewards(
  state: BattleState,
  user: User,
  battleConfig: any,
) {
  const rewardsToGrant = scaleRepeatBattleCashRewards(state, [
    ...(battleConfig.rewards || []),
  ])
  rewardsToGrant.push(...(state.moveRewards || []))
  const userSkills = user.skills || {}
  const researchingLevel = (userSkills as any)?.researching?.level || 1

  let totalBattlingXp = 0
  for (const enemy of state.enemyTeam) {
    const enemyLevel = typeof enemy.level === 'number' ? enemy.level : 1
    const formData =
      getPokemonForm(enemy.formId) || getPokemonSpecies(enemy.speciesId)
    const xpConfig = resolveSkillXpConfig(
      'battling',
      enemyLevel,
      battleConfig.skillXp,
    )
    totalBattlingXp += calculatePokemonContentSkillXp(
      xpConfig.skill,
      xpConfig.level,
      formData?.base_experience,
    )
  }

  const generatedXpMultiplier =
    typeof battleConfig.generatedXpMultiplier === 'number' &&
    Number.isFinite(battleConfig.generatedXpMultiplier)
      ? Math.max(0, battleConfig.generatedXpMultiplier)
      : 1
  totalBattlingXp = Math.round(totalBattlingXp * generatedXpMultiplier)

  if (totalBattlingXp > 0) {
    const skill = battleConfig.skillXp?.skill || 'battling'
    rewardsToGrant.push({
      type: 'xp',
      quantity: totalBattlingXp,
      dropChance: 100,
      skill,
    })
  }

  const involvedPlayerPokemon = getInvolvedPlayerPokemon(state)
  const isPlayerVersusPlayer = state.isPvp === true || battleConfig.pvp === true
  const enemyLevels = state.enemyTeam.map((enemy) =>
    typeof enemy.level === 'number' ? enemy.level : 1,
  )
  const highestEnemyLevel = Math.max(1, ...enemyLevels)
  // Participants earn one award per win, not one per opposing team slot.
  const participantResearchXp = isPlayerVersusPlayer || state.chronicle
    ? 1
    : battleResearchXp(highestEnemyLevel)
  if (!isPlayerVersusPlayer && !state.chronicle) {
    const participantIndexes = new Set(state.playerParticipantIndexes || [])
    const involvedIds = new Set(
      involvedPlayerPokemon
        .map((pokemon) => getPersistentPokemonId(pokemon))
        .filter((id): id is string => Boolean(id)),
    )
    const experienceRecipients = state.playerTeam.flatMap((pokemon, index) => {
      const pokemonId = getPersistentPokemonId(pokemon)
      if (!pokemonId) return []

      const participated = participantIndexes.size > 0
        ? participantIndexes.has(index)
        : involvedIds.has(pokemonId)

      // Exp. Share is enabled from the start of the game. Healthy team
      // members that did not enter receive the half-share; participants keep
      // the full award. A participant remains eligible even if it fainted.
      if (!participated && pokemon.currentHp <= 0) return []
      return [{ pokemon, pokemonId, participated }]
    })

    for (const { pokemon, pokemonId, participated } of experienceRecipients) {
      // `level` is the battle-projected level and may be capped for a gym or
      // VS Seeker fight. PvE experience must use the owned Pokémon's real
      // persisted level instead.
      const actualPokemonLevel =
        typeof pokemon.actualLevel === 'number' && pokemon.actualLevel > 0
          ? pokemon.actualLevel
          : pokemon.level
      const totalPokemonExperience = state.enemyTeam.reduce((total, enemy) => {
        const formData =
          getPokemonForm(enemy.formId) || getPokemonSpecies(enemy.speciesId)
        return total + getPokemonBattleExperience(
          formData?.base_experience,
          {
            opponentLevel:
              typeof enemy.level === 'number' ? enemy.level : 1,
            participantLevel: actualPokemonLevel,
            isTrainerBattle: battleConfig.isWildBattle !== true,
            luckyEgg: pokemon.heldItem?.id === 'lucky-egg',
            expShare: !participated,
          },
        )
      }, 0)

      if (totalPokemonExperience > 0) {
        rewardsToGrant.push({
          type: 'pokemon_experience',
          targetId: pokemonId,
          quantity: totalPokemonExperience,
          dropChance: 100,
        })
      }
    }
  }

  for (const pokemon of involvedPlayerPokemon) {
    const researchFormId =
      pokemon.originalFormId ||
      pokemon.battleAbilityState?.originalTransform?.formId ||
      pokemon.formId
    if (!researchFormId) continue
    const observer = isPlayerVersusPlayer || state.chronicle || battleConfig.disableRewards
      ? null
      : getResearchObserver(pokemon)
    rewardsToGrant.push({
      type: 'pokemon_research_xp',
      targetId: researchFormId,
      quantity: participantResearchXp + (observer?.heldConfig.effect.rewardBonus ?? 0),
      dropChance: 100,
    })
  }

  for (const pokemon of involvedPlayerPokemon) {
    for (const effect of getBattleAbilityWinRewards(pokemon)) {
      rewardsToGrant.push(...effect.rewards.map((reward) => ({ ...reward })))
    }
  }

  if (battleConfig.isWildBattle) {
    const allEnemyTypes: string[] = []
    for (const enemy of state.enemyTeam) {
      const formData =
        getPokemonForm(enemy.formId) || getPokemonSpecies(enemy.speciesId)
      if (formData?.types) {
        allEnemyTypes.push(...formData.types)
      }
      if (enemy.formId) {
        rewardsToGrant.push({
          type: 'pokemon_research_xp',
          targetId: enemy.formId,
          quantity: enemy.isAlpha ? ALPHA_RESEARCH_XP : battleResearchXp(enemy.level),
          dropChance: 100,
        })
      }
    }

    if (state.enemyTeam.length > 0) {
      const effectiveBrokenBallLevel =
        typeof battleConfig.levelCap === 'number'
          ? Math.min(highestEnemyLevel, battleConfig.levelCap)
          : highestEnemyLevel
      if (allEnemyTypes.length > 0) {
        rewardsToGrant.push(
          ...buildArtisanMaterialRewards(
            {
              speciesId: 0,
              level: effectiveBrokenBallLevel,
              types: allEnemyTypes,
              researchingLevel,
            },
            'battle',
          ),
        )
      }
      rewardsToGrant.push(
        ...buildBrokenBallRewards(
          {
            level: effectiveBrokenBallLevel,
            researchingLevel,
          },
          'wild-battle',
        ),
      )
    }
  }

  const candyRewards = calculateCandyRewards(
    battleConfig,
    enemyLevels,
    battleConfig.isWildBattle
      ? getWildBattleCandyMultiplier(involvedPlayerPokemon)
      : 1,
  )
  rewardsToGrant.push(...candyRewards)

  if (newRootsBattles.some((battle) => battle.id === battleConfig.id)) {
    return rewardsToGrant.filter(({ type }) =>
      type === 'xp' || type === 'pokemon_research_xp' || type === 'pokemon_experience')
  }

  if (
    battleConfig.isWildBattle === true && !isPlayerVersusPlayer && !state.chronicle &&
    state.enemyTeam.some((enemy) => enemy.namedPokemonId && enemy.currentHp <= 0)
  ) {
    return rollNamedPokemonBattleRewards(rewardsToGrant)
  }

  const defeatedAlpha =
    battleConfig.isWildBattle === true &&
    state.enemyTeam.some((enemy) => enemy.isAlpha && enemy.currentHp <= 0)
  if (!defeatedAlpha) return rewardsToGrant

  return rewardsToGrant.map((reward) => {
    const isUniqueItem =
      reward.type === 'item' &&
      items.some((item) => item.id === reward.targetId && item.unique)
    const multiplier = reward.type === 'xp' ? 5
      : reward.type === 'pokemon_experience' ? 2
        : reward.type === 'item' && !isUniqueItem ? 3 : 1
    if (multiplier === 1) return reward
    const baseQuantity = reward.quantity ?? 1
    const quantity = typeof baseQuantity === 'number'
      ? baseQuantity * multiplier
      : { min: baseQuantity.min * multiplier, max: baseQuantity.max * multiplier }
    return { ...reward, quantity }
  })
}
