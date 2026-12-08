import 'server-only'
import type { Payload, PayloadRequest } from 'payload'
import type { User } from '@/payload-types'
import { resolveCatchStreak, startCatchStreak, type CatchStreak } from './catch-streak'

function getCatchStreak(user: Pick<User, 'catchStreakLocationId' | 'catchStreakCount' | 'catchStreakEncounterStartedAt'>): CatchStreak {
  return {
    locationId: user.catchStreakLocationId,
    count: user.catchStreakCount,
    encounterStartedAt: user.catchStreakEncounterStartedAt,
  }
}

function toUserFields(streak: CatchStreak) {
  return {
    catchStreakLocationId: streak.locationId ?? null,
    catchStreakCount: streak.count ?? 0,
    catchStreakEncounterStartedAt: streak.encounterStartedAt ?? null,
  }
}

export async function registerCatchStreakEncounter(
  payload: Payload, userId: string, locationId: string, startedAt: number,
) {
  const user = await payload.findByID({
    collection: 'users', id: userId, depth: 0,
    select: { catchStreakLocationId: true, catchStreakCount: true, catchStreakEncounterStartedAt: true },
  })
  const previous = getCatchStreak(user)
  const next = startCatchStreak(previous, locationId, startedAt)
  // Only carry the previous count if nobody interrupted it while the encounter was starting.
  const result = await payload.db.updateOne({
    collection: 'users',
    where: {
      id: { equals: userId },
      catchStreakLocationId: previous.locationId == null ? { exists: false } : { equals: previous.locationId },
      catchStreakCount: previous.count == null ? { exists: false } : { equals: previous.count },
      catchStreakEncounterStartedAt: previous.encounterStartedAt == null
        ? { exists: false } : { equals: previous.encounterStartedAt },
    },
    data: toUserFields(next), select: { catchStreakCount: true },
  })
  if (result) return next.count ?? 0
  // A concurrent reset may discard the streak, but never transfer a bonus.
  await payload.update({
    collection: 'users', id: userId,
    data: toUserFields(startCatchStreak({}, locationId, startedAt)),
    depth: 0, select: { catchStreakCount: true },
  })
  return 0
}

export async function settleCatchStreak(
  payload: Payload,
  req: PayloadRequest,
  freshUser: User,
  encounter: { locationId: string; startTime: number; catchStreak?: number },
  outcome: 'catch' | 'miss' | 'retry',
) {
  if (encounter.catchStreak === undefined) return
  const next = resolveCatchStreak(getCatchStreak(freshUser), encounter.locationId, encounter.startTime, outcome)
  if (!next) return
  await payload.update({
    collection: 'users', id: freshUser.id, req, data: toUserFields(next),
    depth: 0, select: { catchStreakCount: true },
  })
  return next.count
}

export async function interruptCatchStreak(payload: Payload, userId: string, req?: PayloadRequest) {
  await payload.db.updateOne({
    collection: 'users',
    where: { id: { equals: userId }, catchStreakLocationId: { exists: true } },
    data: toUserFields({}), returning: false,
    ...(req ? { req } : {}),
  })
}
