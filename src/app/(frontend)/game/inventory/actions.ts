'use server'

import { randomInt } from 'node:crypto'
import { openRumblePack } from '@/data/items/entries/rumble-figures'
import { getPayload } from 'payload'
import payloadConfig from '@/payload.config'
import { cookies, headers } from 'next/headers'
import { getItemById } from '@/data/items'
import { scratchCards } from '@/data/scratchcards'
import { grantRewards } from '@/utilities/rewards/reward-logic'
import { rollRandomPoolItemRewards } from '@/utilities/rewards/random-item-pool'
import type { Reward } from '@/data/types'
import type { User } from '@/payload-types'
import { startBattle } from '@/app/(frontend)/game/battles/actions'
import { startEncounter } from '@/app/(frontend)/game/locations/encounter/actions'
import { startGame } from '@/app/(frontend)/game/games/actions'
import { startFieldResearch } from '@/app/(frontend)/game/field-research/actions'
import { getGameById } from '@/data/games'
import {
  getGameActivityDomain,
  getGameActivityRoute,
  getGameActivityRouteForId,
} from '@/utilities/games/activity-domain'
import { drawTcgBoosterPacks } from '@/utilities/tcg/tcg-card-draw'
import type { TcgCard } from '@/data/tcg/types'
import { getItemSkillLockReason, getSkillLevel } from '@/utilities/skills/unlocks'
import {
  buildRandomGemRewards,
  buildRandomPokemonMaterialRewards,
  rollRandomPokemonMaterialCount,
} from '@/utilities/artisan/material-drops'
import { buildFieldObservationNutPouchRewards } from '@/utilities/research/berry-drops'
import {
  getUserCompletedTasksMap,
  getUserInventoryMap,
  setUserInventoryMap,
} from '@/utilities/user-state'
import type { RequirementData } from '@/utilities/requirements'
import {
  getEligibleScratchCardRewards,
  selectScratchCardReward,
} from '@/utilities/research/scratch-cards'
import {
  createEconomyRequestId,
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import {
  getIdempotentResult,
  setIdempotentResult,
} from '@/utilities/game-integrity'

function buildScratchRewardRequirementData(params: {
  user: User
  inventory: Record<string, number>
  completedTasks: Awaited<ReturnType<typeof getUserCompletedTasksMap>>
}): RequirementData {
  return {
    user: params.user as RequirementData['user'],
    inventory: Object.entries(params.inventory).map(([itemId, quantity]) => ({
      itemId,
      quantity,
    })),
    pokemon: [],
    tcg: [],
    pokedex: [],
    completedTasks: Object.entries(params.completedTasks).map(
      ([taskId, task]) => ({
        taskId,
        completedAt: task.completedAt || '',
        updatedAt: task.updatedAt,
        count: task.count || 1,
      }),
    ),
    battleResults: [],
    locationEncounterResults: [],
    gameResults: [],
    fieldResearchResults: [],
  }
}

export async function useScratchCard(itemId: string, clientActionId: string) {
  const payload = await getPayload({ config: payloadConfig })
  const token = (await cookies()).get('payload-token')?.value

  if (!token) {
    return { success: false, error: 'Unauthorized' }
  }

  const { user } = await payload.auth({ headers: await headers() })
  if (!user) {
    return { success: false, error: 'Unauthorized' }
  }

  const itemDef = getItemById(itemId)
  if (!itemDef?.scratchCardId) {
    return { success: false, error: 'Invalid scratch card' }
  }

  const cardConfig = scratchCards[itemDef.scratchCardId]
  if (!cardConfig) {
    return { success: false, error: 'Scratch card configuration not found' }
  }

  try {
    const result = await runEconomyAction(
      {
        userId: user.id,
        action: 'inventory-scratch-card',
        requestId: clientActionId,
        payload,
      },
      async ({ req }) => {
        const freshUser = await payload.findByID({
          collection: 'users',
          id: user.id,
          req,
        })
        const inventory = await getUserInventoryMap(payload, user.id, { req })
        const currentQty = inventory[itemId] || 0
        if (currentQty < 1) {
          return {
            success: false,
            error: 'You do not have this scratch card',
          }
        }

        const newInventory = { ...inventory }
        newInventory[itemId] = currentQty - 1
        if (newInventory[itemId] <= 0) delete newInventory[itemId]
        await setUserInventoryMap(payload, user.id, newInventory, { req })

        const completedTasks = await getUserCompletedTasksMap(
          payload,
          user.id,
          { req },
        )
        const requirementData = buildScratchRewardRequirementData({
          user: freshUser,
          inventory: newInventory,
          completedTasks,
        })
        const eligibleRewards = getEligibleScratchCardRewards(
          cardConfig.rewards,
          {
            inventory: newInventory,
            unlockedBanners: freshUser.unlockedBanners,
            unlockedIcons: freshUser.unlockedIcons,
            unlockedTitles: freshUser.unlockedTitles,
          },
          requirementData,
        )
        if (eligibleRewards.length === 0) {
          throw new Error('No eligible reward configuration found')
        }

        const selectedRewardConfig = selectScratchCardReward(
          eligibleRewards,
          Math.random(),
        )

        const rewardsToGrant = selectedRewardConfig?.reward || []
        let summary: any = null
        if (rewardsToGrant.length > 0) {
          const rewardResult = await grantRewards(user.id, rewardsToGrant, {
            source: 'scratch-card',
            payload,
            req,
          })
          summary = rewardResult.summary
        }

        return {
          success: true,
          rewards: rewardsToGrant,
          icon: selectedRewardConfig?.icon,
          summary,
          background: cardConfig.background,
        }
      },
    )

    return result
  } catch (error) {
    console.error('Error using scratch card:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  }
}

export async function useBoosterPack(itemId: string, clientActionId: string) {
  const payload = await getPayload({ config: payloadConfig })
  const token = (await cookies()).get('payload-token')?.value

  if (!token) return { success: false, error: 'Unauthorized' }

  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { success: false, error: 'Unauthorized' }

  const itemDef = getItemById(itemId)
  if (!itemDef?.boosterPack) {
    return { success: false, error: 'Invalid booster pack' }
  }

  const { setId, cardsPerPack } = itemDef.boosterPack

  try {
    const result = await runEconomyAction(
      {
        userId: user.id,
        action: 'inventory-open-booster',
        requestId: clientActionId,
        payload,
      },
      async ({ req }) => {
        const inventory = await getUserInventoryMap(payload, user.id, { req })
        const currentQty = inventory[itemId] || 0
        if (currentQty < 1) {
          return {
            success: false,
            error: 'You do not have this booster pack',
          }
        }

        const binderId = `binder-${setId}`
        if ((inventory[binderId] || 0) < 1) {
          return {
            success: false,
            error: `You need the ${itemDef.name.replace('Booster Pack', 'Binder')} to open this pack! Obtain the binder first.`,
          }
        }

        const newInventory = { ...inventory }
        newInventory[itemId] = currentQty - 1
        if (newInventory[itemId] <= 0) delete newInventory[itemId]
        await setUserInventoryMap(payload, user.id, newInventory, { req })

        const drawResult = await drawTcgBoosterPacks({
          setId,
          cardsPerPack,
          packCount: 1,
          userInventory: newInventory,
          payload,
          req,
        })
        const drawnCards: TcgCard[] = drawResult.packs.flatMap(
          (pack) => pack.cards,
        )
        return {
          success: true,
          cards: drawnCards,
          godPack: drawResult.packs.some((pack) => pack.godPack),
        }
      },
    )

    return result
  } catch (error) {
    console.error('Error opening booster pack:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  }
}

export async function useAllBoosterPacks(
  itemId: string,
  clientActionId: string,
) {
  const payload = await getPayload({ config: payloadConfig })
  const token = (await cookies()).get('payload-token')?.value

  if (!token) return { success: false, error: 'Unauthorized' }

  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { success: false, error: 'Unauthorized' }

  const itemDef = getItemById(itemId)
  if (!itemDef?.boosterPack) {
    return { success: false, error: 'Invalid booster pack' }
  }

  const { setId, cardsPerPack } = itemDef.boosterPack

  try {
    const result = await runEconomyAction(
      {
        userId: user.id,
        action: 'inventory-open-all-boosters',
        requestId: clientActionId,
        payload,
      },
      async ({ req }) => {
        const inventory = await getUserInventoryMap(payload, user.id, { req })
        const currentQty = inventory[itemId] || 0
        if (currentQty < 1) {
          return {
            success: false,
            error: 'You do not have this booster pack',
          }
        }
        const binderId = `binder-${setId}`
        if ((inventory[binderId] || 0) < 1) {
          return {
            success: false,
            error: `You need the ${itemDef.name.replace('Booster Pack', 'Binder')} to open this pack! Obtain the binder first.`,
          }
        }

        const newInventory = { ...inventory }
        delete newInventory[itemId]
        await setUserInventoryMap(payload, user.id, newInventory, { req })

        const drawnCards: TcgCard[] = []
        let packsRemaining = currentQty
        let godPacks = 0
        while (packsRemaining > 0) {
          const packCount = Math.min(100, packsRemaining)
          const drawResult = await drawTcgBoosterPacks({
            setId,
            cardsPerPack,
            packCount,
            bulkPenalty: true,
            userInventory: newInventory,
            payload,
            req,
          })
          drawnCards.push(...drawResult.packs.flatMap((pack) => pack.cards))
          godPacks += drawResult.packs.filter((pack) => pack.godPack).length
          packsRemaining -= packCount
        }

        return {
          success: true,
          cards: drawnCards,
          packsOpened: currentQty,
          godPacks,
        }
      },
    )

    return result
  } catch (error) {
    console.error('Error opening booster pack stack:', error)
    return { success: false, error: getEconomyActionErrorMessage(error) }
  }
}

import { getLevelFromExp } from '@/data/skills/xp'

export async function useConsumable(
  itemId: string,
  clientActionId: string,
): Promise<{
  success: boolean
  error?: string
  message?: string
  summary?: any
  redirect?: string
}> {
  const payload = await getPayload({ config: payloadConfig })
  const token = (await cookies()).get('payload-token')?.value

  if (!token) return { success: false, error: 'Unauthorized' }

  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { success: false, error: 'Unauthorized' }
  if (!clientActionId) return { success: false, error: 'Missing action identifier' }

  const itemDef = getItemById(itemId)
  if (!itemDef) return { success: false, error: 'Item not found' }
  if (
    itemDef.effects?.grantRandomPokemonMaterials ||
    itemDef.effects?.grantRandomGems ||
    itemDef.effects?.grantRandomDyeNuts ||
    itemDef.effects?.grantRandomPoolItems ||
    itemDef.effects?.openRewards
  ) {
    const materialRange = itemDef.effects.grantRandomPokemonMaterials
    const gemRange = itemDef.effects.grantRandomGems
    const nutRange = itemDef.effects.grantRandomDyeNuts
    const itemPool = itemDef.effects.grantRandomPoolItems

    try {
      const response = await runEconomyAction(
        { userId: user.id, action: 'use-material-pouch', requestId: clientActionId },
        async ({ payload: transactionPayload, req }) => {
          const freshUser = nutRange
            ? await transactionPayload.findByID({
                collection: 'users',
                id: user.id,
                req,
              })
            : null
          const inventory = await getUserInventoryMap(transactionPayload, user.id, { req })
          const currentQty = inventory[itemId] || 0
          if (currentQty < 1) return { success: false, error: 'You do not have this item' }
          if (itemDef.consume !== false) {
            inventory[itemId] = currentQty - 1
            if (inventory[itemId] <= 0) delete inventory[itemId]
            await setUserInventoryMap(transactionPayload, user.id, inventory, { req })
          }

          const materialCount = materialRange
            ? rollRandomPokemonMaterialCount(materialRange.min, materialRange.max)
            : 0
          const gemCount = gemRange
            ? rollRandomPokemonMaterialCount(gemRange.min, gemRange.max)
            : 0
          const nutCount = nutRange
            ? rollRandomPokemonMaterialCount(nutRange.min, nutRange.max)
            : 0
          const rewards = [
            ...(itemDef.effects?.openRewards || []),
            ...(itemPool ? rollRandomPoolItemRewards(itemPool) : []),
            ...(materialRange
              ? buildRandomPokemonMaterialRewards(materialCount)
              : []),
            ...(gemRange ? buildRandomGemRewards(gemCount) : []),
            ...(nutRange
              ? buildFieldObservationNutPouchRewards(
                  nutCount,
                  getSkillLevel(freshUser?.skills, 'researching'),
                )
              : []),
          ]
          const result = await grantRewards(user.id, rewards, {
            source: 'consumable', payload: transactionPayload, req,
          })
          const rewardDetails = [
            materialCount > 0
              ? `${materialCount} crafting ${materialCount === 1 ? 'material' : 'materials'}`
              : null,
            gemCount > 0 ? `${gemCount} ${gemCount === 1 ? 'gem' : 'gems'}` : null,
            nutCount > 0
              ? `${nutCount} ${nutCount === 1 ? 'Apricorn' : 'Apricorns'}`
              : null,
          ].filter(Boolean)
          return {
            success: true,
            message: itemDef.effects?.openRewards || itemPool
              ? `Opened ${itemDef.name}!`
              : `Found ${rewardDetails.join(' and ')}!`,
            summary: result.summary,
          }
        },
      )

      return response
    } catch (error) {
      console.error('Error opening inventory pouch:', error)
      return { success: false, error: 'Failed to open item' }
    }
  }

  if (itemDef.effects?.grantSkillXp) {
    const { skill, amount } = itemDef.effects.grantSkillXp

    try {
      const response = await runEconomyAction(
        { userId: user.id, action: 'use-skill-consumable', requestId: clientActionId },
        async ({ payload: transactionPayload, req }) => {
          const freshUser = await transactionPayload.findByID({ collection: 'users', id: user.id, req })
          const skillLockReason = getItemSkillLockReason(itemDef, freshUser.skills)
          if (skillLockReason) return { success: false, error: skillLockReason }
          const inventory = await getUserInventoryMap(transactionPayload, user.id, { req })
          const currentQty = inventory[itemId] || 0
          if (currentQty < 1) return { success: false, error: 'You do not have this item' }
          if (itemDef.consume !== false) {
            inventory[itemId] = currentQty - 1
            if (inventory[itemId] <= 0) delete inventory[itemId]
            await setUserInventoryMap(transactionPayload, user.id, inventory, { req })
          }
          const rewardsToGrant: Reward[] = [{ type: 'xp', skill, quantity: amount }]
          const result = await grantRewards(user.id, rewardsToGrant, {
            source: 'consumable', payload: transactionPayload, req,
          })
          return { success: true, message: `Gained ${amount} ${skill} XP!`, summary: result.summary }
        },
      )

      return response
    } catch (error) {
      console.error('Error using consumable:', error)
      return { success: false, error: 'Failed to use item' }
    }
  }

  if (itemDef.effects?.grantPokemonResearchXp?.formId) {
    const { formId, amount } = itemDef.effects.grantPokemonResearchXp

    try {
      const response = await runEconomyAction(
        { userId: user.id, action: 'use-research-consumable', requestId: clientActionId },
        async ({ payload: transactionPayload, req }) => {
          const freshUser = await transactionPayload.findByID({ collection: 'users', id: user.id, req })
          const skillLockReason = getItemSkillLockReason(itemDef, freshUser.skills)
          if (skillLockReason) return { success: false, error: skillLockReason }
          const inventory = await getUserInventoryMap(transactionPayload, user.id, { req })
          const currentQty = inventory[itemId] || 0
          if (currentQty < 1) return { success: false, error: 'You do not have this item' }
          if (itemDef.consume !== false) {
            inventory[itemId] = currentQty - 1
            if (inventory[itemId] <= 0) delete inventory[itemId]
            await setUserInventoryMap(transactionPayload, user.id, inventory, { req })
          }
          const actualAmount = typeof amount === 'number'
            ? amount
            : Math.floor(Math.random() * (amount.max - amount.min + 1)) + amount.min
          const rewardsToGrant: Reward[] = [{ type: 'pokemon_research_xp', targetId: formId, quantity: actualAmount }]
          const result = await grantRewards(user.id, rewardsToGrant, {
            source: 'consumable', payload: transactionPayload, req,
          })
          return { success: true, message: `Gained ${actualAmount} Research XP!`, summary: result.summary }
        },
      )

      return response
    } catch (error) {
      console.error('Error using research consumable:', error)
      return { success: false, error: 'Failed to use item' }
    }
  }

  if (
    itemDef.effects?.startBattle ||
    itemDef.effects?.startEncounter ||
    itemDef.effects?.startResearch ||
    itemDef.effects?.startMinigame
  ) {
    try {
      const scopedRequestId = createEconomyRequestId(
        `event-item:${itemId}:${clientActionId}`,
      )
      const launchIdemKey = `event-item:launch:${user.id}:${scopedRequestId}`
      const cachedLaunch = await getIdempotentResult<{
        success: boolean
        redirect?: string
        error?: string
      }>(launchIdemKey)
      if (cachedLaunch) {
        return cachedLaunch
      }

      const consumed = await runEconomyAction(
        {
          userId: user.id,
          action: 'consume-event-item',
          requestId: scopedRequestId,
        },
        async ({ payload: transactionPayload, req }) => {
          const freshUser = await transactionPayload.findByID({
            collection: 'users',
            id: user.id,
            depth: 0,
            req,
          })
          const skillLockReason = getItemSkillLockReason(itemDef, freshUser.skills)
          if (skillLockReason) return { success: false, error: skillLockReason, consumed: false }
          const inventory = await getUserInventoryMap(transactionPayload, user.id, { req })
          const currentQty = inventory[itemId] || 0
          if (currentQty < 1) return { success: false, error: 'You do not have this item', consumed: false }
          if (itemDef.consume !== false) {
            inventory[itemId] = currentQty - 1
            if (inventory[itemId] <= 0) delete inventory[itemId]
            await setUserInventoryMap(transactionPayload, user.id, inventory, { req })
          }
          return { success: true, consumed: itemDef.consume !== false }
        },
      )
      if (!consumed.success) return consumed

      // 2. Start the game session and determine redirect
      let redirect = ''
      const failAndRefund = async (error: string) => {
        if (consumed.consumed) {
          await refundConsumedEventItem(user.id, itemId, scopedRequestId)
        }
        const failure = { success: false, error }
        await setIdempotentResult(launchIdemKey, failure, 300)
        return failure
      }

      if (itemDef.effects.startBattle) {
        const battleResult = await startBattle(itemDef.effects.startBattle.id)
        if (!battleResult.success) {
          return failAndRefund(battleResult.error || 'Failed to start battle')
        }
        redirect = '/game/battles/encounter'
      } else if (itemDef.effects.startEncounter) {
        const encounterResult = await startEncounter(
          itemDef.effects.startEncounter.id,
        )
        if (!encounterResult.success) {
          return failAndRefund('Failed to start encounter')
        }
        redirect = '/game/locations/encounter'
      } else if (
        itemDef.effects.startResearch ||
        itemDef.effects.startMinigame
      ) {
        const researchStart =
          itemDef.effects.startResearch || itemDef.effects.startMinigame
        if (!researchStart) {
          return failAndRefund('Failed to start research')
        }
        const activity = getGameById(researchStart.id)
        if (!activity) {
          return failAndRefund('Game not found')
        }
        const domain = getGameActivityDomain(activity.gameType)
        const activityResult =
          domain === 'game'
            ? await startGame(researchStart.id)
            : await startFieldResearch(researchStart.id)
        if (!activityResult.success) {
          return failAndRefund(activityResult.error || 'Failed to start activity')
        }
        redirect =
          getGameActivityRouteForId(researchStart.id) ||
          getGameActivityRoute(activity.gameType)
      }

      const successResult = {
        success: true,
        redirect,
      }
      await setIdempotentResult(launchIdemKey, successResult, 300)
      return successResult
    } catch (error) {
      console.error('Error starting event from item:', error)
      return { success: false, error: getEconomyActionErrorMessage(error) }
    }
  }

  return { success: false, error: 'This item cannot be used' }
}

async function refundConsumedEventItem(userId: string, itemId: string, scopedRequestId: string) {
  await runEconomyAction(
    { userId, action: 'refund-event-item', requestId: scopedRequestId },
    async ({ payload, req }) => {
      const inventory = await getUserInventoryMap(payload, userId, { req })
      inventory[itemId] = (inventory[itemId] || 0) + 1
      await setUserInventoryMap(payload, userId, inventory, { req })
      return { refunded: true }
    },
  )
}


/** Pack consumption and unique figure grants are committed with an idempotent receipt. */
export async function useRumblePack(clientActionId: string) {
  const payload = await getPayload({ config: payloadConfig })
  if (!(await cookies()).get('payload-token')?.value) return {success:false as const,error:'Unauthorized'}
  const {user}=await payload.auth({headers:await headers()})
  if (!user) return {success:false as const,error:'Unauthorized'}
  try {
    return await runEconomyAction({payload,userId:user.id,action:'inventory-open-rumble',requestId:clientActionId},async ({req})=>{
      const inventory=await getUserInventoryMap(payload,user.id,{req})
      const result=openRumblePack(inventory,()=>randomInt(0,2**32)/2**32)
      if (!result) return {success:false as const,error:'You do not have a Rumble Pack.'}
      await setUserInventoryMap(payload,user.id,result.inventory,{req})
      return {success:true as const,draws:result.draws}
    })
  } catch(error) {
    return {success:false as const,error:getEconomyActionErrorMessage(error)}
  }
}
