import type { BattlePokemon, BattleState } from './types'
import { NATURES } from '@/data/natures'
import { getItemById } from '@/data/items'
import type { HeldItemConfig } from '@/data/items'
import { getBattleRestrictedPokemonRarityLabel } from '@/utilities/pokemon/rarity-effects'
import type { BattleStance } from './types'
import { applyBattleItemEffect } from './item-effects'
import { getHeldItemDefinition } from '@/utilities/pokemon/held-items'
import {
  applyBattleBerryConsumedAbilityEffects,
  getBattleConsumedBerryRestoreChance,
  getBattleBerryEffectMultiplier,
  getBattleBerryTriggerThresholdPercent,
  blocksBattleStatusByAbility,
  getBattleIndirectDamageBlockMessage,
  suppressesBattleHeldItemEffectsByAbility,
} from './abilities'
import type { WeatherType } from '@/data/weather'
import {
  VIOLET_GYM_WAVE_BATTLE_IDS,
  violetGymTypeExceptionAbilityId,
  violetGymTypeExceptionItemId,
} from '@/data/johto-violet-gym'

export type HeldItemTriggerContext = 'hp' | 'status'

export interface HeldItemUseResult {
  applied: boolean
  message: string
  itemId?: string
}

export interface HeldDamageBlockResult {
  damage: number
  blocked: number
  berryConsumed?: boolean
  applied: boolean
  message: string
  itemId?: string
}

function statusMatches(
  currentStatus: string | undefined,
  configuredStatus: string | string[] | 'all',
): boolean {
  if (!currentStatus) return false
  if (configuredStatus === 'all') return true
  if (Array.isArray(configuredStatus))
    return configuredStatus.includes(currentStatus)
  return configuredStatus === currentStatus
}

function getHeldItemId(pokemon: BattlePokemon): string | null {
  return (
    pokemon.heldItem?.id ||
    ((pokemon as any).heldItemId as string | undefined) ||
    null
  )
}

export function healHeldItemFromDamage(pokemon: BattlePokemon, damage: number) {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const fraction = item?.heldConfig.effect.damageHealFraction
  if (item?.heldConfig.effect.type !== 'damage-dealt-heal' || !fraction ||
      !Number.isFinite(damage) || damage <= 0 || pokemon.currentHp <= 0 ||
      pokemon.currentHp >= pokemon.maxHp || suppressesBattleHeldItemEffectsByAbility(pokemon) ||
      (pokemon.pokemonResearchLevel !== undefined && pokemon.pokemonResearchLevel < 1)) return undefined

  const healing = Math.min(pokemon.maxHp - pokemon.currentHp, Math.max(1, Math.floor(damage * fraction)))
  pokemon.currentHp += healing
  return { healing, message: `${pokemon.name}'s ${item.name} restored HP! [icon:heal:${healing}]` }
}

function shouldConsumeHeldItem(
  config: HeldItemConfig,
  random: () => number = Math.random,
): boolean {
  if (!config.consumeOnUse) return false
  const consumeChance = config.consumeChance ?? 100
  return random() * 100 < consumeChance
}

function clearRuntimeHeldItem(pokemon: BattlePokemon) {
  const hadHeldItem = Boolean(getHeldItemId(pokemon))
  pokemon.heldItem = undefined
  pokemon.heldItemId = null
  pokemon.heldItemBattleOnly = undefined
  pokemon.itemCharge = 0
  if (hadHeldItem) {
    pokemon.battleAbilityState ??= {}
    pokemon.battleAbilityState.heldItemLost = true
  }
}

function markHeldItemConsumed(
  pokemon: BattlePokemon,
  item: { id: string; name: string },
  options: { forceClear?: boolean } = {},
) {
  pokemon.consumedHeldItems ??= []
  pokemon.consumedHeldItems.push({
    itemId: item.id,
    name: item.name,
    persistent: pokemon.heldItemBattleOnly ? false : undefined,
    forceClear: options.forceClear || undefined,
  })
}

function attackTypeMatches(
  attackType: string | undefined,
  configuredType: string | undefined,
): boolean {
  if (!configuredType) return true
  if (!attackType) return false
  return attackType.toLowerCase() === configuredType.toLowerCase()
}

function getTypeImmunityItem(pokemon: BattlePokemon) {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  if (
    item?.heldConfig.effect.type !== 'type-immunity-until-hit' ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    (pokemon.pokemonResearchLevel !== undefined && pokemon.pokemonResearchLevel < 1)
  ) return undefined
  return item
}

export function getHeldAttackImmunityMessage(
  pokemon: BattlePokemon, attackType: string | undefined, damage: number,
): string | undefined {
  if (damage <= 0 || pokemon.currentHp <= 0) return
  const item = getTypeImmunityItem(pokemon)
  if (!item?.heldConfig.effect.attackType ||
      !attackTypeMatches(attackType, item.heldConfig.effect.attackType)) return
  return `${pokemon.name}'s ${item.name} kept it out of reach of the attack!`
}

export function applyHeldItemDurabilityOnHit(params: {
  pokemon: BattlePokemon
  damage: number
  state?: BattleState
  defenderSide?: 'player' | 'enemy'
}): { message?: string; disqualificationDamage: number } {
  const { pokemon, damage, state, defenderSide } = params
  const item = getTypeImmunityItem(pokemon)
  if (!item || damage <= 0) return { disqualificationDamage: 0 }

  // Reuse existing persisted held-item charge for the number of direct hits.
  pokemon.itemCharge = Math.max(0, pokemon.itemCharge ?? 0) + 1
  if (pokemon.itemCharge < (item.heldConfig.effect.hitsToBreak ?? 1)) {
    return { message: `${pokemon.name}'s ${item.name} is starting to deflate!`, disqualificationDamage: 0 }
  }

  // The equipped copy is already reserved out of the Bag. Don't consume a spare.
  markHeldItemConsumed(pokemon, item, { forceClear: true })
  clearRuntimeHeldItem(pokemon)
  const pop = `${pokemon.name}'s ${item.name} popped!`
  if (
    item.id === violetGymTypeExceptionItemId && state && !state.isPvp &&
    defenderSide === 'player' && VIOLET_GYM_WAVE_BATTLE_IDS.includes(state.battleId) &&
    !pokemon.types.some((type) => type.toLowerCase() === 'flying') &&
    pokemon.ability?.toLowerCase() !== violetGymTypeExceptionAbilityId
  ) {
    const disqualificationDamage = pokemon.currentHp
    pokemon.currentHp = 0
    pokemon.disqualifiedByGymRule = true
    return { message: `${pop} ${pokemon.name} touched the floor and was disqualified!`, disqualificationDamage }
  }
  return { message: pop, disqualificationDamage: 0 }
}

export function createRuntimeHeldItem(itemId: string | null | undefined):
  | {
      id: string
      name: string
    }
  | undefined {
  const item = getHeldItemDefinition(itemId)
  return item ? { id: item.id, name: item.name } : undefined
}

function shouldTriggerHeldItem(
  pokemon: BattlePokemon,
  context: HeldItemTriggerContext,
): boolean {
  if (
    pokemon.pokemonResearchLevel !== undefined &&
    pokemon.pokemonResearchLevel < 1
  ) {
    return false
  }

  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  if (!item || pokemon.currentHp <= 0) return false
  if (suppressesBattleHeldItemEffectsByAbility(pokemon)) return false

  const trigger = item.heldConfig.trigger

  if (context === 'hp') {
    if (trigger.type === 'move-uses-depleted') {
      return pokemon.moveUsesRemaining === 0
    }
    if (trigger.type !== 'hp-at-or-below') return false
    const thresholdPercent =
      item.category === 'berry'
        ? getBattleBerryTriggerThresholdPercent(
            pokemon,
            trigger.thresholdPercent,
          )
        : trigger.thresholdPercent
    const thresholdHp = Math.floor(pokemon.maxHp * (thresholdPercent / 100))
    return (
      pokemon.currentHp > 0 && pokemon.currentHp <= Math.max(1, thresholdHp)
    )
  }

  if (context === 'status') {
    if (trigger.type !== 'status') return false
    return statusMatches(pokemon.status?.id, trigger.status)
  }

  return false
}

function applyBerryEffectMultiplier(
  pokemon: BattlePokemon,
  item: NonNullable<ReturnType<typeof getHeldItemDefinition>>,
): HeldItemConfig['effect'] {
  const effect = item.heldConfig.effect
  if (item.category !== 'berry') return effect
  const multiplier = getBattleBerryEffectMultiplier(pokemon)
  if (effect.type === 'buff' && effect.buffStages !== undefined) {
    return { ...effect, buffStages: effect.buffStages * multiplier }
  }
  if (effect.type !== 'heal') return effect

  const baseHealAmount =
    effect.healAmount ??
    (effect.healPercent !== undefined
      ? Math.max(1, Math.floor((pokemon.maxHp * effect.healPercent) / 100))
      : undefined)
  if (baseHealAmount === undefined) return effect

  if (multiplier === 1 && effect.healAmount !== undefined) return effect

  return {
    ...effect,
    healAmount: Math.max(1, Math.floor(baseHealAmount * multiplier)),
    healPercent: undefined,
  }
}

function applyBerryTasteConfusion(
  pokemon: BattlePokemon,
  item: NonNullable<ReturnType<typeof getHeldItemDefinition>>,
  random: () => number,
): string {
  const natureName = pokemon.nature?.toLowerCase() as
    | keyof typeof NATURES
    | undefined
  const dislikedFlavor = item.heldConfig.confuseIfNatureDislikes
  const loweredStatByFlavor = {
    spicy: 'attack', dry: 'specialAttack', sweet: 'speed',
    bitter: 'specialDefense', sour: 'defense',
  } as const
  if (
    !dislikedFlavor ||
    !natureName ||
    NATURES[natureName]?.decreased !== loweredStatByFlavor[dislikedFlavor] ||
    pokemon.status ||
    blocksBattleStatusByAbility(pokemon, 'confusion')
  ) {
    return ''
  }

  pokemon.status = {
    id: 'confusion',
    counter: Math.floor(random() * 4) + 2,
  }
  return `${pokemon.name} became confused from the ${dislikedFlavor} taste of its ${item.name}! [icon:status:confusion]`
}

export function applyHeldItemIfTriggered(
  pokemon: BattlePokemon,
  context: HeldItemTriggerContext,
  random: () => number = Math.random,
): HeldItemUseResult {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  if (!item || !shouldTriggerHeldItem(pokemon, context)) {
    return { applied: false, message: '' }
  }

  const effect = item.heldConfig.effect
  if (item.category === 'berry' && getBattleRestrictedPokemonRarityLabel(pokemon)) {
    return { applied: false, message: '' }
  }
  let effectResult: ReturnType<typeof applyBattleItemEffect>
  if (effect.type === 'berry-random-stat') {
    const stats = (['attack', 'defense', 'specialAttack', 'specialDefense', 'speed'] as const)
      .filter(stat => (pokemon.statStages?.[stat] ?? 0) < 6)
    const stat = stats[Math.floor(random() * stats.length)]
    if (!stat) return { applied: false, message: '' }
    effectResult = applyBattleItemEffect({ pokemon, battleEffect: {
      type: 'buff', buffStat: stat,
      buffStages: (effect.buffStages ?? 2) * getBattleBerryEffectMultiplier(pokemon),
    } })
  } else if (effect.type === 'berry-next-accuracy') {
    pokemon.nextBerryAccuracyMultiplier = 1 + ((effect.berryAccuracyMultiplier ?? 1.2) - 1) * getBattleBerryEffectMultiplier(pokemon)
    effectResult = { applied: true, message: `${pokemon.name}'s next move became more accurate!` }
  } else if (effect.type === 'berry-move-use') {
    // This game uses a combined move-use budget, not individual PP. Restore
    // one use and preserve the existing budget rather than granting ten uses.
    const uses = getBattleBerryEffectMultiplier(pokemon)
    pokemon.moveUsesRemaining = uses
    effectResult = { applied: true, message: `${pokemon.name} recovered ${uses} move use${uses === 1 ? '' : 's'}!` }
  } else {
    effectResult = applyBattleItemEffect({
      pokemon,
      battleEffect: applyBerryEffectMultiplier(pokemon, item),
    })
  }

  if (!effectResult.applied) {
    return { applied: false, message: '' }
  }

  const tasteMessage = applyBerryTasteConfusion(pokemon, item, random)

  if (item.heldConfig.consumeOnUse) {
    if (shouldConsumeHeldItem(item.heldConfig, random)) {
      markHeldItemConsumed(pokemon, item)
    }
    clearRuntimeHeldItem(pokemon)
  }

  const abilityMessages =
    item.category === 'berry' && item.heldConfig.consumeOnUse
      ? applyBattleBerryConsumedAbilityEffects(pokemon)
      : []

  return {
    applied: true,
    itemId: item.id,
    message: [
      `${pokemon.name} used its ${item.name}!`,
      effectResult.message,
      tasteMessage,
      ...abilityMessages,
    ]
      .filter(Boolean)
      .join('\n'),
  }
}

export function applyHeldDamageBlock(
  pokemon: BattlePokemon,
  incomingDamage: number,
  random: () => number = Math.random,
  attack?: { attackType?: string; typeEffectiveness?: number },
): HeldDamageBlockResult {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const effect = item?.heldConfig.effect
  if (
    item?.heldConfig.trigger.type === 'permanent' && effect?.type === 'berry-resist' &&
    incomingDamage > 0 && pokemon.currentHp > 0 &&
    !suppressesBattleHeldItemEffectsByAbility(pokemon) &&
    !getBattleRestrictedPokemonRarityLabel(pokemon) &&
    (pokemon.pokemonResearchLevel === undefined || pokemon.pokemonResearchLevel >= 1) &&
    attackTypeMatches(attack?.attackType, effect.attackType) &&
    (!effect.berryHitSuperEffective || (attack?.typeEffectiveness ?? 1) > 1)
  ) {
    const damage = Math.max(1, Math.floor(incomingDamage / (2 * getBattleBerryEffectMultiplier(pokemon))))
    markHeldItemConsumed(pokemon, item)
    clearRuntimeHeldItem(pokemon)
    return {
      damage, blocked: incomingDamage - damage, applied: true, berryConsumed: true,
      itemId: item.id, message: `${pokemon.name}'s ${item.name} softened the attack!`,
    }
  }
  if (
    item?.heldConfig.trigger.type !== 'permanent' ||
    item.heldConfig.effect.type !== 'damage-block' ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    incomingDamage <= 0 ||
    pokemon.currentHp <= 0 ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1)
  ) {
    return {
      damage: incomingDamage,
      blocked: 0,
      applied: false,
      message: '',
    }
  }

  const blocked = Math.min(
    incomingDamage,
    item.heldConfig.effect.blockAmount || 0,
  )
  if (blocked <= 0) {
    return {
      damage: incomingDamage,
      blocked: 0,
      applied: false,
      message: '',
    }
  }

  const consumed = shouldConsumeHeldItem(item.heldConfig, random)
  if (consumed) markHeldItemConsumed(pokemon, item)
  clearRuntimeHeldItem(pokemon)

  return {
    damage: Math.max(0, incomingDamage - blocked),
    blocked,
    applied: true,
    itemId: item.id,
    message: consumed
      ? `${pokemon.name}'s ${item.name} broke and blocked ${blocked} damage!`
      : `${pokemon.name}'s ${item.name} blocked ${blocked} damage! ${pokemon.name} drops the stone.`,
  }
}

export function applyHeldBerryAfterDamage(params: {
  defender: BattlePokemon
  attacker?: BattlePokemon
  damage: number
  attackStance?: BattleStance
  typeEffectiveness?: number
  berryConsumed?: boolean
}): string[] {
  const { defender, attacker, damage, attackStance, typeEffectiveness, berryConsumed } = params
  // Damage-resist berries are consumed before the actual hit; Cheek Pouch
  // heals afterwards. A fainted holder cannot heal or eat another berry.
  if (berryConsumed) return applyBattleBerryConsumedAbilityEffects(defender)
  const item = getHeldItemDefinition(getHeldItemId(defender))
  const effect = item?.heldConfig.effect
  if (
    !item || effect?.type !== 'berry-reactive' || damage <= 0 ||
    defender.currentHp <= 0 || suppressesBattleHeldItemEffectsByAbility(defender) ||
    getBattleRestrictedPokemonRarityLabel(defender) ||
    (defender.pokemonResearchLevel !== undefined && defender.pokemonResearchLevel < 1) ||
    (effect.berryHitStance && effect.berryHitStance !== attackStance) ||
    (effect.berryHitSuperEffective && (typeEffectiveness ?? 1) <= 1)
  ) return []

  const multiplier = getBattleBerryEffectMultiplier(defender)
  const messages: string[] = []
  if (effect.healPercent) {
    const result = applyBattleItemEffect({ pokemon: defender, battleEffect: {
      type: 'heal', healPercent: effect.healPercent * multiplier,
    } })
    if (!result.applied) return []
    messages.push(result.message)
  }
  if (effect.buffStat && effect.buffStages) {
    const result = applyBattleItemEffect({ pokemon: defender, battleEffect: {
      type: 'buff', buffStat: effect.buffStat, buffStages: effect.buffStages * multiplier,
    } })
    if (!result.applied) return []
    messages.push(result.message)
  }
  if (effect.berryCounterDamagePercent) {
    if (!attacker || attacker === defender || attacker.currentHp <= 0) return []
    const blocked = getBattleIndirectDamageBlockMessage(attacker, item.name)
    if (blocked) messages.push(blocked)
    else {
      const retaliation = Math.min(attacker.currentHp, Math.max(1, Math.floor(attacker.maxHp * effect.berryCounterDamagePercent * multiplier / 100)))
      attacker.currentHp -= retaliation
      messages.push(`${attacker.name} was hurt by ${item.name}! [icon:damage:${retaliation}]`)
    }
  }
  if (!messages.length) return []
  markHeldItemConsumed(defender, item)
  clearRuntimeHeldItem(defender)
  return [`${defender.name} used its ${item.name}!`, ...messages, ...applyBattleBerryConsumedAbilityEffects(defender)]
}

/** Synchronize the legacy singles counters after an automatic Leppa restore. */
export function applyHeldEndTurnItem(state: BattleState, side: 'player' | 'enemy'): HeldItemUseResult {
  const mon = side === 'player' ? state.playerTeam[state.activePlayerIndex] : state.enemyTeam[state.activeEnemyIndex]
  const result = applyHeldItemIfTriggered(mon, 'hp')
  if (result.applied && result.itemId === 'leppa-berry') {
    if (side === 'player' && state.powers) state.powers.moveUsesRemaining = mon.moveUsesRemaining ?? 0
    if (side === 'enemy') state.enemyMoveUsesRemaining = mon.moveUsesRemaining ?? 0
  }
  return result
}

export function getHeldAttackDamageMultiplier(
  pokemon: BattlePokemon,
  attackType?: string,
  stance?: 'power' | 'tech' | 'speed',
): number {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const effect = item?.heldConfig.effect
  const boostedAttackType = effect?.attackType ?? effect?.pokemonType

  if (
    !item ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    pokemon.currentHp <= 0 ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1) ||
    (effect?.eligibleSpeciesIds?.length &&
      !effect.eligibleSpeciesIds.includes(pokemon.speciesId)) ||
    (effect?.inactiveWhenTransformed && pokemon.battleAbilityState?.originalTransform)
  ) {
    return 1
  }

  if (
    effect?.type === 'stance-damage-multiplier' &&
    (!effect.eligibleStances?.length ||
      (stance !== undefined && effect.eligibleStances.includes(stance)))
  ) {
    return Math.max(0, effect.damageMultiplier ?? 1)
  }

  if (effect?.type !== 'type-damage-boost') return 1
  if (!attackTypeMatches(attackType, boostedAttackType)) {
    return attackType ? Math.max(0, effect.otherTypeDamageMultiplier ?? 1) : 1
  }

  return Math.max(0, effect.damageMultiplier ?? 1)
}

export function getHeldItemCritChanceMultiplier(
  pokemon: BattlePokemon,
): number {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const effect = item?.heldConfig.effect
  if (
    !item ||
    effect?.type !== 'crit-chance-multiplier' ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    pokemon.currentHp <= 0 ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1) ||
    (effect.eligibleSpeciesIds?.length &&
      !effect.eligibleSpeciesIds.includes(pokemon.speciesId))
  ) {
    return 1
  }

  return Math.max(1, effect.critChanceMultiplier ?? 1)
}

export function getHeldItemCritStageBonus(pokemon: BattlePokemon): number {
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const effect = item?.heldConfig.effect
  if (
    !item ||
    effect?.type !== 'crit-chance-multiplier' ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    pokemon.currentHp <= 0 ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1) ||
    (effect.eligibleSpeciesIds?.length &&
      !effect.eligibleSpeciesIds.includes(pokemon.speciesId))
  ) {
    return 0
  }

  return Math.max(0, Math.floor(effect.critStageBonus ?? 0))
}

export function getWildBattleCandyMultiplier(
  team: BattlePokemon[],
  random: () => number = Math.random,
): number {
  let multiplier = 1

  for (const pokemon of team) {
    const item = getHeldItemDefinition(getHeldItemId(pokemon))
    const effect = item?.heldConfig.effect
    if (
      !item ||
      effect?.type !== 'reward-multiplier' ||
      effect.rewardType !== 'wild-battle-candy' ||
      suppressesBattleHeldItemEffectsByAbility(pokemon) ||
      pokemon.currentHp <= 0 ||
      (pokemon.pokemonResearchLevel !== undefined &&
        pokemon.pokemonResearchLevel < 1)
    ) {
      continue
    }

    if (random() * 100 < (effect.rewardChance ?? 100)) {
      multiplier = Math.max(multiplier, effect.rewardMultiplier ?? 1)
    }
  }

  return multiplier
}

export function applyHeldAttackBreak(
  pokemon: BattlePokemon,
  attackTypeOrRandom?: string | (() => number),
  randomArg?: () => number,
): HeldItemUseResult {
  const attackType =
    typeof attackTypeOrRandom === 'string' ? attackTypeOrRandom : undefined
  const random =
    typeof attackTypeOrRandom === 'function'
      ? attackTypeOrRandom
      : randomArg || Math.random
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  if (
    !item?.heldConfig.consumeOnUse ||
    item.heldConfig.consumeTrigger !== 'attack' ||
    getHeldAttackDamageMultiplier(pokemon, attackType) <= 1 ||
    pokemon.currentHp <= 0 ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1)
  ) {
    return { applied: false, message: '' }
  }

  if (!shouldConsumeHeldItem(item.heldConfig, random)) {
    return { applied: false, message: '' }
  }

  markHeldItemConsumed(pokemon, item)
  clearRuntimeHeldItem(pokemon)

  return {
    applied: true,
    itemId: item.id,
    message: `${pokemon.name}'s ${item.name} broke!`,
  }
}

function getPersistentOwnerId(pokemon: BattlePokemon): string | null {
  if (!pokemon.id || pokemon.id.startsWith('enemy-')) return null
  if (pokemon.id.startsWith('chronicle:')) return null
  if (!pokemon.user || pokemon.user === 'enemy') return null
  return typeof pokemon.user === 'object'
    ? (pokemon.user as any).id || null
    : pokemon.user
}

function isHourInWindow(
  hour: number,
  window: { startHour: number; endHour: number },
): boolean {
  const start = Math.max(0, Math.min(23, Math.floor(window.startHour)))
  const end = Math.max(0, Math.min(24, Math.floor(window.endHour)))
  if (start === end) return true
  if (start < end) return hour >= start && hour < end
  return hour >= start || hour < end
}

function resolveChargeRewardItemId(
  effect: NonNullable<
    ReturnType<typeof getHeldItemDefinition>
  >['heldConfig']['effect'],
  now: Date,
): string | undefined {
  const hour = now.getHours()
  const windowReward = effect.rewardWindows?.find((window) =>
    isHourInWindow(hour, window),
  )
  return windowReward?.rewardItemId || effect.rewardItemId
}

export function getHeldItemChargeRewardItemId(
  itemId: string | null | undefined,
  now: Date = new Date(),
): string | undefined {
  const effect = getHeldItemDefinition(itemId)?.heldConfig.effect
  if (effect?.type !== 'item-charge') return undefined
  return resolveChargeRewardItemId(effect, now)
}

export function applyHeldItemChargeOnHit(params: {
  state?: BattleState
  pokemon: BattlePokemon
  attackType?: string
  damage: number
  now?: Date
}): HeldItemUseResult {
  const { state, pokemon, attackType, damage } = params
  const now = params.now || new Date()
  const item = getHeldItemDefinition(getHeldItemId(pokemon))
  const effect = item?.heldConfig.effect
  const hour = now.getHours()
  if (
    item?.heldConfig.trigger.type !== 'permanent' ||
    effect?.type !== 'item-charge' ||
    suppressesBattleHeldItemEffectsByAbility(pokemon) ||
    (effect.chargeOn !== 'hit-by-type' &&
      effect.chargeOn !== 'damage-during-time') ||
    damage <= 0 ||
    (effect.chargeOn === 'hit-by-type' &&
      !attackTypeMatches(attackType, effect.attackType)) ||
    (effect.chargeActiveWindow &&
      !isHourInWindow(hour, effect.chargeActiveWindow)) ||
    (pokemon.pokemonResearchLevel !== undefined &&
      pokemon.pokemonResearchLevel < 1)
  ) {
    return { applied: false, message: '' }
  }

  const maxCharge = Math.max(1, effect.maxCharge ?? 100)
  const nextCharge = Math.min(
    maxCharge,
    Math.max(0, pokemon.itemCharge || 0) +
      Math.max(1, effect.chargeAmount ?? 1),
  )
  pokemon.itemCharge = nextCharge

  if (nextCharge < maxCharge) {
    return {
      applied: true,
      itemId: item.id,
      message: `${pokemon.name}'s ${item.name} charged to ${nextCharge}%.`,
    }
  }

  const rewardItemId = getHeldItemChargeRewardItemId(item.id, now)
  const ownerId = getPersistentOwnerId(pokemon)
  if (ownerId && rewardItemId && pokemon.id) {
    if (state) {
      state.heldItemChargeRewards ??= []
      state.heldItemChargeRewards.push({
        ownerId,
        pokemonId: pokemon.id,
        itemId: rewardItemId,
        sourceItemId: item.id,
        quantity: 1,
      })
    }
  }

  if (effect.consumeHeldItem !== false) {
    markHeldItemConsumed(pokemon, item, { forceClear: true })
    clearRuntimeHeldItem(pokemon)
  } else {
    pokemon.itemCharge = 0
  }

  const reward =
    (rewardItemId ? getItemById(rewardItemId)?.name : undefined) ||
    rewardItemId ||
    'item'
  return {
    applied: true,
    itemId: item.id,
    message: `${pokemon.name}'s ${item.name} reached full charge and produced ${reward}!`,
  }
}

export function restoreConsumedBerryByAbility(
  pokemon: BattlePokemon,
  weather?: WeatherType,
  random: () => number = Math.random,
): HeldItemUseResult {
  if (
    getHeldItemId(pokemon) ||
    pokemon.currentHp <= 0 ||
    suppressesBattleHeldItemEffectsByAbility(pokemon)
  ) {
    return { applied: false, message: '' }
  }

  const restoreChance = getBattleConsumedBerryRestoreChance(pokemon, weather)
  if (restoreChance <= 0 || random() * 100 >= restoreChance) {
    return { applied: false, message: '' }
  }

  const consumed = pokemon.consumedHeldItems || []
  for (let index = consumed.length - 1; index >= 0; index -= 1) {
    const consumedItem = consumed[index]
    if (!consumedItem) continue
    const item = getHeldItemDefinition(consumedItem.itemId)
    if (item?.category !== 'berry') continue

    consumed.splice(index, 1)
    pokemon.heldItem = { id: item.id, name: item.name }
    pokemon.heldItemId = item.id
    pokemon.heldItemBattleOnly = consumedItem.persistent === false || undefined
    pokemon.itemCharge = 0
    if (pokemon.battleAbilityState) {
      pokemon.battleAbilityState.heldItemLost = false
    }

    return {
      applied: true,
      itemId: item.id,
      message: `${pokemon.name}'s ability restored its ${item.name}!`,
    }
  }

  return { applied: false, message: '' }
}

export function consumeHeldItemMessages(
  pokemon: BattlePokemon,
  context: HeldItemTriggerContext,
): string[] {
  const result = applyHeldItemIfTriggered(pokemon, context)
  return result.applied ? [result.message] : []
}
