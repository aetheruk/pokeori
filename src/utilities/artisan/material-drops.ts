import { SPECIAL_POKEMON_DROPS } from '@/data/pokemon/special-drops'
import { FIELD_OBSERVATION_MATERIAL_GEM_CHANCE, getFieldObservationDropTier } from '@/data/games/field-observation/rewards'
import type { LocationReward } from '@/data/types'

type Tier = 1 | 2 | 3

export const MATERIAL_TIER_2_LEVEL = 60
export const MATERIAL_TIER_3_LEVEL = 70
export const CAPTURE_PRIMARY_MATERIAL_QUANTITY_ODDS = {
  one: 100,
  two: 50,
  three: 20,
} as const

interface DropContext {
  speciesId: number
  formId?: string
  level: number
  types: string[]
  researchingLevel: number
}

interface MaterialRewardOptions {
  rng?: () => number
}

interface TypeMaterialConfig {
  family: string
}

export const TYPE_MATERIAL_CONFIG: Record<string, TypeMaterialConfig> = {
  normal: { family: 'soft-fluff' },
  fire: { family: 'cinder-shard' },
  water: { family: 'aqua-solvent' },
  electric: { family: 'electric-component' },
  grass: { family: 'wood-scraps' },
  ice: { family: 'frost-crystal' },
  fighting: { family: 'grip-weave' },
  poison: { family: 'toxic-resin' },
  ground: { family: 'terra-dust' },
  flying: { family: 'wing-feather' },
  psychic: { family: 'mind-thread' },
  bug: { family: 'chitin-fragment' },
  rock: { family: 'small-stone' },
  ghost: { family: 'spirit-wisp' },
  dragon: { family: 'drake-scale' },
  dark: { family: 'shadow-fiber' },
  steel: { family: 'metal-scrap' },
  fairy: { family: 'pixie-powder' },
}

export const TIER_ONE_POKEMON_MATERIAL_IDS = Array.from(
  new Set(
    Object.values(TYPE_MATERIAL_CONFIG).map(({ family }) =>
      familyId(family, 1),
    ),
  ),
)

export const RANDOM_GEM_ITEM_IDS = Object.keys(TYPE_MATERIAL_CONFIG).map(
  (type) => `${type}-gem`,
)

export function buildRandomPokemonMaterialRewards(
  count: number,
  options: MaterialRewardOptions = {},
): LocationReward[] {
  const rng = options.rng || Math.random
  const rewardCounts = new Map<string, number>()
  const materialIds = TIER_ONE_POKEMON_MATERIAL_IDS
  const safeCount = Math.max(0, Math.floor(count))

  for (let index = 0; index < safeCount; index += 1) {
    const materialIndex = Math.min(
      Math.floor(rng() * materialIds.length),
      materialIds.length - 1,
    )
    const itemId = materialIds[materialIndex]
    if (itemId) rewardCounts.set(itemId, (rewardCounts.get(itemId) || 0) + 1)
  }

  return Array.from(rewardCounts, ([targetId, quantity]) => ({
    type: 'item',
    targetId,
    quantity,
    dropChance: 100,
  }))
}

export function buildRandomGemRewards(
  count: number,
  options: MaterialRewardOptions = {},
): LocationReward[] {
  const rng = options.rng || Math.random
  const rewardCounts = new Map<string, number>()
  const safeCount = Math.max(0, Math.floor(count))

  for (let index = 0; index < safeCount; index += 1) {
    const gemIndex = Math.min(
      Math.floor(rng() * RANDOM_GEM_ITEM_IDS.length),
      RANDOM_GEM_ITEM_IDS.length - 1,
    )
    const itemId = RANDOM_GEM_ITEM_IDS[gemIndex]
    if (itemId) rewardCounts.set(itemId, (rewardCounts.get(itemId) || 0) + 1)
  }

  return Array.from(rewardCounts, ([targetId, quantity]) => ({
    type: 'item',
    targetId,
    quantity,
    dropChance: 100,
  }))
}

export function rollRandomPokemonMaterialCount(
  min: number,
  max: number,
  rng: () => number = Math.random,
) {
  const safeMin = Math.max(0, Math.ceil(min))
  const safeMax = Math.max(safeMin, Math.floor(max))
  return safeMin + Math.floor(rng() * (safeMax - safeMin + 1))
}

export function baseMaterialTierFromLevel(level: number): Tier {
  if (level >= MATERIAL_TIER_3_LEVEL) return 3
  if (level >= MATERIAL_TIER_2_LEVEL) return 2
  return 1
}

export function gateMaterialTierByResearcherLevel(
  tier: Tier,
  researchingLevel: number,
): Tier {
  if (researchingLevel < MATERIAL_TIER_2_LEVEL) return 1
  if (tier === 3 && researchingLevel < MATERIAL_TIER_3_LEVEL) return 2
  return tier
}

export function resolveMaterialTier(
  level: number,
  researchingLevel: number,
): Tier {
  return gateMaterialTierByResearcherLevel(
    baseMaterialTierFromLevel(level),
    researchingLevel,
  )
}

export function resolveDropMaterialTier(): Tier {
  return 1
}

export function getFieldObservationPrimaryMaterialLimit(
  researchingLevel: number,
): number {
  return getFieldObservationDropTier(researchingLevel).materialRolls
}

function familyId(family: string, tier: Tier): string {
  return `${family}-t${tier}`
}

function getTypeMaterialConfigs(types: string[]): TypeMaterialConfig[] {
  const normalizedTypes = Array.from(
    new Set(types.map((type) => type.toLowerCase())),
  )
  const configs = normalizedTypes
    .map((type) => TYPE_MATERIAL_CONFIG[type])
    .filter((config): config is TypeMaterialConfig => !!config)

  return configs.length > 0 ? configs : [TYPE_MATERIAL_CONFIG.normal]
}

function getPrimaryMaterialIds(context: DropContext, tier: Tier): string[] {
  return getTypeMaterialConfigs(context.types).map((config) =>
    familyId(config.family, tier),
  )
}

function pickRandomConfig(
  configs: TypeMaterialConfig[],
  rng: () => number,
): TypeMaterialConfig {
  const index = Math.min(Math.floor(rng() * configs.length), configs.length - 1)
  return configs[Math.max(0, index)] || TYPE_MATERIAL_CONFIG.normal
}

function resolveCapturePrimaryMaterialQuantity(rng: () => number): number {
  const roll = rng() * 100
  if (roll < CAPTURE_PRIMARY_MATERIAL_QUANTITY_ODDS.three) return 3
  if (roll < CAPTURE_PRIMARY_MATERIAL_QUANTITY_ODDS.two) return 2
  return 1
}

export function buildSpecialPokemonDropRewards(
  context: Pick<DropContext, 'formId'>,
): LocationReward[] {
  if (!context.formId) return []

  return (SPECIAL_POKEMON_DROPS[context.formId] || []).map((drop) => ({
    type: 'item',
    targetId: drop.itemId,
    quantity: drop.quantity ?? 1,
    dropChance: drop.guaranteed ? 100 : drop.dropChance,
    ...(drop.guaranteed ? { guaranteed: true } : {}),
    ...(drop.secret ? { secret: true } : {}),
    ...(drop.requirements?.length ? { requirements: drop.requirements } : {}),
  }))
}

export function buildArtisanMaterialRewards(
  context: DropContext,
  source: 'capture' | 'battle' | 'field-observation',
  options: MaterialRewardOptions = {},
): LocationReward[] {
  const rng = options.rng || Math.random
  const tier = resolveDropMaterialTier()
  const typeConfigs = getTypeMaterialConfigs(context.types)
  const primaryConfigs =
    source === 'capture' ? [pickRandomConfig(typeConfigs, rng)] : typeConfigs
  const primaryMaterialIds = primaryConfigs.map((config) =>
    familyId(config.family, tier),
  )

  const rewards: LocationReward[] = primaryMaterialIds.map(
    (primaryMaterialId) => ({
      type: 'item',
      targetId: primaryMaterialId,
      quantity:
        source === 'capture' ? resolveCapturePrimaryMaterialQuantity(rng) : 1,
      dropChance: 100,
    }),
  )

  rewards.push(...buildSpecialPokemonDropRewards(context))

  return rewards
}

export function buildFieldObservationMaterialRewards(
  contexts: DropContext[],
  slots = getFieldObservationPrimaryMaterialLimit(contexts[0]?.researchingLevel ?? 1),
  rng: () => number = Math.random,
): LocationReward[] {
  if (contexts.length === 0) return []
  const types = contexts.flatMap(({ types }) => {
    const available = [...new Set(types.map((type) => type.toLowerCase()))]
      .filter((type) => Object.hasOwn(TYPE_MATERIAL_CONFIG, type))
    return available.length ? available : ['normal']
  })
  const remaining = [...types]
  return Array.from({ length: slots }, () => {
    // Fill the quota even if the round features only one or two eligible types.
    if (remaining.length === 0) remaining.push(...types)
    const [type] = remaining.splice(Math.floor(rng() * remaining.length), 1)
    const targetId = rng() < FIELD_OBSERVATION_MATERIAL_GEM_CHANCE
      ? `${type}-gem`
      : familyId(TYPE_MATERIAL_CONFIG[type].family, 1)
    return { type: 'item', targetId, quantity: 1, dropChance: 100 }
  })
}

export function buildBrokenBallRewards(
  context: Pick<DropContext, 'level' | 'researchingLevel'>,
  _source: 'wild-battle',
): LocationReward[] {
  const tier = resolveDropMaterialTier()
  const dropChance = 25

  return [
    {
      type: 'item',
      targetId: familyId('broken-ball', tier),
      quantity: 1,
      dropChance,
    },
  ]
}

export function buildReleaseBrokenBallReward(
  context: Pick<DropContext, 'level'>,
): LocationReward {
  const tier = resolveDropMaterialTier()
  return {
    type: 'item',
    targetId: familyId('broken-ball', tier),
    quantity: 1,
    dropChance: 100,
  }
}

export function buildReleaseMaterialRewards(
  context: DropContext,
  rolls = 5,
): LocationReward[] {
  if (rolls <= 0) return []

  const tier = resolveDropMaterialTier()
  const primaryMaterialIds = getPrimaryMaterialIds(context, tier)
  return Array.from({ length: rolls }, (_, index) => ({
    type: 'item',
    targetId: primaryMaterialIds[index % primaryMaterialIds.length],
    quantity: 1,
    dropChance: 30,
  }))
}
