#!/usr/bin/env node
'use strict'
const {readFileSync}=require('node:fs')
const [file,base='baseline',candidate='targeted']=process.argv.slice(2)
if(!file) throw Error('compare-paired-menus.cjs paired.jsonl [baseline label] [candidate label]')
const rows=readFileSync(file,'utf8').trim().split(/\n/).map(l=>JSON.parse(l))
const headers=rows.filter(r=>r.kind==='run')
const xh=headers.find(r=>r.label===base),yh=headers.find(r=>r.label===candidate)
if(!xh||!yh||JSON.stringify(xh.throttle)!==JSON.stringify(yh.throttle)||xh.viewport!==yh.viewport||xh.orderSeed!==yh.orderSeed||xh.role!==yh.role) throw Error('Missing runs or profiles differ')
const median=ns=>{const n=ns.filter(Number.isFinite).sort((a,b)=>a-b);return n.length?Math.round((n[n.length>>1]+n[(n.length-1)>>1])/2):null}
const keys=[...new Set(rows.filter(r=>r.menu).map(r=>r.menu+' '+r.mode))]
const metrics=process.env.METRICS==='1'?'metrics':'table'
const output=keys.map(k=>{
  const q=rows.filter(r=>r.menu+' '+r.mode===k&&[base,candidate].includes(r.label))
  // Group matching context/pair identifiers; cold open is repeated once per target group.
  const suffix=r=>[r.trial,r.group??'all'].join(':')
  const valid=r=>r.ok&&!r.rateLimited&&!r.pageErrors?.length&&!r.requests?.some(x=>['document','rsc','action','game-api'].includes(x.kind)&&x.status>=400)
  const take=variant=>new Map(q.filter(r=>r.label===variant&&valid(r)).map(r=>[suffix(r),r]))
  const a=take(base),b=take(candidate)
  const paired=[...a].filter(([id])=>b.has(id)).map(([id,r])=>[r,b.get(id)])
  const field=k.endsWith(' cold-open')||k.endsWith(' deep-link')?'usableMs':'tapToUsableMs'
  // Real app tap history can be unavailable on full document navigation. Do not mix it
  // with harness wall times; use matched wall times instead when no pair has both markers.
  const t=paired.filter(([x,y])=>Number.isFinite(x[field])&&Number.isFinite(y[field]))
  const matched=t.length?t:paired
  const keyField=t.length?field:'usableMs'
  const nums=matched.map(([x,y])=>y[keyField]-x[keyField])
  const req=r=>['rsc','prefetch','game-api','action'].reduce((n,k)=>n+(r.counts?.[k]||0),0)
  const [lo,hi]=nums.length?[Math.min(...nums),Math.max(...nums)]:[null,null]
  return {menu:k,pairs:matched.length,metric:keyField,before:median(matched.map(([x])=>x[keyField])),after:median(matched.map(([,y])=>y[keyField])),pairedDelta:median(nums),range:nums.length?`${lo}..${hi}`:null,wins:nums.filter(x=>x<0).length,readsBefore:median(matched.map(([x])=>req(x))),readsAfter:median(matched.map(([,y])=>req(y))),bad:q.filter(r=>!r.skipped&&!valid(r)).length,
    latestDataBefore:median(matched.map(([x])=>x.latestDataEndMs)),latestDataAfter:median(matched.map(([,y])=>y.latestDataEndMs)),
    renderTailBefore:median(matched.map(([x])=>x.afterLatestDataEndMs)),renderTailAfter:median(matched.map(([,y])=>y.afterLatestDataEndMs))}
})
// Opt-in gate for repeated runs of the same synthetic mobile fixture.
// Require both a meaningful absolute delay and a relative regression.
if (process.env.PERF_GATE === '1') {
  if (!output.length || output.some(row =>
    row.bad || row.pairs < 3 || !Number.isFinite(row.pairedDelta) ||
    row.pairedDelta > Math.max(25, row.before * 0.1)
  )) {
    console.error('Menu regression or insufficient valid measurements')
    process.exitCode = 1
  }
}
if(process.env.JSON==='1') console.log(JSON.stringify(output,null,2))
else console.table(metrics==='table'?output.map(({latestDataBefore,latestDataAfter,renderTailBefore,renderTailAfter,...item})=>item):output)
