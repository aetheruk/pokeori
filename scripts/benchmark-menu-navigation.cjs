#!/usr/bin/env node
/*
 * Local production-browser diagnostic. Never uses production or real accounts.
 * PROJECT=... CHROME_PATH=... ORIGIN=http://127.0.0.1:3112 LABEL=baseline node scripts/benchmark-menu-navigation.cjs
 * SAMPLES=3 PROFILE=mobile ROLE=player MENU_FILTER=box,dex,trainer-friends
 */
'use strict'
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { performance } = require('node:perf_hooks')
const project = path.resolve(process.env.PROJECT || path.join(__dirname, '..'))
const { chromium } = require(path.join(project, 'node_modules/playwright'))
const origin = new URL(process.env.ORIGIN || 'http://127.0.0.1:3112')
if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) throw new Error('Loopback only')
const fixturePath = process.env.FIXTURE || '/tmp/pokeori-csp-fixture.json'
const role = process.env.ROLE || 'player'
const account = JSON.parse(readFileSync(fixturePath, 'utf8')).users.find(u => u.role === role)
if (!account || !account.email.endsWith('@example.test')) throw new Error('Synthetic fixture account required')
const trainerName = account.trainerName || account.email.split('@')[0]
const label = process.env.LABEL || 'unlabelled'
const samples = Number(process.env.SAMPLES || 1)
const profile = process.env.PROFILE || 'local'
const limit = Number(process.env.STEP_TIMEOUT || 10000)
const only = new Set((process.env.MENU_FILTER || '').split(',').filter(Boolean))
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const emit = data => process.stdout.write(JSON.stringify({label, profile, role, ...data}) + '\n')
const shown = loc => loc.filter({visible:true}).first()
const txt = (p, name) => shown(p.getByText(name, {exact: typeof name === 'string'}))
const btn = (p, name) => shown(p.getByRole('button', {name, exact: typeof name === 'string'}))
const field = (p, placeholder) => shown(p.getByPlaceholder(placeholder, {exact: true}))
const nav = p => shown(p.getByRole('navigation', {name: 'Game sections'}))
const link = (p, href) => shown(p.locator(`a[href="${href}"]`))
const navLink = (p, href) => shown(nav(p).locator(`a[href="${href}"]`))
const heading = (p, name) => shown(p.getByRole('heading', {name, exact: typeof name === 'string'}))
const any = (...locators) => shown(locators.reduce((a,b) => a.or(b)))
const menu = [
  {id:'trainer',href:'/game',ready:p=>btn(p,'Customize trainer card')},
  {id:'box',href:'/game/pokemon',ready:p=>btn(p,/^Audit sample /)},
  {id:'inventory',href:'/game/inventory',ready:p=>field(p,'Search items')},
  {id:'artisan',href:'/game/artisan',ready:p=>shown(p.getByRole('navigation',{name:'Recipe navigation'}))},
  {id:'dex',href:'/game/dex',ready:p=>heading(p,/^Pokedex\s*[0-9,]+\/[0-9,]+$/i)},
  {id:'pokedex',href:'/game/pokedex',from:'/game/dex',ready:p=>any(p.locator('[aria-label="Pokédex records"]'),btn(p,/Unknown Pokémon #[0-9]+/))},
  {id:'movedex',href:'/game/movedex',from:'/game/dex',ready:p=>any(heading(p,/^No known TMs yet$|^No moves recorded yet$|^No records match$/),p.locator('section[aria-label$=" list"] button'))},
  {id:'abilitydex',href:'/game/abilitydex',from:'/game/dex',ready:p=>any(heading(p,/^No registered abilities match$|^No ability records match$/),p.locator('section[aria-label="Ability records"] button'))},
  {id:'carddex',href:'/game/tcg',from:'/game/dex',ready:p=>any(txt(p,'No binders recorded yet'),txt(p,'No cards match this view'),btn(p,/^Uncollected card, slot [0-9]+$|^View .+ card \S+$/i))},
]
const explore = {id:'explore',href:'/game/explore',ready:p=>shown(p.locator('[data-explore-ready="true"]'))}
const trainerSections = [
  {id:'trainer-trainers',section:'trainers',button:'Trainers',ready:p=>field(p,'Trainer name')},
  {id:'trainer-friends',section:'friends',button:'Friends',ready:p=>any(txt(p,/No friends yet/),btn(p,/View .* trainer profile/),txt(p,'Wants to be your friend'))},
  {id:'trainer-gift',section:'gift',button:'Mystery Gift',ready:p=>field(p,'XXXX-XXXX-XXXX')},
  {id:'trainer-rankings',section:'rankings',button:'Rankings',ready:p=>any(txt(p,'No ranked PvP battles have been recorded yet.'),txt(p,/^Rating [0-9,.]+$/))},
  {id:'trainer-decks',section:'decks',button:'TCG Decks',gated:true,ready:p=>any(txt(p,'Trading Card Game'),txt(p,'Turn 15 Energy Type'))},
  {id:'trainer-events',section:'events',button:'Events',gated:true,ready:p=>any(heading(p,'Events'))},
].map(x=>({...x,href:'/game?section='+x.section}))
const byHref = new Map([explore,...menu].map(x=>[x.href,x]))
const wanted = x => !only.size || only.has(x.id)

function requestKind(req) {
  const url = new URL(req.url())
  if (url.origin !== origin.origin) return undefined
  const headers = req.headers()
  if (headers.rsc === '1') return headers['next-router-prefetch'] || headers['next-router-segment-prefetch'] ? 'prefetch' : 'rsc'
  if (url.pathname.startsWith('/api/game/')) return 'game-api'
  if (headers['next-action']) return 'action'
  if (req.isNavigationRequest()) return 'document'
  if (req.resourceType() === 'script') return 'script'
  if (req.resourceType() === 'image') return 'image'
  return 'other'
}
const h = href => new URL(href, origin).href
function matchURL(url, href) {
  const target = new URL(href, origin)
  return url.pathname === target.pathname && url.search === target.search
}

async function run(browser, n) {
  const ctx = await browser.newContext({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2,
    serviceWorkers: process.env.WORKER === 'allow' ? 'allow' : 'block',
  })
  try {
    const login = await ctx.request.post(h('/api/users/login'), {data:{email:account.email,password:'isolated-csp-browser-password-123'}})
    if (!login.ok()) throw new Error('Login failed: '+login.status())
    const body = await login.json()
    if (!body.token) throw new Error('Login response had no token')
    await ctx.addCookies([{ name:'payload-token',value:body.token,url:origin.origin,httpOnly:true,sameSite:'Lax'}])
    const page = await ctx.newPage()
    page.setDefaultTimeout(limit)
    page.setDefaultNavigationTimeout(limit)
    if (profile !== 'local') {
      const cdp = await ctx.newCDPSession(page)
      const latency = Number(process.env.LATENCY_MS || 90)
      const down = Number(process.env.DOWN_KBPS || 10000)
      const up = Number(process.env.UP_KBPS || 3000)
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:down*125,uploadThroughput:up*125,connectionType:'cellular4g'})
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.CPU_RATE || 2)})
    }
    await page.addInitScript(() => {
      window.__pokeBenchClicks = []
      window.addEventListener('click', () => {
        window.__pokeBenchClicks.push(performance.now())
      }, true)
    })
    let current
    const inflight = new Map()
    let sequence = 0
    const notices = []
    page.on('pageerror', e=>notices.push({error:e.message,at:performance.now()}))
    page.on('request', req => {
      const kind = requestKind(req)
      if (!kind) return
      const url = new URL(req.url())
      const key = kind === 'game-api' ? url.pathname+url.search : url.pathname
      const row = {id:++sequence,kind,path:key,method:req.method(),at:performance.now()}
      inflight.set(req,row)
      if (current) current.requests.push(row)
    })
    page.on('response', res => {
      const row = inflight.get(res.request())
      if (row) { row.status = res.status(); row.responseAt = performance.now() }
    })
    page.on('requestfailed', req => { const row=inflight.get(req); if(row) {row.failed=req.failure()?.errorText; inflight.delete(req)} })
    page.on('requestfinished', req => { const row=inflight.get(req); if (row) { row.doneAt=performance.now(); inflight.delete(req) } })

    const ready = async target => {
      await page.waitForURL(url => matchURL(url,target.href),{waitUntil:'commit',timeout:limit})
      await target.ready(page).waitFor({state:'visible',timeout:limit})
    }
    const home = async (target, typed = false) => {
      if (matchURL(new URL(page.url()),target.href)) return ready(target)
      if (typed) await page.goto(h(target.href), {waitUntil:'commit'})
      else await navLink(page,target.href).tap()
      await ready(target)
    }
    const visit = async (target, activate, measureNavigation = true) => {
      const priorClicks = measureNavigation ? await page.evaluate(()=>window.__pokeBenchClicks?.length || 0).catch(()=>0) : 0
      const start = performance.now()
      const prior = [...inflight.values()].filter(x=>['prefetch','rsc','action','game-api','script'].includes(x.kind)).map(x=>({kind:x.kind,path:x.path,startedBeforeMs:Math.round(start-x.at)}))
      current = {requests:[]}
      try {
        await activate()
        await ready(target)
        const stop = performance.now()
        const detail = await page.evaluate(prior => {
          const now=performance.now()
          const click = window.__pokeBenchClicks?.[prior]
          return {tapToUsableMs:click!==undefined?Math.round(now-click):null}
        },priorClicks).catch(()=>({tapToUsableMs:null}))
        return {ok:true, usableMs:Math.round(stop-start), ...detail, stop, prior}
      } catch(error) {
        return {ok:false,error:String(error.message).slice(0,380),stop:performance.now(),prior}
      } finally {
        const record=current
        current=null
        // Exclude leftovers from later navigation; timestamps after the marker are useful
        // for checking when background reads complete but not charged to usableMs.
        record.startedAt=start
        target.sample=record
      }
    }
    async function measure(target, mode, activate) {
      const result = await visit(target, activate, mode!=='deep-link'&&mode!=='cold-open')
      const tracked = target.sample
      const cutoff = result.stop
      const rows=tracked.requests.filter(x=>x.at<=cutoff)
      const counts=Object.fromEntries([...new Set(rows.map(x=>x.kind))].map(k=>[k,rows.filter(x=>x.kind===k).length]))
      const requests=rows.filter(x=>['prefetch','rsc','game-api','action','document'].includes(x.kind)||x.status>=400).map(x=>({
        kind:x.kind,path:x.path,method:x.method,t:Math.round(x.at-tracked.startedAt),
        status:x.status??null,ttfb:x.responseAt?Math.round(x.responseAt-x.at):null,
        duration:x.doneAt?Math.round(x.doneAt-x.at):null,failed:x.failed??null,
      }))
      delete result.stop
      emit({trial:n,menu:target.id,mode,url:target.href,...result,counts,requests,pageErrors:notices.filter(x=>x.at>=tracked.startedAt && x.at<=cutoff).map(x=>x.error)})
      return result.ok
    }
    if (!await measure(explore,'cold-open',()=>page.goto(h(explore.href),{waitUntil:'commit'}))) return
    for (const target of menu.filter(wanted)) {
      const source=byHref.get(target.from || explore.href)
      let firstOK=false
      for (const mode of ['first','warm']) {
        if (mode==='warm'&&!firstOK) break
        try { await home(source) } catch(error) {
          emit({trial:n,menu:target.id,mode,ok:false,error:'Source '+source.href+': '+String(error.message).slice(0,320)})
          await home(explore,true).catch(()=>{})
          break
        }
        const ok=await measure(target,mode,()=> (target.from ? link(page,target.href) : navLink(page,target.href)).tap())
        if (mode==='first') firstOK=ok
      }
    }
    if (wanted(explore)) {
      // Explore was the startup screen; this measures a genuine warm switch.
      await home(byHref.get('/game')).catch(()=>home(byHref.get('/game'),true))
      await measure(explore,'warm',()=>navLink(page,explore.href).tap())
    }
    const trainer=byHref.get('/game')
    for (const target of trainerSections.filter(wanted)) {
      let firstOK=false
      for (const mode of ['first','warm']) {
        if (mode==='warm'&&!firstOK) break
        await home(explore).catch(()=>home(explore,true))
        await home(trainer).catch(()=>home(trainer,true))
        const drawer = page.getByRole('dialog', {name:trainerName, exact:true})
        if (!await drawer.isVisible()) {
          try {
            await shown(page.getByRole('button', {name:trainerName, exact:true}).and(page.locator('#game-content .min-h-20 button'))).tap({timeout:5000})
          } catch(error) {
            emit({trial:n,menu:target.id,mode,ok:false,error:'Trainer drawer: '+String(error.message).slice(0,270)})
            await home(explore,true).catch(()=>{})
            break
          }
        }
        const button=shown(drawer.getByRole('button',{name:target.button,exact:true}))
        if (target.gated && !await button.isVisible()) {
          emit({trial:n,menu:target.id,mode,skipped:true,reason:'not available for this synthetic user'})
          // Return to a known route to dismiss the open modal before the next trial.
          await home(explore,true)
          break
        }
        const ok=await measure(target,mode,()=>button.tap())
        if(mode==='first') firstOK=ok
      }
    }
    if (process.env.DEEP_LINKS==='1') {
      for (const target of [...menu,...trainerSections].filter(wanted).filter(x=>!x.gated)) {
        await measure(target,'deep-link',()=>page.goto(h(target.href),{waitUntil:'commit'}))
      }
    }
  } finally {
    await ctx.close()
  }
}

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage']})
  try {
    emit({kind:'run',samples,viewport:'390x844 touch Chromium',throttle:profile==='local'?null:{latencyMs:Number(process.env.LATENCY_MS||90),downKbps:Number(process.env.DOWN_KBPS||10000),upKbps:Number(process.env.UP_KBPS||3000),cpuRate:Number(process.env.CPU_RATE||2)}})
    for(let n=0;n<samples;n++) {
      if(n) await wait(Number(process.env.TRIAL_GAP_MS||3000))
      await run(browser,n)
    }
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
