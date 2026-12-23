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

export function hasPendingResearchTmUnlock(
  formId: string | number,
  researchLevel: number,
  inventory: Readonly<Record<string, number>>,
): boolean {
  return researchTmsByForm.get(String(formId))?.some(
    (unlock) => !isResearchTmUnlocked(unlock, researchLevel, inventory),
  ) ?? false
}
