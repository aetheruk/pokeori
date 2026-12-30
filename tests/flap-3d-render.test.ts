import { expect, test } from 'bun:test'
import { celadonCityFlapEntries } from '@/data/games/flap/entries/celadon-city'
import {
  flapVisualAnchor,
  getStableFlapBounds,
  supportsFlap3D,
} from '@/app/(frontend)/game/research/encounter/flap-scene'
import {
  getFlapCollisionVisualBounds,
  resolveFlapEnemyVariant,
} from '@/utilities/research/flap-collision'

const settings = celadonCityFlapEntries[0].settings

test('Flap 3D uses the collision-coordinate domain, not a second physics system', () => {
  const center = flapVisualAnchor({ x: 270, y: 270, width: 60, height: 60 })
  expect(center.x).toBeCloseTo(0)
  expect(center.y).toBeCloseTo(0)
  expect(center.width).toBeCloseTo(0.192)
  expect(center.height).toBeCloseTo(0.192)
  const leftTop = flapVisualAnchor({ x: 0, y: 0, width: 0, height: 0 })
  const rightBottom = flapVisualAnchor({ x: 600, y: 600, width: 0, height: 0 })
  expect(leftTop.x).toBeCloseTo(-0.96)
  expect(rightBottom.x).toBeCloseTo(0.96)
  expect(leftTop.y).toBeCloseTo(0.96)
  expect(rightBottom.y).toBeCloseTo(-0.96)
  const aspect = 390 / 844
  const mobileTop = flapVisualAnchor({ x: 0, y: 0, width: 0, height: 0 }, aspect)
  const mobileBottom = flapVisualAnchor(
    { x: 600, y: 600, width: 0, height: 0 },
    aspect,
  )
  expect(mobileTop.y).toBeCloseTo(0.96)
  expect(mobileBottom.y).toBeCloseTo(-0.96)
  expect(mobileTop.x).toBeCloseTo(-0.96)
  expect(mobileBottom.x).toBeCloseTo(0.96)
})

test('the supported 3D flock corresponds to frozen sprite variants and mask dimensions', () => {
  expect(supportsFlap3D(settings)).toBe(true)
  expect(supportsFlap3D({ ...settings, enemyVariants: undefined })).toBe(true)
  const playerStable = getStableFlapBounds(settings.sprite, 60, true)
  expect(playerStable.width).toBeGreaterThan(0)
  expect(playerStable.height).toBeGreaterThan(0)
  for (const id of [1, 2, 3, 4]) {
    const variant = resolveFlapEnemyVariant(settings, id)
    const box = getFlapCollisionVisualBounds(variant.sprite, 72, 0)
    const stable = getStableFlapBounds(variant.sprite, 72, false)
    expect(box).toBeDefined()
    expect(box!.width).toBeGreaterThan(0)
    expect(box!.height).toBeGreaterThan(0)
    expect(stable).toEqual(getStableFlapBounds(variant.sprite, 72, false))
    expect(stable.width).toBeGreaterThan(0)
    expect(stable.height).toBeGreaterThan(0)
    expect(flapVisualAnchor(box!).width).toBeCloseTo((box!.width / 600) * 1.92)
  }
})

test('unsupported birds and wall-based Flap encounters retain their 2D renderer', () => {
  expect(supportsFlap3D({ ...settings, sprite: '/unknown.png' })).toBe(false)
  expect(supportsFlap3D({ ...settings, enemySprite: '/unknown.png' })).toBe(
    false,
  )
  expect(
    supportsFlap3D({
      ...settings,
      wallWidth: 60,
      wallFrequency: { min: 40, max: 80 },
    }),
  ).toBe(false)
})
