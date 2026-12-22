import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('Friends uses one private read and keeps its last view during a late refresh', async ({ browser }) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1', 'Requires the isolated player fixture')
  const origin = process.env.STANDALONE_CSP_ORIGIN || 'http://127.0.0.1:3112'
  const { users } = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const account = users.find((row: { role: string }) => row.role === 'player')
  const title = account.email.split('@')[0]
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const login = await context.request.post(`${origin}/api/users/login`, {
      data: { email: account.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token, url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const read = `${origin}/api/game/friends`
    let readCount = 0
    let trainerActionCount = 0
    let holdRefresh = false
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    page.on('request', (request) => {
      if (request.url() === read) readCount++
      if (new URL(request.url()).pathname === '/game' && request.method() === 'POST') trainerActionCount++
    })
    await page.route(read, async (route) => {
      if (holdRefresh) await held
      await route.continue().catch(() => {})
    })
    const empty = page.getByText(/No friends yet/)
    try {
      const response = page.waitForResponse(read)
      await page.goto(`${origin}/game?section=friends`)
      await expect(empty).toBeVisible()
      expect((await response).headers()['cache-control']).toBe('private, no-store')
      expect(readCount).toBe(1)
      expect(trainerActionCount).toBe(0)

      const trigger = page.locator('#game-content .min-h-20').getByRole('button', { name: title, exact: true }).filter({ visible: true }).first()
      const drawer = page.getByRole('dialog', { name: title, exact: true })
      await trigger.tap()
      await drawer.getByRole('button', { name: 'Mystery Gift', exact: true }).tap()
      await expect(page).toHaveURL(`${origin}/game?section=gift`)
      holdRefresh = true
      // Expire the read dedupe window so the revisit actually issues a refresh.
      await page.waitForTimeout(5_100)
      await page.goBack()
      await expect.poll(() => readCount).toBe(2)
      await expect(empty).toBeVisible()
      await expect(page.getByText('Loading friends…')).toHaveCount(0)
      expect(trainerActionCount).toBe(0)
    } finally {
      release()
    }
  } finally {
    await context.close()
  }
})
