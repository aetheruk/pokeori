import { test } from 'bun:test'
import { strict as assert } from 'node:assert'
import type { Payload } from 'payload'
import type { RunEconomyActionOptions, EconomyTransactionContext } from '../../src/utilities/economy/transactions'

// Only run against the CI-owned disposable database. Bun's normal test
// preload resolves the server-only marker for direct server-module testing;
// production Next builds still enforce the marker.
const optedIn=process.env.POKEORI_DEFENCE_MONGO_SMOKE==='1'
test.skipIf(!optedIn)('isolated Mongo defence entry transaction and replay', async () => {
// Fail closed outside the fresh, isolated CI database. No live account can
// ever be used for this destructive integration test.
assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted')
assert.equal(process.env.DATABASE_URI, 'mongodb://127.0.0.1:27028/pokeori_standalone_test?replicaSet=audit-rs&directConnection=true')
assert.equal(process.env.REDIS_URL, 'redis://127.0.0.1:6399/14')

const { getPayload } = await import('payload')
const { default: config } = await import('../../src/payload.config')
const { getGameById } = await import('../../src/data/games')
const { beginDefenceEntry, readUnsettledDefenceEntry } = await import('../../src/utilities/research/tower-defence-entry')
const { runEconomyAction, createEconomyRequestId } = await import('../../src/utilities/economy/transactions')

const payload = await getPayload({ config })
const prefix = `defence-fixture-${Date.now()}`
const trainer = await payload.create({collection:'users',overrideAccess:true,data:{email:`${prefix}@example.test`,password:'isolated-defence-test-password-123',trainerName:prefix}})
const encounter=getGameById('berry-defence-test')!
const count=async()=> (await payload.count({collection:'pokemon',where:{user:{equals:trainer.id}},overrideAccess:true})).totalDocs
try {
  const ids:string[]=[]
  for(let index=0;index<6;index++){
    const p=await payload.create({collection:'pokemon',overrideAccess:true,data:{user:trainer.id,originalTrainer:trainer.id,speciesId:19,formId:'19',name:'Rattata',level:5,identified:true}})
    ids.push(p.id)
  }
  assert.equal(await count(),6)
  // Use the real Mongo transaction infrastructure, with an injected failure
  // after two deletes have executed inside the transaction.
  const failAfterTwoDeletes=async<T>(options:RunEconomyActionOptions,operation:(ctx:EconomyTransactionContext)=>Promise<T>)=>{
    return runEconomyAction(options,async ctx=>{
      let calls=0
      const injected=new Proxy(ctx.payload,{
        get(target,prop,receiver){
          if(prop==='delete')return async(args:any)=>{
            if(args.collection==='pokemon'&&++calls===3)throw Error('injected roster failure')
            return target.delete(args)
          }
          return Reflect.get(target,prop,receiver)
        },
      }) as Payload
      return operation({...ctx,payload:injected})
    })
  }
  await assert.rejects(beginDefenceEntry(payload,trainer.id,encounter,ids,{runTransaction:failAfterTwoDeletes}),/injected roster failure/)
  assert.equal(await count(),6,'partial deletes rolled back')
  assert.equal(await readUnsettledDefenceEntry(payload,trainer.id),null)
  const entered=await beginDefenceEntry(payload,trainer.id,encounter,ids)
  assert.ok(entered.success)
  assert.equal(entered.state.roundData.roster.length,6)
  assert.equal(await count(),0,'all six were consumed once')
  const recovered=await beginDefenceEntry(payload,trainer.id,encounter,ids)
  assert.deepEqual(recovered,entered,'repeat restores the committed receipt')
  assert.equal(await count(),0)
  await runEconomyAction({payload,userId:trainer.id,action:'settle-game',requestId:createEconomyRequestId(`game:complete-result:${trainer.id}:${encounter.id}:${entered.state.startTime}`)},async()=>({success:true}))
  assert.equal(await readUnsettledDefenceEntry(payload,trainer.id),null)
  assert.equal((await beginDefenceEntry(payload,trainer.id,encounter,ids)).success,false,'settled entry cannot open again')
  console.log('Defence actual Mongo rollback, consumption, recovery, and settlement replay verified.')
} finally {
  await payload.delete({collection:'economy-action-receipts',where:{user:{equals:trainer.id}},overrideAccess:true})
  await payload.delete({collection:'pokemon',where:{user:{equals:trainer.id}},overrideAccess:true})
  await payload.delete({collection:'users',id:trainer.id,overrideAccess:true})
  await payload.destroy()
}
})
