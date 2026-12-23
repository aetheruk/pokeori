import { getItemById, items, type Item, type PokemonStatType } from '@/data/items'

export type HeldItemDefinition = Item & {
  heldConfig: NonNullable<Item['heldConfig']>
}

export interface HeldItemStatContext {
  speciesId?: number
  transformed?: boolean
}

export function isHeldItemDefinition(item: Item | undefined): item is HeldItemDefinition {
  return !!item?.heldConfig
}

export function getHeldItemDefinition(
  itemId: string | null | undefined,
): HeldItemDefinition | null {
  if (!itemId) return null
  const item = getItemById(itemId)
  return isHeldItemDefinition(item) ? item : null
}

/** A type-changing brush is exclusive to its authored eligible species. */
export function canEquipHeldItemForSpecies(item: HeldItemDefinition, speciesId: number): boolean {
  const effect = item.heldConfig.effect
  return !effect.changesHolderType || Boolean(effect.eligibleSpeciesIds?.includes(speciesId))
}

export function getHeldItemOptions(
  inventory: Record<string, number>,
  speciesId?: number,
): HeldItemDefinition[] {
  return items.filter(
    (item): item is HeldItemDefinition =>
      isHeldItemDefinition(item) && (inventory[item.id] || 0) > 0 &&
      (speciesId === undefined || canEquipHeldItemForSpecies(item, speciesId)),
  )
}

export const HELD_ITEM_STAT_LABELS: Record<PokemonStatType, string> = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  specialAttack: 'Sp. Atk',
  specialDefense: 'Sp. Def',
  speed: 'Speed',
}

export function getHeldItemTrainingEffect(itemId: string | null | undefined):
  | {
      item: HeldItemDefinition
      stat: PokemonStatType
      statPenaltyPercent: number
      evAmount: number
    }
  | null {
  const item = getHeldItemDefinition(itemId)
  const effect = item?.heldConfig.effect
  if (!item || effect?.type !== 'ev-training' || !effect.trainingStat) {
    return null
  }

  return {
    item,
    stat: effect.trainingStat,
    statPenaltyPercent: effect.statPenaltyPercent ?? 0,
    evAmount: effect.evAmount ?? 1,
  }
}

export function applyHeldItemStatModifiers<T extends Record<PokemonStatType, number>>(
  stats: T,
  itemId: string | null | undefined,
  context: HeldItemStatContext = {},
): T {
  const trainingEffect = getHeldItemTrainingEffect(itemId)
  if (trainingEffect && trainingEffect.statPenaltyPercent > 0) {
    const multiplier = Math.max(0, 1 - trainingEffect.statPenaltyPercent / 100)
    return {
      ...stats,
      [trainingEffect.stat]: Math.max(
        1,
        Math.floor((stats[trainingEffect.stat] || 0) * multiplier),
      ),
    }
  }

  const item = getHeldItemDefinition(itemId)
  const effect = item?.heldConfig.effect
  if (
    !item ||
    effect?.type !== 'held-stat-multiplier' ||
    !effect.heldStat ||
    (effect.eligibleSpeciesIds?.length &&
      (context.speciesId === undefined ||
        !effect.eligibleSpeciesIds.includes(context.speciesId))) ||
    (effect.inactiveWhenTransformed && context.transformed)
  ) {
    return stats
  }

  const multiplier = Math.max(0, effect.statMultiplier ?? 1)
  return {
    ...stats,
    [effect.heldStat]: Math.max(
      1,
      Math.floor((stats[effect.heldStat] || 0) * multiplier),
    ),
  }
}

export function formatHeldItemTrigger(item: HeldItemDefinition): string {
  const trigger = item.heldConfig.trigger
  const effect = item.heldConfig.effect

  const trainingEffect = getHeldItemTrainingEffect(item.id)
  if (trainingEffect) {
    const statName = HELD_ITEM_STAT_LABELS[trainingEffect.stat]
    return `Lowers ${statName} by ${trainingEffect.statPenaltyPercent}% in battle; grants ${trainingEffect.evAmount} ${statName} EV on wins`
  }

  if (item.category === 'berry' && effect.type !== 'heal' && effect.type !== 'buff') return item.description
  if (trigger.type === 'hp-at-or-below') {
    if (effect.type === 'buff') return item.description
    return `Heals your pokemon when injured`
  }

  if (trigger.type === 'status') {
    if (trigger.status === 'all') return 'Heals any status'
    const statuses = Array.isArray(trigger.status) ? trigger.status : [trigger.status]
    return `Immediately heals ${statuses.join(', ')}`
  }

  if (item.heldConfig.effect.type === 'damage-block') {
    return `Blocks up to ${item.heldConfig.effect.blockAmount || 0} damage once`
  }

  if (effect.type === 'type-immunity-until-hit') {
    const type = effect.attackType ?? ''
    return `Immune to ${type.charAt(0).toUpperCase()}${type.slice(1)} attacks until it takes ${effect.hitsToBreak ?? 1} damaging hits`
  }

  if (effect.type === 'damage-dealt-heal') {
    return 'Restores HP equal to one eighth of the damage dealt by direct attacks'
  }

  if (effect.type === 'crit-chance-multiplier') {
    if (effect.critStageBonus) {
      return `Raises critical-hit ratio by ${effect.critStageBonus} stages`
    }
    const multiplier = effect.critChanceMultiplier || 1
    return `Multiplies Chansey's critical-hit chance by ${multiplier}x`
  }

  if (effect.type === 'pokemon-research-xp-bonus') {
    return `+${effect.rewardBonus ?? 0} Pokémon Research XP on wins; ${item.heldConfig.consumeChance ?? 0}% chance to break after each battle the holder takes part in`
  }

  if (effect.type === 'reward-multiplier' && effect.rewardType === 'wild-battle-candy') {
    return `1.5x battle experience; ${effect.rewardChance || 100}% chance to double wild battle candy drops`
  }

  if (effect.type === 'stance-damage-multiplier') {
    const multiplier = effect.damageMultiplier || 1
    const stances = (effect.eligibleStances || [])
      .map((stance) => stance.charAt(0).toUpperCase() + stance.slice(1))
      .join(' and ')
    return `${multiplier}x ${stances || 'Attack'} Damage for Pikachu`
  }

  if (effect.type === 'held-stat-multiplier' && effect.heldStat) {
    const statName = HELD_ITEM_STAT_LABELS[effect.heldStat]
    const multiplier = effect.statMultiplier || 1
    const transformed = effect.inactiveWhenTransformed
      ? ' while untransformed'
      : ''
    return `${multiplier}x ${statName}${transformed}`
  }

  if (item.id.endsWith('-memory') && effect.type === 'type-damage-boost' && effect.pokemonType) {
    const label =
      effect.pokemonType.charAt(0).toUpperCase() +
      effect.pokemonType.slice(1)
    return `Changes Multi-Attack and Silvally form to ${label}`
  }

  if (item.id.endsWith('-drive') && effect.type === 'type-damage-boost' && effect.pokemonType) {
    const label =
      effect.pokemonType.charAt(0).toUpperCase() +
      effect.pokemonType.slice(1)
    return `Changes Techno Blast and Genesect form to ${label}`
  }

  if (item.id.endsWith('-plate') && effect.type === 'type-damage-boost' && effect.pokemonType) {
    const label =
      effect.pokemonType.charAt(0).toUpperCase() +
      effect.pokemonType.slice(1)
    return `Changes Judgment and Arceus form to ${label}`
  }

  if (effect.changesHolderType && effect.pokemonType) {
    const label = effect.pokemonType.charAt(0).toUpperCase() + effect.pokemonType.slice(1)
    return `Smeargle becomes ${label}-type; +20% ${label} damage, -10% other damage`
  }

  if (effect.type === 'type-damage-boost' && effect.pokemonType) {
    const percent = Math.round(((effect.damageMultiplier || 1) - 1) * 100)
    const sign = percent >= 0 ? '+' : ''
    const label =
      effect.pokemonType.charAt(0).toUpperCase() +
      effect.pokemonType.slice(1)
    return `${sign}${percent}% ${label} Damage`
  }

  if (effect.type === 'attack-status-chance' && effect.attackType &&
    typeof effect.statusChance === 'number' &&
    effect.statusId
  ) {
    const label =
      effect.attackType.charAt(0).toUpperCase() +
      effect.attackType.slice(1)
    return `${effect.statusChance}% chance to ${effect.statusId} on ${label} moves`
  }

  if (effect.type === 'item-charge' && effect.chargeOn === 'damage-during-time') {
    return `Gains ${effect.chargeAmount || 1}% charge from damage during its active time`
  }

  if (effect.type === 'item-charge' && effect.attackType) {
    const label =
      effect.attackType.charAt(0).toUpperCase() +
      effect.attackType.slice(1)
    return `Gains ${effect.chargeAmount || 1}% charge when hit by ${label} attacks`
  }

  return 'Permanent effect'
}
