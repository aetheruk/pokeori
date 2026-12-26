import { expect, test } from '@playwright/test'

async function open(page: import('@playwright/test').Page, quick=false, compact=false){
  await page.setViewportSize(compact?{width:320,height:568}:{width:390,height:844})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/,r=>r.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name:quick?'Test Survival Quick':'Test Pokémon Survival',exact:true}).click()
  const board=page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  return board
}
test('mobile Survival starts, attacks with its type, collects and verifies a loss; replay retains score',async({page})=>{
  const board=await open(page)
  await expect(board.locator('[data-survival-player="25"]')).toBeVisible()
  await expect(page.getByLabel('Health')).toHaveText(/\d+\/\d+/)
  await page.getByRole('button',{name:'Start',exact:true}).click()
  await page.clock.runFor(3000)
  await expect(board.locator('[data-survival-enemy]').first()).toBeVisible()
  const before=await board.locator('[data-survival-player]').evaluate(el=>(el as HTMLElement).style.transform)
  await page.keyboard.down('ArrowRight')
  await page.clock.runFor(700)
  await page.keyboard.up('ArrowRight')
  expect(await board.locator('[data-survival-player]').evaluate(el=>(el as HTMLElement).style.transform)).not.toBe(before)
  await page.clock.runFor(1500)
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  const paused=await board.getAttribute('data-survival-tick')
  await page.clock.runFor(1000)
  await expect(board).toHaveAttribute('data-survival-tick',paused!)
  await page.getByRole('button',{name:'Resume',exact:true}).click()
  for(let i=0;i<25;i++){
    await page.clock.runFor(2500)
    const choice=page.getByRole('dialog',{name:'Choose upgrade'})
    if(await choice.isVisible()) {
      if(process.env.SURVIVAL_UPGRADE_SCREENSHOT) await page.screenshot({path:process.env.SURVIVAL_UPGRADE_SCREENSHOT,animations:'disabled'})
      await choice.locator('button').first().click()
    }
    if(i===2&&process.env.SURVIVAL_SCREENSHOT) await page.screenshot({path:process.env.SURVIVAL_SCREENSHOT,animations:'disabled'})
    if(await page.getByLabel('Survival result').textContent())break
  }
  await expect(page.getByLabel('Survival result')).toHaveText('Verified loss')
  await page.clock.runFor(500)
  await expect(page.getByRole('heading',{name:'FAILED',exact:true})).toBeVisible()
  const best=await page.getByText(/Score: \d/).textContent()
  const score=best?.match(/Score: ([\d,]+)/)?.[1]
  expect(Number(score?.replace(',',''))).toBeGreaterThan(0)
  await page.getByRole('button',{name:'Play Again',exact:true}).click()
  await expect(page.getByLabel('Score and best score')).toHaveText('0'+score)
})

test('compact Survival offers three choices, pauses while choosing and verifies a clear',async({page})=>{
  const board=await open(page,true,true)
  const choice=page.getByRole('dialog',{name:'Choose upgrade'})
  await expect(choice).toBeVisible()
  await expect(choice.locator('button')).toHaveCount(3)
  const joystick=page.getByRole('button',{name:'Steering joystick'})
  await expect(joystick).toBeDisabled()
  await page.clock.runFor(1500)
  await expect(board).toHaveAttribute('data-survival-tick','0')
  await choice.locator('button').first().click()
  await page.clock.runFor(140)
  await expect(joystick).toBeEnabled()
  const bounds=await joystick.boundingBox()
  expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(568)
  // Exercise the actual pointer-captured joystick instead of only keyboard events.
  await page.mouse.move(bounds!.x+bounds!.width/2,bounds!.y+bounds!.height/2)
  await page.mouse.down()
  await page.mouse.move(bounds!.x+bounds!.width*.8,bounds!.y+bounds!.height/2)
  await page.clock.runFor(450)
  await page.mouse.up()
  await page.clock.runFor(500)
  for(let i=0;i<10;i++){
    if(await choice.isVisible())await choice.locator('button').first().click()
    await page.clock.runFor(2000)
    if(await page.getByLabel('Survival result').textContent())break
  }
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
  await page.clock.runFor(400)
  await expect(page.getByRole('heading',{name:'COMPLETED!',exact:true})).toBeVisible()
})

test('the authored 90 second arena can be completed with real keyboard inputs and verified upgrades', async ({page})=>{
  test.setTimeout(180000)
  const {meadowSurvivalSettings:settings}=await import('../src/data/games/survival')
  const {createSurvivalRound}=await import('../src/utilities/research/survival')
  const {runSurvivalBot}=await import('../tests/helpers/survival-bot')
  const bot=runSurvivalBot(createSurvivalRound(settings,42),true,5,true)
  expect(bot.s.status).toBe('won')
  const board=await open(page)
  await page.getByRole('button',{name:'Start',exact:true}).click()
  let current=0
  const move=async(direction:string)=>{
    // Dispatch the same keyboard events a player produces, retaining keys
    // until the next recorded direction; no movement or result state injection.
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
  let bossShot=false,cacheShot=false,combatShot=false
  for(const input of bot.proof.inputs){
    await toTick(input.tick-1)
    if(input.upgrade){
      await move('idle')
      await expect(board).toHaveAttribute('data-survival-status','upgrade')
      if(input.upgrade.startsWith('evolve-')){
        await expect(page.getByText('Attack evolution',{exact:true})).toBeVisible()
        if(process.env.SURVIVAL_EVOLUTION_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_EVOLUTION_SCREENSHOT,animations:'disabled'})
      }
      if(input.upgrade.startsWith('mastery-')){
        await expect(page.getByText('Attack mastery',{exact:true})).toBeVisible()
        if(process.env.SURVIVAL_MASTERY_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_MASTERY_SCREENSHOT,animations:'disabled'})
      }
      await page.locator(`button[data-upgrade="${input.upgrade}"]`).click()
      await toTick(input.tick)
    }else if(input.move)await move(input.move)
    if(!cacheShot&&current>280&&current<420&&await board.locator('[data-survival-event="cache"]').count()){
      cacheShot=true
      if(process.env.SURVIVAL_CACHE_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_CACHE_SCREENSHOT})
    }
    if(!combatShot&&current>250&&current<650&&await board.locator('[data-survival-zone],[data-survival-feedback="defeat"]').count()){
      combatShot=true
      if(process.env.SURVIVAL_COMBAT_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_COMBAT_SCREENSHOT})
    }
    if(!bossShot&&current>680&&current<820&&await board.getByLabel('Alpha boss health').count()&&await board.locator('[data-survival-hazard]').count()){
      bossShot=true
      if(process.env.SURVIVAL_BOSS_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_BOSS_SCREENSHOT})
    }
  }
  await toTick(900)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified win')
  await page.clock.runFor(500)
  await expect(page.getByRole('heading',{name:'COMPLETED!',exact:true})).toBeVisible()
  await expect(page.getByText(new RegExp('Score: '+bot.s.score.toLocaleString('en-GB')))).toBeVisible()
})

test('real clock movement visibly animates',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/,r=>r.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.getByRole('button',{name:'Test Pokémon Survival',exact:true}).click()
  const player=page.locator('[data-survival-player]')
  await expect(player).toBeVisible()
  const before=await player.boundingBox()
  await page.keyboard.down('ArrowRight')
  await expect.poll(async()=> (await player.boundingBox())!.x).toBeGreaterThan(before!.x+60)
  await page.keyboard.up('ArrowRight')
})

test('compact evolution choices and orbiting attacks are playable and mastery enlarges the orbit',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/,r=>r.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name:'Test Survival Evolution',exact:true}).click()
  const board=page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  await expect(page.getByText('Attack evolution',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/Razor Leaf Orbit/})).toBeVisible()
  await page.getByRole('button',{name:/Razor Leaf Orbit/}).click()
  await page.clock.runFor(150)
  await expect(board.locator('[data-survival-orbit]')).toHaveCount(3)
  await expect(page.getByText('Attack mastery',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:/Specialise/}).click()
  await page.clock.runFor(150)
  await expect(board.locator('[data-survival-orbit]')).toHaveCount(4)
  const joystick=page.getByRole('button',{name:'Steering joystick'})
  await expect(joystick).toBeEnabled()
  expect((await joystick.boundingBox())!.y+(await joystick.boundingBox())!.height).toBeLessThanOrEqual(568)
  await expect(page.locator('[data-survival-evolution]')).toHaveText('Razor Leaf Orbit')
})

test('Endless uses elapsed time and waves, then settles the verified personal best without a failure title', async ({page})=>{
  test.setTimeout(120000)
  await page.setViewportSize({width:320,height:568})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/,r=>r.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name:'Test Pokémon Survival Endless',exact:true}).click()
  const board=page.locator('[data-survival-tick]')
  await expect(board).toBeVisible()
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  const elapsed=page.getByLabel('Elapsed time and wave')
  await expect(elapsed).toHaveText('0:00·Wave 1')
  await expect(page.getByRole('timer')).toHaveCount(0)
  await page.getByRole('button',{name:'Start',exact:true}).click()
  let wave2=false
  for(let i=0;i<60;i++){
    await page.clock.runFor(1500)
    const choice=page.getByRole('dialog',{name:'Choose upgrade'})
    if(await choice.isVisible())await choice.locator('button').first().click()
    if(await page.getByLabel('Survival result').textContent())break
    if((await elapsed.textContent())?.includes('Wave 2')){
      wave2=true
      if(process.env.SURVIVAL_ENDLESS_SCREENSHOT)await page.screenshot({path:process.env.SURVIVAL_ENDLESS_SCREENSHOT,animations:'disabled'})
    }
  }
  expect(wave2).toBe(true)
  await expect(page.getByLabel('Survival result')).toHaveText('Verified loss')
  await page.clock.runFor(400)
  await expect(page.getByRole('heading',{name:'Run complete',exact:false})).toBeVisible()
  await page.getByRole('button',{name:'Play Again',exact:true}).click()
  await expect(elapsed).toHaveText('0:00·Wave 1')
  expect(await page.getByLabel('Score and best score').textContent()).not.toBe('00')
})
