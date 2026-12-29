import { expect, test } from '@playwright/test'

for (const width of [390, 1280]) {
  test(`Tower type trial shows type rules without redundant team section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/ui-test/tower-trials')
    await expect(page.getByText('Only Grass-type Pokémon may enter', { exact: false })).toBeVisible()
    await expect(page.getByText('Allowed types', { exact: true })).toBeVisible()
    await expect(page.getByText('Entering team:', { exact: false })).toHaveCount(0)
    await expect(page.getByText('Only these participants must match', { exact: false })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Manage Battle Team' })).toHaveCount(0)
    await expect(page.getByText('Enemy Team', { exact: true })).toBeVisible()
    await page.screenshot({ path: `test-results/tower-trial-${width}.png` })
  })
}

test('Bugsy displays the Bug restriction and opponent team without the entering team block', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ui-test/tower-trials?gym=bugsy')
  await expect(page.getByText('Allowed types', { exact: true })).toBeVisible()
  await expect(page.getByText('Only Bug-type Pokémon in your Battle Team.', { exact: false })).toBeVisible()
  await expect(page.getByText('Enemy Team', { exact: true })).toBeVisible()
  await expect(page.getByText('Entering team:', { exact: false })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Manage Battle Team' })).toHaveCount(0)
  await page.screenshot({ path: '/tmp/bugsy-modal-clean.png' })
})
