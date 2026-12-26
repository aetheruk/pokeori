import { expect, test } from '@playwright/test'
import { GRID_TILE_PALETTE_IDS } from '../src/data/games/grid-tiles'

test('all grid palettes attach connected side walls without adding logical board cells', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.route('**/ui-test**', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true}\n' })
    } else await route.continue()
  })
  await page.goto('/ui-test')
  await page.getByRole('button', { name: 'Test grid appearance', exact: true }).click()
  const fixture = page.getByRole('region', { name: 'Grid appearance fixture' })
  const frame = fixture.locator('[data-grid-wall-frame]')
  await expect(frame).toBeVisible()
  const logicalGrid = frame.getByRole('grid')
  const initialCells = await logicalGrid.evaluate((board) => ({
    columns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
    rows: getComputedStyle(board).gridTemplateRows.split(' ').length,
  }))
  for (const palette of GRID_TILE_PALETTE_IDS) {
    await fixture.getByLabel('Grid palette').selectOption(palette)
    await expect(frame).toBeVisible()
    await expect(frame.locator('[data-grid-wall-kind="corner"]')).toHaveCount(2)
    await expect(frame.locator('[data-grid-wall-kind="side"]')).toHaveCount((initialCells.rows - 1) * 2)
    await expect(frame.locator('[data-grid-wall-rail="left"] > div').first().locator('div')).toHaveCSS('background-image', new RegExp(`/games/grid-tiles/${palette}/walls/corner.png`))
    expect(await logicalGrid.evaluate((board) => ({
      columns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
      rows: getComputedStyle(board).gridTemplateRows.split(' ').length,
    }))).toEqual(initialCells)
    const bounds = await frame.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390)
    await frame.evaluate(async (el) => {
      const sources = [...el.querySelectorAll<HTMLElement>('*')].flatMap((node) =>
        [...getComputedStyle(node).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]),
      )
      await Promise.all([...new Set(sources)].map(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
      }))
    })
    if (process.env.GRID_WALL_SCREENSHOTS) {
      await frame.screenshot({ path: `${process.env.GRID_WALL_SCREENSHOTS}/${palette}.png`, animations: 'disabled' })
    }
  }
})

test('rotated side doorways leave rooms only when walking outward', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.route('**/ui-test**', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true,"summary":{}}\n' })
    } else await route.continue()
  })
  await page.goto('/ui-test')
  await page.getByRole('button', { name: 'Test grid appearance', exact: true }).click()
  const fixture = page.getByRole('region', { name: 'Grid appearance fixture' })
  await fixture.getByLabel('Grid variant').selectOption('side-exits')
  const frame = fixture.locator('[data-grid-wall-frame]')
  const left = page.getByRole('button', { name: 'Move left', exact: true })
  const right = page.getByRole('button', { name: 'Move right', exact: true })
  await expect(frame.locator('[data-grid-side-passage="left:3"]')).toBeVisible()
  await expect(frame.locator('[data-grid-wall-rail="right"]')).toHaveCount(0)
  await expect(frame.locator('[data-grid-wall-kind="corner"]')).toHaveCount(1)
  await expect(frame.locator('[data-grid-side-passage="left:3"]')).toHaveCSS('background-image', /wooden-interior\/walls\/markers\/teleporter/)
  await left.click()
  await page.waitForTimeout(420)
  await expect(frame.locator('[data-grid-side-passage="left:3"]')).toBeVisible()
  if (process.env.GRID_WALL_SCREENSHOTS) await frame.screenshot({ path: `${process.env.GRID_WALL_SCREENSHOTS}/side-left.png`, animations: 'disabled' })
  await left.click()
  await expect(frame.locator('[data-grid-side-passage="right:3"]')).toBeVisible()
  await expect(frame.locator('[data-grid-wall-rail="left"]')).toHaveCount(0)
  await expect(frame.locator('[data-grid-wall-kind="corner"]')).toHaveCount(1)
  await expect(frame.locator('[data-grid-side-passage="right:3"]')).toHaveCSS('background-image', /basic-cave\/walls\/markers\/goal/)
  await page.waitForTimeout(420)
  await right.click()
  await page.waitForTimeout(420)
  await expect(frame.locator('[data-grid-side-passage="right:3"]')).toBeVisible()
  if (process.env.GRID_WALL_SCREENSHOTS) await frame.screenshot({ path: `${process.env.GRID_WALL_SCREENSHOTS}/side-right.png`, animations: 'disabled' })
  await right.click()
  await expect(page.getByText('Success', { exact: true })).toBeVisible()
})
