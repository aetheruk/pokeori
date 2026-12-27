import type { BaseGameConfig, VerifiedScoreRewards, LocationReward } from '../shared'

export interface PinballPoint {
  x: number
  y: number
}
export interface PinballRail {
  a: PinballPoint
  b: PinballPoint
  /** Collision radius as well as visible thickness. */
  radius: number
  kind: 'wall' | 'sling' | 'post'
}
export interface PinballBumper extends PinballPoint {
  id: string
  radius: number
  formId: string
  points: number
  color: string
}
export interface PinballTarget extends PinballPoint {
  id: string
  radius: number
  points: number
}
export interface PinballLane extends PinballPoint {
  id: string
  radius: number
  points: number
}
export interface PinballRamp {
  id: string
  label: string
  points: number
  path: PinballPoint[]
  /** A fast upward shot through the entrance is needed to climb the ramp. */
  entranceRadius: number
  minSpeed: number
}
export interface PinballFlipper extends PinballPoint {
  length: number
  radius: number
}
/** Score thresholds are measured across the whole run, not per ball. */
export interface PinballBubbleReward {
  id: string
  score: number
  dropRule: 'target' | 'every'
  /** Percentage (0–100), rolled once per crossed threshold. */
  dropChance: number
  timeLimit: number
  /** Existing item sprite used inside the bubble. */
  iconItemId: string
  reward: LocationReward
}
export interface PinballSettings {
  /** Coordinates are in a shared 360 x 640 logical table. */
  name: string
  subtitle: string
  palette: { felt: string; inlay: string; trim: string; highlight: string }
  rails: PinballRail[]
  bumpers: PinballBumper[]
  targets: PinballTarget[]
  lanes: PinballLane[]
  ramps: PinballRamp[]
  flippers: { left: PinballFlipper; right: PinballFlipper }
  shooterPath: PinballPoint[]
  capturePool: string[]
  /** Cosmetic table-local evolutions; never modify persistent Pokémon. */
  evolutionPool: { base: string; evolved: string }[]
  balls: number
  ballSaveSeconds: number
  gravity: number
  /** Passive rebound and bumper recoil multiplier. Omitted legacy snapshots use 1. */
  bounceScale?: number
  rampLocks: number
  /** Each multiball has a short limited ball-save window. */
  multiballSaveSeconds: number
  catchBonus: number
  evolutionBonus: number
  jackpot: number
  /** Win on a score threshold; omit for a normal arcade run. */
  targetScore?: number
  /** Optional non-solid, lower-playfield collectibles. Author clear spawn points. */
  bubbles?: { slots: PinballPoint[]; rewards: PinballBubbleReward[] }
}
export interface PinballGameConfig extends BaseGameConfig {
  gameType: 'pinball'
  settings: { timeLimit: number; pinball: PinballSettings; scoreRewards?: VerifiedScoreRewards }
}
