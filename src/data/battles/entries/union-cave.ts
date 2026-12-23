import { unionCave1FActivity, unionCave1FEncounters, unionCave1FItemDiscoveries, unionCave1FLevelRange } from '../../union-cave'
import type { BattleConfig } from '../../types'

export const unionCaveBattles: BattleConfig[] = [
  {
    ...unionCave1FActivity,
    id: 'union-cave-1f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: unionCave1FEncounters.map((encounter) => ({ ...encounter, level: unionCave1FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: unionCave1FItemDiscoveries.drops,
  },
]
