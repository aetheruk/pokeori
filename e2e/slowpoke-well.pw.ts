import { expect, test } from '@playwright/test'

test('Sleepy Slowpoke can be pushed through all three authored rooms on mobile', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.route('**/ui-test**', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true,"summary":{}}\n' })
    } else await route.continue()
  })
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', { name: 'Test grid appearance', exact: true }).click()
  await page.getByLabel('Grid variant').selectOption('slowpoke-well')
  const frame = page.locator('[data-grid-wall-frame]')
  const pokemon = frame.getByRole('img', { name: 'Slowpoke', exact: true })
  await expect(pokemon).toHaveCount(5)
  await expect(pokemon.first()).toHaveCSS('background-image', /SLOWPOKE\.png/)
  await expect(page.getByLabel('Room 1 of 3')).toBeVisible()
  const buttons = { u:'up', r:'right', d:'down', l:'left' } as const
  const follow = async (path:string) => {
    for (const step of path) {
      await page.getByRole('button', { name: 'Move '+buttons[step as keyof typeof buttons], exact:true }).click()
      await page.waitForTimeout(390)
    }
  }
  const screenshot = async (room: number) => {
    if (!process.env.SLOWPOKE_SCREENSHOT_DIR) return
    await frame.evaluate(async element => {
      const urls = [...element.querySelectorAll<HTMLElement>('*')].flatMap(node =>
        [...getComputedStyle(node).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1]),
      )
      await Promise.all([...new Set(urls)].map(async url => { const image = new Image(); image.src = url; await image.decode() }))
      await Promise.all([...element.querySelectorAll('img')].map(image => image.decode()))
    })
    await frame.screenshot({ path: process.env.SLOWPOKE_SCREENSHOT_DIR+'/room-'+room+'.png' })
  }
  await screenshot(1)
  await follow('lurrruulluluur')
  await expect(pokemon).toHaveCount(5)
  await follow('u')
  await expect(page.getByLabel('Room 2 of 3')).toBeVisible()
  await screenshot(2)
  await follow('drruurullulurrurrurru')
  await expect(page.getByLabel('Room 3 of 3')).toBeVisible()
  await expect(pokemon).toHaveCount(8)
  await screenshot(3)
  await follow('uruulrddluluuuurrururrrdrdrruu')
  await expect(page.getByText('Success', { exact:true })).toBeVisible()
})

test('second Slowpoke passage completes all three harder rooms on mobile', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/\.(mp3|wav|ogg|m4a)(\?|$)/, route => route.abort())
  await page.route('**/ui-test**', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ contentType: 'text/x-component', body: '0:{"a":"$@1","f":"","b":"development"}\n1:{"success":true,"summary":{}}\n' })
    } else await route.continue()
  })
  await page.goto('/ui-test')
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await page.getByRole('button', { name: 'Test grid appearance', exact: true }).click()
  await page.getByLabel('Grid variant').selectOption('slowpoke-well-2')
  const frame = page.locator('[data-grid-wall-frame]')
  const pokemon = frame.getByRole('img', { name:'Slowpoke', exact:true })
  const buttons = { u:'up', r:'right', d:'down', l:'left' } as const
  const paths = [
    'drruuuullrrddddlluuuluuuurrruurrrrrru',
    'rllddrruruurulllulurrrrrrrdrruruulllu',
    'urrrrurrdrrruuuuululdllllulluldluuulurru',
  ]
  for (const [i,path] of paths.entries()) {
    await expect(page.getByLabel(`Room ${i+1} of 3`)).toBeVisible()
    await expect(pokemon.first()).toHaveCSS('background-image', /SLOWPOKE\.png/)
    if (process.env.SLOWPOKE_SCREENSHOT_DIR) {
      await frame.screenshot({ path: process.env.SLOWPOKE_SCREENSHOT_DIR+'/deep-room-'+(i+1)+'.png' })
    }
    for (const step of path) {
      await page.getByRole('button', { name:'Move '+buttons[step as keyof typeof buttons], exact:true }).click()
      await page.waitForTimeout(390)
    }
  }
  await expect(page.getByText('Success', { exact:true })).toBeVisible()
})
