import type { SurfGameSettings } from '@/data/games/surf/types'
import type { ArcadeSimulation } from '@/utilities/research/arcade-authority'
import {
  getSurfCoursePosition,
  getSurfEmergenceOpacity,
} from '@/utilities/research/surf'
import { getSurfRewardTexture } from './surf-reward-texture'
import type { SurfVisualFrame, SurfVisualObject } from './surf-scene-types'

/** Convert the authoritative positions, not a parallel physics simulation. */
export function buildSurfVisualFrame(
  simulation: ArcadeSimulation | null | undefined,
  settings: SurfGameSettings,
): SurfVisualFrame {
  const objects: SurfVisualObject[] = []
  for (const obstacle of simulation?.surfObstacles || []) {
    const position = getSurfCoursePosition(obstacle.x, obstacle.progress)
    const sprite = obstacle.config.sprite
    const kind = sprite.includes('coastal-rock')
      ? 'rock'
      : sprite.includes('coral-reef')
        ? 'coral'
        : sprite.includes('navigation-buoy')
          ? 'buoy'
          : 'sprite'
    objects.push({
      id: obstacle.id,
      x: position.x,
      y: position.y,
      width: obstacle.config.width * position.scale,
      kind,
      sprite,
      opacity: getSurfEmergenceOpacity(obstacle.progress),
    })
  }
  for (const collectible of simulation?.collectibles || []) {
    const position = getSurfCoursePosition(collectible.x, collectible.progress)
    objects.push({
      id: collectible.id,
      x: position.x,
      y: position.y,
      // The shell surrounds the existing 46px reward sprite. Collision stays 40px.
      width: 65 * position.scale,
      kind: 'bubble',
      rewardKey: collectible.rewardKey,
      ...getSurfRewardTexture(collectible.reward),
      opacity: getSurfEmergenceOpacity(collectible.progress),
    })
  }
  const x = simulation?.playerX ?? 0.5
  return {
    time: (simulation?.tick || 0) / 60,
    distance: simulation?.distance || 0,
    playerX: x,
    steeringLean: Math.max(
      -1,
      Math.min(1, ((simulation?.targetX ?? x) - x) * 7),
    ),
    playerWidth: settings.playerWidth || 104,
    objects,
    collectedRewards: simulation?.collectedRewards || {},
    playing: simulation?.status === 'playing',
  }
}
