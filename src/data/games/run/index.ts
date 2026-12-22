export * from './types'

import type { RunGameConfig } from './types'

import { pewterCitybasicEntries } from './entries/pewter-city'
import { cherrygroveRunEntries } from './entries/cherrygrove-city'

export const runGames: RunGameConfig[] = [...pewterCitybasicEntries, ...cherrygroveRunEntries]
