import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

test('mobile Box and Explore long session', async ({ browser }, info) => {
  const short = process.env.POKEORI_MOBILE_SOAK === 'short' && process.env.STANDALONE_CSP_SMOKE === '1'
  test.skip(!short && process.env.POKEORI_MOBILE_SOAK !== '1', 'Requires the populated standalone fixture')
  const duration = 30 * 60_000
  if (!short) test.setTimeout(duration + 120_000)
  const origin = 'http://127.0.0.1:3112'
  const fixture = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const player = fixture.users.find((user: { role: string }) => user.role === 'player')
  expect(player.email).toMatch(/@example\.test$/)
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  })
  try {
    const login = await context.request.post(origin + '/api/users/login', {
      data: { email: player.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token,
      url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 2 })
    const errors: string[] = []
    page.on('pageerror', err => errors.push(err.name))
    const nav = page.getByRole('navigation', { name: 'Game sections' }).filter({ visible: true })
    const ready = page.locator('[data-explore-ready="true"]')
    const cards = page.getByRole('button', { name: /^Audit sample / })
    await page.goto(origin + '/game/explore')
    await expect(ready).toBeVisible()
    await page.evaluate(() => {
      let count = 0
      let worst = 0
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          count++
          worst = Math.max(worst, entry.duration)
        }
      }).observe({ type: 'longtask' })
      Object.assign(window, { readTasks: () => ({ count, worst }) })
    })
    const start = Date.now()
    const samples = []
    let rounds = 0
    while (short ? rounds < 3 : Date.now() - start < duration) {
      const before = Date.now()
      await nav.locator('a[href="/game/pokemon"]').tap()
      await expect(cards.first()).toBeVisible()
      await cards.first().tap()
      const dialog = page.getByRole('dialog', { name: /Audit sample/ })
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      for (let i = 0; i < 5; i++) {
        await cards.last().scrollIntoViewIfNeeded()
        await page.waitForTimeout(300)
      }
      await nav.locator('a[href="/game/explore"]').tap()
      await expect(ready).toBeVisible()
      await page.waitForTimeout(750)
      if (rounds++ % 5 === 0 || short) {
        await cdp.send('HeapProfiler.collectGarbage')
        const usage = await cdp.send('Runtime.getHeapUsage')
        const counters = await cdp.send('Memory.getDOMCounters')
        const tasks = await page.evaluate(() => (window as any).readTasks())
        const sample = { rounds, elapsed: Date.now() - start, heap: usage.usedSize, ...counters, tasks }
        samples.push(sample)
        console.log(JSON.stringify(sample))
      }
      if (!short) await page.waitForTimeout(Math.max(0, Math.min(15_000 - (Date.now() - before), duration - (Date.now() - start))))
    }
    await info.attach('mobile-soak', { body: JSON.stringify({ rounds, samples, errors }), contentType: 'application/json' })
    expect(errors).toEqual([])
  } finally {
    await context.close()
  }
})
