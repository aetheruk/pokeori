import { expect, test } from '@playwright/test'

test.use({ deviceScaleFactor: 3, isMobile: true, hasTouch: true })

test('maze walls share an opaque native-resolution surface at fractional mobile sizes', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', { name: 'Test Gem Chase Endless', exact: true }).click()
  const board = page.getByRole('region', { name: 'Maze board' })
  const terrain = board.locator('canvas[data-maze-terrain]')
  await expect(terrain).toHaveAttribute('data-maze-terrain', 'ready')
  await expect(terrain).toHaveAttribute('data-wall-corners', '4')

  // Compare every perimeter pixel against the unscaled wall assets, using
  // independent integer coordinate rotations (including the tile joins).
  const pixels = await terrain.evaluate(async (element: HTMLCanvasElement) => {
    const size = 64
    const cols = 11
    const rows = 11
    const ctx = element.getContext('2d')!
    const actual = ctx.getImageData(0, 0, element.width, element.height).data
    const source = document.createElement('canvas')
    source.width = source.height = size
    const srcCtx = source.getContext('2d')!
    const art = new Map<string, Uint8ClampedArray>()
    for (const kind of ['back', 'side', 'corner']) {
      const image = new Image()
      image.src = `/games/grid-tiles/basic-cave/walls/${kind}.png`
      await image.decode()
      srcCtx.clearRect(0, 0, size, size)
      srcCtx.drawImage(image, 0, 0)
      art.set(kind, srcCtx.getImageData(0, 0, size, size).data)
    }
    let mismatches = 0
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const top = y === 0, bottom = y === rows - 1
        const left = x === 0, right = x === cols - 1
        if (!top && !bottom && !left && !right) continue
        const corner = (top || bottom) && (left || right)
        const kind = corner ? 'corner' : top || bottom ? 'back' : 'side'
        const rotation = corner
          ? top ? left ? 0 : 90 : left ? 270 : 180
          : bottom || right ? 180 : 0
        const original = art.get(kind)!
        for (let dy = 0; dy < size; dy++) {
          for (let dx = 0; dx < size; dx++) {
            const sx = rotation === 90 ? dy : rotation === 180 ? size - 1 - dx : rotation === 270 ? size - 1 - dy : dx
            const sy = rotation === 90 ? size - 1 - dx : rotation === 180 ? size - 1 - dy : rotation === 270 ? dx : dy
            const a = ((y * size + dy) * element.width + x * size + dx) * 4
            const b = (sy * size + sx) * 4
            if (actual[a] !== original[b] || actual[a + 1] !== original[b + 1] || actual[a + 2] !== original[b + 2] || actual[a + 3] !== 255) mismatches++
          }
        }
      }
    }
    return { width: element.width, height: element.height, mismatches }
  })
  expect(pixels).toEqual({ width: 704, height: 704, mismatches: 0 })
  await expect(board.locator('[data-grid-wall-kind]')).toHaveCount(0)
  const before = await terrain.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  for (const width of [320, 375, 390, 393, 430]) {
    await page.setViewportSize({ width, height: 852 })
    await expect(terrain).toBeVisible()
    const area = await board.boundingBox()
    const layer = await terrain.boundingBox()
    expect(Math.abs(layer!.width - (area!.width - 8))).toBeLessThan(0.1)
    expect(Math.abs(layer!.height - (area!.height - 8))).toBeLessThan(0.1)
    expect(await terrain.evaluate((c: HTMLCanvasElement) => c.toDataURL())).toBe(before)
  }
  if (process.env.MAZE_TERRAIN_SCREENSHOT) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: process.env.MAZE_TERRAIN_SCREENSHOT, animations: 'disabled' })
  }
})
