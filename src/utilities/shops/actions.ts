'use server'

import type { ConfirmedGameResources } from '@/utilities/confirmed-game-resources'
import { getPayload } from 'payload'
import payloadConfig from '@/payload.config'
import { checkUserAuth } from '@/utilities/auth/server-auth'
import { shops } from '@/data/shops'
import { getEffectiveContent } from '@/utilities/events/server'
import { grantRewards, type Reward, type RewardSummary } from '@/utilities/rewards/reward-logic'
import { getGameUserData } from '@/utilities/game-data'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  getEffectivePurchaseCount,
  isOutOfStock,
  type ShopPurchaseData,
} from '@/utilities/shops/stock'
import {
  checkShopItemRequirements,
  checkShopRequirements,
  getShopItemRequirements,
} from '@/utilities/shops/requirements'
import {
  getUserInventoryMap,
  getUserShopPurchasesRecord,
  setUserInventoryMap,
  setUserShopPurchasesRecord,
} from '@/utilities/user-state'
import { recordDailyActivityProgress } from '@/utilities/tasks/daily-progress'
import {
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'

export interface PurchaseItemResult {
  success: boolean
  message?: string
  rewards?: RewardSummary
  purchaseData?: ShopPurchaseData
  confirmedResources?: ConfirmedGameResources
}

class ShopEggCapacityError extends Error {
  constructor() {
    super('There’s no room for another Egg. Make room in your Pokémon Box or hatch an Egg first.')
  }
}

export async function purchaseShopItem(
  shopId: string,
  itemId: string,
  clientActionId: string,
  expectedCost?: import('@/data/shops/types').ShopCost[],
): Promise<PurchaseItemResult> {
  const { user } = await checkUserAuth()
  if (!user) {
    return { success: false, message: 'Not authenticated' }
  }

  try {
    const payload = await getPayload({ config: payloadConfig })
    const result = await runEconomyAction<PurchaseItemResult>(
      {
        userId: user.id,
        action: 'shop-purchase',
        requestId: clientActionId,
        payload,
      },
      async ({ payload: transactionalPayload, req }) => {
        const shop = await getEffectiveContent('shop', shopId, user)
        if (!shop) return { success: false, message: 'Shop is no longer available' }
        const item = shop.items.find(entry => entry.id === itemId)
        if (!item) return { success: false, message: 'Offer is no longer available' }
        if (expectedCost && JSON.stringify(expectedCost) !== JSON.stringify(item.cost)) return { success: false, message: 'This offer changed. Reopen the shop to see its current price.' }
        const requirements = [
          ...(shop.requirements || []),
          ...getShopItemRequirements(shop, item),
        ]
        const requiredKeys = analyzeRequirements(requirements)
        if (!requiredKeys.includes('currency')) requiredKeys.push('currency')
        if (!requiredKeys.includes('inventory')) requiredKeys.push('inventory')
        if (!requiredKeys.includes('shopPurchases')) {
          requiredKeys.push('shopPurchases')
        }

        const freshUser = await payload.findByID({
          collection: 'users',
          id: user.id,
          req,
        })
        const userData = await getGameUserData(freshUser, requiredKeys, {
          payload,
          req,
        })

        if (!checkShopRequirements(userData, shop)) {
          return { success: false, message: 'Shop locked' }
        }
        if (!checkShopItemRequirements(userData, shop, item)) {
          return { success: false, message: 'Item locked' }
        }

        const shopPurchases = (userData.shopPurchases || {}) as Record<
          string,
          ShopPurchaseData
        >
        if (isOutOfStock(item, shopPurchases[itemId])) {
          return { success: false, message: 'Out of stock' }
        }

        const currency = {
          ...((userData.currency || {}) as Record<string, number>),
        }
        const inventory = await getUserInventoryMap(payload, user.id, { req })

        for (const cost of item.cost) {
          if (!Number.isSafeInteger(cost.amount) || cost.amount <= 0) {
            throw new Error(`Invalid shop cost for ${shop.id}:${item.id}`)
          }
          if (cost.type === 'currency') {
            const current = currency[cost.id] || 0
            if (current < cost.amount) {
              return { success: false, message: `Not enough ${cost.id}` }
            }
            currency[cost.id] = current - cost.amount
          } else {
            const current = inventory[cost.id] || 0
            if (current < cost.amount) {
              return {
                success: false,
                message: `Not enough item: ${cost.id}`,
              }
            }
            inventory[cost.id] = current - cost.amount
          }
        }

        if (item.cost.some((cost) => cost.type === 'currency')) {
          await payload.update({
            collection: 'users',
            id: user.id,
            data: { currency },
            req,
          })
        }
        if (item.cost.some((cost) => cost.type === 'item')) {
          await setUserInventoryMap(payload, user.id, inventory, { req })
        }

        const currentPurchases = (await getUserShopPurchasesRecord(
          payload,
          user.id,
          { req },
        )) as Record<string, ShopPurchaseData>
        const nowIso = new Date().toISOString()
        const nextPurchaseData: ShopPurchaseData = {
          count:
            getEffectivePurchaseCount(item, currentPurchases[itemId]) + 1,
          lastPurchasedAt: nowIso,
        }
        currentPurchases[itemId] = nextPurchaseData
        await setUserShopPurchasesRecord(
          payload,
          user.id,
          currentPurchases as any,
          { req },
        )

        const rewardsToGrant: Reward[] = item.rewards.map((reward) => ({
          ...reward,
          dropChance: 100,
        }))
        let expectedEggs = 0
        for (const reward of rewardsToGrant) {
          if (reward.type !== 'egg') continue
          const quantity = reward.quantity ?? 1
          if (typeof quantity !== 'number' || !Number.isSafeInteger(quantity) || quantity < 1) {
            throw new Error(`Invalid egg quantity for shop offer ${shop.id}:${item.id}`)
          }
          expectedEggs += quantity
        }
        const { summary } = await grantRewards(user.id, rewardsToGrant, {
          skipDropChance: true,
          payload: transactionalPayload,
          req,
        })

        // Egg rewards can be skipped at capacity. Abort instead of charging for an ungranted egg.
        if ((summary.eggs?.length ?? 0) < expectedEggs) throw new ShopEggCapacityError()

        await recordDailyActivityProgress(
          user.id,
          {
            kind: 'shop_purchase',
            sourceId: `${shop.id}:${item.id}`,
          },
          { payload, req },
        )

        // Read back only balances that this purchase can affect, within the receipt transaction.
        const changedItems = new Set([
          ...item.cost.filter((cost) => cost.type === 'item').map((cost) => cost.id),
          ...(summary.items ?? []).map((reward) => reward.id),
        ])
        const changesWallet = item.cost.some((cost) => cost.type === 'currency') || (summary.currency?.length ?? 0) > 0
        const updatedInventory = changedItems.size
          ? await getUserInventoryMap(payload, user.id, { req })
          : undefined
        const updatedWallet = changesWallet
          ? await payload.findByID({ collection: 'users', id: user.id, depth: 0, req, select: { currency: true } })
          : undefined

        return {
          success: true,
          rewards: summary,
          purchaseData: nextPurchaseData,
          confirmedResources: {
            userId: user.id,
            confirmedAt: new Date().toISOString(),
            currency: updatedWallet?.currency ?? undefined,
            inventory: updatedInventory
              ? Object.fromEntries([...changedItems].map((id) => [id, updatedInventory[id] ?? 0]))
              : undefined,
          },
        }
      },
    )

    // The client applies this receipt and refreshes the affected scopes. Avoid
    // expiring all previously visited routes just to show the purchase result.
    return result
  } catch (error) {
    if (error instanceof ShopEggCapacityError) return { success: false, message: error.message }
    console.error('Shop purchase transaction failed', error)
    return { success: false, message: getEconomyActionErrorMessage(error) }
  }
}
