export type {
  RockTunnelEchoMapGameConfig,
  RockTunnelEchoMapSettings,
  RockTunnelEchoPosition,
} from './types'

import { RockTunnelEchoMapGameConfig } from './types'
import { rockTunnelEchoMapEntries } from './entries/rock-tunnel'
import { protonMewtwoEchoGames } from './entries/proton-mewtwo-chronicle'
import { gymLeaderChronicleEchoMapEntries } from './entries/gym-leader-chronicles'
import { darkCaveEchoMapEntries } from './entries/dark-cave'
import { darkCaveEastEchoMapEntries } from './entries/dark-cave-east'

/** Echo Map ruleset entries; exposed to the app through grid-puzzle. */
export const rockTunnelEchoMapGames: RockTunnelEchoMapGameConfig[] = [
  ...rockTunnelEchoMapEntries,
  ...darkCaveEchoMapEntries,
  ...darkCaveEastEchoMapEntries,
  ...gymLeaderChronicleEchoMapEntries,
  ...protonMewtwoEchoGames,
]
