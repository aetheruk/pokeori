import { test, expect } from '@playwright/test'
const route = [
  ['right', 3],
  ['up', 2],
  ['left', 1],
  ['up', 2],
  ['right', 3],
  ['up', 2],
  ['right', 2],
  ['up', 2],
  ['left', 7],
  ['down', 2],
  ['right', 3],
  ['down', 2],
  ['right', 2],
  ['down', 1],
  ['right', 3],
  ['down', 3],
] as const
test('mobile Gem Chase plays a full verified round with a compact icon-only HUD', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name: 'Test Gem Chase', exact: true }).click()
  const board = page.locator('[data-maze-tick]')
  await expect(board).toBeVisible()
  await expect(board.locator('[data-maze-terrain]')).toHaveAttribute('data-wall-corners', '4')
  await expect(page.getByLabel('Gems collected')).toHaveText('0 / 14')
  await expect(page.getByLabel('Lives', { exact: true })).toHaveText('2')
  await expect(board.locator('[data-maze-exit]')).toHaveAttribute('data-maze-exit', 'locked')
  await expect(page.getByText('Collect the gems. Avoid Pokémon.')).toHaveCount(0)
  const initial = await board.boundingBox()
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  let tick = 0
  for (const [direction, count] of route) {
    await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`)
    tick += count * 4
    // Advance in small frame-sized increments so every turn occurs at a tile center.
    await page.clock.runFor(count * 400)
    for (let i = 0; i < 10; i++) {
      if (Number(await board.getAttribute('data-maze-tick')) >= tick) break
      await page.clock.runFor(16)
    }
    await expect(board).toHaveAttribute('data-maze-tick', String(tick))
    if (tick === 44) {
      if (process.env.MAZE_SCREENSHOT) await page.screenshot({ path: process.env.MAZE_SCREENSHOT })
      await expect(board.getByAltText('repel')).toHaveCount(0)
      await expect(board.locator('[data-maze-enemy="0"]')).toHaveCSS('opacity', '0.78')
    }
    if (tick < 160) expect(Math.abs((await board.boundingBox())!.y - initial!.y)).toBeLessThan(2)
  }
  await expect(page.getByLabel('Maze result')).toHaveText('Verified win')
  await page.clock.runFor(300)
  await expect(page.getByText('Success', { exact: true })).toBeVisible()
})
test('compact phone has no clipped controls; inactivity after steering can lose', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name: 'Test Gem Chase', exact: true }).click()
  const board = page.locator('[data-maze-tick]')
  await expect(board).toBeVisible()
  const bounds = await board.boundingBox(),
    controls = await page.getByLabel('Direction controls').boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320)
  expect(controls!.y + controls!.height).toBeLessThanOrEqual(568)
  await page.getByRole('button', { name: 'right', exact: true }).click()
  for (let i = 0; i < 15; i++) {
    await page.clock.runFor(3000)
    if (await page.getByLabel('Maze result').textContent()) break
  }
  await expect(page.getByLabel('Maze result')).toHaveText('Verified loss')
  await expect(page.getByText('Fail', { exact: true })).toBeVisible()
})

test('endless chase respawns gems and saves a personal best when the last life is lost', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name: 'Test Gem Chase Endless', exact: true }).click()
  const board = page.locator('[data-maze-tick]')
  await expect(board).toBeVisible()
  await expect(board.locator('[data-maze-gem]')).toHaveCount(8)
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('0')
  await expect(page.getByLabel('Best score', { exact: true })).toHaveText('0')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  await page.keyboard.press('ArrowRight')
  await page.clock.runFor(420)
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('1')
  await expect(board.locator('[data-maze-gem]')).toHaveCount(7)
  await page.clock.runFor(600)
  await expect(board.locator('[data-maze-gem]')).toHaveCount(8)
  if (process.env.MAZE_ENDLESS_SCREENSHOT) await page.screenshot({ path: process.env.MAZE_ENDLESS_SCREENSHOT })
  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(3000)
    if (await page.getByLabel('Maze result').textContent()) break
  }
  await expect(page.getByLabel('Maze result')).toHaveText('Verified loss')
  await page.clock.runFor(400)
  await expect(page.getByText('Run complete', { exact: true })).toBeVisible()
  const scoreText = await page.getByText(/New personal best! Score:/).textContent()
  const score = Number(scoreText?.match(/Score: (\d+)/)?.[1])
  expect(score).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Play Again', exact: true }).click()
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('0')
  await expect(page.getByLabel('Best score', { exact: true })).toHaveText(String(score))
})

test('a configurable endless target completes immediately without an exit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, (route) => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name: 'Test Gem Chase Target', exact: true }).click()
  const board = page.locator('[data-maze-tick]')
  await expect(board).toBeVisible()
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('0 / 3')
  await expect(board.locator('[data-maze-exit]')).toHaveCount(0)
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  await page.keyboard.press('ArrowRight')
  await page.clock.runFor(1200)
  for (let i = 0; i < 10 && Number(await board.getAttribute('data-maze-tick')) < 12; i++) await page.clock.runFor(16)
  await page.keyboard.press('ArrowUp')
  await page.clock.runFor(900)
  await expect(page.getByLabel('Maze result')).toHaveText('Verified win')
  await page.clock.runFor(300)
  await expect(page.getByText('Success', { exact: true })).toBeVisible()
  await expect(page.getByText(/Score: 3/)).toBeVisible()
})
