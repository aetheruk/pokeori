import type { Payload, PayloadRequest } from 'payload'
import { rollResearchObserverBreaks } from '@/utilities/battle/research-observer'
import type { BattleState } from '@/utilities/battle/types'

/** Settle with the outcome receipt, after calculating the battle's research XP. */
export async function persistResearchObserverBreaks(
  state: BattleState,
  userId: string,
  payload: Payload,
  req: PayloadRequest,
  random: () => number = Math.random,
) {
  for (const { id, pokemon, item } of rollResearchObserverBreaks(state, random)) {
    // Equip already removed this copy from the bag. Never consume a spare or
    // remove a different item if the player changed gear during the battle.
    const owned = await payload.findByID({ collection: 'pokemon', id, depth: 0, req })
    const ownerId = typeof owned.user === 'string' ? owned.user : owned.user?.id
    if (ownerId !== userId || owned.heldItemId !== item.id) continue
    await payload.update({
      collection: 'pokemon',
      id,
      data: { heldItemId: null, itemCharge: 0 },
      depth: 0,
      req,
    })
    pokemon.heldItem = undefined
    pokemon.heldItemId = null
    pokemon.itemCharge = 0
    state.rewards ??= {
      xp: {}, items: [], pokemon: [], currency: [], cards: [],
      tasksCompleted: [], banners: [], icons: [], titles: [], upgrades: [],
    }
    state.rewards.notices ??= []
    state.rewards.notices.push({
      id: `broken-${item.id}-${id}`,
      title: `${item.name} broke`,
      message: `${pokemon.name}’s recorder didn’t survive the battle.`,
      icon: { type: 'item', id: item.id },
    })
  }
}
