import type { Payload } from 'payload'
import type { BattlePokemon, BattleState } from '@/utilities/battle/types'
import { createEconomyRequestId, runEconomyAction } from '@/utilities/economy/transactions'
import { getUserInventoryMap, setUserInventoryMap } from '@/utilities/user-state'

/** The inventory debit and durable friendship change must settle together. */
export async function consumeBattleMedicine(params: {
  payload: Payload
  userId: string
  state: BattleState
  items: Record<string, number>
  penalties: {pokemon: BattlePokemon; amount: number}[]
  requestSuffix?: string
}) {
  const {payload,userId,state,items,penalties} = params
  const receipt = await runEconomyAction({
    payload,userId,action:'battle-medicine',
    requestId:createEconomyRequestId(`${state.economyActionId || state.battleId}:${state.turn}:${state.itemsUsedThisBattle.length}:${params.requestSuffix || 'single'}`),
  },async ({payload: transactionPayload}) => {
    const inventory = await getUserInventoryMap(transactionPayload,userId)
    for (const [id,count] of Object.entries(items)) {
      const remaining = (inventory[id] ?? 0) - count
      if (remaining < 0) throw new Error('Not enough medicine in your inventory.')
      if (remaining === 0) delete inventory[id]
      else inventory[id] = remaining
    }
    const friendship: Record<string, number> = {}
    for (const {pokemon,amount} of penalties) {
      const stored = await transactionPayload.findByID({collection:'pokemon',id:pokemon.id,depth:0})
      const owner = typeof stored.user === 'object' ? stored.user?.id : stored.user
      if (String(owner) !== String(userId)) throw new Error('Invalid medicine target.')
      const next = Math.max(0,(friendship[pokemon.id] ?? stored.friendship ?? 70) - amount)
      await transactionPayload.update({collection:'pokemon',id:pokemon.id,data:{friendship:next}})
      friendship[pokemon.id] = next
    }
    await setUserInventoryMap(transactionPayload,userId,inventory)
    return friendship
  })
  for (const {pokemon} of penalties) if (receipt[pokemon.id] !== undefined) pokemon.friendship = receipt[pokemon.id]
}
