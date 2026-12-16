import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('restore the preceding area position after visiting another tab', async ({ page }) => {
  await page.route('**/api/game/{sync,box}?*', (route) => route.fulfill({ status: 500 }))
  await page.goto('/ui-test/pre-game')
  const activities = page.getByTestId('area-scroll')
  await activities.evaluate((node) => { node.scrollTop = 288 })
  await expect.poll(() => activities.evaluate((node) => node.scrollTop)).toBe(288)
  // Scroll delivery is asynchronous even when manually setting scrollTop.
  await activities.evaluate((node) => node.dispatchEvent(new Event('scroll')))
  await page.getByRole('button', { name: 'Area B', exact: true }).tap()
  await expect.poll(() => activities.evaluate((node) => node.scrollTop)).toBe(0)
  await page.getByRole('button', { name: 'Box', exact: true }).tap()
  await expect(activities).toHaveCount(0)
  await page.getByRole('button', { name: 'Area A', exact: true }).tap()
  await expect.poll(() => activities.evaluate((node) => node.scrollTop)).toBe(288)
})

test('a slow box selection cannot overwrite a newer box, and failed reads retain the current grid', async ({ page }) => {
  let release: () => void = () => {}
  const delayed = new Promise<void>((resolve) => { release = resolve })
  let requested = false
  let fail = false
  await page.route('**/api/game/sync?*', (route) => route.fulfill({ status: 500 }))
  await page.route('**/api/game/box?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('initial')) return route.fulfill({ status: 500 })
    const boxId = params.get('boxId')
    if (boxId === 'box-a' && !fail) {
      requested = true
      await delayed
    }
    if (fail) return route.fulfill({ status: 500 })
    const doc = { id: boxId, name: boxId === 'box-a' ? 'Alpha box' : 'Beta box', speciesId: 25, formId: '25', level: 3, identified: false }
    return route.fulfill({ json: { docs: [doc], hasNextPage: false, nextPage: null } }).catch(() => {})
  })
  const select = async (label: string) => {
    await page.getByRole('combobox', { name: 'Choose Pokémon box' }).press('Enter')
    await page.getByRole('option', { name: label, exact: true }).click()
  }
  await page.goto('/ui-test/pre-game')
  await page.getByRole('button', { name: 'Box', exact: true }).tap()
  try {
    await select('Box A')
    await expect.poll(() => requested).toBe(true)
    await expect(page.getByTitle('Original Box Pokémon', { exact: true })).toBeVisible()
    await select('Box B')
    await expect(page.getByTitle('Beta box', { exact: true })).toBeVisible()
    release()
    fail = true
    await select('Box A')
    await expect(page.getByText('Couldn’t open that box.', { exact: true })).toBeVisible()
    await expect(page.getByTitle('Beta box', { exact: true })).toBeVisible()
    await expect(page.getByTitle('Alpha box', { exact: true })).toHaveCount(0)
  } finally {
    release()
  }
})


test('a different account cannot inherit the previous account cache', async ({ page }) => {
  let requests = 0
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/game/sync?*', async (route) => {
    requests++
    if (requests === 1) {
      await route.fulfill({ json: {
        snapshotAt: '2026-01-02T00:00:00.000Z',
        user: { id: 'trainer-a', currency: { pokedollars: 999 } },
      } })
    } else {
      await held
      await route.fulfill({ json: {
        snapshotAt: '2026-01-02T00:00:00.000Z',
        user: { id: 'trainer-b', currency: { pokedollars: 71 } },
      } })
    }
  })
  await page.goto('/ui-test/pre-game')
  await page.getByRole('button', { name: 'Account', exact: true }).tap()
  const wallet = page.getByLabel('Visible account wallet')
  try {
    await expect(wallet).toHaveText('999')
    await page.getByRole('button', { name: 'Switch fixture account' }).tap()
    await expect(wallet).toHaveText('70')
    release()
    await expect(wallet).toHaveText('71')
  } finally {
    release()
  }
})
