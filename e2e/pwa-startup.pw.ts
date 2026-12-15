import { expect, test } from '@playwright/test'

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})

test('shows inline Ditto before hydration, then opens without waiting for art', async ({ page }) => {
  let resumeScripts = () => {}
  const scripts = new Promise<void>((resolve) => { resumeScripts = resolve })
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
    await scripts
    await route.continue()
  })
  await page.route('**/api/game/sync?**', (route) => route.abort())
  await page.route('**/*', (route) => {
    return route.request().resourceType() === 'image' ? route.abort() : route.fallback()
  })

  try {
    await page.goto('/game/games/ui-test', { waitUntil: 'commit' })
    const startup = page.locator('[data-game-startup]:visible')
    await expect(startup).toBeVisible()
    const chip = startup.getByText('Loading', { exact: true })
    await expect(chip).toHaveCSS('background-color', 'rgb(20, 20, 20)')
    await expect(chip).toHaveCSS('color', 'rgb(255, 255, 255)')
    const chipBox = (await chip.boundingBox())!
    expect(chipBox.y).toBeGreaterThan(760)
    expect(Math.abs(chipBox.x + chipBox.width / 2 - 195)).toBeLessThan(2)
    const ditto = startup.locator('img')
    await expect.poll(() => ditto.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await expect(ditto).toHaveCSS('animation-name', 'none')

    resumeScripts()
    await expect(startup).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Test dropped result' })).toBeEnabled()
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(startup).toHaveCount(0)
  } finally {
    resumeScripts()
  }
})

test('a stalled hydration cannot leave a full-screen blocker over the game', async ({ page }) => {
  let resumeScripts = () => {}
  const scripts = new Promise<void>((resolve) => { resumeScripts = resolve })
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
    await scripts
    await route.continue()
  })
  await page.route('**/api/game/sync?**', (route) => route.abort())

  try {
    await page.goto('/game/games/ui-test', { waitUntil: 'commit' })
    const startup = page.locator('[data-game-startup]:visible')
    await expect(startup).toBeVisible()
    await expect(startup).toHaveCSS('pointer-events', 'none')
    await expect(page.locator('#game-content')).toBeAttached()
    await expect(page.locator('#game-content').locator('xpath=ancestor-or-self::*[@inert]')).toHaveCount(0)
    // The deadline is CSS-only: app scripts still haven't been released.
    await expect(startup).toHaveCount(0, { timeout: 15_000 })
    expect(await page.locator('[data-game-startup]').count()).toBeGreaterThan(0)

    resumeScripts()
    await expect(page.locator('[data-game-startup]')).toHaveCount(0, { timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Test dropped result' })).toBeEnabled()
  } finally {
    resumeScripts()
  }
})
