import 'server-only'
import { createHash } from 'node:crypto'
import type { Payload } from 'payload'
import type { PushSubscription } from '@/payload-types'
import { loadGameEvents } from './server'
import { eventPhase, eventNotificationRun } from './model'
import { getGameUserData } from '@/utilities/game-data'
import { checkRequirement } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'

export async function dispatchEventNotifications(
  payload: Payload,
  subscription: PushSubscription,
  send: (
    message: {
      title: string
      body: string
      icon: string
      tag: string
      url: string
    },
    ttl: number,
  ) => Promise<void>,
  preloadedEvents?: Awaited<ReturnType<typeof loadGameEvents>>,
) {
  if (!subscription.gameEvents || !subscription.eventsEnabledAt) return
  const now = Date.now()
  const allEvents = preloadedEvents ?? (await loadGameEvents())
  const events = allEvents.filter(
    (event) =>
      event.notify &&
      eventPhase(event, now) === 'active' &&
      Date.parse(event.startAt) > Date.parse(subscription.eventsEnabledAt!) &&
      now - Date.parse(event.startAt) < 86400000,
  )
  if (!events.length) return

  // Check already-delivered IDs in a single query BEFORE loading user/requirements.
  const eventsWithIds = events.map((event) => ({
    event,
    id: createHash('sha256')
      .update(`${subscription.id}:${eventNotificationRun(event)}`)
      .digest('hex'),
  }))
  const existingDeliveries = await payload.find({
    collection: 'event-deliveries',
    where: { id: { in: eventsWithIds.map((entry) => entry.id) } },
    pagination: false,
    depth: 0,
    select: { id: true },
  })
  const deliveredIds = new Set(existingDeliveries.docs.map((doc) => doc.id))
  const pendingEvents = eventsWithIds.filter((entry) => !deliveredIds.has(entry.id))
  if (!pendingEvents.length) return

  const userId =
    typeof subscription.user === 'string'
      ? subscription.user
      : subscription.user.id
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
  })
  const data = await getGameUserData(
    user,
    analyzeRequirements(pendingEvents.flatMap(({ event }) => event.requirements)),
    { payload },
  )
  let processed = 0
  for (const { event, id } of pendingEvents) {
    if (processed >= 5) break
    if (Date.now() >= Date.parse(event.endAt)) continue
    processed++
    const eligible = event.requirements.every((condition) =>
      checkRequirement(data, condition),
    )
    if (eligible)
      await send(
        {
          title: event.title,
          body: event.notificationBody || event.description.slice(0, 240),
          icon: '/app-icon.avif',
          tag: `game-event:${event.id}`,
          url: `/game/explore?event=${encodeURIComponent(event.id)}`,
        },
        Math.max(
          1,
          Math.min(3600, Math.floor((Date.parse(event.endAt) - now) / 1000)),
        ),
      )
    await payload.create({
      collection: 'event-deliveries',
      data: {
        id,
        eventId: event.id,
        subscriptionId: subscription.id,
        outcome: eligible ? 'sent' : 'ineligible',
      },
    })
  }
}
