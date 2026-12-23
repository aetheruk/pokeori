import pokemonResearchLevelRewards from '@/data/pokemon-research-level-rewards.json'

export type PokemonResearchLevelItemRewardConfig = {
  formId: string
  level: number
  itemId: string
  quantity?: number
}

export const authoredPokemonResearchLevelRewards =
  pokemonResearchLevelRewards as PokemonResearchLevelItemRewardConfig[]

const researchTmsByForm = new Map<string, PokemonResearchLevelItemRewardConfig[]>()
for (const reward of authoredPokemonResearchLevelRewards) {
  if (!reward.itemId.startsWith('tm-')) continue
  const key = String(reward.formId)
  const entries = researchTmsByForm.get(key)
  if (entries) entries.push(reward)
  else researchTmsByForm.set(key, [reward])
}


export function getPokemonResearchLevelTmUnlocks(
  formId: string | number,
  rewardConfigs: PokemonResearchLevelItemRewardConfig[] =
    authoredPokemonResearchLevelRewards,
): PokemonResearchLevelItemRewardConfig[] {
  const formKey = String(formId)

  const unlocks = rewardConfigs === authoredPokemonResearchLevelRewards
    ? [...(researchTmsByForm.get(formKey) || [])]
    : rewardConfigs.filter(
        (reward) =>
          String(reward.formId) === formKey && reward.itemId.startsWith('tm-'),
      )
  return unlocks.sort((a, b) => {
    const levelDiff = a.level - b.level
    if (levelDiff !== 0) return levelDiff
    return a.itemId.localeCompare(b.itemId)
  })
}


export function isResearchTmUnlocked(
  unlock: Pick<PokemonResearchLevelItemRewardConfig, 'level' | 'itemId'>,
  researchLevel: number,
  inventory: Readonly<Record<string, number>>,
): boolean {
  return researchLevel >= unlock.level || (inventory[unlock.itemId] || 0) > 0
}

export const RESEARCH_LEVEL_THRESHOLDS = [0, 10, 50, 150, 350, 1000]

export const MAX_RESEARCH_LEVEL = 5

export function getResearchXpForLevel(level: number): number {
  if (level < 0 || level >= RESEARCH_LEVEL_THRESHOLDS.length) return Infinity
  return RESEARCH_LEVEL_THRESHOLDS[level]
}

export const FIELD_OBSERVATION_RESEARCH_XP_UNLOCKS = [
  { level: 1, amount: 1 },
  { level: 18, amount: 2 },
  { level: 50, amount: 3 },
  { level: 70, amount: 4 },
  { level: 100, amount: 5 },
] as const

export function getMaxResearchLevelForXp(xp: number): number {
  let level = 0
  for (let i = 1; i < RESEARCH_LEVEL_THRESHOLDS.length; i++) {
    if (xp >= RESEARCH_LEVEL_THRESHOLDS[i]) {
      level = i
    } else {
      break
    }
  }
  return level
}

export function hasPendingResearchTmUnlock(
  formId: string | number,
  researchLevel: number,
  inventory: Readonly<Record<string, number>>,
): boolean {
  return researchTmsByForm.get(String(formId))?.some(
    (unlock) => !isResearchTmUnlocked(unlock, researchLevel, inventory),
  ) ?? false
}
