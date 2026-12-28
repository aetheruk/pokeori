import { expect, test, type Page } from '@playwright/test'
import { roundupStoryInputs, roundupStoryTick, roundupEndlessInputs, roundupEndlessTick } from '../tests/fixtures/slowpoke-roundup-routes'
import type { MazeInput } from '../src/utilities/research/maze-chase'

async function openRoundup(page: Page, endless = false) {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name: endless ? 'Test Slowpoke Roundup Endless' : 'Test Slowpoke Roundup', exact: true }).click()
  const board = page.locator('[data-maze-tick]')
  await expect(board).toBeVisible()
  const gems = board.getByRole('img', { name: 'Slowpoke', exact: true })
  await expect(gems).toHaveCount(endless ? 20 : 30)
  await expect(gems.first()).toHaveCSS('background-image', /SLOWPOKE\.png/)
  await expect(board.locator('[data-maze-enemy="0"] [role="img"]')).toHaveCSS('background-image', /SHELLDER\.png/)
  await expect(board.locator('[data-maze-enemy="1"] [role="img"]')).toHaveCSS('background-image', /SHELLDER\.png/)
  await expect(board.locator('[data-maze-enemy="2"] [role="img"]')).toHaveCSS('background-image', /CLOYSTER\.png/)
  await expect(page.getByLabel('Lives', { exact: true })).toHaveText('1')
  await expect(board.locator('[data-maze-exit]')).toHaveCount(0)
  if (process.env.ROUNDUP_SCREENSHOT_DIR) {
    await page.screenshot({ path: process.env.ROUNDUP_SCREENSHOT_DIR + (endless ? '/endless.png' : '/story.png') })
  }
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  return board
}

async function playRoute(page: Page, inputs: MazeInput[], endTick: number) {
  const board = page.locator('[data-maze-tick]')
  const groups = [{ tick: 1, direction: 'right' }, ...inputs]
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i]
    const targetTick = (groups[i+1]?.tick ?? (endTick+1)) - 1
    const count = targetTick - group.tick + 1
    await page.keyboard.press('Arrow' + group.direction[0].toUpperCase() + group.direction.slice(1))
    await page.clock.runFor(count * 100)
    for (let j = 0; j < 10; j++) {
      if (Number(await board.getAttribute('data-maze-tick')) >= targetTick) break
      await page.clock.runFor(16)
    }
    await expect(board).toHaveAttribute('data-maze-tick', String(targetTick))
  }
}

test('the main Slowpoke Roundup can rescue all 30 Pokémon and settle a verified win', async ({ page }) => {
  test.setTimeout(90_000)
  await openRoundup(page)
  await expect(page.getByLabel('Slowpoke rounded up')).toHaveText('0 / 30')
  await playRoute(page, roundupStoryInputs, roundupStoryTick)
  await expect(page.getByLabel('Maze result')).toHaveText('Verified win')
  await page.clock.runFor(350)
  await expect(page.getByText('30 Slowpoke rounded up!')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play Again' })).toHaveCount(0)
})

test('endless Slowpoke Roundup keeps spawning Pokémon and banks one point per rescue on verified loss', async ({ page }) => {
  test.setTimeout(120_000)
  const board = await openRoundup(page, true)
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('0')
  await playRoute(page, roundupEndlessInputs, roundupEndlessTick)
  await expect(page.getByLabel('Score', { exact: true })).toHaveText('50')
  await expect(board).toHaveAttribute('data-maze-status', 'playing')
  for (let i=0; i<25 && !await page.getByLabel('Maze result').textContent(); i++) await page.clock.runFor(3000)
  await expect(page.getByLabel('Maze result')).toHaveText('Verified loss')
  await page.clock.runFor(300)
  await expect(page.getByText(/New personal best! Score:/)).toBeVisible()
})
