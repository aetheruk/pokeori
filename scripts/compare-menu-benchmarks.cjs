#!/usr/bin/env node
'use strict'
const {readFileSync}=require('node:fs')
const read=file=>readFileSync(file,'utf8').trim().split(/\n/).map(l=>JSON.parse(l))
const med=v=>{const a=v.filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);return a.length?Math.round((a[(a.length-1)>>1]+a[a.length>>1])/2):null}
const args=process.argv.slice(2)
if(args.length!==2) throw Error('scripts/compare-menu-benchmarks.cjs baseline.jsonl candidate.jsonl')
const [base,cand]=args.map(read)
const profile=x=>x.find(r=>r.kind==='run')
const a=profile(base),b=profile(cand)
if(!a||!b||a.profile!==b.profile||a.role!==b.role||JSON.stringify(a.throttle)!==JSON.stringify(b.throttle)) throw Error('Different benchmark conditions')
const key=r=>r.menu+' '+r.mode
const all=[...new Set([...base,...cand].filter(r=>r.menu).map(key))]
const table=all.map(k=>{
  const x=base.filter(r=>key(r)===k), y=cand.filter(r=>key(r)===k)
  const xf=x.filter(r=>r.ok), yf=y.filter(r=>r.ok)
  const before=med(xf.map(r=>r.usableMs)), after=med(yf.map(r=>r.usableMs))
  const tapped=xf.some(r=>r.tapToUsableMs!=null)&&yf.some(r=>r.tapToUsableMs!=null)
  const req=r=>['rsc','prefetch','game-api','action'].reduce((sum,t)=>sum+(r.counts?.[t]||0),0)
  return {
    path:k, passed:`${xf.length}/${x.length} → ${yf.length}/${y.length}`,
    before,after,deltaMs:before===null||after===null?null:after-before,
    tapBefore:tapped?med(xf.map(r=>r.tapToUsableMs)):null,tapAfter:tapped?med(yf.map(r=>r.tapToUsableMs)):null,
    readsBefore:med(xf.map(req)),readsAfter:med(yf.map(req)),
    http429:[...x,...y].flatMap(r=>r.requests||[]).filter(x=>x.status===429).length,
    errors:[...x,...y].filter(r=>r.error).map(r=>r.error),
  }
})
if(process.env.JSON==='1') console.log(JSON.stringify(table,null,2))
else console.table(table.map(({errors,...r})=>({...r,errors:errors.length})))
