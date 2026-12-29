'use server'

import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { mysteryGifts } from '@/data/mystery-gifts'
import type { User } from '@/payload-types'
import {
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import { isKidModeUser, KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { buildPublicTrainerSummaries } from '@/utilities/trainers/public-summary'
import { getPvpRecord } from '@/utilities/battle/pvp-rating'

async function getFreshAuthenticatedUser(payload: any): Promise<User | null> {
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return null
  return payload.findByID({
    collection: 'users',
    id: user.id,
    depth: 0,
  }) as Promise<User>
}

// --- Search Trainers ---

export async function searchTrainers(query: string) {
  const payload = await getPayload({ config: configPromise })
  const currentUser = await getFreshAuthenticatedUser(payload)

  if (!currentUser) {
    return { success: false, error: 'Not authenticated' }
  }
  if (isKidModeUser(currentUser)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }
  const rate = await checkActionRateLimit('trainer:search', currentUser.id, 30, 60)
  if (!rate.allowed) {
    return { success: false, error: 'Too many searches. Please wait a moment.' }
  }

  const trimmedQuery = typeof query === 'string' ? query.trim() : ''
  if (trimmedQuery.length < 3) {
    return { success: false, error: 'Search query too short' }
  }
  if (trimmedQuery.length > 50) {
    return { success: false, error: 'Search query too long' }
  }

  try {
    const users = await payload.find({
      collection: 'users',
      where: {
        and: [
          { trainerName: { contains: trimmedQuery } },
          { kidMode: { not_equals: true } },
        ],
      },
      limit: 10,
      depth: 0,
      select: {
        trainerName: true,
        icon: true,
        banner: true,
        title: true,
        skills: true,
        rankings: true,
      },
    })

    const results = await buildPublicTrainerSummaries({
      payload,
      trainers: users.docs,
      viewer: currentUser,
    })

    return { success: true, data: results }
  } catch (error) {
    console.error('Search error:', error)
    return { success: false, error: 'Failed to search trainers' }
  }
}

// --- High Scores ---

export async function getPvpRankings() {
  const payload = await getPayload({ config: configPromise })
  const currentUser = await getFreshAuthenticatedUser(payload)

  if (!currentUser) {
    return { success: false, error: 'Not authenticated' }
  }
  if (isKidModeUser(currentUser)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }

  try {
    const sortedUsers = await payload.find({
      collection: 'users',
      where: {
        kidMode: {
          not_equals: true,
        },
      },
      sort: '-rankings.pvp.rating',
      limit: 20,
      depth: 0,
      select: {
        trainerName: true,
        icon: true,
        banner: true,
        title: true,
        skills: true,
        rankings: true,
      },
    })

    const summaries = await buildPublicTrainerSummaries({
      payload,
      trainers: sortedUsers.docs,
      viewer: currentUser,
    })
    const results = summaries
      .map((summary) => {
        const record = getPvpRecord(summary.rankings?.pvp)
        return {
          ...summary,
          rating: record.rating,
          wins: record.wins,
          losses: record.losses,
          draws: record.draws,
        }
      })
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))

    return { success: true, data: results }
  } catch (error) {
    console.error('PvP rankings error:', error)
    return { success: false, error: 'Failed to get PvP rankings' }
  }
}

/** Backwards-compatible server action name for any cached client bundles. */
export async function getHighScores(_legacySkill?: string) {
  return getPvpRankings()
}

// --- Mystery Gift ---

export async function redeemMysteryGift(code: string, clientActionId: string) {
  const payload = await getPayload({ config: configPromise })
  const user = await getFreshAuthenticatedUser(payload)

  if (!user) {
    return { success: false, error: 'Not authenticated' }
  }
  if (isKidModeUser(user)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }
  const rate = await checkActionRateLimit('trainer:mystery-gift', user.id, 10, 300)
  if (!rate.allowed) {
    return { success: false, error: 'Too many redemption attempts. Please wait a few minutes.' }
  }
  if (!clientActionId)
    return { success: false, error: 'Missing action identifier' }

  const normalizedCode = typeof code === 'string' ? code.toUpperCase().trim() : ''
  if (!normalizedCode || normalizedCode.length > 64) {
    return { success: false, error: 'Invalid code' }
  }
  const gift = mysteryGifts.find((g) => g.code === normalizedCode)

  if (!gift) {
    return { success: false, error: 'Invalid code' }
  }

  if (!gift.active) {
    return { success: false, error: 'This code has expired' }
  }

  if (gift.expirationDate && new Date(gift.expirationDate) < new Date()) {
    return { success: false, error: 'This code has expired' }
  }

  try {
    const result = await runEconomyAction(
      {
        userId: user.id,
        action: 'redeem-mystery-gift',
        requestId: clientActionId,
      },
      async ({ payload: transactionPayload, req }) => {
        const freshUser = await transactionPayload.findByID({
          collection: 'users',
          id: user.id,
          depth: 0,
          req,
        })
        const redeemedCodes = (freshUser as any).redeemedCodes || []
        if (redeemedCodes.includes(normalizedCode)) {
          return {
            success: false,
            error: 'You have already redeemed this code',
          }
        }

        const { grantRewards } = await import(
          '@/utilities/rewards/reward-logic'
        )
        const { summary } = await grantRewards(user.id, gift.rewards, {
          source: 'mystery-gift',
          payload: transactionPayload,
          req,
        })

        await transactionPayload.update({
          collection: 'users',
          id: user.id,
          data: {
            redeemedCodes: [...redeemedCodes, normalizedCode],
          },
          req,
        })

        return { success: true, summary }
      },
    )
    return result
  } catch (error) {
    console.error('Redemption error:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  }
}
