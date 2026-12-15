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
    const startup = page.getByRole('status').filter({ hasText: 'Opening Pokeori' })
    await expect(startup).toBeVisible()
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
