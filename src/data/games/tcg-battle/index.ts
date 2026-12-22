export * from './types'
import { kantoUndergroundTcgBattleEntries } from './entries/kanto-underground'
import { kantoWorldTcgBattleEntries } from './entries/kanto-world'

export const tcgBattleGames = [
  ...kantoUndergroundTcgBattleEntries,
  ...kantoWorldTcgBattleEntries,
]
