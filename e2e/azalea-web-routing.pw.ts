import { expect, test } from '@playwright/test'
import { azaleaWebRouting } from '../src/data/games/rock-push/entries/azalea-gym'
import { solveWebRouting } from '../src/utilities/research/web-routing'

test('mobile Azalea Gym puzzle uses Spinarak, globally changes silk, and reaches Bugsy', async ({ page }) => {
  test.setTimeout(100_000)
  await page.setViewportSize({ width: 390, height: 844 })
  // The fixture's default legacy Rock Push game would otherwise attempt a
  // database-backed start before the Azalea option is chosen.
  await page.route('**/ui-test**', async route => {
    if (route.request().method() === 'POST') await route.fulfill({
      contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true}\n',
    })
    else await route.continue()
  })
  await page.goto('/ui-test')
  await page.getByRole('button', { name: 'Test grid appearance', exact: true }).click()
  await page.getByRole('combobox', { name: 'Grid variant' }).selectOption('azalea-web')
  await expect(page.getByLabel('Room 1 of 8')).toBeVisible()
  const board = page.getByLabel('Azalea Gym silk puzzle board')
  await expect(board).toBeVisible()
  await expect(board.locator('[data-grid-player-sprite]')).toHaveAttribute('data-grid-player-sprite', /SPINARAK/i)
  await expect(board.getByRole('img', { name: 'blue silk reel' })).toBeVisible()
  const exits = board.locator('[data-web-passage]')
  await expect(exits).toHaveCount(3)
  for (const exit of await exits.all()) {
    await expect(exit).toBeVisible()
    await expect(exit).toHaveText('')
    await expect(exit).toHaveAttribute('aria-label', /^Passage to room [0-9]+$/)
  }
  const keyFor: Record<string,string> = { up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight' }
  const solution = solveWebRouting(azaleaWebRouting)!
  const game = page.locator('[data-web-routing-game]')
  await page.evaluate(async () => {
    const sprite = document.querySelector('[data-grid-player-sprite]')?.getAttribute('data-grid-player-sprite')
    await Promise.all(['/games/grid-tiles/forest/floor/common.png','/games/grid-tiles/wooden-interior/floor/common.png',sprite].filter(Boolean).map(async src => {
      const image = new Image()
      image.src = src!
      await image.decode()
    }))
  })
  await game.screenshot({ path: '/tmp/azalea-gym-room-1.png' })
  for (let i = 0; i < solution.length; i++) {
    const action = solution[i]!
    await page.waitForTimeout(180)
    if (action.startsWith('interact:')) {
      await page.keyboard.press(keyFor[action.slice(9)]!)
      await page.getByRole('button', { name: /Turn .* silk reel|Speak to Bugsy/ }).click({ timeout: 3000 })
      if (i === solution.findIndex(value => value.startsWith('interact:'))) {
        await expect(page.getByLabel('blue: on')).toBeVisible()
        await game.screenshot({ path: '/tmp/azalea-gym-room-1-blue.png' })
      }
    } else await page.keyboard.press(keyFor[action]!)
    await expect(game).toHaveAttribute('data-web-moves', String(i + 1), { timeout: 3000 })
    if (i === solution.length - 2) {
      await expect(board.getByRole('img', { name: 'Bugsy' })).toBeVisible()
      await game.screenshot({path:'/tmp/azalea-gym-bugsy.png'})
    }
  }
  await expect(page.getByText('Gym Trial Complete!', { exact: true })).toBeVisible()
})
