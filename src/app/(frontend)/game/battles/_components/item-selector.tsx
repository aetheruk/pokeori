'use client'

import { ArrowLeft, HeartOff, Loader2 } from 'lucide-react'
import { Fragment, useEffect, useState, type ElementType } from 'react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import { ItemSprite } from '@/components/ui/item-sprite'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { SectionDivider } from '@/components/ui/section-divider'
import { cn } from '@/lib/utils'
import { getMoveUseRestorePlan } from '@/utilities/battle/item-effects'
import { getBattleItemUseLimit } from '@/utilities/battle/item-use-limits'
import { getBattleRestrictedPokemonRarityLabel } from '@/utilities/pokemon/rarity-effects'
import type { BattleInventoryItem } from '@/utilities/battle/types'
import {
  getDoublesPokemon,
  getDoublesSlots,
} from '@/utilities/battle/doubles-state'
import { getBattleInventory } from '../actions'

import { useBattleContext } from './battle-context'
import { BattleActionTrigger } from './battle-action-trigger'

export function ItemSelector({
  embedded = false,
  onActionComplete,
}: {
  embedded?: boolean
  onActionComplete?: () => void
} = {}) {
  const Shell: ElementType = embedded ? Fragment : Drawer
  const Content: ElementType = embedded ? 'div' : DrawerContent
  const {
    battleState,
    battleInventoryItems,
    activePlayerMon,
    selectedDoublesSlot,
    handleDoublesChooseAction,
    isAnimating,
    isWaitingForServer,
    isWaitingForOpponent,
    handleUseItem: onUseItem,
  } = useBattleContext()
  const isDouble = battleState.format === 'double'
  const selectedMon = isDouble
    ? getDoublesPokemon(battleState, 'player', selectedDoublesSlot)
    : activePlayerMon
  const restrictedRarity = selectedMon && getBattleRestrictedPokemonRarityLabel(selectedMon)
  const itemDrawerContentId = `battle-item-drawer-${battleState.battleId}`

  const itemsUsedThisBattle = battleState.itemsUsedThisBattle?.length || 0
  const maxItemsPerBattle = getBattleItemUseLimit(battleState, 'player')
  const disabled =
    isAnimating ||
    isWaitingForServer ||
    isWaitingForOpponent ||
    !!battleState.isPvp ||
    battleState.status !== 'ongoing'
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<BattleInventoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [using, setUsing] = useState<string | null>(null)
  const [reviveItem, setReviveItem] = useState<BattleInventoryItem | null>(null)
  const activePokemonIsFainted =
    !isDouble &&
    battleState.playerTeam[battleState.activePlayerIndex]?.currentHp <= 0

  const reviveTargets = battleState.playerTeam.filter(
    (pokemon, index) =>
      !getBattleRestrictedPokemonRarityLabel(pokemon) &&
      !pokemon.disqualifiedByGymRule &&
      pokemon.currentHp <= 0 &&
      (!activePokemonIsFainted || index === battleState.activePlayerIndex),
  )

  const remainingUses = maxItemsPerBattle - itemsUsedThisBattle
  const canUseItems = remainingUses > 0

  useEffect(() => {
    if (open || embedded) {
      if (battleInventoryItems) {
        setItems(battleInventoryItems)
        setLoading(false)
        return
      }
      setLoading(true)
      getBattleInventory()
        .then((result) => {
          if (result.success) {
            setItems(result.items)
          }
        })
        .finally(() => setLoading(false))
    }
  }, [open, embedded, battleInventoryItems])

  const handleUseItem = async (itemId: string, targetPokemonIndex?: number) => {
    if (using) return
    setUsing(itemId)
    try {
      if (isDouble) {
        handleDoublesChooseAction({
          slot: selectedDoublesSlot,
          kind: 'item',
          itemId,
          targetPokemonIndex:
            targetPokemonIndex ??
            getDoublesSlots(battleState, 'player')[selectedDoublesSlot] ??
            undefined,
        })
      } else {
        await onUseItem(itemId, targetPokemonIndex)
      }
      setOpen(false)
      setReviveItem(null)
      onActionComplete?.()
    } finally {
      setUsing(null)
    }
  }

  const getStatusLabel = (status: string) =>
    status
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')

  const getClearStatusDescription = (
    clearStatus: BattleInventoryItem['battleEffect']['clearStatus'],
  ) => {
    if (!clearStatus) return null
    if (clearStatus === 'all') return 'Cure any status'
    if (Array.isArray(clearStatus))
      return `Cure ${clearStatus.map(getStatusLabel).join(' / ')}`
    return `Cure ${getStatusLabel(clearStatus)}`
  }

  const getEffectDescription = (item: BattleInventoryItem) => {
    const effect = item.battleEffect
    if (effect.bitterMedicine) return `${effect.type === 'revive' ? 'Revive to 100% HP' : effect.clearStatus ? 'Cure all status' : `Heal ${effect.healAmount} HP`} · Lowers friendship`
    switch (effect.type) {
      case 'restore-move-uses':
        return `${effect.restoreMoveUses === 'full' ? 'Fully restore' : `Restore ${effect.restoreMoveUses}`} move uses · ${effect.restoreMoveUsesTeam ? 'Team' : 'Active Pokémon'}`
      case 'heal':
        if (effect.clearStatus && !effect.healAmount && !effect.healFull) {
          return getClearStatusDescription(effect.clearStatus) || 'Cure status'
        }
        if (effect.clearStatus) {
          return `${effect.healFull ? 'Fully restore HP' : `Heal ${effect.healAmount} HP`} + ${
            getClearStatusDescription(effect.clearStatus) || 'cure status'
          }`
        }
        if (effect.healFull) return 'Fully restore HP'
        if (effect.healAmount) return `Heal ${effect.healAmount} HP`
        return 'Heals HP'
      case 'revive':
        return `Revive to ${effect.reviveHpPercent || 50}% HP`
      case 'buff':
        return `+${effect.buffStages || 1} ${effect.buffStat?.replace(/([A-Z])/g, ' $1').toLowerCase() || 'stat'}`
      case 'tera':
        return `Change type to ${effect.teraType}`
      case 'reveal-stance':
        return "Reveal enemy's next stance"
      default:
        return ''
    }
  }

  const canItemApply = (item: BattleInventoryItem) => {
    if (!selectedMon) return false
    const effect = item.battleEffect
    if (effect.type === 'revive') return reviveTargets.length > 0
    if (effect.type === 'restore-move-uses') return getMoveUseRestorePlan(battleState, selectedMon, effect).length > 0
    if (restrictedRarity && effect.type !== 'reveal-stance')
      return false
    if (selectedMon.status?.id === 'vanished') return true

    if (effect.type === 'heal') {
      const missingHp = Math.max(0, selectedMon.maxHp - selectedMon.currentHp)
      if ((effect.healFull || effect.healAmount) && missingHp > 0) return true
      if (!effect.clearStatus) return false

      if (!selectedMon.status) return false
      if (effect.clearStatus === 'all') return true
      if (Array.isArray(effect.clearStatus)) {
        return effect.clearStatus.includes(selectedMon.status.id)
      }
      return effect.clearStatus === selectedMon.status.id
    }

    if (effect.type === 'buff' && effect.buffStat) {
      const currentStage = selectedMon.statStages?.[effect.buffStat] || 0
      const maxStage = effect.buffStat === 'crit' ? 3 : 6
      return currentStage < maxStage
    }

    return effect.type === 'reveal-stance'
  }

  // Group items by effect type
  const groupedItems = items.reduce(
    (acc, item) => {
      const type = item.battleEffect.type
      if (!acc[type]) acc[type] = []
      acc[type].push(item)
      return acc
    },
    {} as Record<string, BattleInventoryItem[]>,
  )

  const effectOrder = ['heal', 'revive', 'restore-move-uses', 'buff', 'reveal-stance']
  const effectLabels: Record<string, string> = {
    heal: 'Healing',
    revive: 'Revival',
    'restore-move-uses': 'Move Uses',
    buff: 'Stat Boosts',
    'reveal-stance': 'Intel',
  }

  return (
    <Shell
      {...(!embedded
        ? {
            open,
            onOpenChange: (nextOpen: boolean) => {
              setOpen(nextOpen)
              if (!nextOpen) setReviveItem(null)
            },
          }
        : {})}
    >
      {!embedded && (
        <DrawerTrigger asChild>
          <BattleActionTrigger
            itemId="battle-potion"
            label="Items"
            count={`${Math.max(0, remainingUses)}/${maxItemsPerBattle}`}
            data-action="items"
            data-empty={!canUseItems || undefined}
            disabled={disabled}
            aria-label={`Items, ${Math.max(0, remainingUses)} of ${maxItemsPerBattle} uses remaining`}
            title="Open battle items"
          />
        </DrawerTrigger>
      )}
      <Content
        id={itemDrawerContentId}
        className={
          embedded
            ? 'min-h-0'
            : 'game-paper-modal game-paper-background max-h-[70dvh] border-game-border bg-game-surface-raised'
        }
        {...(!embedded
          ? {
              title: 'Battle Items',
              description: `${Math.max(0, remainingUses)} item uses remaining this battle.`,
              icon: (
                <ItemSprite
                  itemId="battle-potion"
                  alt="Battle items"
                  width={72}
                  height={72}
                  className="h-16 w-16 object-contain md:h-20 md:w-20"
                />
              ),
              background: '/backgrounds/battle.avif',
              heroLabel: 'Battle',
            }
          : {})}
      >
        <div
          className={
            embedded
              ? 'px-4 pt-4 pb-6'
              : 'min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-6'
          }
        >
          {!canUseItems && (
            <div
              className="mb-4 rounded-md border border-dashed border-game-border bg-game-canvas/45 px-3 py-3 text-center text-sm text-game-muted"
              role="status"
              aria-live="polite"
            >
              No item uses remaining this battle
            </div>
          )}
          {restrictedRarity && !reviveItem && (
            <p className="mb-4 text-center text-sm text-game-muted" role="status">
              Battle items have no effect on {restrictedRarity} Pokémon.
            </p>
          )}
          {reviveItem ? (
            <div className="space-y-3">
              <Button
                type="button"
                variant="ghost"
                className="game-focus-ring h-10 px-2 text-game-muted hover:bg-game-canvas/60 hover:text-game-ink"
                onClick={() => setReviveItem(null)}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to items
              </Button>
              <p className="text-sm text-game-muted">
                Choose a fainted Pokémon to revive to{' '}
                {reviveItem.battleEffect.reviveHpPercent || 50}% HP.
              </p>
              {reviveTargets.length === 0 ? (
                <p className="rounded-xl border border-game-border bg-game-canvas/55 p-4 text-sm text-game-muted">
                  No fainted Pokémon can be revived right now.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {reviveTargets.map((pokemon) => {
                    const index = battleState.playerTeam.indexOf(pokemon)
                    return (
                      <Button
                        key={`${pokemon.id}-${index}`}
                        type="button"
                        variant="outline"
                        className={cn(
                          'game-focus-ring relative h-auto min-h-[4.5rem] rounded-xl border border-game-danger/50 bg-game-danger/5 px-3 py-2 text-left',
                          'flex items-center gap-3 shadow-sm transition-colors hover:border-game-ochre/60 hover:bg-game-ochre/10',
                          using === reviveItem.itemId &&
                            'pointer-events-none opacity-50',
                        )}
                        onClick={() =>
                          void handleUseItem(reviveItem.itemId, index)
                        }
                        disabled={disabled || using !== null || !canUseItems}
                      >
                        <div className="relative h-12 w-12 flex-shrink-0">
                          <PokemonRaritySprite
                            formId={pokemon.formId}
                            view="front"
                            rarity={pokemon.rarity}
                            shiny={pokemon.shiny}
                            isShadow={pokemon.isShadow}
                            isRadiant={pokemon.isRadiant}
                            female={pokemon.gender === 'female'}
                            alt={pokemon.name}
                            sizes="48px"
                            className="h-full w-full grayscale"
                          />
                          <HeartOff className="absolute inset-0 m-auto h-5 w-5 text-game-danger" />
                        </div>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {pokemon.name}
                        </span>
                        {using === reviveItem.itemId && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                      </Button>
                    )
                  })}
                </div>
              )}
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="w-8 h-8 animate-spin text-game-muted" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-game-muted">
              <ItemSprite
                itemId="battle-potion"
                alt="Items"
                width={48}
                height={48}
                className="mb-2 h-12 w-12 object-contain opacity-50"
              />
              <p>No battle items in your inventory</p>
              <p className="text-sm">Get items from rewards or the shop!</p>
            </div>
          ) : (
              <div className="space-y-4">
              {effectOrder.map((effectType) => {
                const typeItems = groupedItems[effectType]
                if (!typeItems || typeItems.length === 0) return null

                return (
                  <div key={effectType}>
                    <SectionDivider className="mb-3">
                      {effectLabels[effectType]}
                    </SectionDivider>
                    <div className="divide-y divide-game-border/75">
                      {typeItems.map((item) => {
                        const itemApplies = canItemApply(item)

                        return (
                          <Button
                            key={item.itemId}
                            variant="ghost"
                            className={cn(
                              'game-focus-ring relative flex h-auto min-h-14 w-full items-center gap-3 rounded-none px-1 py-3 text-left text-game-ink',
                              'hover:bg-game-charcoal/5 hover:text-game-ink',
                              !itemApplies && 'opacity-50 hover:bg-transparent',
                              using === item.itemId &&
                                'pointer-events-none opacity-50',
                            )}
                            onClick={() => {
                              if (item.battleEffect.type === 'revive') {
                                setReviveItem(item)
                              } else {
                                void handleUseItem(item.itemId)
                              }
                            }}
                            disabled={
                              disabled ||
                              using !== null ||
                              !itemApplies ||
                              !canUseItems
                            }
                          >
                            <ItemSprite
                              itemId={item.itemId}
                              alt={item.name}
                              width={32}
                              height={32}
                              className="h-8 w-8 shrink-0 object-contain"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-semibold">
                                  {item.name}
                                </span>
                                <span className="shrink-0 text-xs text-game-muted">
                                  ×{item.quantity}
                                </span>
                              </span>
                              <span className="block truncate text-xs text-game-muted">
                                {itemApplies
                                  ? getEffectDescription(item)
                                  : 'No effect right now'}
                              </span>
                            </span>
                            {using === item.itemId && (
                              <Loader2 className="size-4 shrink-0 animate-spin" />
                            )}
                          </Button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </Content>
    </Shell>
  )
}
