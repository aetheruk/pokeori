import type { BaseGameConfig } from '../shared'

export interface BattleBetsSettings {
  fixedOdds: number
  minimumBaseStatTotal: number
  maximumSpeciesId: number
  matchmakingSimulationBudget: number
  /** Legacy in-flight wagers retain their original pricing. */
  houseEdge?: number
  simulationCount?: number
  minimumWinChance?: number
  maximumWinChance?: number
}

export interface BattleBetsGameConfig extends BaseGameConfig {
  settings: BattleBetsSettings
}
