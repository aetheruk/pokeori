import { route32Activity, route32Encounters, route32LevelRange } from '../../route-32'
import type { BattleConfig } from '../../types'

export const route32Battles: BattleConfig[] = [
  {
    ...route32Activity,
    id: 'route-32-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route32Encounters.map((encounter) => ({ ...encounter, level: route32LevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [],
  },
]
