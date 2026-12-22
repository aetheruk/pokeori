import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true })

test('Box eggs retain their origin artwork and the hatch caption survives the flash', async ({ page }) => {
  await page.goto('/ui-test/box-eggs')
  const eggs = page.getByRole('button', { name: 'Mystery Egg', exact: true })
  await expect(eggs).toHaveCount(2)
  await expect(page.getByText('Mystery Egg', { exact: true })).toHaveCount(0)
  await expect(eggs.first().locator('..').locator('img[src*="pokemon-center"]').first()).toBeVisible()
  await expect(eggs.last().locator('..').locator('img[src*="forest"]').first()).toBeVisible()
  await eggs.last().tap()
  const details = page.getByRole('dialog', { name: 'Mystery Egg' })
  const timer = details.getByRole('timer')
  await expect(timer).toBeVisible()
  await expect(timer).toHaveCSS('background-color', 'rgb(250, 249, 244)')
  await expect(details.getByRole('heading')).toHaveClass(/sr-only/)
  await expect(details.getByRole('button', { name: /^Hatch/ })).toHaveCount(0)
  await details.getByRole('button', { name: 'Close' }).tap()
  await eggs.first().tap()
  await expect(details.getByRole('timer')).toHaveCount(0)
  const hatch = details.getByRole('button', { name: 'Hatch · 50 Crystals' })
  await expect(hatch.locator('img')).toBeVisible()
  await expect(hatch).not.toContainText('Crystals')
  // Observe the flash instead of polling for a caption that lasts only 340 ms.
  const flash = await page.evaluateHandle(() => ({
    result: new Promise<{ color: string; background: string; onScreen: boolean } | null>((resolve) => {
      const observer = new MutationObserver(() => {
        const caption = document.querySelector('[data-slot="dialog-content"] [role="status"]')
        if (caption?.textContent !== 'Oh?') return
        const style = getComputedStyle(caption)
        const bounds = caption.getBoundingClientRect()
        observer.disconnect()
        clearTimeout(timeout)
        resolve({
          color: style.color,
          background: style.backgroundColor,
          onScreen: bounds.width > 0 && bounds.height > 0 && bounds.top >= 0 && bounds.bottom <= innerHeight,
        })
      })
      const timeout = setTimeout(() => { observer.disconnect(); resolve(null) }, 6000)
      observer.observe(document.body, { childList: true, characterData: true, subtree: true })
    }),
  }))
  await hatch.tap()
  expect(await flash.evaluate(value => value.result)).toEqual({
    color: 'rgb(249, 249, 249)',
    background: 'rgb(23, 39, 51)',
    onScreen: true,
  })
  await flash.dispose()
  await expect(page.getByText('Egg hatched.', { exact: true })).toBeAttached()
})
