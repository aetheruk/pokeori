'use server'

import configPromise from '@payload-config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import type { User } from '@/payload-types'
import { isKidModeUser, KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import { randomUUID } from 'node:crypto'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import {
  createEconomyRequestId,
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import {
  friendRequests,
  planFriendship,
} from '@/utilities/trainers/friendship'

export type { FriendRequest } from '@/utilities/trainers/friendship'

function kidModeError(user: User | null) {
  return isKidModeUser(user)
    ? { success: false, error: KID_MODE_ACCESS_ERROR }
    : null
}

async function changeFriendship(
  operation: 'send' | 'accept' | 'reject' | 'remove',
  identifier: string,
): Promise<{ success: boolean; error?: string }> {
  if (
    typeof identifier !== 'string' ||
    !identifier ||
    identifier.length > 200
  ) {
    return { success: false, error: 'Invalid trainer or request.' }
  }
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { success: false, error: 'Not authenticated' }
    const limit = await checkActionRateLimit(
      user.id,
      `friend-${operation}`,
      operation === 'send' ? 10 : 30,
      60,
    )
    if (!limit.allowed)
      return { success: false, error: 'Too many requests. Try again shortly.' }

    // Accept/reject retries refer to the same request; send/remove are new
    // commands whose current eligibility is checked within the transaction.
    const requestId =
      operation === 'accept' || operation === 'reject'
        ? createEconomyRequestId(identifier)
        : randomUUID()
    const result = await runEconomyAction(
      { payload, userId: user.id, action: `friend-${operation}`, requestId },
      async ({ payload: transactionalPayload }) => {
        const actor = await transactionalPayload.findByID({
          collection: 'users',
          id: user.id,
          depth: 0,
        })
        const actorError = kidModeError(actor)
        if (actorError) return actorError
        let otherId = identifier
        if (operation === 'accept' || operation === 'reject') {
          const request = friendRequests(actor).find(
            (entry) =>
              entry.id === identifier &&
              entry.status === 'pending' &&
              (entry.from === actor.id || entry.to === actor.id),
          )
          if (!request)
            return {
              success: false,
              error: 'Friend request is no longer pending.',
            }
          otherId = request.from === actor.id ? request.to : request.from
        }
        if (otherId === actor.id)
          return { success: false, error: 'Choose another trainer.' }
        const other = await transactionalPayload.findByID({
          collection: 'users',
          id: otherId,
          depth: 0,
        })
        const plan = planFriendship(
          actor,
          other,
          operation,
          operation === 'send' ? requestId : identifier,
        )
        if (!plan.success) return plan
        // The transaction retries from fresh snapshots on a concurrent write
        // conflict, and rolls both sides back if either update fails.
        await transactionalPayload.update({
          collection: 'users',
          id: actor.id,
          data: plan.actor,
        })
        await transactionalPayload.update({
          collection: 'users',
          id: other.id,
          data: plan.other,
        })
        return { success: true }
      },
    )
    if (result.success) revalidatePath('/game')
    return result
  } catch (error) {
    console.error('Friendship update failed:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  }
}

export async function sendFriendRequest(targetUserId: string) {
  return changeFriendship('send', targetUserId)
}

export async function acceptFriendRequest(requestId: string) {
  return changeFriendship('accept', requestId)
}

export async function rejectFriendRequest(requestId: string) {
  return changeFriendship('reject', requestId)
}

export async function removeFriend(friendId: string) {
  return changeFriendship('remove', friendId)
}
