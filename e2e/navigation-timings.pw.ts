import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

/** Diagnostic, not an iPhone benchmark or a CI latency threshold. */
test('measure Explore open, tab switch and revisit on a populated mobile viewport', async ({ browser }, testInfo) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1', 'Requires the isolated standalone player fixture')
  const origin = 'http://127.0.0.1:3112'
  const { users } = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const account = users.find((user: { role: string }) => user.role === 'player')
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const login = await context.request.post(`${origin}/api/users/login`, {
      data: { email: account.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token, url: origin, httpOnly: true, sameSite: 'Lax' }])

    const page = await context.newPage()
    const nav = page.getByRole('navigation', { name: 'Game sections' }).filter({ visible: true })
    const explore = page.locator('[data-explore-ready="true"]')
    const pokemonTab = nav.locator('a[href="/game/pokemon"]')
    const exploreTab = nav.locator('a[href="/game/explore"]')
    const samples: { label: string; ms: number; requests: string[] }[] = []
    let requests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.origin !== origin) return
      if (url.pathname === '/api/game/sync') requests.push(`sync:${url.searchParams.get('scope')}`)
      if (url.pathname === '/api/game/events') requests.push('events')
      if (request.headers().rsc === '1') requests.push(`rsc:${url.pathname}`)
    })
    const measure = async (label: string, action: () => Promise<void>) => {
      requests = []
      const start = performance.now()
      await action()
      samples.push({ label, ms: Math.round(performance.now() - start), requests: [...requests] })
    }
    await measure('cold-open-explore', async () => {
      await page.goto(`${origin}/game/explore`, { waitUntil: 'commit' })
      await expect(explore).toBeVisible()
    })
    for (let i = 0; i < 3; i++) {
      await measure(i === 0 ? 'first-tab-to-box' : 'revisit-box', async () => {
        await pokemonTab.tap()
        await expect(pokemonTab).toHaveAttribute('aria-current', 'page')
        await expect(page.getByRole('button', { name: /^Audit sample / }).first()).toBeVisible()
      })
      await measure('revisit-explore', async () => {
        await exploreTab.tap()
        await expect(exploreTab).toHaveAttribute('aria-current', 'page')
        await expect(explore).toBeVisible()
      })
    }
    await testInfo.attach('mobile-navigation-timings', {
      body: JSON.stringify({ viewport: '390x844 touch Chromium', samples }, null, 2),
      contentType: 'application/json',
    })
  } finally {
    await context.close()
  }
})
