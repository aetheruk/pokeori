import 'server-only'
import { createHash } from 'node:crypto'
import type { Payload, PayloadRequest } from 'payload'
import type { User, EventParticipation as Participation } from '@/payload-types'
import type { Task, TaskCondition } from '@/data/types'
import type { DailyActivityEvent } from '@/utilities/tasks/daily-progress'
import { getGameUserData } from '@/utilities/game-data'
import {
  checkRequirement,
  getRequirementProgress,
  isPokemonEligible,
  type RequirementData,
} from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getEffectiveContent } from './server'

export function participationId(userId: string, activityId: string) {
  return createHash('sha256').update(`${userId}:${activityId}`).digest('hex')
}
const actionTypes: Record<string, string> = {
  daily_catch: 'catch',
  daily_battle: 'battle_win',
  daily_card: 'card_collected',
  daily_crystalize: 'card_crystalized',
  battle_result: 'battle_win',
  location_encounter_result: 'catch',
  field_research_result: 'field_research_win',
  game_result: 'game_win',
  voyage_completed: 'voyage_success',
  total_battles_won: 'battle_win',
}
const cumulativeTypes = new Set(['total_evolutions', 'power_usage'])
export type EventActivityEvent = Omit<DailyActivityEvent, 'kind'> & {
  kind: DailyActivityEvent['kind'] | 'battle_loss'
}
export function isEventCounter(condition: TaskCondition) {
  return (
    condition.type === 'daily_activity' ||
    Object.hasOwn(actionTypes, condition.type)
  )
}
export function eventCounterMatches(
  condition: TaskCondition,
  event: EventActivityEvent,
) {
  const kind =
    condition.type === 'daily_activity'
      ? condition.dailyActivity?.kind
      : condition.type === 'battle_result' && condition.battleStatus === 'loss'
        ? 'battle_loss'
        : actionTypes[condition.type]
  if (kind !== event.kind) return false
  const sourceIds =
    condition.dailyActivity?.sourceIds ||
    ([
      'battle_result',
      'location_encounter_result',
      'field_research_result',
      'game_result',
      'voyage_completed',
    ].includes(condition.type) && condition.targetId
      ? [condition.targetId].flat().map(String)
      : [])
  if (sourceIds.length && !sourceIds.includes(event.sourceId || ''))
    return false
  if (
    condition.pokemonCriteria &&
    event.pokemon &&
    !isPokemonEligible(event.pokemon, condition.pokemonCriteria)
  )
    return false
  if (
    condition.pokemonCriteria &&
    !event.pokemon &&
    Object.keys(condition.pokemonCriteria).some(
      (key) => !['speciesId', 'type'].includes(key),
    )
  )
    return false
  if (condition.battleType === 'trainer' && !event.isTrainer) return false
  if (condition.battleType === 'wild' && event.isTrainer) return false
  if (
    condition.pokemonCriteria?.speciesId &&
    condition.pokemonCriteria.speciesId !== event.speciesId
  )
    return false
  if (
    condition.pokemonCriteria?.type &&
    !event.types?.includes(condition.pokemonCriteria.type)
  )
    return false
  return true
}
async function refreshProgress(
  payload: Payload,
  user: User,
  record: Participation,
  event?: EventActivityEvent,
  req?: PayloadRequest,
  options?: {
    eventCache?: Map<string, any>
    preloadedData?: RequirementData
  },
) {
  if (record.claimedAt || record.readyAt) return record
  let document = options?.eventCache?.get(record.eventId)
  if (!document) {
    document = await payload.findByID({
      collection: 'game-events',
      id: record.eventId,
      depth: 0,
      req,
    })
    options?.eventCache?.set(record.eventId, document)
  }
  if (
    document.status !== 'published' ||
    Date.now() >= Date.parse(document.endAt)
  )
    return record

  const task = record.snapshot as unknown as Task
  const prevProgress = (record.progress as Record<string, number>) || {}
  const progress = { ...prevProgress }

  // Only load user state for non-consume, non-event-counter criteria.
  const stateCriteria = task.criteria.filter(
    (condition) => !condition.consume && !isEventCounter(condition),
  )
  let data = options?.preloadedData
  if (!data && stateCriteria.length > 0) {
    const requiredKeys = analyzeRequirements(stateCriteria)
    data = await getGameUserData(user, requiredKeys, { payload, req })
  }

  let changed = false
  task.criteria.forEach((condition, index) => {
    if (condition.consume) return
    const key = String(index)
    const prevValue = progress[key] || 0
    if (isEventCounter(condition)) {
      if (event && eventCounterMatches(condition, event)) {
        const nextValue = Math.min(
          condition.count || 1,
          prevValue + Math.max(1, Math.floor(event.amount || 1)),
        )
        if (nextValue !== prevValue) {
          progress[key] = nextValue
          changed = true
        }
      }
    } else if (data && cumulativeTypes.has(condition.type)) {
      const nextValue = Math.min(
        condition.count || 1,
        Math.max(
          0,
          getRequirementProgress(data, condition, task).current -
            (progress[`baseline:${index}`] || 0),
        ),
      )
      if (nextValue !== prevValue) {
        progress[key] = nextValue
        changed = true
      }
    } else if (data && checkRequirement(data, condition, task)) {
      const target = condition.count || 1
      if (target !== prevValue) {
        progress[key] = target
        changed = true
      }
    }
  })
  const ready = task.criteria.every(
    (condition, index) =>
      condition.consume ||
      (progress[String(index)] || 0) >= (condition.count || 1),
  )
  if (!changed && !ready) {
    return record
  }
  return payload.update({
    collection: 'event-participation',
    id: record.id,
    data: { progress, readyAt: ready ? new Date().toISOString() : undefined },
    depth: 0,
    req,
  })
}
export async function acceptEventTaskForUser(
  payload: Payload,
  user: User,
  taskId: string,
  req: PayloadRequest,
) {
  const task = await getEffectiveContent('task', taskId, user)
  if (!task?.eventContexts?.length) throw new Error('Event task is unavailable')
  const eventId = [...task.eventContexts].sort(
    (a, b) => Date.parse(a.endAt) - Date.parse(b.endAt),
  )[0].id
  const id = participationId(user.id, `${eventId}:${taskId}`)
  const existing = await payload.findByID({
    collection: 'event-participation',
    id,
    depth: 0,
    disableErrors: true,
    req,
  })
  if (existing && (!existing.claimedAt || !task.repeatable)) return existing
  const requiredKeys = analyzeRequirements([
    ...(task.requirements || []),
    ...(task.criteria || []),
  ])
  const data = await getGameUserData(user, requiredKeys, { payload, req })
  if (
    !task.requirements.every((condition) =>
      checkRequirement(data, condition, task),
    )
  )
    throw new Error('Requirements not met')
  const value = {
    user: user.id,
    eventId,
    activityId: taskId,
    acceptedAt: new Date().toISOString(),
    snapshot: task as any,
    progress: Object.fromEntries(
      task.criteria.flatMap((condition, index) =>
        cumulativeTypes.has(condition.type)
          ? [
              [
                `baseline:${index}`,
                getRequirementProgress(data, condition, task).current,
              ],
            ]
          : [],
      ),
    ),
    readyAt: existing ? null : undefined,
    claimedAt: existing ? null : undefined,
  }
  const record = existing
    ? await payload.update({
        collection: 'event-participation',
        id,
        data: value,
        depth: 0,
        req,
      })
    : await payload.create({
        collection: 'event-participation',
        data: { ...value, id },
        depth: 0,
        req,
      })
  return refreshProgress(payload, user, record, undefined, req, {
    preloadedData: data,
  })
}
/** Freeze state-based objectives in the same transaction as the gameplay change. */
export async function recordEventStateProgress(
  payload: Payload,
  userId: string,
  req: PayloadRequest,
) {
  const records = await payload.find({
    collection: 'event-participation',
    where: {
      user: { equals: userId },
      and: [
        {
          or: [
            { claimedAt: { exists: false } },
            { claimedAt: { equals: null } },
          ],
        },
        { or: [{ readyAt: { exists: false } }, { readyAt: { equals: null } }] },
      ],
    },
    pagination: false,
    depth: 0,
    req,
  })
  if (!records.docs.length) return
  // Collect only the non-counter state criteria across active tasks so we run
  // at most ONE scoped getGameUserData call instead of N × 13 collections.
  const allStateCriteria = records.docs.flatMap((record) => {
    const task = record.snapshot as unknown as Task
    return (task?.criteria || []).filter(
      (condition) => !condition.consume && !isEventCounter(condition),
    )
  })
  if (!allStateCriteria.length) return
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
    req,
  })
  const requiredKeys = analyzeRequirements(allStateCriteria)
  const preloadedData = await getGameUserData(user, requiredKeys, {
    payload,
    req,
  })
  const eventCache = new Map<string, any>()
  for (const record of records.docs) {
    await refreshProgress(payload, user, record, undefined, req, {
      eventCache,
      preloadedData,
    })
  }
}
export async function recordEventActivityProgress(
  payload: Payload,
  user: User,
  event: EventActivityEvent,
  req?: PayloadRequest,
) {
  const records = await payload.find({
    collection: 'event-participation',
    where: {
      user: { equals: user.id },
      and: [
        {
          or: [
            { claimedAt: { exists: false } },
            { claimedAt: { equals: null } },
          ],
        },
        { or: [{ readyAt: { exists: false } }, { readyAt: { equals: null } }] },
      ],
    },
    pagination: false,
    depth: 0,
    req,
  })
  if (!records.docs.length) return
  const allStateCriteria = records.docs.flatMap((record) => {
    const task = record.snapshot as unknown as Task
    return (task?.criteria || []).filter(
      (condition) => !condition.consume && !isEventCounter(condition),
    )
  })
  const preloadedData = allStateCriteria.length
    ? await getGameUserData(user, analyzeRequirements(allStateCriteria), {
        payload,
        req,
      })
    : undefined
  const eventCache = new Map<string, any>()
  for (const record of records.docs) {
    await refreshProgress(payload, user, record, event, req, {
      eventCache,
      preloadedData,
    })
  }
}
export async function resolveEventTaskClaim(
  payload: Payload,
  user: User,
  taskId: string,
  req: PayloadRequest,
) {
  const records = await payload.find({
    collection: 'event-participation',
    where: { user: { equals: user.id }, activityId: { equals: taskId } },
    sort: '-acceptedAt',
    limit: 1,
    req,
  })
  let record = records.docs[0]
  if (!record) return null
  const event = await payload.findByID({
    collection: 'game-events',
    id: record.eventId,
    req,
  })
  const ended = Date.now() >= Date.parse(event.endAt)
  if (!taskId.startsWith('event:') && ended && !record.readyAt) return null
  if (record.claimedAt)
    throw new Error('Accept the task again before repeating it')
  if (
    event.status !== 'published' ||
    Date.now() >= Date.parse(event.endAt) + 86400000
  )
    throw new Error('Event task has expired')
  record = await refreshProgress(payload, user, record, undefined, req)
  if (!record.readyAt) throw new Error('Event objectives are not complete')
  const task = structuredClone(record.snapshot) as unknown as Task
  // Earned objectives are frozen; consumable costs are checked and paid by completeTask.
  task.criteria = task.criteria.filter((condition) => condition.consume)
  task.requirements = task.requirements.filter((condition) => condition.consume)
  return { task, record }
}
