import 'server-only'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { checkRequirement } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { eventCatalog } from './catalog'
import type { EventConfigMap, EventKind, GameEventDefinition } from './model'
import { resolveEventCatalog } from './resolve'
import { cache } from 'react'

export const loadGameEvents = cache(async () => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'game-events',
    where: {
      status: { equals: 'published' },
      endAt: { greater_than: new Date(Date.now() - 86400000).toISOString() },
    },
    pagination: false,
    depth: 0,
  })
  return result.docs.map(
    (document) =>
      ({
        ...(document.definition as any),
        id: document.id,
        status: document.status,
        revision: document.revision,
      }) as GameEventDefinition,
  )
})
export async function eligibleGameEvents(
  user: User,
  schedule?: GameEventDefinition[],
) {
  const events = schedule ?? await loadGameEvents()
  if (!events.length) return events
  const data = await getGameUserData(
    user,
    analyzeRequirements(events.flatMap((event) => event.requirements)),
  )
  return events.filter((event) =>
    event.requirements.every((condition) => checkRequirement(data, condition)),
  )
}
const byId = new Map<string, (typeof eventCatalog)[EventKind][number]>()
for (const [kind, entries] of Object.entries(eventCatalog)) {
  for (const entry of entries) byId.set(`${kind}:${entry.id}`, entry)
}

export async function getEffectiveContent<K extends EventKind>(
  kind: K,
  id: string,
  user: User,
) {
  const entry = byId.get(`${kind}:${id}`) as EventConfigMap[K] | undefined
  // Event-only entries are still appended by the resolver, even with no base.
  return resolveEventCatalog(
    kind,
    entry ? [entry] : [],
    await eligibleGameEvents(user),
  ).find((entry) => entry.id === id)
}
