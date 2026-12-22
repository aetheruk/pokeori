'use client'

import { ApiResponseError } from '@/utilities/auth/session-policy'
import type { FriendOverview } from '@/utilities/trainers/friend-overview'

export function friendsOverviewKey(ownerId: string) {
  return ['/api/game/friends', ownerId] as const
}

export async function fetchFriendsOverview([url, ownerId]: ReturnType<typeof friendsOverviewKey>) {
  const result = await fetch(url, { cache: 'no-store', credentials: 'same-origin' })
  if (!result.ok) throw new ApiResponseError('Could not load friends', result.status)
  const data: FriendOverview = await result.json()
  if (data.viewerId !== ownerId) throw new ApiResponseError('Account changed', 401)
  return data
}
