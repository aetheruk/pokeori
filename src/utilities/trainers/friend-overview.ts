import 'server-only'

import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { friendRequests } from './friendship'
import { buildPublicTrainerSummaries } from './public-summary'

/** The caller supplies an authenticated, non-child viewer from this request. */
export async function loadFriendOverview(payload: Payload, viewer: User) {
  const friendIds = new Set(Array.isArray(viewer.friends) ? viewer.friends.filter((id): id is string => typeof id === 'string') : [])
  const incoming = friendRequests(viewer).filter((request) => request.to === viewer.id && request.status === 'pending')
  const visibleIds = [...new Set([...friendIds, ...incoming.map((request) => request.from)])]
  if (!visibleIds.length) return { viewerId: viewer.id, friends: [], pendingRequests: [] }

  const { docs } = await payload.find({
    collection: 'users',
    where: { and: [{ id: { in: visibleIds } }, { kidMode: { not_equals: true } }] },
    pagination: false,
    depth: 0,
    select: { trainerName: true, icon: true, banner: true, title: true, skills: true, rankings: true },
  })
  const visibleById = new Map(docs.map((trainer) => [trainer.id, trainer]))
  const friends = await buildPublicTrainerSummaries({ payload, trainers: docs.filter(({ id }) => friendIds.has(id)), viewer })
  const pendingRequests = incoming.flatMap((request) => {
    const sender = visibleById.get(request.from)
    return sender ? [{ id: request.id, senderName: sender.trainerName || 'Unknown', senderIcon: sender.icon || 'ditto' }] : []
  })
  return { viewerId: viewer.id, friends, pendingRequests }
}

export type FriendOverview = Awaited<ReturnType<typeof loadFriendOverview>>
