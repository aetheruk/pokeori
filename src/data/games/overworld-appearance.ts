import { resolvePokemonRarity, type PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import type { BattleConfig } from '@/data/types'

/** Cosmetic identity only; arcade combat is deliberately independent of battle rarity powers. */
export interface GridPokemonAppearance {
  formId: string
  rarity?: PokemonRarityId
  shiny?: boolean
  isShadow?: boolean
  isRadiant?: boolean
  female?: boolean
  isAlpha?: boolean
}

/** Never preview a rolled opponent, just fixed authored single wild encounters. */
export function getFixedGridBattleAppearance(battle?: BattleConfig): GridPokemonAppearance | undefined {
  if (!battle?.isWildBattle || battle.enemyTeam.length !== 1) return undefined
  const enemy = battle.enemyTeam[0]
  return {
    formId: enemy.formId ?? String(enemy.speciesId),
    rarity: resolvePokemonRarity(enemy),
    female: enemy.gender === 'female',
    isAlpha: enemy.isAlpha === true,
  }
}
