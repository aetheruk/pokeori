import { ilexForestActivity, ilexForestEncounters, ilexForestItemDiscoveries, ilexForestLevelRange } from '../../ilex-forest'
import type { BattleConfig } from '../../types'

export const ilexForestBattles: BattleConfig[] = [{
  ...ilexForestActivity,
  id: 'ilex-forest-battle',
  isWildBattle: true,
  allowVariantCatches: true,
  maxPokemon: 1,
  enemyTeam: ilexForestEncounters.map(encounter => ({ ...encounter, level: ilexForestLevelRange })),
  enemyAttackTelegraphChance: 2,
  rewards: ilexForestItemDiscoveries.drops,
}]
