'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { ExpeditionModal } from './ExpeditionModal'
import { parseText } from '@/utilities/text-parsing'
import {
  getRequirementProgress,
  type RequirementData,
} from '@/utilities/requirements'
import { mapCriteriaToDisplayItem } from '@/components/game/shared/criteria-mapping'
import { getCurrency } from '@/data/currencies'
import { getGameTypeLabel } from './utils'
import { expandActivity } from './expand-activity'
import { expandTask } from './expand-task'
import type { ExploreItem } from './types'
import { getExploreItemBackground, getExploreItemIcon } from './rival-display'
import {
  getVsSeekerCandyRewards,
  getVsSeekerCurrencyRewards,
  getVsSeekerDifficultyOptions,
  getVsSeekerLevelOptions,
} from '@/utilities/vs-seeker'
import {
  ActionButton,
  ExploreModalContent,
  getFormattedProperties,
  getFormattedRewards,
  getFormattedStats,
  getTaskProgressForModal,
} from './ExploreModalHelpers'

function ExploreDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading activity details"
      className="space-y-5"
    >
      <div className="h-20 rounded-md border border-game-border bg-game-surface-raised p-4">
        <div className="h-3 w-24 rounded bg-game-border/55" />
        <div className="mt-3 h-4 w-full rounded bg-game-border/55" />
        <div className="mt-2 h-4 w-4/5 rounded bg-game-border/55" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-20 rounded-md border border-game-border bg-game-surface-raised" />
        <div className="h-20 rounded-md border border-game-border bg-game-surface-raised" />
      </div>
      <div className="h-11 rounded-md bg-game-border/55" />
    </div>
  )
}

function getModalIconTone(item: ExploreItem) {
  const gameType = (item.originalData as any).gameType

  if (item.type === 'location') return 'game-icon-orb-catch'
  if (item.type === 'game' && gameType === 'fishing') {
    return (item.originalData as any).settings?.gatheringMode === 'headbutt'
      ? 'game-icon-orb-research'
      : 'game-icon-orb-fishing'
  }
  if (item.type === 'battle' || item.type === 'vs-seeker') {
    return 'game-icon-orb-battle'
  }
  if (item.type === 'field-research') return 'game-icon-orb-research'
  if (item.type === 'events' || item.type === 'expedition') {
    return 'game-icon-orb-discovery'
  }
  return 'game-icon-orb-neutral'
}

interface ActiveVoyage {
  voyageId: string
  endTime: string
}

interface ExploreDetailsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: ExploreItem
  userData: RequirementData
  trainerName: string
  activeVoyages: ActiveVoyage[]
  activeExpedition: any
  selectedPokemonIds: string[]
  togglePokemonSelection: (id: string, max: number) => void
  selectedEncounterItemId: string | null
  setSelectedEncounterItemId: (itemId: string | null) => void
  handleConfirmTaskWithSelection: (task: any, totalRequired: number) => void
  handleConfirmEncounterWithSelection: (
    encounter: any,
    totalRequired: number,
    type?: string,
    confirmed?: boolean,
    explicitSelection?: string[],
  ) => void
  loadingId: string | null
  handleAction: (item: ExploreItem) => void
  handleCompleteVoyage: (voyageId: string) => void
  handleClaimExpeditionRewards: (expeditionId: string) => void
  completingTaskId: string | null
  onChooseBranch?: (
    expeditionId: string,
    branchNodeStepId: string,
    branchId: string,
  ) => void
  onRequestAbandonExpedition?: () => void
}

export function ExploreDetailsModal({
  open,
  onOpenChange,
  item: selectedItem,
  userData,
  trainerName,
  activeVoyages,
  activeExpedition,
  selectedPokemonIds,
  togglePokemonSelection,
  selectedEncounterItemId,
  setSelectedEncounterItemId,
  handleConfirmTaskWithSelection,
  handleConfirmEncounterWithSelection,
  loadingId,
  handleAction,
  handleCompleteVoyage,
  handleClaimExpeditionRewards,
  completingTaskId,
  onChooseBranch,
  onRequestAbandonExpedition,
}: ExploreDetailsModalProps) {
  const item = useMemo(() => expandActivity(expandTask(selectedItem)), [selectedItem])
  useEffect(() => {
    if (!open || item.type !== 'game') return
    const source = item.originalData.settings?.scene?.backdrop || item.originalData.background
    if (typeof source !== 'string' || !/^\/(games|backgrounds)\//.test(source)) return
    const image = new Image()
    image.fetchPriority = 'low'
    image.src = source
  }, [open, item])
  const vsSeekerLevelOptions = useMemo(() => {
    if (item.type !== 'vs-seeker') return []

    const inventoryMap = Object.fromEntries(
      (userData.inventory || []).map((entry: any) => [
        entry.itemId,
        entry.quantity,
      ]),
    )
    return getVsSeekerLevelOptions(inventoryMap)
  }, [item.type, userData.inventory])
  const vsSeekerMaxLevel =
    vsSeekerLevelOptions[vsSeekerLevelOptions.length - 1] || 20
  const [vsSeekerLevel, setVsSeekerLevel] = useState(vsSeekerMaxLevel)
  const vsSeekerDifficultyOptions = useMemo(
    () => (item.type === 'vs-seeker' ? getVsSeekerDifficultyOptions() : []),
    [item.type],
  )
  const [vsSeekerDifficulty, setVsSeekerDifficulty] = useState(1)

  useEffect(() => {
    if (item.type === 'vs-seeker') {
      setVsSeekerLevel(vsSeekerMaxLevel)
      setVsSeekerDifficulty(1)
    }
  }, [item.id, item.type, vsSeekerMaxLevel])

  const selectedVsSeekerLevel =
    item.type === 'vs-seeker'
      ? Math.min(
          vsSeekerMaxLevel,
          Math.max(20, vsSeekerLevel || vsSeekerMaxLevel),
        )
      : undefined
  const selectedVsSeekerDifficulty =
    item.type === 'vs-seeker' ? vsSeekerDifficulty : undefined

  const itemForModal = useMemo(
    () => ({
      ...item,
      ...(item.type === 'vs-seeker'
        ? {
            vsSeekerLevel: selectedVsSeekerLevel,
            vsSeekerLevelOptions,
            setVsSeekerLevel,
            vsSeekerDifficulty: selectedVsSeekerDifficulty,
            vsSeekerDifficultyOptions,
            setVsSeekerDifficulty,
            originalData: {
              ...item.originalData,
              levelCap: vsSeekerMaxLevel,
              rewards: [
                ...getVsSeekerCurrencyRewards(
                  selectedVsSeekerLevel || 20,
                  selectedVsSeekerDifficulty || 1,
                ),
                ...getVsSeekerCandyRewards(selectedVsSeekerLevel || 20),
              ],
            },
          }
        : {}),
      selectedPokemonIds,
      togglePokemonSelection,
      selectedEncounterItemId,
      setSelectedEncounterItemId,
      handleConfirmTaskWithSelection,
      handleConfirmEncounterWithSelection,
      activeExpeditionRun:
        item.type === 'expedition' &&
        activeExpedition &&
        activeExpedition.expeditionId === item.id
          ? activeExpedition
          : undefined,
    }),
    [
      item,
      selectedVsSeekerLevel,
      vsSeekerLevelOptions,
      vsSeekerMaxLevel,
      selectedVsSeekerDifficulty,
      vsSeekerDifficultyOptions,
      selectedPokemonIds,
      togglePokemonSelection,
      selectedEncounterItemId,
      setSelectedEncounterItemId,
      handleConfirmTaskWithSelection,
      handleConfirmEncounterWithSelection,
      activeExpedition,
    ],
  )

  const selectedActiveVoyage = useMemo(
    () => activeVoyages.find((voyage) => voyage.voyageId === item.id),
    [activeVoyages, item.id],
  )
  const isSelectedVoyageFinished = selectedActiveVoyage
    ? new Date(selectedActiveVoyage.endTime).getTime() <= Date.now()
    : false
  const selectedActiveExpedition =
    item.type === 'expedition' &&
    activeExpedition &&
    activeExpedition.expeditionId === item.id
      ? activeExpedition
      : undefined
  const selectedExpeditionResult =
    item.type === 'expedition'
      ? (userData.expeditionResults || []).find(
          (result) => result.expeditionId === item.id,
        )
      : undefined

  const completedTasks = useMemo(
    () => userData.completedTasks || [],
    [userData.completedTasks],
  )

  const criteria = useMemo(() => {
    const criteriaItems =
      item.criteria?.map((condition: any) => {
        const progress = getRequirementProgress(userData, condition, {
          category: item.category,
          subCategory: item.subCategory,
        })

        return {
          ...mapCriteriaToDisplayItem(condition, {
            category: item.category,
            subCategory: item.subCategory,
            activeCompanion: userData.pokemon.find(
              (pokemon) => pokemon.isCompanion,
            ),
          }),
          completed: progress.completed,
          progress:
            progress.target > 1
              ? {
                  current: progress.current,
                  max: progress.target,
                }
              : undefined,
        }
      }) || []

    const cost =
      item.originalData?.gameType === 'prize-wheel' ||
      item.originalData?.gameType === 'tcg-battle'
        ? item.originalData.settings?.cost
        : undefined
    if (cost) {
      const currency = getCurrency(cost.currencyType)
      const balance =
        (
          userData.currency as
            | Record<string, number | null | undefined>
            | undefined
        )?.[cost.currencyType] ??
        (
          (userData.user as any).currency as
            | Record<string, number | null | undefined>
            | undefined
        )?.[cost.currencyType] ??
        0

      criteriaItems.push({
        icon: currency?.iconId ? (
          <CurrencySprite
            currencyId={currency.id}
            alt={currency.name}
            className="h-8 w-8"
          />
        ) : (
          <TaskIconDisplay
            icon={{ type: 'item', id: 'scrip' }}
            className="h-8 w-8"
          />
        ),
        label: `${currency?.name || cost.currencyType} x${cost.amount}`,
        subLabel:
          item.originalData?.gameType === 'tcg-battle'
            ? 'Battle Entry Fee'
            : 'Spin Cost',
        completed: balance >= cost.amount,
        progress:
          cost.amount > 1
            ? {
                current: Math.min(balance, cost.amount),
                max: cost.amount,
              }
            : undefined,
      })
    }

    return criteriaItems.length > 0 ? criteriaItems : undefined
  }, [item.category, item.criteria, item.originalData, userData])

  const rewards = useMemo(
    () => getFormattedRewards(itemForModal, userData, completedTasks),
    [itemForModal, userData, completedTasks],
  )

  const properties = useMemo(
    () => getFormattedProperties(itemForModal),
    [itemForModal],
  )
  const stats = useMemo(
    () => getFormattedStats(itemForModal, userData),
    [itemForModal, userData],
  )
  const taskProgress = useMemo(
    () => getTaskProgressForModal(itemForModal, userData),
    [itemForModal, userData],
  )

  const actionButton = useMemo(
    () => (
      <ActionButton
        item={itemForModal}
        userData={userData}
        loadingId={loadingId}
        handleAction={handleAction}
        handleCompleteVoyage={handleCompleteVoyage}
        handleClaimExpeditionRewards={handleClaimExpeditionRewards}
        selectedActiveVoyage={selectedActiveVoyage}
        isSelectedVoyageFinished={isSelectedVoyageFinished}
        selectedActiveExpedition={selectedActiveExpedition}
        completingTaskId={completingTaskId}
      />
    ),
    [
      itemForModal,
      userData,
      loadingId,
      handleAction,
      handleCompleteVoyage,
      handleClaimExpeditionRewards,
      selectedActiveVoyage,
      isSelectedVoyageFinished,
      selectedActiveExpedition,
      completingTaskId,
    ],
  )

  const title = parseText(item.name, trainerName)
  const description = parseText(item.description, trainerName)
  const sourceHint = (itemForModal.originalData as any)?.dailyMetadata?.sourceHint as
    | string
    | undefined
  const bonusLabel = (itemForModal.originalData as any)?.dailyMetadata?.isBonus
    ? 'Daily Bonus · 25 Professor Scrip'
    : undefined
  const modalIcon = getExploreItemIcon(item, userData)
  const modalBackground = getExploreItemBackground(item, userData)

  if (item.type === 'expedition') {
    return (
      <ExpeditionModal
        open={open}
        onOpenChange={onOpenChange}
        item={{
          ...itemForModal,
          name: title,
          description,
        }}
        activeRun={selectedActiveExpedition}
        expeditionResult={selectedExpeditionResult}
        rewards={rewards}
        criteria={criteria}
        userData={userData}
        actionButton={actionButton}
        loadingId={loadingId}
        onChooseBranch={onChooseBranch}
        onRequestAbandonExpedition={onRequestAbandonExpedition}
      />
    )
  }

  return (
    <GameInfoModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      category={getGameTypeLabel(item)}
      description={description}
      sourceHint={sourceHint}
      bonusLabel={bonusLabel}
      background={modalBackground}
      iconClassName={getModalIconTone(item)}
      icon={
        <TaskIconDisplay
          icon={modalIcon}
          className="w-8 h-8"
          normalizeVisibleBounds
          outlineVisiblePixels
        />
      }
      rewards={rewards}
      criteria={criteria}
      properties={properties}
      stats={stats}
      taskProgress={taskProgress}
      actionButton={actionButton}
      autoScrollRewards={false}
      presentation="drawer"
    >
      <Suspense fallback={<ExploreDetailSkeleton />}>
        {item.type === 'battle' && item.originalData.allowedPlayerTypes?.length > 0 && (
          <div className="space-y-3 text-sm text-game-ink">
            <p>
              Entering team: {userData.pokemon
                .filter((pokemon) => pokemon.onBattleTeam)
                .sort((a, b) => (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0))
                .slice(0, item.originalData.maxPokemon || 6)
                .map((pokemon) => pokemon.name || `Pokémon ${pokemon.speciesId}`)
                .join(', ') || 'No Pokémon on your Battle Team'}.
              {' '}Only these participants must match the allowed type.
            </p>
            <Button asChild variant="outline">
              <Link href="/game/pokemon">Manage Battle Team</Link>
            </Button>
          </div>
        )}
        <ExploreModalContent item={itemForModal} userData={userData} loadingId={loadingId} />
      </Suspense>
    </GameInfoModal>
  )
}
