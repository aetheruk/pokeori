import { expect, test } from '@playwright/test'

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`Headbutt uses an in-scene cue with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion })
    await page.goto('/ui-test/headbutt')
    const tree = page.locator('img[src*="/sprites/headbutt-tree.svg"]')
    const toggle = page.getByRole('button', { name: 'Toggle tree cue' })
    const status = page.getByRole('status')
    await expect(tree).toBeInViewport()
    await expect.poll(() => tree.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await expect(tree).toHaveCSS('transform', 'none')
    const idleFilter = await tree.evaluate((node) => getComputedStyle(node).filter)

    await toggle.click()
    await expect(status).toHaveText('The tree is shaking. Headbutt now.')
    await expect(page.getByText('Now!', { exact: true })).toHaveCount(0)
    if (reducedMotion === 'reduce') {
      await expect(tree).toHaveCSS('animation-name', 'none')
      await expect(tree).toHaveCSS('transform', 'none')
      await expect(tree).not.toHaveCSS('filter', idleFilter)
    } else {
      const transforms = await tree.evaluate(async (node) => {
        const [shake] = node.getAnimations()
        if (!shake) return []
        shake.pause()
        await shake.ready
        return [0, 90].map((ms) => {
          shake.currentTime = ms
          return getComputedStyle(node).transform
        })
      })
      expect(transforms).toHaveLength(2)
      expect(transforms).not.toContain('none')
      expect(transforms[0]).not.toBe(transforms[1])
    }

    await toggle.click()
    await expect(status).toBeEmpty()
    await expect(tree).toHaveCSS('transform', 'none')
    await expect(tree).toHaveCSS('filter', idleFilter)
  })
}
