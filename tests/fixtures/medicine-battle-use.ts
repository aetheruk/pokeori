import { expect, mock } from 'bun:test'
import {makeBattlePokemon, makePveBattleState} from '../helpers/battle-fixtures'

const a = makeBattlePokemon({id:'a',moveUsesRemaining:1,friendship:205,currentHp:10})
const b = makeBattlePokemon({id:'b',moveUsesRemaining:0,currentHp:100})
const state = makePveBattleState({playerTeam:[a,b],config:{movesPerBattle:5,itemsPerBattle:10},economyActionId:'test-medicine'})
let inventory:Record<string,number> = {ether:3,elixir:1,'energy-root':2}
let storedFriendship = 205
let trainerLevel = 38
const payload = {
  findByID: async () => ({id:'a',user:'player-1',friendship:storedFriendship}),
  update: async (args:any) => { storedFriendship=args.data.friendship },
}
mock.module('payload',()=>({getPayload:async()=>payload}))
mock.module('@payload-config',()=>({default:{}}))
mock.module('next/cache',()=>({revalidatePath:()=>{}}))
mock.module('@/utilities/redis',()=>({redis:{set:async()=>{}}}))
mock.module('@/app/(frontend)/game/battles/helpers/user',()=>({getUser:async()=>({id:'player-1',skills:{battling:{level:trainerLevel}}})}))
mock.module('@/app/(frontend)/game/battles/helpers/state-management',()=>({getActiveBattleState:async()=>state,getBattleConfigForState:()=>({}),BATTLE_TTL:100}))
mock.module('@/app/(frontend)/game/battles/helpers/action-guard',()=>({runBattleActionWithGuard:async (_id:string,_action:string,fn:()=>unknown)=>fn()}))
mock.module('@/app/(frontend)/game/battles/pve/enemy-attack',()=>({processEnemyAttackOnly:async()=>{state.turn++}}))
mock.module('@/utilities/user-state',()=>({
  getUserInventoryMap:async()=>({...inventory}),setUserInventoryMap:async (_payload:unknown,_id:string,map:Record<string,number>)=>{inventory=map},
  getUserPokedexMap:async()=>({}),setUserPokedexMap:async()=>{},
}))
mock.module('@/utilities/economy/transactions',()=>({createEconomyRequestId:(id:string)=>id,runEconomyAction:async (_options:unknown,fn:(ctx:any)=>unknown)=>fn({payload})}))
const {useBattleItem: applyItem} = await import('@/app/(frontend)/game/battles/actions/item-usage')
expect((await applyItem('ether')).success).toBe(false)
expect([inventory.ether,a.moveUsesRemaining]).toEqual([3,1])
trainerLevel = 39
expect((await applyItem('ether')).success).toBe(true)
expect(a.moveUsesRemaining).toBe(3)
expect((await applyItem('ether')).success).toBe(true)
expect(a.moveUsesRemaining).toBe(5)
expect((await applyItem('ether')).success).toBe(false)
expect(inventory.ether).toBe(1)
trainerLevel = 69
expect((await applyItem('elixir')).success).toBe(false)
expect(inventory.elixir).toBe(1)
trainerLevel = 70
expect((await applyItem('elixir')).success).toBe(true)
expect(b.moveUsesRemaining).toBe(2)
expect(inventory.elixir).toBeUndefined()
expect((await applyItem('energy-root')).success).toBe(true)
expect([a.currentHp,a.friendship,storedFriendship,inventory['energy-root']]).toEqual([120,195,195,1])
expect((await applyItem('energy-root')).success).toBe(false)
expect(inventory['energy-root']).toBe(1)
state.isPvp = true
expect((await applyItem('ether')).success).toBe(false)
state.isPvp = false
console.log('medicine server action passed')
