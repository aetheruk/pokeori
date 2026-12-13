'use server'

import { getPayload } from 'payload'
import payloadConfig from '@/payload.config'
import { checkUserAuth } from '@/utilities/auth/server-auth'
import { tasks } from '@/data/tasks'
import { CARELESS_TRAINER_TASK_ID, getFirstPartnerReplacement } from '@/data/first-partner-recovery'
import { getEffectiveContent } from '@/utilities/events/server'
import { resolveEventTaskClaim } from '@/utilities/events/participation'
import type { TaskExitModal } from '@/data/tasks'
import {
  checkTaskRequirements,
  checkTaskCriteria,
  isPokemonEligible,
  type UserTaskData,
} from '@/utilities/tasks/task-logic'
import { grantRewards, type Reward, type RewardSummary } from '@/utilities/rewards/reward-logic'
import { filterEligibleRewards } from '@/utilities/rewards/conditional-rewards'
import { revalidatePath } from 'next/cache'
import type { Pokemon, User } from '@/payload-types'
import { getGameUserData } from '@/utilities/game-data'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  grantExpeditionLivesForTask,
  grantExpeditionSafariBallsForTask,
  getExpeditionTaskStepStatusForUser,
  recordExpeditionActivityResult,
  type ExpeditionProgressSnapshot,
} from '@/utilities/expeditions/server'
import { isExpeditionTaskId } from '@/utilities/expeditions/activity-catalog'
import { redis } from '@/utilities/redis'
import { resolveTaskPokemonOrigin } from '@/utilities/pokemon/origin'
import { isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked } from '@/utilities/pokemon/release-lock'
import { getActiveEggCount } from '@/utilities/day-care/eggs'
import { PRIMO_TV_FINALE_ID, PRIMO_TV_HANDOVER_IDS } from '@/data/primo-tv'
import { primoStudioEggReward, settlePrimoEggHandover } from '@/utilities/day-care/primo-eggs'
import {
  getUserCompletedTasksMap,
  getUserInventoryMap,
  setUserCompletedTasksMap,
  setUserInventoryMap,
} from '@/utilities/user-state'
import {
  getDailyCountForToday,
  getUtcDateKey,
  incrementDailyCount,
  isToday,
} from '@/utilities/date-utils'
import { acquireActionLock, checkActionRateLimit, releaseActionLock } from '@/utilities/game-integrity'
import {
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'

// Server-side password map: taskId -> accepted passwords
// Passwords stored here only, never exposed to client
const TASK_PASSWORDS: Record<string, string[]> = {
  'debug-enter-modal': ['pikachu'],
  'pewter-school-glitch-teacher': ['missingno'],
  'day-care-security-helper-clue': ['arcanine'],
  'day-care-tutor-helper-clue': ['alakazam'],
  'day-care-nurse-helper-clue': ['chansey'],
  'day-care-playroom-helper-clue': ['mr mime', 'mr. mime', 'mrmime'],
  'day-care-naptime-helper-clue': ['hypno'],
}

function normalizeTaskPassword(password: string) {
  return password.trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ')
}

export async function validateEnterModalPassword(
  taskId: string,
  password: string,
): Promise<{ success: boolean; correct: boolean }> {
  const { user } = await checkUserAuth()
  if (!user) return { success: false, correct: false }
  if (typeof taskId !== 'string' || typeof password !== 'string' || password.length > 256) {
    return { success: false, correct: false }
  }
  const rateLimit = await checkActionRateLimit(user.id, 'task-password', 20, 60)
  if (!rateLimit.allowed) return { success: false, correct: false }

  const correctPasswords = TASK_PASSWORDS[taskId]
  if (!correctPasswords) return { success: false, correct: false }

  // Sanitize and compare (case-insensitive, trimmed)
  const sanitizedInput = normalizeTaskPassword(password)
  const sanitizedCorrect = correctPasswords.map(normalizeTaskPassword)

  const correct = sanitizedCorrect.includes(sanitizedInput)
  if (correct) {
    await redis.set(`task-password:${user.id}:${taskId}`, true, { ex: 600 })
  }
  return { success: true, correct }
}

export interface CompleteTaskResult {
  success: boolean
  message?: string
  exitModal?: TaskExitModal
  rewards?: RewardSummary
  expeditionProgress?: ExpeditionProgressSnapshot
}

export async function completeTask(
  taskId: string,
  selectedPokemonIds?: string[],
  clientActionId?: string,
): Promise<CompleteTaskResult> {
  const { user: authenticatedUser } = await checkUserAuth()
  if (!authenticatedUser) {
    return { success: false, message: 'Not authenticated' }
  }
  if (!clientActionId) {
    return { success: false, message: 'Missing action identifier' }
  }

  try {
    const result = await runEconomyAction<CompleteTaskResult>(
      {
        userId: authenticatedUser.id,
        action: 'complete-task',
        requestId: clientActionId,
      },
      async ({ payload, req }) => {
        const user = (await payload.findByID({
          collection: 'users',
          id: authenticatedUser.id,
          req,
        })) as User

  const eventClaim = await resolveEventTaskClaim(payload, user, taskId, req)
  let task = eventClaim?.task || await getEffectiveContent('task', taskId, user)
  if (!eventClaim && task && (task as any).eventContexts?.length) return { success: false, message: 'Accept this event task first' }
  let isGeneratedDaily = false
  if (!task) {
    const userRefetched = await payload.findByID({
      collection: 'users',
      id: user.id,
      req,
    })
    const activeDailies = ((userRefetched as any).activeDailyTasks as any[]) || []
    task = activeDailies.find((t: any) => t.id === taskId) as typeof task
    if (!task) {
      return { success: false, message: 'Task not found' }
    }
    isGeneratedDaily = true
    // Generated dailies keep their claim state on the daily itself, not in
    // completedTasks. Check inside the account transaction so fresh request
    // identifiers cannot claim the same daily again.
    if ((task as any).completed) {
      return { success: false, message: 'Task already completed' }
    }
    if (!isToday(user.lastDailyRefresh)) {
      return { success: false, message: 'Refresh your daily challenges first' }
    }
  }

  if (TASK_PASSWORDS[taskId] && !(await redis.get(`task-password:${user.id}:${taskId}`))) {
    return { success: false, message: 'Solve this task’s password first' }
  }

  const isExpeditionTask = task.expeditionOnly || isExpeditionTaskId(taskId)
  if (isExpeditionTask) {
    const expeditionTaskStatus = await getExpeditionTaskStepStatusForUser(
      payload,
      user.id,
      taskId,
    )
    if (expeditionTaskStatus !== 'current') {
      return {
        success: false,
        message:
          expeditionTaskStatus === 'stale'
            ? 'This expedition task is no longer the active step.'
            : 'This task is only available in its expedition.',
      }
    }
  }

  // Fetch requirements + criteria + inventory/pokemon for consumption
  const rewardConditions = (task.rewards || []).flatMap((reward) => reward.requirements || [])
  const allConditions = [
    ...(task.requirements || []),
    ...(task.criteria || []),
    ...rewardConditions,
  ]
  const requiredKeys = analyzeRequirements(allConditions)
  const hasCardSetRewardCondition = rewardConditions.some(
    (condition) =>
      condition.type === 'card_collected_set' ||
      condition.type === 'card_collected_total' ||
      condition.type === 'card_collected_specific',
  )
  if (hasCardSetRewardCondition && !requiredKeys.includes('tcg')) {
    requiredKeys.push('tcg')
  }

  if (!requiredKeys.includes('completedTasks')) requiredKeys.push('completedTasks')
  if (
    task.rewards.some(
      (reward) =>
        reward.type === 'active_companion_friendship' ||
        reward.type === 'active_companion_research_xp',
    ) &&
    !requiredKeys.includes('pokemon')
  ) {
    requiredKeys.push('pokemon')
  }

  const userData = await getGameUserData(user, requiredKeys, { payload, req })

  // 1. Check Requirements (Can they even see/start this?)
  if (!checkTaskRequirements(userData, task)) {
    return { success: false, message: 'Requirements not met' }
  }

  // 2. Check Criteria (Have they done it?)
  if (!checkTaskCriteria(userData, task)) {
    return { success: false, message: 'Criteria not met' }
  }

  // 3. Check Repeatable
  const existingCompletion = userData.completedTasks.find((t) => t.taskId === taskId)
  if (existingCompletion && !task.repeatable) {
    return { success: false, message: 'Task already completed' }
  }

  let firstPartnerReplacement: Reward | undefined
  if (taskId === CARELESS_TRAINER_TASK_ID) {
    firstPartnerReplacement = getFirstPartnerReplacement(tasks, userData.completedTasks)
    if (!firstPartnerReplacement) {
      return { success: false, message: 'No original starter choice was found.' }
    }
    // Include hidden/fused records too; never replace a partner still owned.
    const roster = await payload.find({
      collection: 'pokemon',
      where: { user: { equals: user.id } },
      depth: 0,
      pagination: false,
      select: { obtainedMethod: true, obtainedSourceId: true, ballType: true, background: true },
      req,
    })
    if (roster.docs.some(isFirstPartnerPokemon)) {
      return { success: false, message: 'You still have your first partner Pokémon.' }
    }
    const eggs = await getActiveEggCount(payload, user.id)
    if (roster.docs.length + eggs >= (user.maxPokemon || 50)) {
      return { success: false, message: 'Make room in your Pokémon Box before accepting the replacement.' }
    }
  }

  const companionServiceRewards = (task.rewards || []).filter(
    (reward) =>
      reward.type === 'active_companion_friendship' ||
      reward.type === 'active_companion_research_xp',
  )
  const activeCompanion =
    companionServiceRewards.length > 0
      ? userData.pokemon.find(
          (pokemon) => pokemon.isCompanion === true || pokemon.partner === true,
        )
      : undefined

  if (companionServiceRewards.length > 0 && !activeCompanion) {
    return {
      success: false,
      message: 'Choose a companion Pokemon before using this service.',
    }
  }

  const friendshipGain = companionServiceRewards
    .filter((reward) => reward.type === 'active_companion_friendship')
    .reduce(
      (total, reward) => total + (typeof reward.quantity === 'number' ? reward.quantity : 1),
      0,
    )

  if (activeCompanion && friendshipGain > 0 && (activeCompanion.friendship || 0) >= 255) {
    return {
      success: false,
      message: `${activeCompanion.name || 'Your companion'} already has maximum friendship.`,
    }
  }

  // 4. Handle Consumption
  const pokemonToConsume: string[] = []
  const itemsToConsume: { id: string; quantity: number }[] = []
  const currencyToConsume: { id: string; quantity: number }[] = []

  const conditionsToCheck = [...(task.requirements || []), ...(task.criteria || [])]

  for (const crit of conditionsToCheck) {
    if (!crit.consume) continue

    if (crit.type === 'pokemon_owned') {
      const countNeeded = crit.count || 1
      const matches = userData.pokemon.filter((p) => {
        if (isFirstPartnerPokemon(p) || isPokemonReleaseLocked(p)) return false
        if (crit.pokemonCriteria) return isPokemonEligible(p, crit.pokemonCriteria)
        if (crit.targetId) return p.speciesId === Number(crit.targetId)
        return true
      })

      if (matches.length < countNeeded) {
        return { success: false, message: `Not enough eligible Pokemon for ${crit.type}` }
      }

      if (selectedPokemonIds && selectedPokemonIds.length > 0) {
        const selectedMatches = matches.filter((p) => selectedPokemonIds.includes(p.id))
        if (selectedMatches.length < countNeeded) {
          return {
            success: false,
            message: `Selected Pokemon do not match criteria or not enough selected.`,
          }
        }
        selectedMatches.slice(0, countNeeded).forEach((p) => pokemonToConsume.push(p.id))
      } else {
        return { success: false, message: 'Please select Pokemon to hand over.' }
      }
    } else if (crit.type === 'egg_owned' && !PRIMO_TV_HANDOVER_IDS.some((id) => id === taskId)) {
      return { success: false, message: 'This task does not accept egg handovers.' }
    } else if (crit.type === 'item_owned') {
      const item = userData.inventory.find((i) => i.itemId === crit.targetId)
      if (!item || item.quantity < (crit.count || 1)) {
        return { success: false, message: `Not enough items: ${crit.targetId}` }
      }
      // Use item.itemId as ID for embedded inventory consumption
      itemsToConsume.push({ id: item.itemId, quantity: crit.count || 1 })
    } else if (crit.type === 'currency_owned') {
      const currencyId = (crit.targetId as string) || 'crystals'
      // @ts-expect-error - dynamic key access
      const currentAmount = user.currency?.[currencyId] || 0
      if (currentAmount < (crit.count || 1)) {
        return { success: false, message: `Not enough ${currencyId}` }
      }
      currencyToConsume.push({ id: currencyId, quantity: crit.count || 1 })
    }
  }

  const uniquePokemonToConsume = [...new Set(pokemonToConsume)]
  const primoHandover = PRIMO_TV_HANDOVER_IDS.find((id) => id === taskId)
  const primoResult = primoHandover
    ? await settlePrimoEggHandover(payload, req, user, primoHandover)
    : undefined
  if (primoResult?.ok === false) return { success: false, message: primoResult.message }

  // Execute Consumption
  // Delete Pokemon sequentially because Mongo sessions cannot run concurrent operations.
  for (const id of uniquePokemonToConsume) {
    await payload.delete({
      collection: 'pokemon',
      id,
      req,
    })
    }

    // Reduce Items (Embedded)
    if (itemsToConsume.length > 0) {
      const userInventory = await getUserInventoryMap(payload, user.id, { req })

      itemsToConsume.forEach(({ id: itemId, quantity }) => {
        userInventory[itemId] = Math.max(0, (userInventory[itemId] || 0) - quantity)
      })

      await setUserInventoryMap(payload, user.id, userInventory, { req })
    }

    // Reduce Currency
    if (currencyToConsume.length > 0) {
      const newCurrency = { ...user.currency }
      let hasUpdate = false
      for (const c of currencyToConsume) {
        // @ts-expect-error - dynamic key access
        const current = newCurrency[c.id] || 0
        // @ts-expect-error - dynamic key access
        newCurrency[c.id] = Math.max(0, current - c.quantity)
        hasUpdate = true
      }

      if (hasUpdate) {
        await payload.update({
          collection: 'users',
          id: user.id,
          data: {
            currency: newCurrency,
          },
          req,
        })
        user.currency = newCurrency
      }
    }

  // 5. Grant Rewards
  const safariBallRewards = task.rewards.filter(
    (reward) => reward.type === 'expedition_safari_balls',
  )
  const expeditionLivesRewards = task.rewards.filter(
    (reward) => reward.type === 'expedition_lives',
  )
  const rewardsToGrant: Reward[] = filterEligibleRewards(
    firstPartnerReplacement ? [firstPartnerReplacement] : task.rewards as Reward[],
    userData as any,
    { category: task.category, subCategory: task.subCategory },
  ).flatMap((r) => {
    if (r.type === 'expedition_safari_balls') return []
    if (r.type === 'expedition_lives') return []
    if (r.type === 'active_companion_friendship') return []

    const pokemonOrigin = r.type === 'pokemon' ? resolveTaskPokemonOrigin(task, r) : undefined
    const reward: Reward = {
      ...r,
      ...(r.type === 'active_companion_research_xp' && activeCompanion
        ? {
            type: 'pokemon_research_xp' as const,
            targetId: activeCompanion.formId,
            isCompanion: true,
          }
        : {}),
      dropChance: r.dropChance || 100,
      pokemonData: pokemonOrigin
        ? {
            ...r.pokemonData,
            ...pokemonOrigin,
          }
        : r.pokemonData,
      skill: r.skill,
    }
    // if (r.type === 'currency') {
    //   reward.targetId = r.targetId || 'crystals'
    // }
    return [reward]
  })

  if (taskId === PRIMO_TV_FINALE_ID) rewardsToGrant.push(primoStudioEggReward)
  const { summary } = await grantRewards(user.id, rewardsToGrant, { payload, req })
  if (taskId === PRIMO_TV_FINALE_ID) {
    if (summary.eggs?.length !== 1 || primoResult?.returned.length !== 5) {
      throw new Error('Could not settle the complete studio egg handback')
    }
    summary.eggs = [...primoResult.returned, ...summary.eggs]
  }
  if (firstPartnerReplacement && !summary.pokemon.some((pokemon) => pokemon.speciesId === Number(firstPartnerReplacement?.targetId))) {
    throw new Error('Could not grant the first partner replacement')
  }
  if (eventClaim) await payload.update({ collection: 'event-participation', id: eventClaim.record.id, data: { claimedAt: new Date().toISOString() }, req })

  if (activeCompanion && friendshipGain > 0) {
    const newFriendship = Math.min(255, (activeCompanion.friendship || 0) + friendshipGain)
    await payload.update({
      collection: 'pokemon',
      id: activeCompanion.id,
      data: { friendship: newFriendship },
      req,
    })
    summary.notices?.push({
      id: 'partner-friendship',
      title: `${activeCompanion.name || 'Companion'} friendship increased`,
      message: `+${newFriendship - (activeCompanion.friendship || 0)} friendship`,
    })
  }

  // 6. Record Completion
  const userRefetched = await payload.findByID({
    collection: 'users',
    id: user.id,
    req,
  })
  const updateData: Record<string, any> = {}

  if (!isGeneratedDaily) {
    const completedTasks = await getUserCompletedTasksMap(payload, user.id, { req })
    const storageId = taskId
    const existing = completedTasks[storageId]
    const completedAt = new Date().toISOString()
    const dailyAttempts = incrementDailyCount(
      getDailyCountForToday(
        existing?.dailyAttemptCount,
        existing?.dailyAttemptDate,
        existing?.updatedAt || existing?.completedAt,
        completedAt,
      ),
      getUtcDateKey(completedAt),
      completedAt,
    )

    if (existing) {
      existing.count = (existing.count || 0) + 1
      existing.updatedAt = completedAt
      if (!existing.completedAt) existing.completedAt = existing.updatedAt
      existing.dailyAttemptCount = dailyAttempts.count
      existing.dailyAttemptDate = dailyAttempts.date
      completedTasks[storageId] = existing
    } else {
      completedTasks[storageId] = {
        count: 1,
        completedAt,
        updatedAt: completedAt,
        dailyAttemptCount: dailyAttempts.count,
        dailyAttemptDate: dailyAttempts.date,
      }
    }
    await setUserCompletedTasksMap(payload, user.id, completedTasks, { req })

    // Also update activeDailyTasks if it's a static daily task
    let activeDailyTasks = (userRefetched as any).activeDailyTasks as any[]
    if (task.daily && activeDailyTasks) {
      const dailyGate = task.requirements.find(
        (requirement) =>
          requirement.type === 'daily_not_completed' &&
          String(requirement.targetId) === taskId,
      )
      const dailyAttemptLimit = Math.max(1, Math.floor(dailyGate?.count || 1))
      const completedForToday = dailyAttempts.count >= dailyAttemptLimit
      activeDailyTasks = activeDailyTasks.map((t) => {
        if (t.id === taskId) {
          return { ...t, completed: completedForToday }
        }
        return t
      })
      updateData.activeDailyTasks = activeDailyTasks
    }
  } else {
    // Update activeDailyTasks for generated daily tasks
    let activeDailyTasks = (userRefetched as any).activeDailyTasks as any[]
    if (activeDailyTasks) {
      activeDailyTasks = activeDailyTasks.map((t) => {
        if (t.id === taskId) {
          return { ...t, completed: true }
        }
        return t
      })
      updateData.activeDailyTasks = activeDailyTasks
    }
  }

  if (Object.keys(updateData).length > 0) {
    await payload.update({
      collection: 'users',
      id: user.id,
      data: updateData,
      req,
    })
  }

  for (const reward of expeditionLivesRewards) {
    const quantity = await grantExpeditionLivesForTask(
      payload,
      user.id,
      taskId,
      reward as Reward & { type: 'expedition_lives' },
      req,
      false,
    )
    summary.notices?.push({
      id: `expedition-lives-${taskId}`,
      title: quantity > 0 ? 'Expedition lives restored' : 'No lives needed',
      message: quantity > 0
        ? `+${quantity} expedition ${quantity === 1 ? 'life' : 'lives'} restored.`
        : 'This expedition already has all its lives.',
      icon: { type: 'item', id: 'revive' },
    })
  }

  const expeditionResult = await recordExpeditionActivityResult(
    user.id,
    'task',
    taskId,
    true,
    { payload, req, revalidatePaths: false },
  )

  for (const reward of safariBallRewards) {
    const quantity = await grantExpeditionSafariBallsForTask(
      payload,
      user.id,
      taskId,
      reward as Reward & { type: 'expedition_safari_balls' },
      req,
      false,
    )
    if (quantity > 0) {
      summary.notices?.push({
        id: `safari-balls-${taskId}`,
        title: 'Safari Balls found',
        message: `+${quantity} Safari Ball${quantity === 1 ? '' : 's'} added to this expedition.`,
        icon: { type: 'item', id: 'safari-ball' },
      })
    }
  }

  ;(summary as RewardSummary & {
    expeditionProgress?: ExpeditionProgressSnapshot
  }).expeditionProgress = expeditionResult.expedition

  return {
    success: true,
    rewards: summary,
    exitModal: task.exitModal,
    expeditionProgress: expeditionResult.expedition,
  }
      },
    )

    revalidatePath('/game/tasks')
    if (result.success && PRIMO_TV_HANDOVER_IDS.some((id) => id === taskId)) {
      revalidatePath('/game/pokemon')
      revalidatePath('/game/explore')
    }
    return result
  } catch (error) {
    console.error('Failed to complete task transaction', error)
    return { success: false, message: getEconomyActionErrorMessage(error) }
  }
}

export async function refreshDailyTasks(): Promise<{ success: boolean; message?: string }> {
  const { user } = await checkUserAuth()
  if (!user) {
    return { success: false, message: 'Not authenticated' }
  }

  const refreshLock = await acquireActionLock(`lock:daily-refresh:${user.id}`, 15)
  if (!refreshLock.acquired) {
    return { success: false, message: 'Daily challenges are already refreshing' }
  }

  try {
    const payload = await getPayload({ config: payloadConfig })
    const userRefetched = await payload.findByID({ collection: 'users', id: user.id })

    const completedTasks = await getUserCompletedTasksMap(payload, user.id)
    const hasTutorial16 = Boolean(completedTasks['tutorial-16'])

    if (!hasTutorial16) {
      return { success: false, message: 'Daily challenges are locked until tutorial completion' }
    }

    // Check if we already refreshed in the current UTC daily reset window.
    const lastRefresh = (userRefetched as any).lastDailyRefresh
      ? ((userRefetched as any).lastDailyRefresh as string)
      : null
    const today = new Date()

    if (isToday(lastRefresh, today)) {
      return { success: false, message: 'Already refreshed today' }
    }

    // A full requirement snapshot is intentional: daily source selection spans
    // locations, battles, games, shops, recipes, voyages, and TCG state.
    const { generateDailyTasks } = require('@/utilities/tasks/daily-generator')
    const userData = await getGameUserData(userRefetched as User)
    const yesterday = new Date(today)
    yesterday.setUTCDate(yesterday.getUTCDate() - 1)
    const previousTasks = isToday(lastRefresh, yesterday)
      ? ((userRefetched as any).activeDailyTasks as any[]) || []
      : undefined

    const newTasks = generateDailyTasks(userData, { previousTasks })

    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        lastDailyRefresh: today.toISOString(),
        activeDailyTasks: newTasks,
      } as any,
    })

    revalidatePath('/game/tasks')
    return { success: true }
  } finally {
    await releaseActionLock(refreshLock)
  }
}
