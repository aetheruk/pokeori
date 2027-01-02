import { BattleConfig } from '../types'
import { palletTownBattles } from './entries/pallet-town'
import { viridianCityBattles } from './entries/viridian-city'
import { viridianForestBattles } from './entries/viridian-forest'
import { pewterCityBattles } from './entries/pewter-city'
import { mtMoonBattles } from './entries/mt-moon'
import { ceruleanCityBattles } from './entries/cerulean-city'
import { vermilionCityBattles } from './entries/vermilion-city'
import { kantoStarterHabitatBattles } from './entries/kanto-starter-habitats'
import { ssAnneBattles } from './entries/ss-anne'
import { diglettsCaveBattles } from './entries/digletts-cave'
import { route10Battles } from './entries/route-10'
import { kantoUndergroundBattles } from './entries/kanto-underground'
import { undergroundTccgBattles } from './entries/underground-tccg'
import { rockTunnelBattles } from './entries/rock-tunnel'

import { lavenderTownBattles } from './entries/lavender-town'
import { celadonCityBattles } from './entries/celadon-city'
import { celadonGameCornerBattles } from './entries/celadon-game-corner'
import {
  pokemonTowerBattles,
  pokemonTowerGauntletBattles,
  pokemonTowerGhostTrialAlphaGengarBattle,
} from './entries/pokemon-tower'
import { saffronCityBattles } from './entries/saffron-city'
import { silphCoBattles } from './entries/silph-co'
import { cyclingRoadBattles } from './entries/cycling-road'
import { fuchsiaCityBattles } from './entries/fuchsia-city'
import { safariZoneBattles } from './entries/safari-zone'
import { powerPlantBattles } from './entries/power-plant'
import { seafoamIslandsBattles } from './entries/seafoam-islands'
import { cinnabarIslandBattles } from './entries/cinnabar-island'
import { pokemonMansionBattles } from './entries/pokemon-mansion'
import { victoryRoadBattles } from './entries/victory-road'
import { indigoPlateauBattles } from './entries/indigo-plateau'
import { ceruleanCaveBattles } from './entries/cerulean-cave'
import { route29Battles } from './entries/route-29'
import { route30Battles } from './entries/route-30'
import { route31Battles } from './entries/route-31'
import { route32Battles } from './entries/route-32'
import { unionCaveBattles } from './entries/union-cave'
import { route33Battles } from './entries/route-33'
import { ilexForestBattles } from './entries/ilex-forest'
import { slowpokeWellBattles } from './entries/slowpoke-well'
import { ruinsOfAlphBattles } from './entries/ruins-of-alph'
import { newRootsBattles } from '../new-roots-challenge'
import { azaleaGymBattles } from './entries/azalea-gym'
import { violetGymBattles } from './entries/violet-gym'
import { sproutTowerBattles } from './entries/sprout-tower'
import { darkCaveWestBattles } from './entries/dark-cave-west'
import { darkCaveEastBattles } from './entries/dark-cave-east'
import { newBarkTownBattles } from './entries/new-bark-town'
import { pvpBattles } from './entries/pvp'
import { secretBattles } from './entries/secret'
import { specialEventBattles } from './entries/special-events'
import { protonDepartureBattles } from './entries/proton-departure-chronicle'
import { protonMewtwoBattles } from './entries/proton-mewtwo-chronicle'
import { protonChronicleBattles } from './entries/proton-chronicle'
import { gymLeaderChronicleBattles } from './entries/gym-leader-chronicles'
import { BATTLE_LEVEL_CAP_OVERRIDES } from './level-cap-overrides'

export * from '../types'

const authoredBattles: BattleConfig[] = [
  ...palletTownBattles,
  ...viridianCityBattles,
  ...viridianForestBattles,
  ...pewterCityBattles,
  ...mtMoonBattles,
  ...ceruleanCityBattles,
  ...vermilionCityBattles,
  ...kantoStarterHabitatBattles,
  ...ssAnneBattles,
  ...diglettsCaveBattles,
  ...route10Battles,
  ...kantoUndergroundBattles,
  ...undergroundTccgBattles,
  ...rockTunnelBattles,

  ...lavenderTownBattles,
  ...celadonCityBattles,
  ...celadonGameCornerBattles,
  ...pokemonTowerBattles,
  ...pokemonTowerGauntletBattles,
  pokemonTowerGhostTrialAlphaGengarBattle,
  ...saffronCityBattles,
  ...silphCoBattles,
  ...cyclingRoadBattles,
  ...fuchsiaCityBattles,
  ...safariZoneBattles,
  ...powerPlantBattles,
  ...seafoamIslandsBattles,
  ...cinnabarIslandBattles,
  ...pokemonMansionBattles,
  ...victoryRoadBattles,
  ...indigoPlateauBattles,
  ...ceruleanCaveBattles,
  ...route29Battles,
  ...route30Battles,
  ...route31Battles,
  ...route32Battles,
  ...unionCaveBattles,
  ...route33Battles,
  ...ilexForestBattles,
  ...slowpokeWellBattles,
  ...ruinsOfAlphBattles,
  ...sproutTowerBattles,
  ...violetGymBattles,
  ...azaleaGymBattles,
  ...newRootsBattles,
  ...darkCaveWestBattles,
  ...darkCaveEastBattles,
  ...newBarkTownBattles,
  ...pvpBattles,
  ...secretBattles,
  ...specialEventBattles,
  ...gymLeaderChronicleBattles,
  ...protonChronicleBattles,
  ...protonMewtwoBattles,
  ...protonDepartureBattles,
]

/**
 * Apply the small set of fixed caps after the ordinary content has been
 * authored without per-entry level-sync values. New route content therefore
 * receives the shared dynamic rule automatically.
 */
export const battles: BattleConfig[] = authoredBattles.map((battle) => {
  const levelCap = BATTLE_LEVEL_CAP_OVERRIDES[battle.id]
  return typeof levelCap === 'number' ? { ...battle, levelCap } : battle
})

const BATTLE_BY_ID = new Map<string, BattleConfig>(
  battles.map((battle) => [battle.id, battle]),
)

export function getBattleById(
  id: string | null | undefined,
): BattleConfig | undefined {
  if (!id) return undefined
  return BATTLE_BY_ID.get(id)
}
