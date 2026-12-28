import { expect, test } from '@playwright/test'

test('360 Investigation remains responsive while drawing with multiple moving Pokémon', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP CPU throttling is Chromium-specific')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test/research-shiny?mode=perf')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  const board = page.locator('[data-investigation-board]')
  await expect(board).toBeVisible()
  const box = (await board.boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const before = await cdp.send('Performance.getMetrics')
  const frames: number[] = []
  let maxPoints = 0
  for (let cycle = 0; cycle < 3; cycle++) {
    await page.mouse.move(box.x + 40, box.y + 85)
    await page.mouse.down()
    const sample = await board.evaluate(async (node, { x, y }) => {
      const durations: number[] = []
      const start = performance.now()
      let last = start
      let maxPoints = 0
      return new Promise<{ durations: number[]; maxPoints: number }>(resolve => {
        function draw(now: number) {
          durations.push(now - last)
          last = now
          const drawn = node.parentElement?.querySelector('polyline[stroke="#234c43"]')?.getAttribute('points')?.trim()
          maxPoints = Math.max(maxPoints, drawn ? drawn.split(/\s+/).length : 0)
          if (now - start >= 1600) return resolve({ durations, maxPoints })
          // Draw a moderate zigzag away from the moving specimens.
          const step = (now - start) / 16
          node.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
            buttons: 1, clientX: x + step * 2.7, clientY: y + Math.sin(step / 7) * 10,
          }))
          requestAnimationFrame(draw)
        }
        requestAnimationFrame(draw)
      })
    }, { x: box.x + 40, y: box.y + 85 })
    frames.push(...sample.durations)
    maxPoints = Math.max(maxPoints, sample.maxPoints)
    await page.mouse.up()
  }
  const after = await cdp.send('Performance.getMetrics')
  const delta = (name: string) => (after.metrics.find(m => m.name === name)?.value ?? 0) - (before.metrics.find(m => m.name === name)?.value ?? 0)
  const sorted = [...frames].sort((a,b)=>a-b)
  console.log(JSON.stringify({ frames: frames.length, maxPoints, p95Ms: sorted[Math.floor(sorted.length * .95)], taskSeconds: delta('TaskDuration'), layouts: delta('LayoutCount'), styleRecalculations: delta('RecalcStyleCount') }))
  await expect(board).toBeVisible()
  expect(maxPoints).toBeGreaterThan(10)
  expect(frames.length).toBeGreaterThan(45)
})
