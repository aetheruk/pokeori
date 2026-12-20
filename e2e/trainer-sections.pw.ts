import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('Trainer sections preserve links and history without requesting a new route', async ({ browser }) => {
  test.skip(process.env.STANDALONE_CSP_SMOKE !== '1', 'Requires the isolated standalone player fixture')
  const origin = process.env.STANDALONE_CSP_ORIGIN || 'http://127.0.0.1:3112'
  const { users } = JSON.parse(await readFile('/tmp/pokeori-csp-fixture.json', 'utf8'))
  const account = users.find((user: { role: string }) => user.role === 'player')
  const trainerName = account.email.split('@')[0]
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  try {
    const login = await context.request.post(`${origin}/api/users/login`, {
      data: { email: account.email, password: 'isolated-csp-browser-password-123' },
    })
    expect(login.ok()).toBe(true)
    await context.addCookies([{ name: 'payload-token', value: (await login.json()).token, url: origin, httpOnly: true, sameSite: 'Lax' }])
    const page = await context.newPage()
    const gift = page.getByRole('heading', { name: 'Mystery Gift Terminal' })
    const sections = page.getByRole('dialog', { name: trainerName, exact: true })
    const openSections = () => page.locator('#game-content .min-h-20').getByRole('button', { name: trainerName, exact: true }).filter({ visible: true }).first().tap()

    await page.goto(`${origin}/game?section=gift`)
    await expect(gift).toBeVisible()
    const routeRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.origin === origin && url.pathname === '/game' && (request.isNavigationRequest() || request.headers().rsc === '1'))
        routeRequests.push(request.url())
    })

    await openSections()
    await expect(sections.getByRole('button', { name: 'Mystery Gift', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await sections.getByRole('button', { name: trainerName, exact: true }).tap()
    await expect(page).toHaveURL(`${origin}/game`)
    await expect(gift).toBeHidden()
    await page.goBack()
    await expect(page).toHaveURL(`${origin}/game?section=gift`)
    await expect(gift).toBeVisible()
    await page.goForward()
    await expect(page).toHaveURL(`${origin}/game`)
    await expect(gift).toBeHidden()
    expect(routeRequests).toEqual([])

    await page.goto(`${origin}/game?section=events`)
    await openSections()
    await expect(sections.getByRole('button', { name: 'Events', exact: true })).toHaveCount(0)
    await expect(sections.getByRole('button', { name: trainerName, exact: true })).toHaveAttribute('aria-pressed', 'true')
  } finally {
    await context.close()
  }
})
