import { expect, test, type Page } from '@playwright/test'
async function open(page:Page,width=390,height=844){
  await page.setViewportSize({width,height})
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/,r=>r.abort())
  await page.goto('/ui-test')
  await page.addStyleTag({content:'nextjs-portal{display:none!important}'})
  await page.clock.install()
  await page.getByRole('button',{name:'Test Pokémon Ring Battle',exact:true}).click()
  const board=page.locator('[data-ring-playing]')
  await expect(board).toBeVisible()
  await expect(board.locator('[data-ring-id]')).toHaveCount(6)
  await page.evaluate(async()=>{
    const urls=new Set<string>()
    for(const el of document.querySelectorAll('[data-ring-playing] *')){const bg=getComputedStyle(el).backgroundImage;const m=bg.match(/url\(["']?([^"')]+)["']?\)/);if(m)urls.add(m[1]!)}
    await Promise.all(Array.from(urls,url=>new Promise<void>((resolve,reject)=>{const img=new window.Image();img.onload=()=>resolve();img.onerror=()=>reject(new Error('Missing ring art '+url));img.src=url})))
  })
  return board
}
test('mobile aim and simultaneous launches, dual native types',async({page})=>{
  const board=await open(page)
  const piece=board.locator('[data-ring-id="0:0"]')
  const rivals=board.locator('[data-ring-id^="1:"]')
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  if(process.env.RING_READY_SCREENSHOT)await page.screenshot({path:process.env.RING_READY_SCREENSHOT,animations:'disabled'})
  const a=(await piece.boundingBox())!,b=(await board.boundingBox())!,r=await rivals.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().y))
  const x=a.x+a.width/2,y=a.y+a.height/2
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+b.width/360*65,{steps:4})
  await expect(page.getByLabel('Launch power')).toBeVisible()
  if(process.env.RING_AIM_SCREENSHOT)await page.screenshot({path:process.env.RING_AIM_SCREENSHOT,animations:'disabled'})
  await page.mouse.up();await page.clock.runFor(220)
  await expect(board).toHaveAttribute('data-ring-playing','true')
  expect((await piece.boundingBox())!.y).toBeLessThan(a.y)
  expect((await rivals.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().y))).some((y,i)=>y>r[i]!+2)).toBe(true)
  if(process.env.RING_LAUNCH_SCREENSHOT)await page.screenshot({path:process.env.RING_LAUNCH_SCREENSHOT,animations:'disabled'})
  await page.clock.runFor(5500)
  await expect(board).toHaveAttribute('data-ring-playing','false')
  await expect(board).toHaveAttribute('data-ring-turn','2')
  const bulb=board.locator('[data-ring-id="0:2"]')
  await bulb.click()
  await page.getByRole('button',{name:'poison',exact:true}).click()
  await expect(page.getByRole('button',{name:'poison',exact:true})).toHaveAttribute('aria-pressed','true')
})
test('small viewport fits and all-out match settles and restarts',async({page})=>{
  const board=await open(page,320,568)
  const rect=(await board.boundingBox())!
  expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.x+rect.width).toBeLessThanOrEqual(320)
  expect(rect.y+rect.height).toBeLessThanOrEqual(568)
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  for(let i=0;i<7;i++){
    if(await page.getByLabel('Ring battle result').textContent())break
    const p=board.locator('[data-ring-id^="0:"]').first()
    if(await p.count()===0)break
    await p.focus();await page.keyboard.press('ArrowDown');for(let j=0;j<4;j++)await page.keyboard.press('+');await page.keyboard.press('Enter')
    await page.clock.runFor(6500)
  }
  await expect(page.getByLabel('Ring battle result')).toHaveText(/Verified (lost|draw|won)/)
  await page.getByRole('button',{name:'Play Again',exact:true}).click()
  await expect(board.locator('[data-ring-id]')).toHaveCount(6)
  await expect(board).toHaveAttribute('data-ring-turn','1')
})
test('real touch launches once and cancellation preserves the turn',async({page,browserName})=>{
  test.skip(browserName!=='chromium','CDP touch event test')
  const board=await open(page)
  const b=(await board.boundingBox())!,p=(await board.locator('[data-ring-id="0:0"]').boundingBox())!
  const x=p.x+p.width/2,y=p.y+p.height/2
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  await page.clock.pauseAt(new Date((await page.evaluate(()=>Date.now()))+100))
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+b.width/360*60,id:1}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await expect(board).toHaveAttribute('data-ring-turn','1')
  await expect(board).toHaveAttribute('data-ring-playing','false')
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:2}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+b.width/360*60,id:2}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.clock.runFor(5500)
  await expect(board).toHaveAttribute('data-ring-turn','2')
})
