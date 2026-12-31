'use client'

import { useEffect, useState, useRef } from 'react'
import { ShopConfig } from '@/data/shops/types'
import { useUser } from '@/context/UserContext'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Loader2, ShoppingBag } from 'lucide-react'
import { SectionDivider } from '@/components/ui/section-divider'
import { toast } from 'sonner'
import { purchaseShopItem, PurchaseItemResult } from '@/utilities/shops/actions'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { cn } from '@/lib/utils'
import { useGameUserData } from '@/hooks/useGameUserData'
import { getCurrency } from '@/data/currencies'
import {
  isOutOfStock,
  shouldDisplayShopItem,
  type ShopPurchaseData,
} from '@/utilities/shops/stock'
import { shouldShowShopPurchaseOverlay } from '@/utilities/shops/purchase-presentation'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { checkShopItemRequirements, checkShopRequirements } from '@/utilities/shops/requirements'

interface ShopDetailContentProps {
  shop: ShopConfig
}

type PendingShopPurchase = Pick<ShopConfig['items'][number], 'id' | 'name' | 'cost'> & {
  requestId: string
}

// Keep an uncertain purchase available when the player closes and reopens the shop.
const unresolvedPurchases = new Map<string, PendingShopPurchase>()
const inFlightPurchases = new Set<string>()

export function ShopDetailContent({ shop }: ShopDetailContentProps) {
  const userData = useGameUserData()
  const { refreshUser, applyConfirmedResources } = useUser()
  const purchaseKey = userData ? JSON.stringify([userData.user.id, shop.id]) : null
  const [unresolved, setUnresolved] = useState<PendingShopPurchase | null>(null)
  const purchaseInFlight = useRef(false)
  useEffect(() => {
    setUnresolved(purchaseKey ? unresolvedPurchases.get(purchaseKey) ?? null : null)
  }, [purchaseKey])
  const containerRef = useRef<HTMLDivElement>(null)

  const [purchasingItem, setPurchasingItem] = useState<string | null>(null)
  const [pendingPurchase, setPendingPurchase] = useState<ShopConfig['items'][number] | null>(null)
  const [purchaseResult, setPurchaseResult] = useState<PurchaseItemResult | null>(null)
  const [lastPurchasedItemName, setLastPurchasedItemName] = useState<string | null>(null)
  const [purchaseOverrides, setPurchaseOverrides] = useState<
    Record<string, ShopPurchaseData>
  >({})

  if (!userData) {
    return (
      <div className="flex justify-center items-center h-48">
            <Loader2 className="h-8 w-8 animate-spin text-game-muted" />
      </div>
    )
  }

  // Double check requirements
  if (!checkShopRequirements(userData, shop)) {
    return (
      <div className="p-8 text-center text-game-danger">You do not have access to this shop yet.</div>
    )
  }

  const executeBuy = async (purchase: PendingShopPurchase) => {
    if (!purchaseKey || purchaseInFlight.current || inFlightPurchases.has(purchaseKey)) return
    const { id: itemId, name: itemName } = purchase
    purchaseInFlight.current = true
    inFlightPurchases.add(purchaseKey)
    unresolvedPurchases.set(purchaseKey, purchase)
    setPurchasingItem(itemId)

    try {
      const result = await purchaseShopItem(shop.id, itemId, purchase.requestId, purchase.cost)
      unresolvedPurchases.delete(purchaseKey)
      setUnresolved(null)
      if (result.success) {
        const purchaseData = result.purchaseData
        if (purchaseData) {
          setPurchaseOverrides((current) => ({
            ...current,
            [itemId]: purchaseData,
          }))
        }
        setLastPurchasedItemName(itemName)
        const receipt = result.confirmedResources
        const invalidates: GameDataKeys[] = ['inventory', 'shopPurchases']
        if (result.rewards?.eggs?.length) invalidates.push('ordinaryEggCount')
        if (result.rewards?.cards?.length) invalidates.push('tcg')
        if (result.rewards?.pokemon?.length) invalidates.push('pokemon', 'pokedex')
        else if (result.rewards?.researchXp?.length) invalidates.push('pokedex')
        if (result.rewards?.tasksCompleted?.length) invalidates.push('completedTasks')
        void (receipt ? applyConfirmedResources(receipt) : Promise.resolve())
          .catch(console.error)
          .then(() => refreshUser(true, invalidates))
          .catch(console.error)

        if (shouldShowShopPurchaseOverlay(result)) {
          setPurchaseResult(result)
        } else {
          toast.success(`Purchased ${itemName}!`)
        }
      } else {
        toast.error(result.message || 'Purchase failed')
      }
    } catch {
      setUnresolved(purchase)
    } finally {
      purchaseInFlight.current = false
      inFlightPurchases.delete(purchaseKey)
      setPurchasingItem(null)
    }
  }

  const requestBuy = (item: ShopConfig['items'][number]) => {
    if (purchaseInFlight.current || (purchaseKey && unresolvedPurchases.has(purchaseKey))) return
    setPendingPurchase(item)
  }

  const shopPurchases = {
    ...((userData.shopPurchases || {}) as Record<string, ShopPurchaseData>),
    ...Object.fromEntries(Object.entries(purchaseOverrides).filter(([id, receipt]) => {
      const newer = (userData.shopPurchases as Record<string, ShopPurchaseData> | undefined)?.[id]
      return !newer?.lastPurchasedAt || Date.parse(newer.lastPurchasedAt) <= Date.parse(receipt.lastPurchasedAt ?? '')
    })),
  }
  const visibleItems = shop.items.filter((item) => {
    return (
      checkShopItemRequirements(userData, shop, item) &&
      shouldDisplayShopItem(item, shopPurchases[item.id])
    )
  })
  const userCurrency = (userData.user.currency || {}) as Record<string, number>
  const shopCurrencyBalances = Array.from(
    new Set(
      visibleItems.flatMap((item) =>
        item.cost
          .filter((cost) => cost.type === 'currency')
          .map((cost) => cost.id),
      ),
    ),
  )
    .map((currencyId) => ({
      currency: getCurrency(currencyId),
      id: currencyId,
      amount: userCurrency[currencyId] || 0,
    }))
    .filter(({ currency }) => !!currency)
  return (
    <div ref={containerRef} className="relative z-10">
      <RewardResultOverlay
        result={purchaseResult}
        onClose={() => setPurchaseResult(null)}
        title="PURCHASED"
        message={lastPurchasedItemName}
        icon={shop.icon}
        iconAlt={shop.name}
      />

      <AlertDialog
        open={!!pendingPurchase}
        onOpenChange={(open) => !open && setPendingPurchase(null)}
      >
        <AlertDialogContent className="border-game-border bg-game-surface text-game-ink">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl text-game-ink">
              Confirm purchase
            </AlertDialogTitle>
            <AlertDialogDescription className="text-game-muted">
              {pendingPurchase
                ? `Purchase ${pendingPurchase.name} for ${pendingPurchase.cost
                    .map((cost) => `${cost.amount} ${cost.type === 'currency' ? getCurrency(cost.id)?.name || cost.id : 'items'}`)
                    .join(' and ')}?`
                : 'Choose whether to complete this purchase.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-3">
            <AlertDialogCancel className="min-h-11 border-game-border text-game-ink hover:bg-game-surface-raised">
              Keep browsing
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
              onClick={() => {
                if (!pendingPurchase) return
                const purchase = pendingPurchase
                setPendingPurchase(null)
                void executeBuy({ id: purchase.id, name: purchase.name, cost: purchase.cost, requestId: crypto.randomUUID() })
              }}
            >
              Confirm purchase
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="space-y-6">
        {unresolved && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-game-border p-3">
            <p role="status" className="text-sm text-game-muted">
              Couldn’t confirm the purchase of {unresolved.name}. Retry to check the same purchase.
            </p>
            <Button type="button" variant="outline" disabled={!!purchasingItem} onClick={() => void executeBuy(unresolved)}>
              Retry purchase
            </Button>
          </div>
        )}
        <SectionDivider className="mb-6" variant="chip">
          Available Items
        </SectionDivider>

        {shopCurrencyBalances.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-1 text-center">
            {shopCurrencyBalances.map(({ currency, id, amount }) => (
              <div
                key={id}
                className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.08em] text-game-muted"
              >
                <CurrencySprite currencyId={currency!.id} width={16} height={16} />
                <span className="text-game-ink">{amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4">
          {visibleItems.map((item) => {
            const purchaseData = shopPurchases[item.id]
            const outOfStock = isOutOfStock(item, purchaseData)
            const itemCurrencyId = item.cost.find((cost) => cost.type === 'currency')?.id
            const eggReward = item.rewards.find((reward) => reward.type === 'egg')
            const pokemonReward = item.rewards.find((reward) => reward.type === 'pokemon')

            // Check Can Afford
            let canAfford = true
            for (const cost of item.cost) {
              if (cost.type === 'currency') {
                const currency = (userData.user.currency || {}) as Record<string, number>
                const current = currency[cost.id] || 0
                if (current < cost.amount) canAfford = false
              } else if (cost.type === 'item') {
                const userItem = (userData.inventory || []).find((i: any) => i.itemId === cost.id)
                const current = userItem ? (userItem.quantity as number) : 0
                if (current < cost.amount) canAfford = false
              }
            }

            return (
              <Card
                key={item.id}
                className={cn(
                  'relative flex flex-row items-center gap-3 overflow-hidden rounded-md rounded-tr-none border p-3',
                  outOfStock
                    ? 'border-game-danger/40 bg-game-surface'
                    : 'border-game-card-border bg-game-surface',
                )}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
                  style={{
                    backgroundImage: `url(${shop.background || '/backgrounds/shop.avif'})`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-game-surface-raised/76 via-game-surface/56 to-game-surface/10"
                />

                <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
                  {eggReward ? (
                    <PokemonRarityEggSprite
                      rarity={eggReward.eggData?.rarity}
                      alt=""
                      className="size-10"
                      sizes="40px"
                    />
                  ) : item.icon?.type === 'pokemon' && pokemonReward &&
                    (pokemonReward.pokemonData?.rarity === 'shiny' ||
                      pokemonReward.pokemonData?.shiny) ? (
                    <PokemonRaritySprite
                      formId={pokemonReward.pokemonData?.formId || item.icon.id}
                      view="front"
                      rarity="shiny"
                      alt={item.name}
                      normalizeVisibleBounds
                      className="size-9"
                      sizes="36px"
                    />
                  ) : item.icon ? (
                    <TaskIconDisplay
                      icon={item.icon}
                      normalizeVisibleBounds
                      outlineVisiblePixels
                      className="h-9 w-9"
                    />
                  ) : (
                    <ShoppingBag
                      className="h-7 w-7 text-game-charcoal"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end self-stretch text-right">
                  <div className="-mr-3 -mt-3 flex w-fit max-w-full items-center justify-end rounded-md rounded-tl-none rounded-tr-none rounded-br-none bg-game-charcoal px-2 py-1 text-white">
                    <h3
                      className="flex max-w-full items-center justify-end gap-1 whitespace-nowrap text-right text-xs font-bold leading-tight tracking-[0.12em]"
                      title={item.name}
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                      {outOfStock ? (
                        <span className="shrink-0 text-white/80">· OOS</span>
                      ) : item.cost.map((cost, idx) => (
                        <span
                          key={`${cost.type}-${cost.id}-${idx}`}
                          className="inline-flex shrink-0 items-center gap-1 text-[10px] font-black uppercase tracking-[0.06em] text-white/90"
                          title={
                            cost.type === 'currency'
                              ? getCurrency(cost.id)?.name || cost.id
                              : cost.id
                          }
                        >
                          <span aria-hidden="true">·</span>
                          {cost.type === 'item' && (
                            <TaskIconDisplay
                              icon={{ type: 'item', id: cost.id }}
                              normalizeVisibleBounds
                              className="size-3.5"
                            />
                          )}
                          <span className="font-mono">
                            {cost.amount.toLocaleString()}
                          </span>
                        </span>
                      ))}
                    </h3>
                  </div>

                  <div className="relative z-20 mt-2 flex max-w-full justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={outOfStock || !canAfford || !!purchasingItem || !!unresolved}
                      onClick={() => requestBuy(item)}
                      aria-label={`Buy ${item.name}`}
                      title={`Buy ${item.name}`}
                      className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/65 p-0 text-game-charcoal shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/90 active:bg-game-surface-raised disabled:opacity-40"
                    >
                      {purchasingItem === item.id ? (
                        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                      ) : itemCurrencyId ? (
                        <CurrencySprite
                          currencyId={itemCurrencyId}
                          width={24}
                          height={24}
                          alt=""
                        />
                      ) : (
                        <TaskIconDisplay
                          icon={shop.icon}
                          normalizeVisibleBounds
                          className="size-7"
                        />
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}

          {visibleItems.length === 0 && (
            <Card className="rounded-md border-game-border bg-game-surface p-6 text-center text-game-muted">
              No Products are currently available for Purchase
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
