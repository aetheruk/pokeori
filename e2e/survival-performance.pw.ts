import { expect, test } from '@playwright/test'

test('crowded Survival batches all ordinary actors and pickups, retaining rarity art and a verified score', async ({page}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({width:390,height:844})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route=>route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name:'Test Survival V3 Stress Pickups',exact:true}).click()
  const board=page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(2900)
  await expect(board).toHaveAttribute('data-survival-dense','true')
  const crowd=board.locator('canvas[data-survival-painted-enemies]')
  const drops=board.locator('canvas[data-survival-painted-drops]')
  await expect.poll(async()=>Number(await crowd.getAttribute('data-survival-painted-enemies'))).toBeGreaterThan(40)
  await expect.poll(async()=>Number(await drops.getAttribute('data-survival-painted-drops'))).toBeGreaterThan(0)
  const checkLayers=async()=> {
    const totals=await board.evaluate(el=>({
      enemies: Number(el.getAttribute('data-survival-enemy-count')),
      rendered: Number(el.querySelector('[data-survival-painted-enemies]')?.getAttribute('data-survival-painted-enemies'))+el.querySelectorAll('[data-survival-enemy]').length,
      drops:Number(el.getAttribute('data-survival-drop-count')),
      drawnDrops:Number(el.querySelector('[data-survival-painted-drops]')?.getAttribute('data-survival-painted-drops'))+el.querySelectorAll('[data-survival-drop]').length,
    }))
    expect(totals.rendered).toBe(totals.enemies)
    expect(totals.drawnDrops).toBe(totals.drops)
    for (const plane of [crowd,drops]) expect(await plane.evaluate(el=>{
      const c=el as HTMLCanvasElement
      const pixels=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)return true
      return false
    })).toBe(true)
  }
  await checkLayers()
  await page.clock.runFor(10000)
  await expect(board.locator('[data-survival-enemy] [data-rarity="shadow"]').first()).toBeVisible()
  await expect.poll(async()=>Number(await board.getAttribute('data-survival-enemy-count'))).toBeGreaterThanOrEqual(50)
  await checkLayers()
  // Pause/resume and actual input use the same timeline regardless of canvas mode.
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  const tick=await board.getAttribute('data-survival-tick')
  await page.clock.runFor(1000)
  await expect(board).toHaveAttribute('data-survival-tick',tick!)
  await page.getByRole('button',{name:'Resume',exact:true}).click()
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(1000)
  await page.keyboard.up('ArrowRight')
  await page.clock.runFor(15000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})
