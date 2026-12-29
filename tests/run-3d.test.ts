import { describe, expect, test } from 'bun:test'
import type { ArcadeRenderFrame } from '@/hooks/use-arcade-session'
import { pewterCitybasicEntries } from '@/data/games/run/entries/pewter-city'
import {
  buildRunVisualFrame,
  runPaddedBox,
  supportsRun3D,
} from '@/app/(frontend)/game/research/encounter/run-visual-frame'

const settings = pewterCitybasicEntries[0].settings
const frame = {
  alpha: 0.5,
  previous: {
    tick: 60,
    distance: 450,
    speed: 300,
    playerY: 0,
    velocity: 12,
    obstacles: [{ id: 1, x: 230, y: 5, width: 48, height: 48 }],
    collectibles: [
      {
        id: 2,
        x: 170,
        y: 100,
        size: 42,
        reward: { type: 'item', targetId: 'soft-fluff-t1', quantity: 1 },
      },
    ],
  },
  current: {
    status: 'playing',
    tick: 61,
    distance: 455,
    speed: 300,
    playerY: 12,
    velocity: 11.5,
    boostUntil: 80,
    obstacles: [{ id: 1, x: 220, y: 5, width: 48, height: 48 }],
    collectibles: [
      {
        id: 2,
        x: 160,
        y: 100,
        size: 42,
        reward: { type: 'item', targetId: 'soft-fluff-t1', quantity: 1 },
      },
    ],
  },
} as unknown as ArcadeRenderFrame

describe('Run 3D presentation', () => {
  test('normal and hard settings select same models; unknown art retains original fallback', () => {
    expect(supportsRun3D(settings)).toBe(true)
    expect(supportsRun3D({ ...settings, speed: 455, obstaclePattern: 'hard' })).toBe(true)
    expect(
      supportsRun3D({
        ...settings,
        groundObstacle: { ...settings.groundObstacle, sprite: '/other.png' },
      }),
    ).toBe(false)
  })

  test('interpolates the authoritative positions without a second simulation', () => {
    const visual = buildRunVisualFrame(frame, settings)
    expect(visual.distance).toBe(452.5)
    expect(visual.time).toBeCloseTo(60.5 / 60)
    expect(visual.player).toEqual(runPaddedBox(100, 600 - 5 - 6 - 49, 60, 49, 0.65))
    expect(visual.objects[0]).toMatchObject({
      id: 1,
      kind: 'rock',
      box: runPaddedBox(225, 547, 48, 48, 0.7),
    })
    expect(visual.boosted).toBe(true)
    expect(visual.airborne).toBe(true)
    expect(visual.velocity).toBe(11.75)
    expect(visual.objects[1]).toMatchObject({
      id: 2,
      kind: 'bubble',
      box: { x: 165, y: 458, width: 42, height: 42 },
      reward: { type: 'item', targetId: 'soft-fluff-t1' },
    })
  })

  test('settled frames show final position and only authoritative remaining collectibles', () => {
    const settled = {
      ...frame,
      current: { ...frame.current, status: 'lost' as const, collectibles: [] },
    }
    const visual = buildRunVisualFrame(settled, settings)
    expect(visual.distance).toBe(455)
    expect(visual.objects).toHaveLength(1)
    expect(visual.player).toEqual(runPaddedBox(100, 600 - 5 - 12 - 49, 60, 49, 0.65))
  })
})
