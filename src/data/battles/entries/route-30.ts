import { route30Activity, route30Encounters, route30LevelRange } from '../../route-30'
import type { BattleConfig } from '../../types'

export const route30Battles: BattleConfig[] = [
  {
    ...route30Activity,
    id: 'route-30-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route30Encounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId,
      formId,
      chance,
      requirements,
      level: route30LevelRange,
    })),
    enemyAttackTelegraphChance: 2,
  },
]
