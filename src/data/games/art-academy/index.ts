export type { ArtAcademyGameConfig, ArtAcademySettings } from './types'

import { kantoUndergroundArtAcademyEntries } from './entries/kanto-underground'
import { gymLeaderChronicleArtAcademyEntries } from './entries/gym-leader-chronicles'
import type { ArtAcademyGameConfig } from './types'

export const artAcademyGames: ArtAcademyGameConfig[] = [
  ...kantoUndergroundArtAcademyEntries,
  ...gymLeaderChronicleArtAcademyEntries,
]
