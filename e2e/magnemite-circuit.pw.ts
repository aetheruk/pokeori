import { test, expect } from '@playwright/test'
import { chargeCircuitLayout } from '../src/data/games/magnemite-circuit/entries/charge-layouts'
import { findSafeCircuitSolution } from '../tests/helpers/circuit-solver'

const solution = findSafeCircuitSolution(chargeCircuitLayout(false))!
test('mobile circuit displays charge and immediate danger, and verifies a safe win', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', { name: 'Test Magnemite Circuit', exact: true }).click()
  const board = page.getByRole('region', { name: 'Circuit board' })
  const tile = (id: string) => board.locator(`[data-circuit-cell="${id}"]`)
  await expect(tile('1,3')).toBeEnabled()
  await expect(tile('2,4')).toBeDisabled()
  await expect(tile('2,4')).toHaveAttribute('data-network-state', 'disconnected')
  const initial = await board.boundingBox()
  for (const move of solution.filter(move => move !== '4,5')) await tile(move).click()
  await expect(tile('7,2')).toHaveAttribute('data-network-state', 'shortage')
  await expect(tile('4,3')).toHaveAttribute('data-network-state', 'balanced')
  await expect(page.getByLabel('Circuit result')).toHaveText('')
  expect(Math.abs((await board.boundingBox())!.y - initial!.y)).toBeLessThan(2)
  for (const move of solution.filter(move => move === '4,5')) await tile(move).click()
  await expect(page.getByLabel('Circuit result')).toHaveText('Verified win')
  await expect(page.getByText('Success', { exact: true })).toBeVisible()
})

test('connecting Voltorb ends the compact phone game immediately', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', { name: 'Test Magnemite Circuit', exact: true }).click()
  const board = page.getByRole('region', { name: 'Circuit board' })
  const box = await board.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  expect(box!.y + box!.height).toBeLessThanOrEqual(568)
  await board.locator('[data-circuit-cell="1,3"]').click()
  await expect(page.getByLabel('Circuit result')).toHaveText('Loss recorded')
  await expect(page.locator('[data-circuit-cell="2,4"]')).toHaveAttribute('data-network-state', 'hazard')
  await expect(page.locator('[data-circuit-cell="2,3"]')).toBeDisabled()
  await expect(page.getByText('Fail', { exact: true })).toBeVisible()
})
