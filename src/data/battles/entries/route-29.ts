import { route29Activity, route29Encounters, route29LevelRange, route29MarillReward } from '../../route-29'
import type { BattleConfig } from '../../types'

export const route29Battles: BattleConfig[] = [
  {
    ...route29Activity,
    id: 'route-29-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route29Encounters.map(({ speciesId, formId, chance, requirements }) => ({
      speciesId,
      formId,
      chance,
      requirements,
      level: route29LevelRange,
    })),
    enemyAttackTelegraphChance: 2,
    rewards: [route29MarillReward(5)],
  },
]
