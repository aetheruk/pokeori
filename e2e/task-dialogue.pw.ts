import { expect, test, type Locator } from '@playwright/test'

async function expectWrappedInsideButton(button: Locator) {
  await expect(button).toBeInViewport()
  const layout = await button.evaluate((element) => {
    const label = element.querySelector('span') ?? element
    const text = document.createRange()
    text.selectNodeContents(label)
    const lines = Array.from(text.getClientRects())
    const bounds = element.getBoundingClientRect()
    return {
      lines: lines.length,
      fits: lines.every(
        (line) =>
          line.left >= bounds.left &&
          line.right <= bounds.right &&
          line.top >= bounds.top &&
          line.bottom <= bounds.bottom,
      ),
    }
  })
  expect(layout.lines).toBeGreaterThan(1)
  expect(layout.fits).toBe(true)
}

for (const width of [320, 390]) {
  test(`long task replies wrap and remain clickable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 667 })
    await page.goto('/ui-test/task-dialogue')
    const reply = (name: string | RegExp) => page.getByRole('button', { name })

    const firstReply = reply(/^Why would I need one\?/)
    await expectWrappedInsideButton(firstReply)
    await firstReply.click()
    await reply(/^There isn’t an ‘up to’/).click()

    const shortReply = reply('Of course.')
    expect((await shortReply.boundingBox())?.height).toBe(44)
    await shortReply.click()

    const backpackReply = reply(/^I don’t know. I’ve never needed the bottom/)
    await expectWrappedInsideButton(backpackReply)
    await backpackReply.click()
    await reply(/^I couldn’t possibly see/).click()

    const close = reply(/^Thanks for showing me the Apricorn Box/)
    await expectWrappedInsideButton(close)
    await close.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
}
