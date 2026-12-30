import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`UFO joystick, drop, and persistent cabinet fit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/ui-test')
    await page
      .getByRole('button', { name: 'Test UFO Catcher', exact: true })
      .click()

    const dropButton = page.getByRole('button', { name: /Drop claw for 30/ })
    const joystick = page.getByRole('application', {
      name: 'Move claw joystick',
    })
    await expect(dropButton).toBeEnabled({ timeout: 15000 })
    await expect(joystick).toBeVisible()

    const cabinet = await page
      .getByRole('region', { name: 'UFO Catcher cabinet' })
      .boundingBox()
    const controls = await dropButton.boundingBox()
    const joyBox = await joystick.boundingBox()
    expect(cabinet!.width).toBeGreaterThan(300)
    expect(cabinet!.y + cabinet!.height).toBeLessThan(controls!.y)
    expect(controls!.y + controls!.height).toBeLessThan(844)
    expect(joyBox!.y + joyBox!.height).toBeLessThan(844)

    await page.screenshot({ path: `/tmp/pokeori-ufo-${width}.png` })

    // Steer with virtual joystick drag
    await page.mouse.move(
      joyBox!.x + joyBox!.width / 2,
      joyBox!.y + joyBox!.height / 2,
    )
    await page.mouse.down()
    await page.mouse.move(
      joyBox!.x + joyBox!.width / 2 + 24,
      joyBox!.y + joyBox!.height / 2 - 14,
    )
    await page.waitForTimeout(350)
    await page.mouse.up()

    // Drop the claw and verify outcome + ready for next drop on persistent cabinet
    await dropButton.click()
    await expect(dropButton).toBeEnabled({ timeout: 15000 })
    await expect(
      page.getByText(/caught!|Slipped free!|The claw came up empty/),
    ).toBeVisible({ timeout: 5000 })
    await page.screenshot({ path: `/tmp/pokeori-ufo-result-${width}.png` })
  })
}
