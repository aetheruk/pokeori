import {
  SPROUT_TOWER_2F_BATTLE_ID,
  sproutTower2FActivity,
  sproutTower2FEncounters,
  sproutTower2FLevelRange,
} from '../../johto-sprout-tower'
import type { BattleConfig } from '../../types'

export const sproutTowerBattles: BattleConfig[] = [
  {
    ...sproutTower2FActivity,
    id: SPROUT_TOWER_2F_BATTLE_ID,
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: sproutTower2FEncounters.map((encounter) => ({ ...encounter, level: sproutTower2FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [],
  },
]
