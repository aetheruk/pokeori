import { getStarterHabitatActivity, kantoStarterHabitats } from '../../kanto-starter-habitats'
import type { BattleConfig } from '../../types'

export const kantoStarterHabitatBattles: BattleConfig[] = kantoStarterHabitats.map((habitat) => ({
  ...getStarterHabitatActivity(habitat),
  id: `${habitat.id}-battle`,
  isWildBattle: true,
  allowVariantCatches: true,
  maxPokemon: 1,
  enemyAttackTelegraphChance: habitat.subCategory === 'Viridian Forest' ? 30 : 2,
  enemyTeam: habitat.encounters.map(({ speciesId, formId, chance }) => ({
    speciesId, formId, chance, level: habitat.levelRange,
  })),
  rewards: [],
}))
