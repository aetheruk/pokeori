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
