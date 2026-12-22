import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`events use an Explore card and scrollable details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('/ui-test/event-card')
    const card = page.getByRole('button', { name: 'View events: Active Events', exact: true })
    await expect(card).toBeVisible()
    await expect(page.getByRole('button', { name: 'Battle: VS Seeker' })).toBeVisible()
    await expect(page.getByText('Upcoming and active events')).toHaveCount(0)
    await expect(page.getByText('Route 1 outbreak')).toHaveCount(0)
    await page.screenshot({ path: `/tmp/events-card-${width}.png` })
    await card.click()
    const panel = page.getByRole('dialog')
    await expect(panel.getByRole('heading', { name: 'Active Events', exact: true })).toBeVisible()
    await expect(panel.getByText('Route 1 outbreak', { exact: true })).toBeVisible()
    await panel.getByText('Adventure 7', { exact: true }).scrollIntoViewIfNeeded()
    await expect(panel.getByText('Adventure 7', { exact: true })).toBeInViewport()
    await page.screenshot({ path: `/tmp/events-panel-${width}.png` })
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await page.goto('/ui-test/event-card?event=event-7')
    await expect(page.getByRole('dialog').getByText('Adventure 7', { exact: true })).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
}

test('a stalled event read leaves ordinary Explore items visible and is retryable', async ({ page }) => {
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  let calls = 0
  await page.route('**/api/game/events', async (route) => {
    calls++
    if (calls === 1) {
      await held
      await route.fulfill({ status: 500 })
    } else {
      await route.fulfill({ json: { announcements: [], participation: [], content: [] } })
    }
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/event-card?feed=live')
  const tool = page.getByRole('button', { name: 'Battle: VS Seeker' })
  const eventCard = page.getByRole('button', { name: 'View events: Active Events', exact: true })
  try {
    await expect.poll(() => calls).toBe(1)
    await expect(tool).toBeVisible()
    await expect(eventCard).toHaveCount(0)
    const before = await tool.boundingBox()
    release()
    await expect(eventCard).toBeVisible()
    expect(await tool.boundingBox()).toEqual(before)
    await eventCard.click()
    await expect(page.getByText('Event updates are unavailable.', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Retry events' }).click()
    await expect.poll(() => calls).toBe(2)
    await expect(eventCard).toHaveCount(0)
    await expect(tool).toBeVisible()
  } finally {
    release()
  }
})
