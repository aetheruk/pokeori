import { darkCaveEastActivity, darkCaveEastEncounters, darkCaveEastLevelRange, darkCaveGlimmerDrop } from '../../dark-cave-east'
import { darkCaveSlightGlimmerDrop } from '../../dark-cave-west'
import type { BattleConfig } from '../../types'

export const darkCaveEastBattles: BattleConfig[] = [
  {
    ...darkCaveEastActivity,
    id: 'dark-cave-east-battle',
    rewards: [darkCaveGlimmerDrop, darkCaveSlightGlimmerDrop],
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: darkCaveEastEncounters.map(({ speciesId, formId, chance }) => ({
      speciesId, formId, chance, level: darkCaveEastLevelRange,
    })),
    enemyAttackTelegraphChance: 2,
  },
]
