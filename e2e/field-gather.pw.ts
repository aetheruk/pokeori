import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

async function setup(page: Page) {
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.route('**/ui-test/field-gather**', async route => {
    if (route.request().method() !== 'POST') return route.continue()
    await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true,"activitySuccess":true,"summary":{}}\n' })
  })
  await page.goto('/ui-test/field-gather')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  const basket = page.locator('[data-gather-basket]')
  await expect(basket).toBeVisible()
  // Use the actual game shell and global haptics provider, not a standalone mock.
  await expect.poll(() => page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await expect(basket).toHaveAttribute('data-haptic-disabled', 'true')
  await expect(basket).not.toHaveAttribute('data-haptic')
  await expect(basket.locator('[data-haptic-overlay]')).toHaveCount(0)
  return basket
}

async function assertPainted(page: Page, x: number) {
  const basket = page.locator('[data-gather-basket]')
  const svg = basket.locator('svg')
  await expect(basket).toHaveCSS('filter', 'none')
  await expect(svg).toHaveCSS('filter', 'none')
  const bounds = (await svg.boundingBox())!
  expect(Math.abs(bounds.x + bounds.width / 2 - x)).toBeLessThan(3)
  const { data, info } = await sharp(await page.screenshot({ clip: {
    x: Math.ceil(bounds.x), y: Math.ceil(bounds.y),
    width: Math.floor(bounds.width) - 2, height: Math.floor(bounds.height) - 2,
  } })).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  // Count the actual woven tan basket pixels rather than relying on DOM visibility.
  let woven = 0
  for (let i = 0; i < data.length; i += info.channels) {
    if (Math.abs(data[i] - 196) < 10 && Math.abs(data[i + 1] - 139) < 10 && Math.abs(data[i + 2] - 76) < 10) woven++
  }
  expect(woven / (info.width * info.height)).toBeGreaterThan(0.07)
}

test('basket remains painted during a sustained grab and rapid horizontal movement', async ({ page }) => {
  const basket = await setup(page)
  const box = (await basket.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 3
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(page.getByText('Hold the basket to begin')).toHaveCount(0)
  await page.waitForTimeout(700)
  await assertPainted(page, x)
  let previous = x
  for (const target of [64, 320, 45, 345, 195]) {
    for (let step = 1; step <= 5; step++) {
      await page.waitForTimeout(20)
      await page.mouse.move(previous + (target - previous) * step / 5, y)
    }
    previous = target
    await page.waitForTimeout(80)
    await assertPainted(page, target)
  }
  // Return to the middle to collect the first item, without lifting.
  await expect(page.getByText('1 items collected', { exact: true })).toBeAttached({ timeout: 5000 })
  await assertPainted(page, x)
  const settled = page.waitForRequest(request => request.method() === 'POST' && request.postData()?.includes('"up"') === true)
  await page.mouse.up()
  const payload = JSON.parse((await settled).postData()!)
  expect(payload[1]).toBe(true)
  expect(payload[3].events[0].type).toBe('down')
  expect(payload[3].events.at(-1).type).toBe('up')
})

test('touch pointer capture survives a drag away from the basket', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP native touch injection is Chromium-only')
  const basket = await setup(page)
  const box = (await basket.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 3
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await expect(page.getByText('Hold the basket to begin')).toHaveCount(0)
  await page.waitForTimeout(700)
  await assertPainted(page, x)
  for (const target of [60, 330, 195]) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: target, y: y - 120 }] })
    await page.waitForTimeout(90)
    await assertPainted(page, target)
  }
  await expect(page.getByText('1 items collected', { exact: true })).toBeAttached({ timeout: 5000 })
  const settled = page.waitForRequest(request => request.method() === 'POST' && request.postData()?.includes('"up"') === true)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect(JSON.parse((await settled).postData()!)[1]).toBe(true)
})
