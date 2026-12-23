import { isLegendaryOrMythical, pokemonTypes } from './pokemon/form-summary'
import {
  getCandyIdForLevel,
  getPokePowderIdForLevel,
} from '@/utilities/rewards/candy-logic'
import { getPokemonLevelCap } from '@/utilities/pokemon/experience'
import {
  getVsSeekerDifficultySettings,
  normalizeVsSeekerDifficulty,
} from '@/utilities/vs-seeker-difficulty'

export const VS_SEEKER_COOLDOWN_MS = 30 * 60 * 1000
export const VS_SEEKER_BACKGROUND = '/backgrounds/battle.avif'
export const VS_SEEKER_HELD_BERRY_CHANCE = 0.3
export const VS_SEEKER_TRAINER_HEALING_ITEM_CHANCE = 0.5
export const VS_SEEKER_TRAINER_POTION_CHANCE = VS_SEEKER_TRAINER_HEALING_ITEM_CHANCE
export const VS_SEEKER_MIN_LEVEL = 20
export const VS_SEEKER_LEVEL_STEP = 5
export const VS_SEEKER_BASE_POKEDOLLAR_REWARD = 350
export const VS_SEEKER_POKEDOLLAR_PER_LEVEL_STEP = 150
export const VS_SEEKER_LEAGUE_TICKET_REWARD = 1
export const VS_SEEKER_POKE_POWDER_REWARD = 5
export const VS_SEEKER_MIN_DIFFICULTY = 1
export const VS_SEEKER_MAX_DIFFICULTY = 5

export const VS_SEEKER_BADGE_LEVELS = [
  { badgeId: 'badge-kanto-boulder', level: 15 },
  { badgeId: 'badge-kanto-cascade', level: 20 },
  { badgeId: 'badge-kanto-thunder', level: 25 },
  { badgeId: 'badge-kanto-rainbow', level: 30 },
  { badgeId: 'badge-kanto-soul', level: 40 },
  { badgeId: 'badge-kanto-marsh', level: 45 },
  { badgeId: 'badge-kanto-volcano', level: 50 },
  { badgeId: 'badge-kanto-earth', level: 50 },
] as const

const VS_SEEKER_BADGE_IDS = VS_SEEKER_BADGE_LEVELS.map((badge) => badge.badgeId)

export type PokedexData = Record<string, Record<string, { seen?: boolean }>>

export type SeenPokemonOption = {
  speciesId: number
  formId: string
}

export function getVsSeekerTrainerLevel(
  inventory: Record<string, number>,
): number {
  return getPokemonLevelCap(inventory)
}

export function getVsSeekerLevelOptions(
  inventory: Record<string, number>,
): number[] {
  const levelCap = getVsSeekerTrainerLevel(inventory)
  const options: number[] = []

  for (
    let level = VS_SEEKER_MIN_LEVEL;
    level <= levelCap;
    level += VS_SEEKER_LEVEL_STEP
  ) {
    options.push(level)
  }

  return options
}

export function isVsSeekerLevelAllowed(
  level: number,
  inventory: Record<string, number>,
): boolean {
  return getVsSeekerLevelOptions(inventory).includes(level)
}

export function getVsSeekerDifficultyOptions(): number[] {
  return Array.from(
    {
      length: VS_SEEKER_MAX_DIFFICULTY - VS_SEEKER_MIN_DIFFICULTY + 1,
    },
    (_, index) => VS_SEEKER_MIN_DIFFICULTY + index,
  )
}

export function isVsSeekerDifficultyAllowed(difficulty: number): boolean {
  return (
    Number.isInteger(difficulty) &&
    difficulty >= VS_SEEKER_MIN_DIFFICULTY &&
    difficulty <= VS_SEEKER_MAX_DIFFICULTY
  )
}

export function getVsSeekerDifficultyMultiplier(difficulty = 1): number {
  return getVsSeekerDifficultySettings(difficulty).payoutMultiplier
}

export function getVsSeekerLeagueTicketReward(difficulty = 1): number {
  return (
    VS_SEEKER_LEAGUE_TICKET_REWARD +
    normalizeVsSeekerDifficulty(difficulty) -
    VS_SEEKER_MIN_DIFFICULTY
  )
}

export function getVsSeekerBadgeCount(
  inventory: Record<string, number>,
): number {
  return VS_SEEKER_BADGE_IDS.filter((badgeId) => (inventory[badgeId] || 0) > 0)
    .length
}

export function getVsSeekerAiProfile(
  inventory: Record<string, number>,
  difficulty?: number,
): 'trainer' | 'advanced' {
  if (difficulty !== undefined) {
    return getVsSeekerDifficultySettings(difficulty).aiProfile
  }

  return getVsSeekerBadgeCount(inventory) >= VS_SEEKER_BADGE_LEVELS.length
    ? 'advanced'
    : 'trainer'
}

export function hasVsSeeker(inventory: Record<string, number>): boolean {
  return (inventory['vs-seeker'] || 0) > 0
}

export function getVsSeekerPayout(level: number, difficulty = 1): number {
  const normalizedLevel = Math.max(
    VS_SEEKER_MIN_LEVEL,
    Math.floor(Number.isFinite(level) ? level : VS_SEEKER_MIN_LEVEL),
  )
  const levelSteps = Math.floor(
    (normalizedLevel - VS_SEEKER_MIN_LEVEL) / VS_SEEKER_LEVEL_STEP,
  )

  return Math.floor(
    (VS_SEEKER_BASE_POKEDOLLAR_REWARD +
      levelSteps * VS_SEEKER_POKEDOLLAR_PER_LEVEL_STEP) *
      getVsSeekerDifficultyMultiplier(difficulty),
  )
}

export function getVsSeekerCandyRewards(level: number) {
  return [
    {
      type: 'item' as const,
      targetId: getCandyIdForLevel(level),
      quantity: 1,
      dropChance: 100,
    },
    {
      type: 'item' as const,
      targetId: getPokePowderIdForLevel(level),
      quantity: VS_SEEKER_POKE_POWDER_REWARD,
      dropChance: 100,
    },
  ]
}

export function getVsSeekerCurrencyRewards(
  level = VS_SEEKER_MIN_LEVEL,
  difficulty = VS_SEEKER_MIN_DIFFICULTY,
) {
  return [
    {
      type: 'currency' as const,
      targetId: 'pokedollars',
      quantity: getVsSeekerPayout(level, difficulty),
      dropChance: 100,
    },
    {
      type: 'currency' as const,
      targetId: 'league-ticket',
      quantity: getVsSeekerLeagueTicketReward(difficulty),
      dropChance: 100,
    },
  ]
}

export function getSeenPokemonOptions(
  pokedex: PokedexData,
): SeenPokemonOption[] {
  const options: SeenPokemonOption[] = []
  const seenKeys = new Set<string>()

  for (const [speciesId, forms] of Object.entries(pokedex || {})) {
    const parsedSpeciesId = Number.parseInt(speciesId, 10)
    if (!Number.isFinite(parsedSpeciesId)) continue
    if (isLegendaryOrMythical(parsedSpeciesId)) continue

    for (const [formId, entry] of Object.entries(forms || {})) {
      if (!entry?.seen) continue
      if (!pokemonTypes(formId)) continue

      const key = `${parsedSpeciesId}:${formId}`
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      options.push({ speciesId: parsedSpeciesId, formId })
    }
  }

  return options
}

export function getVsSeekerCooldownRemaining(
  lastUsedAt: string | number | Date | undefined,
  now: number = Date.now(),
): number {
  if (!lastUsedAt) return 0
  const lastUsedTime = new Date(lastUsedAt).getTime()
  if (!Number.isFinite(lastUsedTime)) return 0
  return Math.max(0, VS_SEEKER_COOLDOWN_MS - (now - lastUsedTime))
}

export function formatVsSeekerCooldown(ms: number): string {
  const totalMinutes = Math.ceil(ms / 60000)
  const minutes = totalMinutes % 60
  const hours = Math.floor(totalMinutes / 60)

  if (hours <= 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}
