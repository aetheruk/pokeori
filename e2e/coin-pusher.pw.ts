import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`Coin Pusher 3D cabinet, aim slider, and DROP control fit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/ui-test')
    await page
      .getByRole('button', { name: 'Test Coin Pusher', exact: true })
      .click()

    const dropButton = page.getByRole('button', { name: /Drop coin for 1/ })
    const aimSlider = page.getByRole('slider', { name: 'Aim coin' })
    await expect(dropButton).toBeEnabled({ timeout: 15000 })
    await expect(aimSlider).toBeVisible()

    const cabinet = await page
      .getByRole('region', { name: 'Coin Pusher cabinet' })
      .boundingBox()
    const controls = await dropButton.boundingBox()
    const sliderBox = await aimSlider.boundingBox()

    expect(cabinet!.width).toBeGreaterThan(300)
    expect(cabinet!.y + cabinet!.height).toBeLessThan(controls!.y)
    expect(controls!.y + controls!.height).toBeLessThan(844)
    expect(sliderBox!.y + sliderBox!.height).toBeLessThan(844)

    await dropButton.click()
    await expect(dropButton).toBeEnabled({ timeout: 15000 })
  })
}

test('3D prediction keeps advancing while an authoritative acknowledgement is delayed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/coin-pusher')
  const root = page.locator('[data-three-status="ready"]')
  await expect(root).toBeVisible({ timeout: 20000 })
  const scene = root.locator('[data-predicted-tick]')
  await expect(scene).toBeVisible({ timeout: 15000 })
  await expect(scene).toHaveAttribute('data-prediction-backend', 'worker')
  const before = Number(await scene.getAttribute('data-predicted-tick'))
  await page.getByRole('button', { name: /Drop coin for 1/ }).click()
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-drops') || 0), { timeout: 1200 }).toBeGreaterThan(0)
  await expect.poll(async () => Number(await scene.getAttribute('data-predicted-tick')), { timeout: 3000 }).toBeGreaterThan(before + 36)
  await expect.poll(async () => Number(await root.getAttribute('data-confirmed-tick')), { timeout: 8000 }).toBeGreaterThan(0)
})
