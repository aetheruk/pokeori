import { expect, test, type Page } from '@playwright/test'

const id = 'slowpoke-well-b2f-field-observation'
const image = /(?:\/|%2F)shiny(?:\/|%2F)41\.avif/
const regular = /(?:\/|%2F)normal(?:\/|%2F)41\.avif/

async function setup(page: Page, mode: string, shiny = true) {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  const calls: unknown[][] = []
  await page.route('**/ui-test/research-shiny**', async route => {
    if (route.request().method() !== 'POST') return route.continue()
    const args = JSON.parse(route.request().postData()!)
    calls.push(args)
    const result = args[0] === 41
      ? { success: true, correct: true, wins: 1, requiredWins: 1, gameOver: true }
      : typeof args[1] === 'boolean'
        ? { success: true, activitySuccess: args[1], summary: {}, ...(shiny && args[1] && { snapCatch: { formId: '41', speciesId: 41, level: 35, category: 'Johto' } }) }
        : { success: true }
    await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:'+JSON.stringify(result)+'\n' })
  })
  await page.goto('/ui-test/research-shiny?mode='+mode+'&shiny='+(shiny?'1':'0'))
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  return calls
}

async function checkModal(page: Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Shiny Zubat sighting' })
  await expect(dialog).toBeVisible()
  const sprite = dialog.getByRole('img', { name: 'Shiny Zubat' })
  await expect(sprite).toHaveAttribute('src', /^\/sprites\/pokemon\/gen-v\/front\/shiny\/41\.avif(?:\?|$)/)
  await expect.poll(() => sprite.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  await expect(dialog.locator('h2')).toHaveClass(/sr-only/)
  await expect(dialog.locator('p')).toHaveCount(0)
  expect(await dialog.getByRole('button').allTextContents()).toEqual(['Attempt Capture', 'Leave'])
  await expect(dialog.getByRole('button')).toHaveCount(2)
  const bounds = await dialog.boundingBox(), spriteBounds = await sprite.boundingBox()
  expect(Math.abs((bounds!.x + bounds!.width / 2) - (spriteBounds!.x + spriteBounds!.width / 2))).toBeLessThan(2)
  if (process.env.SHINY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.SHINY_SCREENSHOT_DIR+'/shiny-modal.png' })
  return dialog
}

async function compareAnswer(page: Page) {
  const tile = page.getByRole('button', { name: 'Zubat', exact: true })
  const answer = page.getByText('Drop here', { exact: true })
  await expect(tile).toBeVisible()
  const from = (await tile.boundingBox())!, to = (await answer.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
  await page.mouse.up()
}

test('Compare shows the shiny subject before answering and the matching capture modal', async ({ page }) => {
  const calls = await setup(page, 'compare')
  const target = page.getByRole('button', { name: 'Zubat', exact: true })
  await expect(target.locator('img')).toHaveAttribute('src', image)
  await expect(page.getByRole('button', { name: 'Slowbro', exact: true }).locator('img')).toHaveAttribute('src', /normal(?:\/|%2F)80\.avif/)
  if (process.env.SHINY_SCREENSHOT_DIR) await page.screenshot({ path: process.env.SHINY_SCREENSHOT_DIR+'/shiny-compare.png' })
  await compareAnswer(page)
  await expect(page.getByText('You spotted a shiny Pokémon!')).toBeVisible()
  const dialog = await checkModal(page)
  await expect(page.locator('img[alt="Zubat"]').first()).toHaveAttribute('src', image)
  const capture = page.waitForRequest(request => request.method() === 'POST' && request.postData()?.includes(id) === true && JSON.parse(request.postData()!).length === 2)
  await dialog.getByRole('button', { name: 'Attempt Capture' }).click()
  const args = JSON.parse((await capture).postData()!)
  expect(args[0]).toBe(id)
  expect(typeof args[1]).toBe('number')
  expect(calls.some(args => args[0] === 41)).toBe(true)
})

test('Normal Compare still uses regular art and does not offer shiny capture', async ({ page }) => {
  await setup(page, 'compare', false)
  await expect(page.getByRole('button', { name: 'Zubat', exact: true }).locator('img')).toHaveAttribute('src', regular)
  await compareAnswer(page)
  await expect(page.getByText('Comparison complete.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Attempt Capture' })).toHaveCount(0)
})

test('Cry reveals the shiny on the correct answer and offers capture', async ({ page }) => {
  await setup(page, 'cry')
  await page.getByRole('button', { name: 'Guess Zubat' }).click()
  await expect(page.locator('img[alt="Zubat"]').first()).toHaveAttribute('src', image)
  const dialog = await checkModal(page)
  await expect(dialog.getByRole('button', { name: 'Leave' })).toBeEnabled()
})

test('Snap shows the shiny in the scene and offers capture', async ({ page }) => {
  await setup(page, 'snap')
  await expect(page.locator('img[src^="/sprites/pokemon/home/shiny/41.avif"]')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Snap photo' }).click()
  await checkModal(page)
})

test('Investigation shows shiny subject and offers capture after a completed loop', async ({ page }) => {
  await setup(page, 'investigation')
  const target = page.getByRole('img', { name: 'Zubat', exact: true })
  await expect(target).toHaveAttribute('src', image)
  const box = (await target.boundingBox())!
  const board = (await page.locator('[data-investigation-board]').boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const rx = 57 * board.width / 360, ry = 57 * board.height / 460
  await page.mouse.move(x + rx, y)
  await page.mouse.down()
  for (let i = 1; i <= 20; i++) { await page.mouse.move(x+rx*Math.cos(i*Math.PI/10), y+ry*Math.sin(i*Math.PI/10)); await page.waitForTimeout(20) }
  await page.mouse.up()
  await checkModal(page)
})
