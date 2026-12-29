import { expect, test, type Locator, type Page } from '@playwright/test'

async function readCanvasFrame(canvas: Locator) {
  return canvas.evaluate((element) => {
    const node = element as HTMLCanvasElement
    const context = node.getContext('2d')
    if (!context) return { checksum: 0, paintedSamples: 0 }
    const pixels = context.getImageData(0, 0, node.width, node.height).data
    let checksum = 0
    let paintedSamples = 0
    for (let index = 0; index < pixels.length; index += 388) {
      const alpha = pixels[index + 3]
      if (alpha > 0) paintedSamples += 1
      checksum =
        (checksum * 33 + pixels[index] + pixels[index + 1] + pixels[index + 2] + alpha) >>>
        0
    }
    return { checksum, paintedSamples }
  })
}

async function openCanvasFixture(
  page: Page,
  gameType: 'run' | 'flap',
) {
  // Explicitly exercise the permanent 2D reduced-motion fallback.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/ui-test')
  await page
    .getByRole('button', {
      name: gameType === 'run' ? 'Test Rattata canvas' : 'Test Flap canvas',
    })
    .click()
  const canvas = page.getByTestId(`side-scroller-canvas-${gameType}`)
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveAttribute('width', '600')
  await expect(canvas).toHaveAttribute('height', '600')
  await expect
    .poll(async () => (await readCanvasFrame(canvas)).paintedSamples)
    .toBeGreaterThan(0)
  return canvas
}

test('Rattata Run canvas paints interpolated frames in the mobile stage', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const canvas = await openCanvasFixture(page, 'run')
  await page.waitForTimeout(3400)
  const first = await readCanvasFrame(canvas)
  await page.waitForTimeout(250)
  const second = await readCanvasFrame(canvas)
  const bounds = await canvas.boundingBox()

  expect(second.checksum).not.toBe(first.checksum)
  expect(bounds?.width).toBeLessThanOrEqual(390)
  expect(Math.abs((bounds?.width || 0) - (bounds?.height || 0))).toBeLessThan(1)
})

test('Flap canvas paints interpolated frames in the desktop stage', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const start = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(start)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/ui-test')
  await page.getByRole('button', { name: 'Test Flap canvas' }).dispatchEvent('click')
  const canvas = page.getByTestId('side-scroller-canvas-flap')
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveAttribute('width', '600')
  await expect(canvas).toHaveAttribute('height', '600')
  // Wait for a real paint before advancing the countdown; simply sleeping
  // could miss the short window before the bird falls out of the playfield.
  await expect.poll(async () => {
    await page.clock.runFor(17)
    return (await readCanvasFrame(canvas)).paintedSamples
  }).toBeGreaterThan(0)
  await page.clock.fastForward(3050)
  await page.clock.runFor(120)
  await page.keyboard.press('Space')
  await page.clock.runFor(70)
  const first = await readCanvasFrame(canvas)
  await page.clock.runFor(250)
  const second = await readCanvasFrame(canvas)
  const bounds = await canvas.boundingBox()

  expect(second.checksum).not.toBe(first.checksum)
  expect(bounds?.width).toBeLessThanOrEqual(600)
  expect(Math.abs((bounds?.width || 0) - (bounds?.height || 0))).toBeLessThan(1)
})

for (const gameType of ['run', 'flap'] as const) {
  test(`${gameType} remaster fills the mobile stage and falls back on reduced motion`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'WebGL verification is run in Chromium')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/ui-test')
    const supported = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2')
      if (!gl) return false
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return true
    })
    test.skip(!supported, 'The browser has no WebGL2 context; fallback is covered separately')
    await page.getByRole('button', {
      name: gameType === 'run' ? 'Test Rattata canvas' : 'Test Flap canvas',
    }).click()
    const scene = page.getByTestId('side-scroller-3d-layer')
    await expect(scene).toBeVisible()
    await expect(scene).not.toHaveClass(/opacity-0/, { timeout: 30_000 })
    const canvas = scene.locator('canvas')
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    expect(box?.width).toBeCloseTo(390, 0)
    expect(box?.height).toBeCloseTo(844, 0)
    await expect(page.getByText(/^Score:/)).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const fallback = page.getByTestId(`side-scroller-canvas-${gameType}`)
    await expect(fallback).toBeVisible()
    await expect.poll(async () => (await readCanvasFrame(fallback)).paintedSamples).toBeGreaterThan(0)
  })
}
