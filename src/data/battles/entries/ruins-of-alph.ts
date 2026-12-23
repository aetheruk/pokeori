import { alphOutsideActivity, alphOutsideEncounters, alphOutsideLevelRange, alphOutsideItemDiscoveries } from '../../ruins-of-alph'
import type { BattleConfig } from '../../types'

export const ruinsOfAlphBattles: BattleConfig[] = [
  {
    ...alphOutsideActivity,
    id: 'ruins-of-alph-outside-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: alphOutsideEncounters.map((encounter) => ({ ...encounter, level: alphOutsideLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: alphOutsideItemDiscoveries.drops,
  },
]
