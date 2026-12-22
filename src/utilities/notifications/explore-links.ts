import type { TimedVoyage } from './model'

export const DAILIES_NOTIFICATION_URL = '/game/explore?view=dailies'

export type VoyageNotificationLink = { voyageId: string; endTimeMs: number }

export function voyageCompletionNotificationUrl(voyage: TimedVoyage): string {
  const endTimeMs = Date.parse(voyage.endTime || '')
  if (!voyage.voyageId || !Number.isSafeInteger(endTimeMs)) return DAILIES_NOTIFICATION_URL
  const query = new URLSearchParams({
    voyage: voyage.voyageId,
    voyageEnd: String(endTimeMs),
  })
  return `${DAILIES_NOTIFICATION_URL}&${query}`
}

export function readExploreNotificationTarget(query: URLSearchParams) {
  if (query.get('view') !== 'dailies') return null
  const voyageId = query.get('voyage')
  const rawEnd = query.get('voyageEnd')
  const endTimeMs = Number(rawEnd)
  const voyage: VoyageNotificationLink | null =
    voyageId && rawEnd && String(endTimeMs) === rawEnd && Number.isSafeInteger(endTimeMs)
      ? { voyageId, endTimeMs }
      : null
  return { voyage }
}

export function findCompletedNotificationVoyage<T extends TimedVoyage>(
  voyages: T[],
  target: VoyageNotificationLink | null,
  now = Date.now(),
) {
  if (!target || target.endTimeMs > now) return undefined
  return voyages.find((entry) =>
    entry.voyageId === target.voyageId && Date.parse(entry.endTime || '') === target.endTimeMs,
  )
}
