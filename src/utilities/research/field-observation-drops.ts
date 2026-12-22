import { randomUUID } from 'node:crypto'
import { items } from '@/data/items'
import pokemonData from '@/data/pokemon-data'
import type { Reward } from '@/data/types'
import {
  buildFieldObservationMaterialRewards,
  buildSpecialPokemonDropRewards,
} from '@/utilities/artisan/material-drops'
import { getFieldObservationDropTier } from '@/data/games/field-observation/rewards'
import {
  buildFieldObservationBerryRewards,
  FIELD_OBSERVATION_NUTS,
} from '@/utilities/research/berry-drops'
import type { FieldObservationItemDrop } from '@/data/games/field-observation/types'
import type {
  FieldObservationCollectibleKind,
  FieldObservationPrivateCollectibleDrop,
  FieldObservationPublicCollectibleDrop,
  FieldObservationRewardSubject,
  FieldObservationSurveyFocus,
} from '@/utilities/research/field-observation'

type RandomFn = () => number

type CollectibleReward = {
  reward: Reward
  kind: FieldObservationCollectibleKind
  displayItemId?: string
  displayLabel?: string
  displayRarity?: string | null
}

export interface FieldObservationCollectibleModifier {
  dropChanceMultiplier?: number
  quantityBonus?: number
  durationMultiplier?: number
}

export function buildFieldObservationCollectibleDrops({
  rewardSubjects,
  researchingLevel,
  surveyFocus,
  observationDurationMs,
  globalItemEvents = [],
  additionalRewards = [],
  collectibleModifiers = [],
  rewardEligibility = () => true,
  random = Math.random,
}: {
  rewardSubjects: FieldObservationRewardSubject[]
  researchingLevel: number
  surveyFocus: FieldObservationSurveyFocus
  observationDurationMs: number
  globalItemEvents?: FieldObservationItemDrop[]
  additionalRewards?: CollectibleReward[]
  collectibleModifiers?: FieldObservationCollectibleModifier[]
  rewardEligibility?: (reward: Reward) => boolean
  random?: RandomFn
}): FieldObservationPrivateCollectibleDrop[] {
  if (
    (rewardSubjects.length === 0 &&
      globalItemEvents.length === 0 &&
      additionalRewards.length === 0) ||
    observationDurationMs <= 0
  )
    return []

  const materialRewardContexts = rewardSubjects.map((subject) => {
    const species = (pokemonData as any[]).find(
      (entry) => entry.id === subject.speciesId,
    )
    const form =
      species?.forms?.find((entry: any) => entry.id === subject.formId) ||
      species?.forms?.find((entry: any) => entry.form === 'base') ||
      species?.forms?.[0]

    return {
      speciesId: subject.speciesId,
      formId: subject.formId,
      level: subject.level,
      types: (form?.types || []) as string[],
      researchingLevel,
    }
  })

  const materialRewards = buildFieldObservationMaterialRewards(
    materialRewardContexts,
    getFieldObservationDropTier(researchingLevel).materialRolls,
    random,
  )
  const specialMaterialRewards = resolveDropChances(
    materialRewardContexts.flatMap(buildSpecialPokemonDropRewards).filter(rewardEligibility),
    random,
    (surveyFocus === 'material-survey' ? 1.25 : surveyFocus === 'swarm-survey' ? 1.1 : 1) *
      getDropChanceMultiplier(collectibleModifiers),
  )
  const berryRewards = buildFieldObservationBerryRewards(rewardSubjects, researchingLevel, random)

  const nutPool = new Set<string>(FIELD_OBSERVATION_NUTS)
  const rewardsWithKinds: CollectibleReward[] = [
    ...materialRewards.map((reward) => ({
      reward,
      kind: String(reward.targetId).endsWith('-gem') ? 'item' as const : 'material' as const,
    })),
    ...specialMaterialRewards.map((reward) => ({ reward, kind: 'material' as const })),
    ...berryRewards.map((reward) => ({
      reward,
      kind: nutPool.has(String(reward.targetId))
        ? ('nut' as const)
        : ('berry' as const),
    })),
    ...globalItemEvents.map((event) => ({
      reward: event.reward || {
        type: 'item' as const,
        targetId: event.itemId,
        quantity: event.quantity || 1,
        dropChance: 100,
        guaranteed: event.guaranteed,
        secret: event.secret,
      },
      kind: event.itemId === 'broken-ball-t1' ? 'broken-ball' as const : 'item' as const,
      displayItemId: event.itemId,
      displayLabel: event.label,
    })),
    ...additionalRewards,
  ].filter(
    ({ reward }) =>
      reward.type === 'egg' ||
      ((reward.type === 'item' ||
        reward.type === 'currency' ||
        reward.type === 'guild_xp') &&
        typeof reward.targetId === 'string'),
  )

  // Each authored pool already applies its own level, unlock, and chance
  // rules. Do not apply a second global cap after combining those pools.
  const selectedRewards = shuffle(rewardsWithKinds, random)
  const durationMultiplier = getDurationMultiplier(collectibleModifiers)
  const positions = shuffle(
    [20, 38, 56, 74].flatMap((y) => [14, 38, 62, 86].map((x) => ({ x, y }))),
    random,
  )
  const maxDurationMs = Math.round(Math.min(2600 * durationMultiplier, observationDurationMs * 0.45))
  const latestStart = Math.max(0, observationDurationMs - maxDurationMs - 550)
  const earliestStart = Math.min(650, latestStart)
  const slotMs = (latestStart - earliestStart) / Math.max(1, selectedRewards.length)

  return selectedRewards.map(
    ({ reward, kind, displayItemId, displayLabel, displayRarity }, index) => {
      const itemId = displayItemId || String(reward.targetId)
      return {
        id: randomUUID(),
        itemId,
        label: displayLabel || getItemName(itemId),
        kind,
        rarity: displayRarity,
        // A little jitter within each slot, without letting several drops pile up at one time.
        startMs: Math.round(earliestStart + (index + 0.3 + random() * 0.4) * slotMs),
        durationMs: Math.min(maxDurationMs, Math.round((1700 + random() * 900) * durationMultiplier)),
        ...positions[index % positions.length],
        reward: { ...applyQuantityBonus(reward, collectibleModifiers), dropChance: 100 },
      }
    },
  )
}

export function toPublicFieldObservationCollectibleDrop(
  drop: FieldObservationPrivateCollectibleDrop,
): FieldObservationPublicCollectibleDrop {
  return {
    id: drop.id,
    itemId: drop.itemId,
    label: drop.label,
    kind: drop.kind,
    rarity: drop.rarity,
    startMs: drop.startMs,
    durationMs: drop.durationMs,
    x: drop.x,
    y: drop.y,
  }
}

function resolveDropChances(
  rewards: Reward[],
  random: RandomFn,
  multiplier: number,
) {
  return rewards.filter((reward) => {
    if (isGuaranteedReward(reward)) return true
    const dropChance = Math.min(100, (reward.dropChance ?? 100) * multiplier)
    return random() * 100 <= dropChance
  })
}

function getDropChanceMultiplier(modifiers: FieldObservationCollectibleModifier[]) {
  return modifiers.reduce((total, modifier) => total * (modifier.dropChanceMultiplier ?? 1), 1)
}

function getDurationMultiplier(modifiers: FieldObservationCollectibleModifier[]) {
  return modifiers.reduce((total, modifier) => total * (modifier.durationMultiplier ?? 1), 1)
}

function applyQuantityBonus(
  reward: Reward,
  modifiers: FieldObservationCollectibleModifier[],
): Reward {
  const quantityBonus = Math.floor(
    modifiers.reduce((total, modifier) => total + (modifier.quantityBonus ?? 0), 0),
  )
  if (quantityBonus <= 0) return reward
  if (reward.type === 'item' && items.some((item) => item.id === reward.targetId && item.unique)) {
    return reward
  }
  const quantity = (reward as Reward & { quantity?: unknown }).quantity
  if (typeof quantity === 'number') {
    return { ...reward, quantity: quantity + quantityBonus }
  }
  if (
    quantity &&
    typeof quantity === 'object' &&
    typeof (quantity as { min?: unknown }).min === 'number' &&
    typeof (quantity as { max?: unknown }).max === 'number'
  ) {
    const range = quantity as { min: number; max: number }
    return {
      ...reward,
      quantity: {
        min: range.min + quantityBonus,
        max: range.max + quantityBonus,
      },
    } as Reward
  }
  return { ...reward, quantity: 1 + quantityBonus }
}

function isGuaranteedReward(reward: Reward) {
  return (reward as Reward & { guaranteed?: boolean }).guaranteed === true
}

function shuffle<T>(values: T[], random: RandomFn): T[] {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const value = result[index]
    result[index] = result[other]
    result[other] = value
  }
  return result
}

function getItemName(itemId: string) {
  return items.find((item) => item.id === itemId)?.name || itemId
}
