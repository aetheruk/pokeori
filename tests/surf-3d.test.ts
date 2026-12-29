import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { projectSurfAnchor } from '@/app/(frontend)/game/research/encounter/surf-scene'
import { buildSurfVisualFrame } from '@/app/(frontend)/game/research/encounter/surf-visual-frame'
import { createSurfBoat } from '@/app/(frontend)/game/research/encounter/surf-boat-model'
import { testSurfEntries } from '@/data/games/surf/entries/test'
import { getSurfCoursePosition } from '@/utilities/research/surf'
import type { ArcadeSimulation } from '@/utilities/research/arcade-authority'
import { validateGameItem } from '@/data/games/schemas'

describe('Surf 3D presentation', () => {
  test('preserves authored course positions at mobile and desktop aspect ratios', () => {
    for (const aspect of [390 / 844, 430 / 932, 520 / 900]) {
      const camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 600)
      camera.position.set(0, 5.4, 11.6)
      camera.lookAt(0, -0.6, -12)
      camera.updateMatrixWorld()
      for (const x of [0.17, 0.5, 0.83])
        for (const progress of [0.05, 0.3, 0.6, 0.9]) {
          const p = getSurfCoursePosition(x, progress)
          const world = projectSurfAnchor(camera, p.x, p.y, 0.7)
          expect(world).not.toBeNull()
          const ndc = world!.project(camera)
          expect((ndc.x + 1) / 2).toBeCloseTo(p.x, 5)
          expect((1 - ndc.y) / 2).toBeCloseTo(p.y, 5)
        }
    }
  })

  test('projects existing obstacle and actual item sprite without changing scores', () => {
    const settings = testSurfEntries[0].settings
    const obstacle = {
      id: 1,
      x: 0.3,
      progress: 0.75,
      config: settings.obstacles![0],
    }
    const reward = {
      type: 'item',
      targetId: 'fresh-water',
      quantity: 1,
    } as const
    const sim = {
      tick: 60,
      playerX: 0.4,
      targetX: 0.7,
      distance: 250,
      score: 10,
      status: 'playing',
      surfObstacles: [obstacle],
      collectibles: [
        { id: 2, x: 0.7, progress: 0.5, reward, rewardKey: '0:1' },
      ],
      collectedRewards: { '0:1': 1 },
    } as unknown as ArcadeSimulation
    const before = structuredClone(sim)
    const frame = buildSurfVisualFrame(sim, settings)
    const p = getSurfCoursePosition(obstacle.x, obstacle.progress)
    expect(frame.objects[0]).toMatchObject({
      kind: 'rock',
      x: p.x,
      y: p.y,
      width: obstacle.config.width * p.scale,
    })
    expect(frame.objects[1]).toMatchObject({
      kind: 'bubble',
      sprite: '/sprites/items/fresh-water.avif',
      rewardKey: '0:1',
    })
    expect(frame.collectedRewards).toEqual({ '0:1': 1 })
    expect(sim).toEqual(before)
  })

  test('all three courses validate with explicitly selected vehicles; boat has geometry', () => {
    expect(testSurfEntries.map((x) => x.settings.vehicle)).toEqual([
      'lapras',
      'boat',
      'lapras',
    ])
    for (const entry of testSurfEntries)
      expect(validateGameItem({ ...entry, gameType: 'surf' }).success).toBe(
        true,
      )
    const boat = createSurfBoat()
    const size = new THREE.Box3()
      .setFromObject(boat)
      .getSize(new THREE.Vector3())
    expect(size.z).toBeGreaterThan(size.x)
    expect(size.y).toBeGreaterThan(0.5)
    expect(boat.children.length).toBeGreaterThan(20)
  })
})
