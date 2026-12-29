'use server'

import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { headers } from 'next/headers'
import type { User } from '@/payload-types'
import {
  KID_MODE_ACCESS_ERROR,
  isKidModeUser,
} from '@/utilities/kid-mode'
import { tasks } from '@/data/tasks'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import { getGameUserData } from '@/utilities/game-data'
import {
  getDailyCountForToday,
  getUtcDateKey,
  incrementDailyCount,
} from '@/utilities/date-utils'
import {
  checkTaskCriteria,
  checkTaskRequirements,
} from '@/utilities/tasks/task-logic'
import {
  recordExpeditionActivityResult,
  type ExpeditionProgressSnapshot,
} from '@/utilities/expeditions/server'
import { getUserCompletedTasksMap, setUserCompletedTasksMap } from '@/utilities/user-state'

export type SelectRivalResult = {
  success: boolean
  error?: string
  rivalName?: string
  expeditionProgress?: ExpeditionProgressSnapshot
}

export async function selectRivalTrainer(
  targetUserId: string,
  taskId?: string,
): Promise<SelectRivalResult> {
  const payload = await getPayload({ config: configPromise })
  const headersList = await headers()
  const { user: jwtUser } = await payload.auth({ headers: headersList })

  if (!jwtUser) {
    return { success: false, error: 'Not authenticated' }
  }

  if (!targetUserId || typeof targetUserId !== 'string') {
    return { success: false, error: 'Choose a rival trainer first.' }
  }
  if (targetUserId === jwtUser.id) {
    return { success: false, error: 'You cannot select yourself as your rival.' }
  }
  const { checkActionRateLimit } = await import('@/utilities/game-integrity')
  const rate = await checkActionRateLimit('rivals:select', jwtUser.id, 15, 60)
  if (!rate.allowed) {
    return { success: false, error: 'Too many requests. Please wait a moment.' }
  }

  const [freshUser, rivalUser] = (await Promise.all([
    payload.findByID({ collection: 'users', id: jwtUser.id, depth: 0 }),
    payload
      .findByID({ collection: 'users', id: targetUserId, depth: 0 })
      .catch(() => null),
  ])) as [User | null, User | null]

  if (!freshUser) {
    return { success: false, error: 'User not found' }
  }
  if (isKidModeUser(freshUser)) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }

  if (!rivalUser || isKidModeUser(rivalUser)) {
    return { success: false, error: 'That trainer is not available.' }
  }

  const existingRivalId = (freshUser as any).rivalTrainerId as string | undefined
  if (existingRivalId && existingRivalId !== targetUserId) {
    return { success: false, error: 'Your rival has already been chosen.' }
  }

  const updateData: Record<string, any> = {
    rivalTrainerId: rivalUser.id,
  }
  let completedTasksToSave: Record<string, any> | null = null

  if (taskId) {
    const task = tasks.find((entry) => entry.id === taskId)
    if (!task?.rivalSelection) {
      return { success: false, error: 'Invalid rival selection task.' }
    }

    const requiredKeys = analyzeRequirements([
      ...(task.requirements || []),
      ...(task.criteria || []),
    ])
    if (!requiredKeys.includes('completedTasks')) {
      requiredKeys.push('completedTasks')
    }

    const userData = await getGameUserData(freshUser, requiredKeys)
    if (!checkTaskRequirements(userData, task)) {
      return { success: false, error: 'Requirements not met' }
    }
    if (!checkTaskCriteria(userData, task)) {
      return { success: false, error: 'Criteria not met' }
    }

    const completedTasks = { ...(await getUserCompletedTasksMap(payload as any, freshUser.id)) }
    const existingCompletion = completedTasks[taskId]
    const now = new Date().toISOString()

    if (existingCompletion && !task.repeatable) {
      return { success: false, error: 'Rival selection is already complete.' }
    }

    const dailyAttempts = incrementDailyCount(
      getDailyCountForToday(
        existingCompletion?.dailyAttemptCount,
        existingCompletion?.dailyAttemptDate,
        existingCompletion?.updatedAt || existingCompletion?.completedAt,
        now,
      ),
      getUtcDateKey(now),
      now,
    )
    completedTasks[taskId] = {
      count: (existingCompletion?.count || 0) + 1,
      completedAt: existingCompletion?.completedAt || now,
      updatedAt: now,
      dailyAttemptCount: dailyAttempts.count,
      dailyAttemptDate: dailyAttempts.date,
    }
    completedTasksToSave = completedTasks
  }

  const writes: Promise<any>[] = [
    payload.update({
      collection: 'users',
      id: freshUser.id,
      data: updateData,
    }),
  ]

  if (completedTasksToSave) {
    writes.push(setUserCompletedTasksMap(payload as any, freshUser.id, completedTasksToSave))
  }

  await Promise.all(writes)

  const expeditionResult = taskId
    ? await recordExpeditionActivityResult(
        freshUser.id,
        'task',
        taskId,
        true,
        { revalidatePaths: false },
      )
    : undefined

  return {
    success: true,
    rivalName: rivalUser.trainerName || 'Rival',
    expeditionProgress: expeditionResult?.expedition,
  }
}
