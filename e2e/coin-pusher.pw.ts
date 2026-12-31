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

test('3D prediction keeps advancing while an authoritative acknowledgement is delayed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="ready"][data-prediction-ready="true"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const scene = root.locator('[data-predicted-tick]')
  await expect(scene).toBeVisible({ timeout: 15000 })
  await expect(scene).toHaveAttribute('data-prediction-backend', 'worker')
  const before = Number(await scene.getAttribute('data-predicted-tick'))
  await scene.click()
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-drops') || 0), { timeout: 1200 }).toBeGreaterThan(0)
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-tick')), { timeout: 3000 }).toBeGreaterThan(before + 36)
  await expect.poll(async () => Number(await root.getAttribute('data-confirmed-tick')), { timeout: 8000 }).toBeGreaterThan(0)
})

test('repeated drops remain responsive under delayed settlement', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="ready"][data-prediction-ready="true"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const scene = root.locator('[data-predicted-tick]')
  await expect(scene).toBeVisible({ timeout: 15000 })
  await expect(scene).toHaveAttribute('data-prediction-backend', 'worker')
  const glass = (await scene.boundingBox())!
  const before = Number(await scene.getAttribute('data-predicted-drops') || 0)
  for (let i = 0; i < 10; i++) {
    await page.mouse.click(glass.x + glass.width * (0.2 + (i % 6) * 0.12), glass.y + glass.height * 0.45)
    await expect.poll(async () => Number(await scene.getAttribute('data-predicted-drops') || 0), { timeout: 4000 }).toBeGreaterThanOrEqual(before + i + 1)
  }
  const tick = Number(await scene.getAttribute('data-predicted-tick'))
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-tick')), { timeout: 4000 }).toBeGreaterThan(tick + 36)
  await expect.poll(async () => Number(await root.getAttribute('data-confirmed-tick')), { timeout: 8000 }).toBeGreaterThan(tick - 36)
  await expect(root.getByText(/Retry ·/)).toHaveCount(0)
})
