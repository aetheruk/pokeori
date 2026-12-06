import { darkCaveCrumblingRocksDrop, darkCaveWestActivity, darkCaveWestEncounters, darkCaveWestLevelRange } from '../../dark-cave-west'
import type { BattleConfig } from '../../types'

export const darkCaveWestBattles: BattleConfig[] = [
  {
    ...darkCaveWestActivity,
    id: 'dark-cave-west-battle',
    rewards: [darkCaveCrumblingRocksDrop],
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: darkCaveWestEncounters.map(({ speciesId, formId, chance }) => ({
      speciesId, formId, chance, level: darkCaveWestLevelRange,
    })),
    enemyAttackTelegraphChance: 2,
  },
]
