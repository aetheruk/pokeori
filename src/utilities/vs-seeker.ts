import type { BattleConfig, BattleEnemy } from '@/data/types'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { items } from '@/data/items'
import {
  buildTrainerDisplayName,
  getVsSeekerTrainerClasses,
  vsSeekerTrainerNames,
  type TrainerClassId,
} from '@/data/trainers'
import { getVsSeekerDifficultySettings } from './vs-seeker-difficulty'
import { getVsSeekerPokemonRole } from '@/utilities/battle/enemy-stat-rolls'
import {
  getSeenPokemonOptions,
  getVsSeekerTrainerLevel,
  getVsSeekerAiProfile,
  getVsSeekerBadgeCount,
  getVsSeekerCandyRewards,
  getVsSeekerCurrencyRewards,
  isVsSeekerDifficultyAllowed,
  isVsSeekerLevelAllowed,
  VS_SEEKER_MIN_DIFFICULTY,
  VS_SEEKER_BACKGROUND,
  VS_SEEKER_HELD_BERRY_CHANCE,
  VS_SEEKER_TRAINER_HEALING_ITEM_CHANCE,
  type PokedexData,
  type SeenPokemonOption,
} from './vs-seeker-preview'

export * from './vs-seeker-preview'

const VS_SEEKER_TRAINER_HEALING_ITEMS = [
  { itemId: 'battle-potion', minBadges: 0 },
  { itemId: 'battle-super-potion', minBadges: 4 },
  { itemId: 'battle-hyper-potion', minBadges: 6 },
  { itemId: 'battle-full-restore', minBadges: 8 },
] as const

const VS_SEEKER_TRAINER_CLASSES = getVsSeekerTrainerClasses()

const vsSeekerHeldBerryIds = items
  .filter((item) => item.category === 'berry' && item.heldConfig)
  .map((item) => item.id)

function pickRandom<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)]
}

function getPokemonBaseStatTotal(option: SeenPokemonOption): number {
  const form = getPokemonForm(option.formId)
  if (!form?.stats) return 0

  return Object.values(form.stats).reduce(
    (total, value) => total + (Number.isFinite(value) ? value : 0),
    0,
  )
}

function pickDifficultyWeightedUnique(
  items: SeenPokemonOption[],
  count: number,
  difficulty: number,
  rng: () => number,
): SeenPokemonOption[] {
  const pool = [...items]
  const picks: SeenPokemonOption[] = []
  const settings = getVsSeekerDifficultySettings(difficulty)
  const usedRoles = new Set<string>()

  while (pool.length > 0 && picks.length < count) {
    const weights = pool.map((option) => {
      const normalizedBaseStatTotal = Math.max(
        0.1,
        getPokemonBaseStatTotal(option) / 600,
      )
      const role = getVsSeekerPokemonRole(getPokemonForm(option.formId)?.stats)
      const roleDiversityWeight = usedRoles.has(role) ? 0.4 : 1
      return normalizedBaseStatTotal ** settings.baseStatExponent * roleDiversityWeight
    })
    const totalWeight = weights.reduce((total, weight) => total + weight, 0)
    let roll = rng() * totalWeight
    let selectedIndex = pool.length - 1

    for (let index = 0; index < weights.length; index += 1) {
      roll -= weights[index]
      if (roll <= 0) {
        selectedIndex = index
        break
      }
    }

    const [picked] = pool.splice(selectedIndex, 1)
    picks.push(picked)
    usedRoles.add(getVsSeekerPokemonRole(getPokemonForm(picked.formId)?.stats))
  }

  return picks
}

export function getVsSeekerTrainerHealingItemId(params: {
  inventory: Record<string, number>
  rng?: () => number
}): string | null {
  const rng = params.rng || Math.random
  if (rng() >= VS_SEEKER_TRAINER_HEALING_ITEM_CHANCE) return null

  const badgeCount = getVsSeekerBadgeCount(params.inventory)
  const itemPool = VS_SEEKER_TRAINER_HEALING_ITEMS.filter(
    (item) => badgeCount >= item.minBadges,
  )

  return pickRandom([...itemPool], rng).itemId
}

export function buildVsSeekerBattleConfig(params: {
  pokedex: PokedexData
  inventory: Record<string, number>
  requestedLevel?: number
  requestedDifficulty?: number
  rng?: () => number
  now?: Date
}): BattleConfig | null {
  const level = params.requestedLevel ?? getVsSeekerTrainerLevel(params.inventory)
  if (!isVsSeekerLevelAllowed(level, params.inventory)) return null
  return buildVsSeekerStyleBattle({ ...params, level, difficulty: params.requestedDifficulty ?? VS_SEEKER_MIN_DIFFICULTY })
}

/** Generate a team without imposing the VS Seeker device’s level-unlock rules. */
export function buildVsSeekerStyleBattle(params: {
  pokedex: PokedexData
  inventory: Record<string, number>
  level: number
  difficulty: number
  rng?: () => number
  now?: Date
}): BattleConfig | null {
  const { level, difficulty } = params
  if (!isVsSeekerDifficultyAllowed(difficulty)) return null
  const seenPokemon = getSeenPokemonOptions(params.pokedex)
  if (seenPokemon.length < 3) return null
  const rng = params.rng || Math.random

  const trainerClass = pickRandom(VS_SEEKER_TRAINER_CLASSES, rng)
  const trainerName = pickRandom(vsSeekerTrainerNames[trainerClass.gender], rng)
  const pickedPokemon = pickDifficultyWeightedUnique(
    seenPokemon,
    3,
    difficulty,
    rng,
  )
  const enemyTeam: BattleEnemy[] = pickedPokemon.map((pokemon) => {
    const enemy: BattleEnemy = {
      ...pokemon,
      level,
    }

    if (
      vsSeekerHeldBerryIds.length > 0 &&
      rng() < VS_SEEKER_HELD_BERRY_CHANCE
    ) {
      enemy.heldItemId = pickRandom(vsSeekerHeldBerryIds, rng)
    }

    return enemy
  })
  const trainerHealingItemId = getVsSeekerTrainerHealingItemId({
    inventory: params.inventory,
    rng,
  })
  const trainerItems = trainerHealingItemId
      ? [
          {
            itemId: trainerHealingItemId,
            quantity: 1,
          },
        ]
      : undefined

  return {
    id: `vs-seeker-${params.now?.getTime() ?? Date.now()}`,
    trainerClassId: trainerClass.id as TrainerClassId,
    trainerName,
    name: buildTrainerDisplayName({
      trainerClassId: trainerClass.id as TrainerClassId,
      trainerName,
    }),
    title: 'VS Seeker',
    description: 'A nearby trainer answered your VS Seeker signal.',
    category: 'VS Seeker',
    subCategory: 'Trainer Rematch',
    icon: {
      type: 'trainer',
      id: trainerClass.id,
    },
    background: VS_SEEKER_BACKGROUND,
    requirements: [],
    enemyTeam,
    trainerItems,
    rewards: [
      ...getVsSeekerCurrencyRewards(level, difficulty),
      ...getVsSeekerCandyRewards(level),
    ],
    disableLossPayout: true,
    disableCandyRewards: true,
    maxPokemon: 3,
    levelCap: level,
    enemyDifficulty: difficulty,
    allowSwapping: true,
    aiProfile: getVsSeekerAiProfile(params.inventory, difficulty),
  }
}
