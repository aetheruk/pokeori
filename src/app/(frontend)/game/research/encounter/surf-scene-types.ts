/** Read-only visual projection of the authoritative arcade simulation. */
export interface SurfVisualObject {
  id: number
  x: number
  y: number
  width: number
  kind: 'rock' | 'coral' | 'buoy' | 'bubble' | 'sprite'
  rewardKey?: string
  sprite?: string
  filter?: string
  opacity: number
}
export interface SurfVisualFrame {
  time: number
  distance: number
  playerX: number
  steeringLean: number
  playerWidth: number
  objects: SurfVisualObject[]
  /** IDs disappear only after the authoritative simulation settles their pickup. */
  collectedRewards: Readonly<Record<string, number>>
  playing: boolean
}
export type SurfVehicle = 'lapras' | 'boat'
export interface SurfScene {
  render(frame: SurfVisualFrame): void
  resize(): void
  dispose(): void
}
