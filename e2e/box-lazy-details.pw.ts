import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('Box opens the deferred inspector from the keyboard and restores focus', async ({ browser }) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1', 'Requires the isolated populated Box fixture')
  const origin = process.env.STANDALONE_CSP_ORIGIN || 'http://127.0.0.1:3112'
  const { users } = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const account = users.find((row: { role: string }) => row.role === 'player')
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const login = await context.request.post(`${origin}/api/users/login`, {
      data: { email: account.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token, url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    await page.goto(`${origin}/game/pokemon`)
    const first = page.getByRole('button', { name: /^Audit sample / }).first()
    const inspector = page.getByRole('dialog', { name: /Audit sample/ })
    await expect(first).toBeVisible()
    await expect(inspector).toHaveCount(0)
    await first.focus()
    await page.keyboard.press('Enter')
    await expect(inspector).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(inspector).toBeHidden()
    await expect(first).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(inspector).toBeVisible()
  } finally {
    await context.close()
  }
})
