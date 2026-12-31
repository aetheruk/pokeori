import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('only an admin can run the isolated capacity test, with real database, Redis and battle work', async ({ browser }) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1', 'Only against the disposable CI environment')
  const origin = process.env.STANDALONE_CSP_ORIGIN || 'http://127.0.0.1:3112'
  expect(origin).toBe('http://127.0.0.1:3112')
  const fixture = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const headers = { origin, 'x-pokeori-load-test': '1', 'content-type': 'application/json' }
  const body = { users: 10, seconds: 5, profile: 'mixed', confirmed: true }
  const anonymous = await browser.newContext()
  expect((await anonymous.request.post(origin + '/api/admin/load-test', { headers, data: body })).status()).toBe(401)
  await anonymous.close()
  for (const role of ['player', 'admin']) {
    const account = fixture.users.find((u: { role: string }) => u.role === role)
    expect(account.email).toMatch(/@example\.test$/)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const login = await context.request.post(origin + '/api/users/login', {
      data: { email: account.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    const token = (await login.json()).token
    await context.addCookies([{ name: 'payload-token', value: token, url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    await page.goto(origin + '/admin-tools/load-test')
    if (role === 'player') {
      await expect(page.getByRole('heading', { name: 'Capacity simulator' })).toHaveCount(0)
      expect((await context.request.post(origin + '/api/admin/load-test', { headers, data: body })).status()).toBe(403)
    } else {
      await expect(page.getByRole('heading', { name: 'Capacity simulator' })).toBeVisible()
      expect((await context.request.post(origin + '/api/admin/load-test', { headers: { ...headers, origin: 'https://example.test' }, data: body })).status()).toBe(403)
      expect((await context.request.post(origin + '/api/admin/load-test', { headers, data: { ...body, users: 2001 } })).status()).toBe(400)
      for (const n of [250, 500, 1000, 2000]) {
        await page.getByRole('button', { name: String(n), exact: true }).click()
        await expect(page.getByLabel('Simulated players')).toHaveValue(String(n))
      }
      await page.getByRole('button', { name: '250', exact: true }).click()
      await page.getByLabel('Duration').selectOption('5')
      await page.getByRole('checkbox').check()
      await page.getByRole('button', { name: 'Start load test' }).click()
      await expect(page.getByText('Temporary data cleared.')).toBeVisible({ timeout: 40_000 })
      await expect(page.getByRole('status')).toHaveText('Completed')
      await expect(page.getByText('0 failed', { exact: true })).toBeVisible()
      for (const name of ['MongoDB', 'Redis', 'Battle engine']) {
        const row = page.getByRole('row', { name: new RegExp(name) })
        const count = await row.getByRole('cell').first().innerText()
        expect(Number(count.replaceAll(',', ''))).toBeGreaterThan(0)
      }
      await expect(page.getByRole('heading', { name: 'MongoDB diagnostics' })).toBeVisible()
      for (const name of ['Pool checkout', 'Read commands', 'Write commands', 'Transaction commit']) {
        const row = page.getByRole('row', { name: new RegExp(name) })
        expect(Number((await row.getByRole('cell').first().innerText()).replaceAll(',', ''))).toBeGreaterThan(0)
      }
      await expect(page.getByRole('button', { name: 'Download report' })).toBeEnabled()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    }
    await context.close()
  }
})
