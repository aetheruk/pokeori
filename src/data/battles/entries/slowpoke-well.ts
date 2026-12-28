import { slowpokeWellB1FActivity, slowpokeWellB1FEncounters, slowpokeWellB1FLevelRange, slowpokeWellYawnDrop } from '../../slowpoke-well'
import type { BattleConfig } from '../../types'

export const slowpokeWellBattles: BattleConfig[] = [
  {
    ...slowpokeWellB1FActivity,
    id: 'slowpoke-well-b1f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: slowpokeWellB1FEncounters.map(encounter => ({ ...encounter, level: slowpokeWellB1FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [slowpokeWellYawnDrop],
  },
]
