import type { UndergroundMiningConfig } from './types'
import { mtMoonUndergroundMiningEntries } from './entries/mt-moon'
import { rockTunnelUndergroundMiningEntries } from './entries/rock-tunnel'
import { gymLeaderChronicleUndergroundMiningEntries } from './entries/gym-leader-chronicles'
import { darkCaveUndergroundMiningEntries } from './entries/dark-cave'

export * from './types'

export const undergroundMiningGames: UndergroundMiningConfig[] = [
  ...mtMoonUndergroundMiningEntries,
  ...rockTunnelUndergroundMiningEntries,
  ...gymLeaderChronicleUndergroundMiningEntries,
  ...darkCaveUndergroundMiningEntries,
]
