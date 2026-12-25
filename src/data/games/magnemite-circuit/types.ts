import { BaseGameConfig } from '../shared'

export interface MagnemiteCircuitPosition {
  x: number
  y: number
}

export interface MagnemiteCircuitTarget extends MagnemiteCircuitPosition {
  formId?: string
  sprite?: string
  /** Demand in charge-balanced layouts. */
  charge?: number
}

export interface MagnemiteCircuitChargeNode extends MagnemiteCircuitTarget {
  charge: number
}

export interface MagnemiteCircuitChargeSettings {
  /** Includes the primary source; every generator participates in the solution. */
  sources: MagnemiteCircuitChargeNode[]
  absorbers: MagnemiteCircuitChargeNode[]
  hazards: MagnemiteCircuitTarget[]
}

export type MagnemiteCircuitTileType = 'straight' | 'corner' | 'tee' | 'cross'

export interface MagnemiteCircuitTile extends MagnemiteCircuitPosition {
  type: MagnemiteCircuitTileType
  rotation?: number
  locked?: boolean
}

export interface MagnemiteCircuitSettings {
  gridSize: {
    cols: number
    rows: number
  }
  source: MagnemiteCircuitPosition
  targets: MagnemiteCircuitTarget[]
  tiles: MagnemiteCircuitTile[]
  /** Omit for legacy connectivity-only boards. */
  charge?: MagnemiteCircuitChargeSettings
  timeLimit?: number
  maxRotations?: number
  winRate?: number
  themeColour?: string
  background?: string
}

export interface MagnemiteCircuitGameConfig extends BaseGameConfig {
  settings: MagnemiteCircuitSettings
}
