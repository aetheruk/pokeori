import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function open(page: Page, name: string, compact = false) {
  await page.setViewportSize(compact ? {width:320,height:568} : {width:390,height:844})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name,exact:true}).click()
  const board = page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now()))+100))
  return board
}

test('V4 Cave Hunt renders a real Alpha shield, terrain and verified timeout loss', async ({page})=>{
  const board = await open(page,'Test Survival V4 Hunt')
  await expect(page.locator('[data-survival-objective="hunt"]')).toContainText('Alpha Golem')
  await expect(page.locator('[data-survival-objective="hunt"]')).toContainText('0/1')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(2200)
  await expect(board.locator('[data-survival-boss-move]')).toHaveText('Boulder Shield')
  await expect(board.locator('[data-survival-boss-shield]')).toBeVisible()
  if(process.env.SURVIVAL_V4_HUNT_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_HUNT_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(18000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified loss')
})

test('V4 Containment preserves rift progress outside its ring and seals both with real controls',async ({page})=>{
  const board = await open(page,'Test Survival V4 Containment')
  const rifts=board.locator('[data-survival-rift]')
  const first=rifts.nth(0)
  const second=rifts.nth(1)
  await expect(rifts).toHaveCount(2)
  await expect(page.locator('[data-survival-objective="containment"]')).toContainText('0/2')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(800)
  expect(Number(await first.getAttribute('data-rift-progress'))).toBeGreaterThan(0)
  await page.keyboard.down('ArrowUp')
  await page.clock.runFor(400)
  await page.keyboard.up('ArrowUp')
  await expect(first).toHaveAttribute('data-rift-active','false')
  const stopped=Number(await first.getAttribute('data-rift-progress'))
  expect(stopped).toBeGreaterThan(0)
  expect(stopped).toBeLessThan(20)
  await page.clock.runFor(500)
  await expect(first).toHaveAttribute('data-rift-progress',String(stopped))
  await page.keyboard.down('ArrowDown')
  await page.clock.runFor(400)
  await page.keyboard.up('ArrowDown')
  await expect(first).toHaveAttribute('data-rift-active','true')
  if(process.env.SURVIVAL_V4_CONTAINMENT_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_CONTAINMENT_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(1800)
  await expect(first).toHaveAttribute('data-rift-sealed','true')
  await expect(page.locator('[data-survival-objective="containment"]')).toContainText('1/2')
  await page.keyboard.down('ArrowDown')
  await page.clock.runFor(600)
  await page.keyboard.up('ArrowDown')
  await expect(second).toHaveAttribute('data-rift-active','true')
  await page.clock.runFor(2200)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
  expect(Number(await board.getAttribute('data-survival-tick'))).toBeLessThan(120)
})

test('V4 Forest Guard shows the defend target taking damage and settles a protected timer clear',async ({page})=>{
  const board=await open(page,'Test Survival V4 Defend')
  const target=board.locator('[data-survival-defend-target]')
  await expect(page.locator('[data-survival-objective="defend"]')).toContainText('Celebi')
  await expect(target).toHaveAttribute('data-defend-hp','220')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(6500)
  const hp=Number(await target.getAttribute('data-defend-hp'))
  expect(hp).toBeGreaterThan(0)
  expect(hp).toBeLessThan(220)
  if(process.env.SURVIVAL_V4_DEFEND_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_DEFEND_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(7000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})

test('V4 expanded evolutions and independent moves are playable and recorded in the standard result summary',async ({page})=>{
  const board=await open(page,'Test Survival V4 Build',true)
  const dialog=page.getByRole('dialog',{name:'Choose upgrade'})
  const cards=dialog.locator('button[data-upgrade]')
  await expect(cards).toHaveCount(4)
  for(const key of ['evolve-a','evolve-b','evolve-c','evolve-d'])
    await expect(dialog.locator(`[data-upgrade="${key}"]`)).toBeVisible()
  if(process.env.SURVIVAL_V4_EVOLUTION_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_EVOLUTION_SCREENSHOT,animations:'disabled'})
  await dialog.locator('[data-upgrade="evolve-c"]').click()
  await page.clock.runFor(140)
  await dialog.locator('[data-upgrade="mastery-hybrid"]').click()
  await page.clock.runFor(140)
  const moves=new Set<string>()
  for(let i=0;i<8;i++){
    if(!await dialog.isVisible())break
    const shown=await cards.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-upgrade')!))
    const next=shown.find(id=>id.startsWith('aux-')&&!moves.has(id))??shown.find(id=>id.startsWith('aux-'))??shown[0]
    if(next.startsWith('aux-'))moves.add(next)
    if(next.startsWith('aux-')&&process.env.SURVIVAL_V4_MOVE_SCREENSHOT&&moves.size===1)
      await page.screenshot({path:process.env.SURVIVAL_V4_MOVE_SCREENSHOT,animations:'disabled'})
    await dialog.locator(`[data-upgrade="${next}"]`).click()
    await page.clock.runFor(140)
  }
  expect(moves.size).toBeGreaterThan(0)
  expect(moves.size).toBeLessThanOrEqual(3)
  await expect(board.locator('[data-survival-player]')).toBeVisible()
  await expect(page.locator('[data-survival-auxiliary]').first()).toBeVisible()
  if(process.env.SURVIVAL_V4_BUILD_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_BUILD_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(13000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
  await page.clock.runFor(500)
  const summary=page.locator('[data-survival-build-summary]')
  await expect(summary).toBeVisible()
  await expect(summary).toContainText('Your build')
  if(process.env.SURVIVAL_V4_RECAP_SCREENSHOT)await summary.screenshot({path:process.env.SURVIVAL_V4_RECAP_SCREENSHOT,animations:'disabled'})
})

test('V4 Shadow outbreak crowds retain complete batched masked sprites in an obstructed arena',async ({page})=>{
  const board=await open(page,'Test Survival V4 Shadow Stress')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(3200)
  await expect(board).toHaveAttribute('data-survival-dense','true')
  const canvas=board.locator('canvas[data-survival-painted-enemies]')
  await expect.poll(async()=>Number(await canvas.getAttribute('data-survival-painted-shadow'))).toBeGreaterThanOrEqual(50)
  const population=await board.evaluate(el=>({
    actual:Number(el.getAttribute('data-survival-enemy-count')),
    rendered:Number(el.querySelector('[data-survival-painted-enemies]')?.getAttribute('data-survival-painted-enemies'))+el.querySelectorAll('[data-survival-enemy]').length,
  }))
  expect(population.actual).toBe(60)
  expect(population.rendered).toBe(population.actual)
  expect(await canvas.evaluate(el=>{
    const c=el as HTMLCanvasElement
    const pixels=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]>120&&pixels[i+2]>pixels[i]&&pixels[i]>pixels[i+1])return true
    }
    return false
  })).toBe(true)
  if(process.env.SURVIVAL_V4_SHADOW_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V4_SHADOW_SCREENSHOT,animations:'disabled'})
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  const paused=await board.getAttribute('data-survival-tick')
  await page.clock.runFor(1000)
  await expect(board).toHaveAttribute('data-survival-tick',paused!)
  await page.getByRole('button',{name:'Resume',exact:true}).click()
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(600)
  await page.keyboard.up('ArrowRight')
  await page.clock.runFor(16000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})
