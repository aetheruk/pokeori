import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`Coin Pusher touch cabinet fills the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/ui-test/coin-pusher')
    const root = page.locator('[data-prediction-ready="true"]')
    await expect(root).toBeVisible({ timeout: 20000 })
    const cabinet = root.getByRole('region', { name: 'Coin Pusher cabinet' })
    await expect(cabinet).toBeVisible()
    await expect(root.getByRole('slider', { name: 'Aim coin' })).toHaveCount(0)
    await expect(root.getByRole('button', { name: /Drop coin for/ })).toHaveCount(0)
    const box = (await cabinet.boundingBox())!
    expect(box.width).toBeGreaterThan(300)
    expect(box.y + box.height).toBeGreaterThan(810)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
    const surface = root.locator('[data-predicted-tick]')
    await expect(surface).toBeVisible({ timeout: 15000 })
    const before = Number(await surface.getAttribute('data-predicted-drops') || 0)
    const glass = (await surface.boundingBox())!
    await page.mouse.move(glass.x + glass.width * 0.35, glass.y + glass.height * 0.45)
    await page.mouse.down()
    await page.mouse.move(glass.x + glass.width * 0.65, glass.y + glass.height * 0.45, { steps: 5 })
    await page.mouse.up()
    expect(Number(await surface.getAttribute('data-predicted-drops') || 0)).toBe(before)
    await surface.click({ position: { x: glass.width * 0.65, y: glass.height * 0.45 } })
    await expect.poll(async () => Number(await surface.getAttribute('data-predicted-drops') || 0), { timeout: 5000 }).toBeGreaterThan(before)
  })
}

test('3D cabinet advances independently of server settlement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="ready"][data-prediction-ready="true"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const scene = root.locator('[data-predicted-tick]')
  await expect(scene).toBeVisible({ timeout: 15000 })
  await expect(scene).toHaveAttribute('data-prediction-backend', 'local')
  await expect(root).toHaveAttribute('data-settlement-mode', 'cashout')
  const before = Number(await scene.getAttribute('data-predicted-tick'))
  await scene.click()
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-drops') || 0), { timeout: 5000 }).toBeGreaterThan(0)
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-tick')), { timeout: 6000 }).toBeGreaterThan(before + 36)
  await expect(root).toHaveAttribute('data-confirmed-tick', '0')
})

test('repeated drops remain local until a single cashout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="ready"][data-prediction-ready="true"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const scene = root.locator('[data-predicted-tick]')
  await expect(scene).toBeVisible({ timeout: 15000 })
  await expect(scene).toHaveAttribute('data-prediction-backend', 'local')
  await expect(root).toHaveAttribute('data-settlement-mode', 'cashout')
  const glass = (await scene.boundingBox())!
  const before = Number(await scene.getAttribute('data-predicted-drops') || 0)
  for (let i = 0; i < 10; i++) {
    await page.mouse.click(glass.x + glass.width * (0.2 + (i % 6) * 0.12), glass.y + glass.height * 0.45)
    await expect.poll(async () => Number(await scene.getAttribute('data-predicted-drops') || 0), { timeout: 6000 }).toBeGreaterThanOrEqual(before + i + 1)
  }
  const tick = Number(await scene.getAttribute('data-predicted-tick'))
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-tick')), { timeout: 6000 }).toBeGreaterThan(tick + 36)
  await expect(root).toHaveAttribute('data-confirmed-tick', '0')
  await root.getByRole('button', { name: 'Leave Coin Pusher' }).click()
  await expect(page.getByText('Your collected tokens and prize capsules are safely claimed.')).toBeVisible({ timeout: 15000 })
  await expect(root.getByText(/Retry ·/)).toHaveCount(0)
})


test('local session survives a reload and cashes out its saved transcript', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="fallback"][data-prediction-ready="true"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const canvas = root.getByLabel('Coin pusher machine. Tap to drop a coin.')
  for (let i = 0; i < 4; i++) await canvas.click()
  await expect.poll(async () => page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith('coin-pusher-local:') && !k.endsWith(':pending'))
    return key ? JSON.parse(localStorage.getItem(key) || '{}').drops?.length || 0 : 0
  })).toBe(4)
  await expect(root).toHaveAttribute('data-confirmed-tick', '0')
  await page.reload()
  await expect(root).toBeVisible({ timeout: 20000 })
  await expect(root).toContainText('246')
  await root.getByRole('button', { name: 'Leave Coin Pusher' }).click()
  await expect(page.getByText('Your collected tokens and prize capsules are safely claimed.')).toBeVisible({ timeout: 15000 })
})
