import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { validHistogram } from '../src/utilities/performance-samples'

test('opted-in performance reports include only histogram counts', async ({ browser }) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1' || process.env.GAME_PERFORMANCE_SAMPLE_RATE !== '1',
    'Requires isolated standalone with sampling enabled for all synthetic players')
  const origin = 'http://127.0.0.1:3112'
  const fixture = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const player = fixture.users.find((user: { role: string }) => user.role === 'player')
  expect(player.email).toMatch(/@example\.test$/)
  const context = await browser.newContext()
  try {
    const login = await context.request.post(origin + '/api/users/login', {
      data: { email: player.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token,
      url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const nextReport = async (timeout: number) => {
      const response = await page.waitForResponse(origin + '/api/game/performance', { timeout })
      expect(response.status()).toBe(204)
      // Chromium can represent a suppressed referrer as an empty header.
      expect((await response.request().headerValue('referer')) ?? '').toBe('')
      const batch = response.request().postDataJSON()
      expect(validHistogram(batch)).toBe(true)
      return batch
    }
    await page.goto(origin + '/game/explore')
    await expect(page.locator('[data-explore-ready="true"]')).toBeVisible()
    // Wait for the real one-minute flush. The event stream can keep the
    // network active after this batch has already been delivered.
    expect((await nextReport(80_000)).openExplore).toContain(1)
    await page.locator('nav[aria-label="Game sections"] a[href="/game/pokemon"]:visible').click()
    await expect(page.locator('[data-box-ready="true"]')).toBeVisible()
    // Allow two animation frames for the ready marker before simulating hide.
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    }))
    const report = nextReport(10_000)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const batch = await report
    expect(batch.tabBox).toContain(1)
    const invalid = await page.evaluate(async batch => {
      const result = await fetch('/api/game/performance', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...batch, player: 'forbidden' }),
      })
      return result.status
    }, batch)
    expect(invalid).toBe(400)
  } finally {
    await context.close()
  }
})
