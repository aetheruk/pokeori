#!/usr/bin/env node
/*
 * Local production-browser diagnostic. Never uses production or real accounts.
 * PROJECT=... CHROME_PATH=... ORIGINS=baseline=http://127.0.0.1:3112,targeted=http://127.0.0.1:3113 \
 * SAMPLES=6 PROFILE=mobile MENU_FILTER=box,trainer-friends node paired-menus.cjs
 * Fresh contexts; alternating candidate/master order; loopback only and synthetic accounts.
 * Wire-completion intervals are diagnostics, not guaranteed causal server/render boundaries.
 */
'use strict'
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { performance } = require('node:perf_hooks')
const project = path.resolve(process.env.PROJECT || path.join(__dirname, '..'))
const { chromium } = require(path.join(project, 'node_modules/playwright'))
const originSpecs = (process.env.ORIGINS || 'baseline=http://127.0.0.1:3112,candidate=http://127.0.0.1:3113').split(',')
const variants = originSpecs.map(spec => {
  const split=spec.indexOf('=')
  const label=spec.slice(0,split)
  const origin=new URL(spec.slice(split+1))
  if (split===-1 || !label || !['127.0.0.1','localhost','[::1]'].includes(origin.hostname)) throw Error('Use labelled loopback origins only')
  return {label,origin}
})
const fixturePath = process.env.FIXTURE || '/tmp/pokeori-csp-fixture.json'
const role = process.env.ROLE || 'player'
const accounts = JSON.parse(readFileSync(fixturePath, 'utf8')).users.filter(u => u.role === role)
if (!accounts.length || accounts.some(u => !u.email.endsWith('@example.test'))) throw new Error('Synthetic fixture account required')
const samples = Number(process.env.SAMPLES || 6)
const profile = process.env.PROFILE || 'mobile'
const limit = Number(process.env.STEP_TIMEOUT || 18000)
const only = new Set((process.env.MENU_FILTER || '').split(',').filter(Boolean))
const maxSync = Number(process.env.MAX_SYNC_PER_WINDOW || 22)
const syncWindowMs = 62_000
const userStarts = new Map()
const ipStarts = []
const seed = Number(process.env.ORDER_SEED || 20261220)
let label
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
  {id:'abilitydex',href:'/game/abilitydex',from:'/game/dex',ready:p=>any(heading(p,/^No registered abilities yet$|^No registered abilities match$|^No ability records match$/),p.locator('section[aria-label="Ability records"] button'))},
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

function requestKind(req, origin) {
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

function order(items,n) {
  let state=(seed+n*0x9e3779b9)>>>0
  const shuffled=items.slice()
  for(let i=shuffled.length-1;i>0;i--) {
    state=(Math.imul(state,1664525)+1013904223)>>>0
    const j=state%(i+1)
    ;[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]
  }
  return shuffled
}
const prune = starts => { while(starts[0] < performance.now()-syncWindowMs) starts.shift() }
async function guard(account, n, next, reserve=8) {
  const seen = userStarts.get(account.email) || []
  userStarts.set(account.email,seen)
  for (let paused=false;;paused=true) {
    prune(seen);prune(ipStarts)
    const delays = []
    if(seen.length+reserve>maxSync) delays.push(syncWindowMs-(performance.now()-seen[seen.length+reserve-maxSync-1]))
    if(ipStarts.length+reserve>100) delays.push(syncWindowMs-(performance.now()-ipStarts[ipStarts.length+reserve-101]))
    if(!delays.length) return paused
    const ms=Math.max(100,...delays.map(x=>x+100))
    emit({kind:'budget-wait',trial:n,next,ms:Math.round(ms),usedSync:seen.length})
    await wait(ms)
  }
}

async function run(browser, n, variant, selected) {
  const {origin}=variant
  label=variant.label
  const group=[...(selected||[])].sort().join(',')||'all'
  const account=accounts[n%accounts.length]
  const trainerName=account.trainerName||account.email.split('@')[0]
  const h=href=>new URL(href,origin).href
  const matchURL=(url,href)=>{const target=new URL(href,origin);return url.pathname===target.pathname&&url.search===target.search}
  await guard(account,n,'cold-open')
  const ctx = await browser.newContext({
    viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2,
    serviceWorkers:'block',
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
      performance.setResourceTimingBufferSize(2500)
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
      const kind = requestKind(req,origin)
      if (!kind) return
      const url = new URL(req.url())
      if(kind==='game-api'&&url.pathname==='/api/game/sync') {userStarts.get(account.email).push(performance.now());ipStarts.push(performance.now())}
      const key = kind === 'game-api' ? url.pathname+url.search : url.pathname
      const row = {id:++sequence,kind,path:key,method:req.method(),at:performance.now()}
      inflight.set(req,row)
      if (current) current.requests.push(row)
    })
    page.on('response', res => {
      const row = inflight.get(res.request())
      if (row) { row.status = res.status(); row.responseAt = performance.now(); row.serverTiming=res.headers()['server-timing']??null }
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
          const tapToUsableMs=click===undefined?null:Math.round(now-click)
          if(click===undefined) return {tapToUsableMs}
          const post=performance.getEntriesByType('resource').filter(r=>r.startTime>=click&&r.responseEnd<=now)
          const app=post.filter(r=>{const u=new URL(r.name);return u.origin===location.origin&&(u.searchParams.has('_rsc')||u.pathname.startsWith('/api/game/')||r.name.split('?')[0]===location.origin+location.pathname)})
          const scripts=post.filter(r=>r.initiatorType==='script'||new URL(r.name).pathname.startsWith('/_next/static/chunks/'))
          const lastAppResponseMs=app.length?Math.round(Math.max(...app.map(r=>r.responseEnd))-click):null
          return {tapToUsableMs,lastAppResponseMs,afterLastAppResponseMs:lastAppResponseMs==null?null:tapToUsableMs-lastAppResponseMs,lastScriptResponseMs:scripts.length?Math.round(Math.max(...scripts.map(r=>r.responseEnd))-click):null}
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
        duration:x.doneAt?Math.round(x.doneAt-x.at):null,failed:x.failed??null,serverTiming:x.serverTiming,
      }))
      delete result.stop
      const pageErrors=notices.filter(x=>x.at>=tracked.startedAt&&x.at<=cutoff).map(x=>x.error)
      const lastDataDone=rows.filter(x=>['rsc','action','game-api'].includes(x.kind)&&x.doneAt&&x.doneAt<=cutoff).reduce((last,x)=>Math.max(last,x.doneAt),0)
      const latestDataEndMs=lastDataDone?Math.round(lastDataDone-tracked.startedAt):null
      const rateLimited=rows.some(x=>x.status===429)
      emit({trial:n,group,menu:target.id,mode,url:target.href,...result,rateLimited,latestDataEndMs,afterLatestDataEndMs:latestDataEndMs!=null?result.usableMs-latestDataEndMs:null,counts,requests,pageErrors})
      return result.ok
    }
    if (!await measure(explore,'cold-open',()=>page.goto(h(explore.href),{waitUntil:'commit'}))) return
    for (const target of order(menu.filter(wanted).filter(x=>!selected||selected.has(x.id)),n)) {
      await guard(account,n,target.id)
      const source=byHref.get(target.from || explore.href)
      let firstOK=false
      for (const mode of ['first','warm']) {
        if (mode==='warm'&&!firstOK) break
        try { await home(source) } catch(error) {
          emit({trial:n,group,menu:target.id,mode,ok:false,error:'Source '+source.href+': '+String(error.message).slice(0,320)})
          await home(explore,true).catch(()=>{})
          break
        }
        const ok=await measure(target,mode,()=> (target.from ? link(page,target.href) : navLink(page,target.href)).tap())
        if (mode==='first') firstOK=ok
      }
    }
    if (wanted(explore)&&(!selected||selected.has(explore.id))) {
      await guard(account,n,'explore-warm')
      // Explore was the startup screen; this measures a genuine warm switch.
      await home(byHref.get('/game')).catch(()=>home(byHref.get('/game'),true))
      await measure(explore,'warm',()=>navLink(page,explore.href).tap())
    }
    const trainer=byHref.get('/game')
    for (const target of order(trainerSections.filter(wanted).filter(x=>!selected||selected.has(x.id)),n+700)) {
      await guard(account,n,target.id,5)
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
            emit({trial:n,group,menu:target.id,mode,ok:false,error:'Trainer drawer: '+String(error.message).slice(0,270)})
            await home(explore,true).catch(()=>{})
            break
          }
        }
        const button=shown(drawer.getByRole('button',{name:target.button,exact:true}))
        if (target.gated && !await button.isVisible()) {
          emit({trial:n,group,menu:target.id,mode,skipped:true,reason:'not available for this synthetic user'})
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
        await guard(account,n,target.id,4)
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
    const throttle=profile==='local'?null:{latencyMs:Number(process.env.LATENCY_MS||90),downKbps:Number(process.env.DOWN_KBPS||10000),upKbps:Number(process.env.UP_KBPS||3000),cpuRate:Number(process.env.CPU_RATE||2)}
    for(const variant of variants) {label=variant.label;emit({kind:'run',samples,viewport:'390x844 touch Chromium',throttle,orderSeed:seed,accounts:accounts.length})}
    const eligible=[...menu,...trainerSections].filter(wanted).map(x=>x.id)
    if(wanted(explore)) eligible.push(explore.id)
    const groupSize=Math.max(1,Number(process.env.TARGETS_PER_CONTEXT||eligible.length||1))
    const groups=[]
    for(let i=0;i<eligible.length;i+=groupSize) groups.push(new Set(eligible.slice(i,i+groupSize)))
    if(!groups.length) groups.push(new Set())
    for(let n=0;n<samples;n++) {
      for (const group of order(groups,n+1700)) {
        const seq=n%2?variants.slice().reverse():variants
        for(const variant of seq) await run(browser,n,variant,group)
      }
    }
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
