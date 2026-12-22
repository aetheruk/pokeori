'use server'

import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  advanceStampCard,
  getStampRallyState,
  getStampClaimSlot,
  POKE_MILES_ID,
  STAMP_CARD_ITEM_ID,
  STAMP_CLAIM_REWARD,
  STAMP_RALLY_INTRO_ID,
  type StampClaimSlot,
} from '@/data/stamp-rally'
import { getUtcDateKey } from '@/utilities/date-utils'
import {
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { buildStampPool, rollPokemonStamp } from '@/utilities/stamp-rally'

class StampClaimUnavailable extends Error {}

export async function claimPokemonStamp(expectedDay: string, slot: StampClaimSlot = 'daily') {
  const day = getUtcDateKey(new Date())
  if (expectedDay !== day) {
    return { ok: false, error: 'The day has changed. Please try again.' } as const
  }
  if (slot !== 'daily' && slot !== 'rollover') {
    return { ok: false, error: 'That stamp is not available.' } as const
  }
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { ok: false, error: 'Sign in to collect your stamp.' } as const
    const userId = user.id
    const rate = await checkActionRateLimit(userId, 'stamp-rally', 10, 60)
    if (!rate.allowed) return { ok: false, error: 'Please wait a moment and try again.' } as const

    return await runEconomyAction({
      payload,
      userId,
      action: 'stamp-rally-claim',
      requestId: slot === 'daily' ? day : `${day}:rollover`,
    }, async ({ payload: transaction, req }) => {
      const unlocked = await transaction.find({
        collection: 'user-task-progress',
        where: { and: [
          { user: { equals: userId } },
          { taskId: { equals: STAMP_RALLY_INTRO_ID } },
          { count: { greater_than: 0 } },
        ] },
        limit: 1,
        depth: 0,
      })
      if (!unlocked.docs.length) {
        throw new StampClaimUnavailable('Talk to the attendant in New Bark Town first.')
      }

      const player = await transaction.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
        select: { stampRally: true, currency: true },
      })
      const state = getStampRallyState(player.stampRally)
      if (getStampClaimSlot(state, day) !== slot) {
        throw new StampClaimUnavailable(slot === 'rollover'
          ? 'The fresh-card stamp isn’t available.'
          : 'You’ve already collected today’s stamp.')
      }

      const pokedex = await transaction.find({
        collection: 'user-pokedex-entries',
        where: { and: [
          { user: { equals: userId } },
          { or: [{ seen: { equals: true } }, { caught: { equals: true } }] },
        ] },
        pagination: false,
        limit: 0,
        depth: 0,
        select: { speciesId: true, formId: true, seen: true, caught: true },
      })
      const stamp = rollPokemonStamp(buildStampPool(pokedex.docs))
      if (!stamp) {
        throw new StampClaimUnavailable('See a Pokémon first and we’ll make it eligible for your card.')
      }
      const next = advanceStampCard(state, day, stamp)
      if (!next) throw new StampClaimUnavailable('You’ve already collected today’s stamp.')

      if (!state) {
        const existing = await transaction.find({
          collection: 'user-inventory-items',
          where: { and: [
            { user: { equals: userId } },
            { itemId: { equals: STAMP_CARD_ITEM_ID } },
          ] },
          limit: 1,
          depth: 0,
        })
        const item = existing.docs[0]
        if (!item) {
          await transaction.create({
            collection: 'user-inventory-items',
            data: { user: userId, itemId: STAMP_CARD_ITEM_ID, quantity: 1 },
            req,
          })
        } else if (item.quantity < 1) {
          await transaction.update({
            collection: 'user-inventory-items',
            id: item.id,
            data: { quantity: 1 },
            req,
          })
        }
      }

      const balance = (player.currency?.[POKE_MILES_ID] ?? 0) + STAMP_CLAIM_REWARD + (next.payout?.total ?? 0)
      await transaction.update({
        collection: 'users',
        id: userId,
        data: {
          stampRally: next.state,
          currency: { ...player.currency, [POKE_MILES_ID]: balance },
        },
        req,
      })
      return { ok: true, ...next, stamp, balance, stampReward: STAMP_CLAIM_REWARD } as const
    })
  } catch (error) {
    if (error instanceof StampClaimUnavailable) return { ok: false, error: error.message } as const
    return { ok: false, error: getEconomyActionErrorMessage(error) } as const
  }
}
