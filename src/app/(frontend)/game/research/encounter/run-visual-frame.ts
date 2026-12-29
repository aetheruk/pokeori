import type { RunGameConfig } from '@/data/games/run/types'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import type { LocationReward } from '@/data/types'

export interface RunVisualBox {
  x: number
  y: number
  width: number
  height: number
}

export interface RunVisualObject {
  id: number
  kind: 'rock' | 'bird' | 'bubble'
  box: RunVisualBox
  reward?: LocationReward
}
export interface RunVisualFrame {
  time: number
  distance: number
  speed: number
  boosted: boolean
  airborne: boolean
  velocity: number
  player: RunVisualBox
  objects: RunVisualObject[]
}

/** All gameplay is still calculated by arcade-authority. These are the same
 * padded visual footprints as the authoritative Run collision checks. */
export function runPaddedBox(
  x: number,
  y: number,
  width: number,
  height: number,
  scale: number,
): RunVisualBox {
  return {
    x: x + (width * (1 - scale)) / 2,
    y: y + (height * (1 - scale)) / 2,
    width: width * scale,
    height: height * scale,
  }
}

export function supportsRun3D(settings: RunGameConfig['settings']): boolean {
  return (
    settings.player?.sheetUrl === '/games/run/sprites/rattata-sprite.avif' &&
    settings.groundObstacle?.sprite === '/games/run/sprites/rock.avif' &&
    (!settings.aerialObstacle ||
      settings.aerialObstacle.spriteConfig?.sheetUrl === '/games/run/sprites/pidgey-sprite.avif')
  )
}

export function buildRunVisualFrame(
  frame: ArcadeRenderFrame,
  settings: RunGameConfig['settings'],
): RunVisualFrame {
  const { previous, current } = frame
  const alpha = current.status === 'playing' ? Math.max(0, Math.min(1, frame.alpha)) : 1
  const lerp = (a: number, b: number) => a + (b - a) * alpha
  const width = settings.player?.renderWidth || 60
  const height = settings.player?.renderHeight || 60
  const playerY = lerp(previous.playerY, current.playerY)
  const objects: RunVisualObject[] = current.obstacles.map((obstacle, index) => {
    const old =
      obstacle.id == null
        ? previous.obstacles[index]
        : previous.obstacles.find((candidate) => candidate.id === obstacle.id)
    return {
      id: obstacle.id ?? index,
      kind: obstacle.isAerial ? 'bird' : 'rock',
      box: runPaddedBox(
        old ? lerp(old.x, obstacle.x) : obstacle.x,
        600 - obstacle.y - obstacle.height,
        obstacle.width,
        obstacle.height,
        0.7,
      ),
    }
  })
  for (const collectible of current.collectibles) {
    const old = previous.collectibles.find((candidate) => candidate.id === collectible.id)
    objects.push({
      id: collectible.id,
      kind: 'bubble',
      box: {
        x: old ? lerp(old.x, collectible.x) : collectible.x,
        y: 600 - (old ? lerp(old.y, collectible.y) : collectible.y) - collectible.size,
        width: collectible.size,
        height: collectible.size,
      },
      reward: collectible.reward,
    })
  }
  return {
    time: lerp(previous.tick, current.tick) / 60,
    distance: lerp(previous.distance, current.distance),
    speed: lerp(previous.speed, current.speed),
    boosted: current.tick < current.boostUntil,
    airborne: playerY > 0,
    velocity: lerp(previous.velocity, current.velocity),
    player: runPaddedBox(100, 600 - 5 - playerY - height, width, height, 0.65),
    objects,
  }
}
