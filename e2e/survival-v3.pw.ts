import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function open(page: Page, name: string, compact = false) {
  await page.setViewportSize(compact ? { width: 320, height: 568 } : { width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.clock.install()
  await page.getByRole('button', { name, exact: true }).click()
  const board = page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  return board
}

test('V3 draft rerolls stay paused, survive refresh and become a verified choice input', async ({ page }) => {
  const board = await open(page, 'Test Survival V3 Quick', true)
  const dialog = page.getByRole('dialog', { name: 'Choose upgrade' })
  const cards = dialog.locator('button[data-upgrade]')
  const initial = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-upgrade')))
  await expect(cards).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Reroll upgrades, 2 available' })).toBeVisible()
  await page.getByRole('button', { name: 'Reroll upgrades, 2 available' }).click()
  const rerolled = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-upgrade')))
  expect(rerolled).not.toEqual(initial)
  await expect(page.getByRole('button', { name: 'Reroll upgrades, 1 available' })).toBeVisible()
  await page.clock.runFor(1700)
  await expect(board).toHaveAttribute('data-survival-tick', '0')
  if (process.env.SURVIVAL_V3_DRAFT_SCREENSHOT) {
    await page.screenshot({ path: process.env.SURVIVAL_V3_DRAFT_SCREENSHOT, animations:'disabled' })
  }

  // The illustrative fixture preserves its simulated server round across
  // refresh, just like the actual game server. The uncommitted reroll must
  // still be shown rather than silently resetting the original offer.
  await page.reload()
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', {name:'Test Survival V3 Quick',exact:true}).click()
  await expect(cards).toHaveCount(3)
  await expect(page.getByRole('button', {name:'Reroll upgrades, 1 available'})).toBeVisible()
  expect(await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-upgrade')))).toEqual(rerolled)
  await expect(board).toHaveAttribute('data-survival-tick', '0')
  await cards.first().click()
  await page.clock.runFor(250)
  await expect(board).not.toHaveAttribute('data-survival-tick', '0')
  const proof = await page.evaluate(() => {
    const key = Object.keys(sessionStorage).find(k => k.endsWith(':survival-v3-quick-fixture'))
    return key ? JSON.parse(sessionStorage.getItem(key)!) : null
  })
  expect(proof.inputs[0]).toMatchObject({tick:1,upgrade:rerolled[0],rerolls:1})
  expect(proof.draftRerolls).toBe(0)
  for (let i=0;i<12;i++) {
    await page.clock.runFor(1500)
    if(await dialog.isVisible()) await cards.first().click()
    if(await page.getByLabel('Survival result').textContent()) break
  }
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})

test('V3 Alpha telegraphs show a capsule line and a true ring with a safe centre',async ({page})=>{
  const board = await open(page,'Test Survival V3 Boss Geometry')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(2100)
  await expect(board.locator('[data-survival-boss-move]')).toHaveText('Aqua Tail')
  const line = board.locator('[data-survival-hazard-shape="line"]').first()
  await expect(line).toHaveAttribute('data-survival-hazard','warning')
  await expect(line.locator('line').first()).toHaveAttribute('stroke-linecap','round')
  await expect(board.locator('[data-survival-behavior="support"]')).toBeVisible()
  await expect(board.locator('[data-survival-behavior="phase"]')).toBeVisible()
  if (process.env.SURVIVAL_V3_LINE_SCREENSHOT) await page.screenshot({path:process.env.SURVIVAL_V3_LINE_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(3400)
  await expect(board.locator('[data-survival-boss-move]')).toHaveText('Whirlpool')
  const ring = board.locator('[data-survival-hazard-shape="ring"]').first()
  await expect(ring).toHaveAttribute('data-survival-hazard','warning')
  await expect(ring.locator('path[fill-rule="evenodd"]')).toHaveCount(1)
  await expect(ring.locator('circle')).toHaveCount(2)
  if (process.env.SURVIVAL_V3_RING_SCREENSHOT) await page.screenshot({path:process.env.SURVIVAL_V3_RING_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(8000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})

test('V3 synergy is earned through actual upgrades and displayed beside rare cards',async({page})=>{
  const board=await open(page,'Test Survival V3 Build',true)
  const dialog=page.getByRole('dialog',{name:'Choose upgrade'})
  for(let n=5;n>2;n--) await dialog.getByRole('button',{name:`Reroll upgrades, ${n} available`}).click()
  for(const choice of ['echo','ricochet','ricochet','reach']){
    await dialog.locator(`[data-upgrade="${choice}"]`).click()
    await page.clock.runFor(140)
  }
  await expect(dialog.locator('[data-upgrade="storm-circuit"]')).toHaveAttribute('data-upgrade-rarity','synergy')
  await expect(dialog.locator('[data-upgrade="shell"]')).toHaveAttribute('data-upgrade-rarity','rare')
  if(process.env.SURVIVAL_V3_SYNERGY_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_V3_SYNERGY_SCREENSHOT,animations:'disabled'})
  await dialog.locator('[data-upgrade="storm-circuit"]').click()
  await page.clock.runFor(180)
  await expect(board.locator('[data-survival-feedback="synergy"]')).toHaveCount(1)
  await expect(dialog).toHaveCount(0)
  await page.clock.runFor(12000)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
})

test('authored V3 Survival runs through real controls and verifies the simulation result',async({page})=>{
  test.setTimeout(180000)
  const {meadowSurvivalV3Settings:settings}=await import('../src/data/games/survival')
  const {createSurvivalRound}=await import('../src/utilities/research/survival')
  const {runSurvivalBot}=await import('../tests/helpers/survival-bot')
  const bot=runSurvivalBot(createSurvivalRound(settings,42),true,5,true,settings,90)
  expect(bot.s.tick).toBeGreaterThan(300)
  const board=await open(page,'Test Pokémon Survival V3')
  await page.getByRole('button',{name:'Start',exact:true}).click()
  let current=0
  const move=async(direction:string)=>{
    await page.evaluate((dir)=>{
      const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
      for(const key of keys)window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}))
      for(const bit of dir.split('-'))if(bit!=='idle')window.dispatchEvent(new KeyboardEvent('keydown',{key:'Arrow'+bit[0].toUpperCase()+bit.slice(1),bubbles:true}))
    },direction)
  }
  const toTick=async(target:number)=>{
    const count=target-current
    if(count<=0)return
    if(count>1)await page.clock.runFor((count-1)*100)
    for(let i=0;i<15;i++){
      const observed=Number(await board.getAttribute('data-survival-tick'))
      if(observed>=target)break
      await page.clock.runFor(16)
    }
    await expect(board).toHaveAttribute('data-survival-tick',String(target))
    current=target
  }
  for(const input of bot.proof.inputs){
    await toTick(input.tick-1)
    if(input.upgrade){
      await move('idle')
      await expect(board).toHaveAttribute('data-survival-status','upgrade')
      await page.locator(`button[data-upgrade="${input.upgrade}"]`).click()
      await toTick(input.tick)
    }else if(input.move)await move(input.move)
  }
  await toTick(bot.s.tick)
  await expect(page.getByLabel('Survival result')).toHaveText(bot.s.status==='won'?'Verified win':'Verified loss')
  await page.clock.runFor(500)
  await expect(page.getByText(new RegExp('Score: '+bot.s.score.toLocaleString('en-GB')))).toBeVisible()
})

test('authored V3 Endless displays its wave styles and a verified ending',async({page})=>{
  test.setTimeout(120000)
  const board=await open(page,'Test Pokémon Survival V3 Endless',true)
  await page.getByRole('button',{name:'Start',exact:true}).click()
  const elapsed=page.getByLabel('Elapsed time and wave')
  let wave2=false
  for(let i=0;i<100;i++){
    await page.clock.runFor(1250)
    const choice=page.getByRole('dialog',{name:'Choose upgrade'})
    if(await choice.isVisible())await choice.locator('[data-upgrade]').first().click()
    if((await elapsed.textContent())?.includes('Wave 2')) wave2=true
    if(await page.getByLabel('Survival result').textContent())break
  }
  expect(wave2).toBe(true)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified loss')
  await page.clock.runFor(400)
  await expect(page.getByRole('heading',{name:'Run complete',exact:false})).toBeVisible()
  await expect(board).toHaveAttribute('data-survival-status','lost')
})
