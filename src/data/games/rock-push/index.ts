export * from './types'
import { RockPushGameConfig } from './types'

import { gymLeaderChronicleRockPushEntries } from './entries/gym-leader-chronicles'
import { fuchsiaCitybasicEntries } from './entries/fuchsia-city'
import { celadonGameCornerbasicEntries } from './entries/celadon-game-corner'
import { newRootsGridAdventure } from './entries/new-roots'
import { violetGymGridAdventure } from './entries/violet-gym'
import { azaleaGymGridAdventure } from './entries/azalea-gym'
import { gauntletGridAdventureEntries } from './entries/gauntlets'
import { unionCaveTraversals, unionCaveCorridor } from './entries/union-cave'
import { slowpokeWellPassage, slowpokeWellDeepPassage } from './entries/slowpoke-well'

/** Rock Push ruleset entries; exposed to the app through grid-puzzle. */
export const basicEntries: RockPushGameConfig[] = [
  ...gymLeaderChronicleRockPushEntries,
  ...fuchsiaCitybasicEntries,
  ...celadonGameCornerbasicEntries,
  ...gauntletGridAdventureEntries,
  violetGymGridAdventure,
  azaleaGymGridAdventure,
  newRootsGridAdventure,
  ...unionCaveTraversals,
  unionCaveCorridor,
  slowpokeWellPassage,
  slowpokeWellDeepPassage,
]
