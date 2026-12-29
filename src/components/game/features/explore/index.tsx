'use client'

import { PreviewStatus, useAreaPreviews } from './hooks/useAreaPreviews'
import { isLocationCardMode } from './grouping'
import { activityCards } from './activity-cards'
import { EGG_MAN_TASK_ID, RESEARCH_REQUESTS_BACKGROUND, RESEARCH_REQUESTS_ICON, RESEARCH_REQUESTS_ID } from '@/data/research-requests'
import { MOM_BANK_ACTIVITY_ID, MOM_BANK_BACKGROUND, MOM_BANK_ICON, MOM_BANK_NAME, MOM_BANK_TASK_ID } from '@/data/mom-bank'

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  Suspense,
  lazy,
} from 'react'
import { useGameUserData } from '@/hooks/useGameUserData'
import { useGameActions } from '@/context/UserContext'
import { useAudioActions } from '@/context/AudioContext'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { useStoryStateStore } from '@/app/(frontend)/store/story-state-store'
import { cn } from '@/lib/utils'
import { isToday } from '@/utilities/date-utils'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'
import { getBanner, getIcon } from '@/data/user'
import type { TaskIcon } from '@/data/tasks/types'
import {
  getStampRallyState,
  STAMP_RALLY_ACTIVITY_ID,
} from '@/data/stamp-rally'

// Hooks
import { useExploreState } from './hooks/useExploreState'
import { useExploreCatalog, useFilteredExploreItems } from './hooks/useExploreData'
import { SlowActionNotice } from '@/components/game/shared/GameSyncNotice'
import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { useSessionScrollPosition } from '@/hooks/use-session-scroll-position'
import {
  PlayerEventsCard,
  usePlayerEvents,
} from '@/components/game/events/player-events'
import type { ExploreItem } from './types'
import { useExploreActions } from './hooks/useExploreActions'

// Components
import { ExploreHeader } from './ExploreHeader'
import { CategoryTabs } from './CategoryTabs'
import { AreaTabs } from './AreaTabs'
import { ExploreGrid } from './ExploreGrid'
import { ExploreCard } from './ExploreCard'
import { getResearchRequestHabitatCards } from './research-request-habitats'
import { ExploreJournal } from './ExploreJournal'
import { getPokemonCenterDailyItems, getStampRallyExploreItem } from './pokemon-center'
import { FilterBar } from './FilterBar'
import { BlackoutBackdrop } from './BlackoutBackdrop'
import { BlackoutUnowns } from './BlackoutUnowns'
import { BlackoutGoldenGlow } from './BlackoutGoldenGlow'
import type { RequirementData } from '@/utilities/requirements'
import { getTaskEnterBlockedMessage } from '@/utilities/tasks/task-logic'
import type { ExtendedUser } from '@/types/user-data'
import {
  isSaffronTakeoverActive,
  STRUGGLE_TASK_ID,
} from '@/utilities/story-state'

// Modals
import { JOHTO_SHADOW_EGG_CUTSCENE } from '@/data/johto-crystal-investigation'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { getExpeditionReturn } from './expedition-return'
import { usesDirectChatExit } from './task-result-flow'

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

// Utils
import { parseText } from '@/utilities/text-parsing'
import { completeTask, refreshDailyTasks } from '@/utilities/tasks/actions'
import { shouldUseCompletedExpeditionTaskReplay } from '@/utilities/expeditions/task-replay'
import {
  findCompletedNotificationVoyage,
  readExploreNotificationTarget,
  type VoyageNotificationLink,
} from '@/utilities/notifications/explore-links'

// Data
import {
  subCategories as subCategoryDataMap,
  type RegionData,
} from '@/data/sub-region-map'

const mapPinIcon: TaskIcon = { type: 'lucide', id: 'MapPin' }

const TaskExitDialog = lazy(() =>
  import('@/components/game/task-exit-dialog').then((module) => ({
    default: module.TaskExitDialog,
  })),
)

const TaskEnterDialog = lazy(() =>
  import('@/components/game/task-enter-dialog').then((module) => ({
    default: module.TaskEnterDialog,
  })),
)

const ExploreDetailsModal = lazy(() =>
  import('./ExploreDetailsModal').then((module) => ({
    default: module.ExploreDetailsModal,
  })),
)

const ShopModal = lazy(() => import('@/components/game/shops/shop-modal').then((module) => ({ default: module.ShopModal })))
const VoyageSelectionModal = lazy(() => import('@/components/game/voyages/voyage-selection-modal').then((module) => ({ default: module.VoyageSelectionModal })))
const EggHatchOverlay = lazy(() =>
  import('@/app/(frontend)/game/pokemon/_components/box-egg').then((module) => ({
    default: module.EggHatchOverlay,
  })),
)
const PvpModal = lazy(() =>
  import('@/app/(frontend)/game/battles/pvp/pvp-modal').then((module) => ({
    default: module.PvpModal,
  })),
)
const PvpQueueModal = lazy(() =>
  import('@/app/(frontend)/game/battles/pvp/pvp-queue-modal').then((module) => ({
    default: module.PvpQueueModal,
  })),
)
const TcgPvpModal = lazy(() =>
  import('@/app/(frontend)/game/research/games/tcg-pvp-modal').then((module) => ({
    default: module.TcgPvpModal,
  })),
)
const DailyRefreshModal = lazy(() =>
  import('@/components/game/modals/DailyRefreshModal').then((module) => ({
    default: module.DailyRefreshModal,
  })),
)
const RivalSelectionDialog = lazy(() =>
  import('@/components/game/rivals/rival-selection-dialog').then((module) => ({
    default: module.RivalSelectionDialog,
  })),
)

function ExploreDialogLoading() {
  return <p role="status" className="pointer-events-none fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-game-charcoal px-3 py-1 text-sm text-game-cream">Opening…</p>
}

const ResearchRequestModal = lazy(() =>
  import('@/components/game/research-requests/request-modal').then((module) => ({
    default: module.ResearchRequestModal,
  })),
)
const MomBankModal = lazy(() =>
  import('@/components/game/mom-bank/mom-bank-modal').then((module) => ({
    default: module.MomBankModal,
  })),
)
const StampRallyModal = lazy(() =>
  import('@/components/game/stamp-rally/stamp-rally-modal').then((module) => ({
    default: module.StampRallyModal,
  })),
)

// Helper to get region data
const getRegionData = (
  activeCategory: string,
  activeSubCategory: string,
  regionCategories: Record<string, RegionData>,
) => {
  const currentRegionData = activeCategory
    ? regionCategories[activeCategory]
    : null
  const currentSubCategoryData = activeSubCategory
    ? subCategoryDataMap[activeSubCategory]
    : null
  const regionIcon =
    currentRegionData?.icon ||
    Object.values(subCategoryDataMap)
      .filter((location) => location.region === activeCategory && location.icon)
      .sort(
        (a, b) =>
          (a.order ?? Number.MAX_SAFE_INTEGER) -
          (b.order ?? Number.MAX_SAFE_INTEGER),
      )[0]?.icon || mapPinIcon

  return {
    currentImage: currentSubCategoryData?.image || currentRegionData?.image,
    currentTitle:
      currentSubCategoryData?.category || activeSubCategory || activeCategory,
    currentMusic: currentSubCategoryData?.music,
    currentRegionIcon: regionIcon,
    currentLocationIcon: currentSubCategoryData?.icon || mapPinIcon,
  }
}

const EMPTY_EVENT_ITEMS: ExploreItem[] = []

const { expeditions, voyages } = activityCards

export function ExploreList() {
  const userData = useGameUserData()
  const { refreshUser } = useGameActions()

  if (!userData) {
    return <GamePageSkeleton variant="explore" />
  }

  return (
    <ExploreListContent
      userData={userData}
      refreshUser={refreshUser}
    />
  )
}

function ExploreListContent({
  userData,
  refreshUser,
}: {
  userData: RequirementData
  refreshUser: (
    skipRouterRefresh?: boolean,
    invalidates?: import('@/utilities/requirements/analysis').GameDataKeys[],
  ) => Promise<RequirementData | undefined>
}) {
  const playerEvents = usePlayerEvents(String(userData.user.id))
  const eventItems = (playerEvents.data?.content as ExploreItem[] | undefined) ?? EMPTY_EVENT_ITEMS
  const { availableItems: allUnlockedItems, randomEvent, vsSeekerEvent } = useExploreCatalog(userData, eventItems)
  const [showDailyRefresh, setShowDailyRefresh] = useState(false)
  const [showResearchRequests, setShowResearchRequests] = useState(false)
  const [showMomBank, setShowMomBank] = useState(false)
  const [showStampRally, setShowStampRally] = useState(false)
  const [blackoutShaking, setBlackoutShaking] = useState(false)
  const [goldenTapCount, setGoldenTapCount] = useState(0)
  const [goldenFlash, setGoldenFlash] = useState(false)
  const [eggRevealed, setEggRevealed] = useState(false)
  const goldenTapRef = useRef(0)
  const hasHandledExpeditionReturnRef = useRef(false)
  const notificationVisitRef = useRef<boolean | null>(null)
  const notificationItemRef = useRef<{ item: ExploreItem; voyage: VoyageNotificationLink } | null>(null)

  const canRefreshDailies = userData.completedTasks.some((task) => task.taskId === 'tutorial-16')
  const lastDailyRefresh = userData.user.lastDailyRefresh
  useEffect(() => {
    if (!canRefreshDailies || isToday(lastDailyRefresh)) return
    const isNotificationVisit = notificationVisitRef.current ||
      readExploreNotificationTarget(new URLSearchParams(window.location.search)) !== null
    refreshDailyTasks()
      .then((res) => {
        if (res.success) {
          if (!isNotificationVisit) setShowDailyRefresh(true)
          refreshUser(true, ['completedTasks', 'storyState'])
        }
      })
      .catch(console.error)
  }, [canRefreshDailies, lastDailyRefresh, refreshUser, userData.snapshotAt])

  // 2. State Management (depends on unlocked items to determine valid categories)
  const {
    activeCategory,
    setActiveCategory,
    activeSubCategory,
    setActiveSubCategory,
    handleCategoryChange,
    subCategories,
    categories, // Unlocked categories
    getSubCategoriesFor,
    getSubCategoryStatusesFor,
    previousCategory,
    setPreviousCategory,
    previousSubCategory,
    setPreviousSubCategory,
    regionModalOpen,
    setRegionModalOpen,
    areaModalOpen,
    setAreaModalOpen,
    regionCategories,
    getFallbackLocation,
    isCategoryLoaded,
    isSubCategoryLoaded, // We need this for music effect
    subCategoryStatuses,
  } = useExploreState(allUnlockedItems, userData, Boolean(playerEvents.data))

  const isTakeover = isSaffronTakeoverActive(userData.completedTasks || [])
  const setSaffronTakeover = useStoryStateStore((state) => state.setSaffronTakeover)
  const struggleCompleted = userData.completedTasks.some(
    (entry) => entry.taskId === STRUGGLE_TASK_ID,
  )
  const displayCategory = isTakeover ? '???' : activeCategory
  const displaySubCategory = isTakeover ? '???' : activeSubCategory

  useEffect(() => {
    setSaffronTakeover(isTakeover)
  }, [isTakeover, setSaffronTakeover])

  // 3. Filtered Data (for Grid)
  const areaItems = useFilteredExploreItems(allUnlockedItems, userData, displayCategory, displaySubCategory)
  const previews = useAreaPreviews(areaItems, isCategoryLoaded && isSubCategoryLoaded)
  const filteredItems = previews.cards
  const habitatItems = useMemo(() => showResearchRequests
    ? allUnlockedItems.filter(isLocationCardMode) : [], [showResearchRequests, allUnlockedItems])
  const habitats = useAreaPreviews(habitatItems, showResearchRequests)
  const scrollClickGuard = useScrollClickGuard()
  const scrollRef = useRef<HTMLDivElement>(null)
  useSessionScrollPosition(scrollRef, previews.ready && !isTakeover
    ? JSON.stringify(['explore', userData.user.id, displayCategory, displaySubCategory])
    : null)
  const stampState = getStampRallyState(userData.user.stampRally)
  const stampCount = stampState?.card.stamps.length
  const stampActivity = useMemo(() =>
    getStampRallyExploreItem(userData.completedTasks, stampCount),
  [userData.completedTasks, stampCount])
  const isNewBark = displayCategory === 'Johto' && displaySubCategory === 'New Bark Town'
  const pokemonCenterItems = useMemo(() =>
    getPokemonCenterDailyItems(displayCategory, allUnlockedItems, stampActivity),
  [displayCategory, allUnlockedItems, stampActivity])
  const researchRequestsActivity = useMemo<ExploreItem | null>(() =>
    userData.completedTasks.some((task) => task.taskId === EGG_MAN_TASK_ID && task.count > 0)
      ? {
          id: RESEARCH_REQUESTS_ID, type: 'task', name: 'Research Requests', category: 'Johto',
          subCategory: 'New Bark Town', description: 'Trade field notes with Elm’s Lab.',
          icon: RESEARCH_REQUESTS_ICON,
          originalData: { background: RESEARCH_REQUESTS_BACKGROUND, repeatable: true },
        }
      : null,
  [userData.completedTasks])
  const momBankActivity = useMemo<ExploreItem | null>(() =>
    userData.completedTasks.some((task) => task.taskId === MOM_BANK_TASK_ID && task.count > 0)
      ? {
          id: MOM_BANK_ACTIVITY_ID, type: 'task', name: MOM_BANK_NAME, category: 'Johto',
          subCategory: 'New Bark Town', description: 'Check your savings and withdraw Pokédollars.',
          icon: MOM_BANK_ICON,
          originalData: { background: MOM_BANK_BACKGROUND, repeatable: true },
        }
      : null,
  [userData.completedTasks])
  const displayedItems = useMemo<ExploreItem[]>(() => {
    if (!isNewBark) return filteredItems
    return [
      ...(researchRequestsActivity ? [researchRequestsActivity] : []),
      ...(momBankActivity ? [momBankActivity] : []),
      ...(stampActivity ? [stampActivity] : []),
      ...filteredItems,
    ]
  }, [filteredItems, isNewBark, stampActivity, researchRequestsActivity, momBankActivity])

  // 4. Actions & Modals State
  const actions = useExploreActions(userData, refreshUser)

  // 5. Derived UI Data
  const isDailies = activeCategory === 'Dailies'
  const areaSelectorLocation = isDailies
    ? getFallbackLocation(previousCategory, previousSubCategory)
    : { category: activeCategory, subCategory: activeSubCategory }
  const regionData = getRegionData(
    displayCategory,
    displaySubCategory,
    regionCategories,
  )
  const returnLocationData = getRegionData(
    areaSelectorLocation.category,
    areaSelectorLocation.subCategory,
    regionCategories,
  )

  const currentImage = isDailies
    ? '/backgrounds/chansey.avif'
    : regionData.currentImage
  const currentTitle = isDailies ? 'Tasks & Rewards' : regionData.currentTitle
  const currentMusic = regionData.currentMusic

  const { changeMusic: updateMusic } = useAudioActions()

  useEffect(() => {
    if (!isSubCategoryLoaded) return
    updateMusic(currentMusic || null, { fade: true })
  }, [currentMusic, updateMusic, isSubCategoryLoaded])

  const extendedUser = userData.user as unknown as ExtendedUser
  const trainerBackground =
    getBanner(extendedUser.banner || 'lab')?.imagePath || '/backgrounds/lab.avif'
  const trainerIcon: TaskIcon =
    getIcon(extendedUser.icon || 'ditto')?.icon || {
      type: 'pokemon',
      id: '132',
    }
  const activeVoyages = ((userData.user as any).activeVoyages || []) as {
    voyageId: string
    endTime: string
  }[]
  const activeVoyageCardItems = useMemo<ExploreItem[]>(
    () =>
      activeVoyages.flatMap(({ voyageId }) => {
        const voyage = voyages.find((entry) => entry.id === voyageId)
        return voyage
          ? [{ ...voyage, type: 'voyage', originalData: voyage } as ExploreItem]
          : []
      }),
    [activeVoyages],
  )
  // A result claimed in another window must not turn the linked result modal
  // into an invitation to start a different run.
  const linkedItem = notificationItemRef.current
  const selectedDetails =
    linkedItem && linkedItem.item === actions.selectedItem &&
    !findCompletedNotificationVoyage(activeVoyages, linkedItem.voyage)
      ? null
      : actions.selectedItem
  const activeExpedition = (userData as any).activeExpedition || null
  const activeExpeditionConfig = activeExpedition
    ? expeditions.find((entry) => entry.id === activeExpedition.expeditionId)
    : null
  const activeExpeditionCardItem = useMemo<ExploreItem | null>(() => {
    if (
      !activeExpeditionConfig ||
      !['active', 'ready_to_claim'].includes(activeExpedition?.status)
    ) {
      return null
    }

    return {
      ...activeExpeditionConfig,
      type: 'expedition',
      originalData: activeExpeditionConfig,
    } as ExploreItem
  }, [activeExpeditionConfig, activeExpedition?.status])
  const activeExpeditionLabel = activeExpeditionConfig?.chronicle
    ? 'Chronicle'
    : 'Expedition'
  const completionExpeditionProgress = actions.completionResult?.expeditionProgress
  const completionResultLabel = completionExpeditionProgress?.isChronicle
    ? 'CHRONICLE STEP'
    : completionExpeditionProgress
      ? 'EXPEDITION STEP'
      : 'TASK'

  useLayoutEffect(() => {
    if (hasHandledExpeditionReturnRef.current) return
    const returnExpeditionId = getExpeditionReturn()
    if (!returnExpeditionId) return

    hasHandledExpeditionReturnRef.current = true
    void actions.reopenExpeditionPanel(returnExpeditionId)
  }, [actions.reopenExpeditionPanel])

  const trainerName = extendedUser.trainerName || 'Trainer'
  const selectionTaskItemForModal = actions.selectedTaskForCompletion
    ? {
        ...actions.selectedTaskForCompletion,
        type: 'task' as const,
        originalData: actions.selectedTaskForCompletion,
        selectedPokemonIds: actions.selectedPokemonIds,
        togglePokemonSelection: actions.togglePokemonSelection,
        handleConfirmTaskWithSelection: actions.handleConfirmTaskWithSelection,
      }
    : null

  const isSelectionTaskModalOpen =
    actions.isSelectionModalOpen && !!selectionTaskItemForModal

  const areaSelectorSubCategories = isDailies
    ? getSubCategoriesFor(areaSelectorLocation.category)
    : subCategories
  const areaSelectorStatuses = isDailies
    ? getSubCategoryStatusesFor(areaSelectorLocation.category)
    : subCategoryStatuses

  const openDailyChallenges = () => {
    if (isDailies) return
    const currentLocation = getFallbackLocation(
      activeCategory,
      activeSubCategory,
    )
    setPreviousCategory(currentLocation.category)
    setPreviousSubCategory(currentLocation.subCategory)
    setActiveCategory('Dailies')
    setActiveSubCategory('')
  }

  useLayoutEffect(() => {
    if (notificationVisitRef.current !== null || !isCategoryLoaded || !isSubCategoryLoaded) return
    const url = new URL(window.location.href)
    const target = readExploreNotificationTarget(url.searchParams)
    notificationVisitRef.current = target !== null
    if (!target) return

    // Consume the link so closing the dialog or returning to Explore does not
    // reopen it. Another tap on the notice can navigate here again.
    url.searchParams.delete('view')
    url.searchParams.delete('voyage')
    url.searchParams.delete('voyageEnd')
    window.history.replaceState(window.history.state, '', url)
    if (isTakeover) return

    openDailyChallenges()
    if (target.voyage && findCompletedNotificationVoyage(activeVoyages, target.voyage)) {
      const card = activeVoyageCardItems.find(({ id }) => id === target.voyage?.voyageId)
      if (card) {
        const item = { ...card }
        notificationItemRef.current = { item, voyage: target.voyage }
        actions.setSelectedItem(item)
      }
    }
  }, [
    isCategoryLoaded, isSubCategoryLoaded, isTakeover,
    activeVoyages, activeVoyageCardItems, actions.setSelectedItem, openDailyChallenges,
  ])

  const triggerStruggleCompletion = async () => {
    if (!userData) return
    if (
      userData.completedTasks.some(
        (entry) => entry.taskId === STRUGGLE_TASK_ID,
      )
    ) {
      return
    }
    try {
      const result = await completeTask(
        STRUGGLE_TASK_ID,
        undefined,
        crypto.randomUUID(),
      )
      if (result.success) {
        refreshUser(true, ['completedTasks', 'storyState'])
      }
    } catch {
      // Struggle is a silent background completion; never surface errors.
    }
  }

  const handleBlackoutTap = () => {
    if (!isTakeover || struggleCompleted || eggRevealed) return
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      // Taps still charge the glow under reduced motion; only the shake is cut.
    } else {
      setBlackoutShaking(true)
    }
    const next = goldenTapRef.current + 1
    if (next >= 20) {
      goldenTapRef.current = 0
      setGoldenTapCount(0)
      setGoldenFlash(true)
      setEggRevealed(true)
      void triggerStruggleCompletion()
    } else {
      goldenTapRef.current = next
      setGoldenTapCount(next)
    }
  }

  const eventsCard = useMemo(
    () =>
      !isTakeover &&
      (playerEvents.data?.announcements.length || playerEvents.error) ? (
        <PlayerEventsCard
          {...playerEvents}
          userData={userData}
          trainerName={trainerName}
          playSelectSfx={actions.playSelectSfx}
        />
      ) : null,
    [
      actions.playSelectSfx,
      isTakeover,
      playerEvents.data,
      playerEvents.error,
      playerEvents.retry,
      trainerName,
      userData,
    ],
  )

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Delegated pointer taps have an equivalent native Struggle button for keyboard users.
    <div
      role="presentation"
      data-haptic={isTakeover ? 'selection' : undefined}
      onClick={handleBlackoutTap}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === 'pokeori-blackout-shake') {
          setBlackoutShaking(false)
        }
      }}
      data-explore-ready={previews.ready ? 'true' : undefined}
      className={cn(
        'game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink',
        isTakeover &&
          'pokeori-blackout-scope relative isolate cursor-pointer',
        blackoutShaking && 'pokeori-blackout-shake',
      )}
    >
      {actions.loadingId && <SlowActionNotice key={actions.loadingId} message="Waiting for the game server…" />}
      {isTakeover && <BlackoutBackdrop />}
      {isTakeover && <BlackoutUnowns trainerName={trainerName} />}
      {isTakeover && !struggleCompleted && !eggRevealed && (
        <button
          type="button"
          className="sr-only focus:not-sr-only focus:absolute focus:bottom-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-game-surface focus:p-3 focus:text-game-ink"
        >
          Struggle free ({20 - goldenTapCount} presses remaining)
        </button>
      )}
      {isTakeover && (
        <BlackoutGoldenGlow
          tapCount={goldenTapCount}
          revealed={struggleCompleted || eggRevealed}
        />
      )}
      {goldenFlash && (
        <div
          className="pokeori-golden-flash pointer-events-none absolute inset-0 z-50"
          onAnimationEnd={() => setGoldenFlash(false)}
        />
      )}
      {/* Header */}
      {!isTakeover && (
        <ExploreHeader
          currentImage={currentImage as any}
          currentTitle={currentTitle}
          activeCategory={displayCategory}
          activeSubCategory={displaySubCategory}
          weatherSlot={
            userData.weatherSlot ||
            (userData.user as any).weatherSlot ||
            undefined
          }
        />
      )}

      {/* Region Drawer */}
      {!isTakeover && (
        <CategoryTabs
          regionModalOpen={regionModalOpen}
          setRegionModalOpen={setRegionModalOpen}
          trainerBackground={trainerBackground}
          trainerIcon={trainerIcon}
          regionCategories={regionCategories}
          categories={categories}
          activeCategory={activeCategory}
          handleCategoryChange={handleCategoryChange}
        />
      )}
      {!isTakeover && (
        <AreaTabs
          areaModalOpen={areaModalOpen}
          setAreaModalOpen={setAreaModalOpen}
          trainerBackground={trainerBackground}
          trainerIcon={trainerIcon}
          activeCategory={areaSelectorLocation.category}
          activeSubCategory={areaSelectorLocation.subCategory}
          subCategories={areaSelectorSubCategories}
          subCategoryStatuses={areaSelectorStatuses}
          handleSubCategoryChange={(subCategory) => {
            if (isDailies) {
              setActiveCategory(areaSelectorLocation.category)
              setPreviousCategory(areaSelectorLocation.category)
              setPreviousSubCategory(subCategory)
            }
            setActiveSubCategory(subCategory)
          }}
        />
      )}

      {/* Main Grid */}
      <div
        ref={scrollRef}
        {...scrollClickGuard}
        className={cn(
          'flex-1 min-h-0 overflow-y-auto px-4 md:px-6 pt-4',
          isTakeover &&
            'flex flex-col items-center justify-end gap-4 pt-0',
        )}
      >
        <ExploreJournal
          activeCategory={displayCategory}
          userData={userData}
          trainerName={trainerName}
          trainerBackground={trainerBackground}
          trainerIcon={trainerIcon}
          playSelectSfx={actions.playSelectSfx}
        />
        {!previews.ready ? <PreviewStatus previews={previews} /> : <ExploreGrid
          filteredItems={displayedItems}
          pokemonCenterItems={pokemonCenterItems}
          randomEvent={isTakeover ? null : randomEvent}
          vsSeekerEvent={isTakeover ? null : vsSeekerEvent}
          eventsCard={eventsCard}
          activeCategory={displayCategory}
          takeoverStyle={isTakeover}
          activeVoyages={activeVoyages}
          activeVoyageItems={activeVoyageCardItems}
          activeExpedition={activeExpedition}
          activeExpeditionItem={activeExpeditionCardItem}
          trainerName={trainerName}
          userData={userData}
          hideEmptyState={isTakeover}
          onAction={actions.handleAction}
          playSelectSfx={actions.playSelectSfx}
          setActiveShop={actions.setActiveShop}
          setSelectedItem={(item) => {
            if (item.id === STAMP_RALLY_ACTIVITY_ID) setShowStampRally(true)
            else if (item.id === RESEARCH_REQUESTS_ID) setShowResearchRequests(true)
            else if (item.id === MOM_BANK_ACTIVITY_ID) setShowMomBank(true)
            else actions.setSelectedItem(item)
          }}
        />}
      </div>

      {researchRequestsActivity && isNewBark && showResearchRequests && (
        <Suspense fallback={null}>
          <ResearchRequestModal
            onClose={() => setShowResearchRequests(false)}
            onClaimed={() => {
              void refreshUser(true, ['inventory', 'completedTasks', 'storyState']).catch(console.error)
            }}
            renderHabitats={(formId) => {
              if (!habitats.ready) return <PreviewStatus previews={habitats} />
              const cards = getResearchRequestHabitatCards(habitats.cards, formId, userData)
              return cards.length ? cards.map(({ entry, studies, availableNow, windows }) => (
                <div key={entry.kind === 'group' ? entry.group.id : entry.item.id}>
                  <ExploreCard
                    entry={entry}
                    visibleActions={studies}
                    actionsDisabled={!availableNow || !!actions.loadingId}
                    launchActionsDirectly
                    trainerName={trainerName}
                    userData={userData}
                    activeVoyages={activeVoyages}
                    activeExpedition={activeExpedition}
                    onAction={actions.handleAction}
                    playSelectSfx={actions.playSelectSfx}
                    setActiveShop={actions.setActiveShop}
                    setSelectedItem={actions.setSelectedItem}
                  />
                  {!availableNow && (
                    <p className="px-2 pt-1 text-xs text-game-muted">
                      {windows.length ? `Study hours: ${windows.join(' or ')}` : 'Not available right now.'}
                    </p>
                  )}
                </div>
              )) : <p className="px-2 text-sm text-game-muted">No matching Field Research is available right now.</p>
            }}
          />
        </Suspense>
      )}

      {momBankActivity && isNewBark && showMomBank && (
        <Suspense fallback={null}>
          <MomBankModal
            onClose={() => setShowMomBank(false)}
            onChanged={() => {
              void refreshUser(true, ['storyState']).catch(console.error)
            }}
          />
        </Suspense>
      )}

      {stampActivity && (isNewBark || displayCategory === 'Dailies') && showStampRally && (
        <Suspense fallback={null}>
          <StampRallyModal
            state={stampState}
            onClose={() => setShowStampRally(false)}
            onClaimed={() => {
              void refreshUser(true, ['inventory', 'completedTasks', 'storyState', 'currency']).catch(console.error)
            }}
          />
        </Suspense>
      )}

      {/* Filter Bar */}
      {!isTakeover && (
        <FilterBar
          activeCategory={activeCategory}
          activeSubCategory={activeSubCategory}
          returnLocationName={
            areaSelectorLocation.subCategory || areaSelectorLocation.category
          }
          regionIcon={regionData.currentRegionIcon}
          locationIcon={regionData.currentLocationIcon}
          returnLocationIcon={returnLocationData.currentLocationIcon}
          onOpenRegionModal={() => setRegionModalOpen(true)}
          onOpenAreaModal={() => setAreaModalOpen(true)}
          onOpenDailies={openDailyChallenges}
          onReturnFromDailies={() => {
            const previousLocation = getFallbackLocation(
              previousCategory,
              previousSubCategory,
            )
            setActiveCategory(previousLocation.category)
            setActiveSubCategory(previousLocation.subCategory)
          }}
        />
      )}

      {/* --- MODALS --- */}

      {/* Item Details Modals */}
      {selectedDetails && (
        <Suspense fallback={null}>
          <ExploreDetailsModal
            open={!isSelectionTaskModalOpen}
            onOpenChange={(open) => !open && actions.setSelectedItem(null)}
            item={selectedDetails}
            userData={userData}
            trainerName={trainerName}
            activeVoyages={activeVoyages}
            activeExpedition={activeExpedition}
            selectedPokemonIds={actions.selectedPokemonIds}
            togglePokemonSelection={actions.togglePokemonSelection}
            selectedEncounterItemId={actions.selectedEncounterItemId}
            setSelectedEncounterItemId={actions.setSelectedEncounterItemId}
            handleConfirmTaskWithSelection={
              actions.handleConfirmTaskWithSelection
            }
            handleConfirmEncounterWithSelection={
              actions.handleConfirmEncounterWithSelection
            }
            loadingId={actions.loadingId}
            handleAction={actions.handleAction}
            handleCompleteVoyage={actions.handleCompleteVoyage}
            handleClaimExpeditionRewards={actions.handleClaimExpeditionRewards}
            completingTaskId={actions.completingTaskId}
            onChooseBranch={actions.handleChooseExpeditionBranch}
            onRequestAbandonExpedition={actions.handleRequestAbandonExpedition}
          />
        </Suspense>
      )}

      {selectionTaskItemForModal && (
        <Suspense fallback={null}>
          <ExploreDetailsModal
            open={isSelectionTaskModalOpen}
            onOpenChange={(open) => {
              actions.setIsSelectionModalOpen(open)
              if (!open) {
                actions.setSelectedTaskForCompletion(null)
                actions.setSelectedPokemonIds([])
                actions.setSelectedItem(null)
              }
            }}
            item={selectionTaskItemForModal}
            userData={userData}
            trainerName={trainerName}
            activeVoyages={activeVoyages}
            activeExpedition={activeExpedition}
            selectedPokemonIds={actions.selectedPokemonIds}
            togglePokemonSelection={actions.togglePokemonSelection}
            selectedEncounterItemId={actions.selectedEncounterItemId}
            setSelectedEncounterItemId={actions.setSelectedEncounterItemId}
            handleConfirmTaskWithSelection={
              actions.handleConfirmTaskWithSelection
            }
            handleConfirmEncounterWithSelection={
              actions.handleConfirmEncounterWithSelection
            }
            loadingId={actions.loadingId}
            handleAction={actions.handleAction}
            handleCompleteVoyage={actions.handleCompleteVoyage}
            handleClaimExpeditionRewards={actions.handleClaimExpeditionRewards}
            completingTaskId={actions.completingTaskId}
          />
        </Suspense>
      )}

      {actions.rarePokemonLossWarning}

      {actions.activeShop && (
        <Suspense fallback={<ExploreDialogLoading />}>
          <ShopModal
            shop={actions.activeShop}
            open
            onOpenChange={(open) => !open && actions.setActiveShop(null)}
          />
        </Suspense>
      )}

      {actions.activeVoyage && (
        <Suspense fallback={<ExploreDialogLoading />}>
          <VoyageSelectionModal
            key={actions.activeVoyage.id}
            voyage={actions.activeVoyage}
            activeVoyageData={activeVoyages.find((v) => v.voyageId === actions.activeVoyage?.id)}
            open
            onOpenChange={(open) => !open && actions.setActiveVoyage(null)}
            userData={userData}
            onSuccess={(result) => {
              refreshUser(
                true,
                deriveInvalidatedDomainsFromRewardSummary(
                  (result as any)?.rewards || (result as any)?.summary,
                  { baseDomains: ['inventory', 'completedTasks'] },
                ),
              )
              actions.setActiveVoyage(null)
              actions.setSelectedItem(null)
              actions.setVoyageRewardResult(result)
            }}
          />
        </Suspense>
      )}

      {actions.completionResult && <RewardResultOverlay
        result={actions.completionResult}
        background={actions.lastCompletedTask?.background}
        onClose={() => {
          const expeditionId = actions.completionResult?.expeditionProgress?.expeditionId
          actions.setCompletionResult(null)
          if (expeditionId) {
            void actions.reopenExpeditionPanel(expeditionId)
          }
        }}
        icon={actions.lastCompletedTask?.icon}
        iconAlt={actions.lastCompletedTask?.name || 'Task'}
        title={`${completionResultLabel} ${
          actions.completionResult?.success ? 'COMPLETE!' : 'FAILED'
        }`}
        message={
          actions.completionResult?.success ? (
            <>
              You completed &quot;
              {parseText(
                actions.lastCompletedTask?.name || undefined,
                trainerName,
              )}
              &quot;!
            </>
          ) : (
            actions.completionResult?.message || 'This step was not completed.'
          )
        }
      />}

      {(() => {
        if (!actions.voyageRewardResult) return null
        const voyage = voyages.find(
          (v) => v.id === actions.voyageRewardResult.voyageId,
        )
        const isSuccess = actions.voyageRewardResult.message === 'SUCCESS'

        return (
          <RewardResultOverlay
            result={actions.voyageRewardResult}
            background={voyage?.background}
            onClose={() => actions.setVoyageRewardResult(null)}
            title="RESULTS"
            message={isSuccess ? 'Voyage Success' : 'Voyage Fail'}
            icon={voyage?.icon || { type: 'item', id: 'town-map' }}
            iconAlt={voyage?.name || 'Voyage'}
            container={document.body}
          />
        )
      })()}

      {(() => {
        if (!actions.expeditionRewardResult) return null
        const expedition = expeditions.find(
          (e) => e.id === actions.expeditionRewardResult.expeditionId,
        )
        const expeditionLabel = expedition?.chronicle
          ? 'CHRONICLE'
          : 'EXPEDITION'
        const expeditionLabelTitle = expedition?.chronicle
          ? 'Chronicle'
          : 'Expedition'
        const completionMessage =
          typeof expedition?.chronicle === 'object'
            ? expedition.chronicle.completionMessage
            : undefined

        return (
          <RewardResultOverlay
            result={actions.expeditionRewardResult}
            background={expedition?.background}
            onClose={() => {
              actions.setExpeditionRewardResult(null)
              actions.setSelectedItem(null)
            }}
            title={`${expeditionLabel} COMPLETE`}
            message={
              completionMessage ??
              `${expeditionLabelTitle} rewards claimed`
            }
            icon={
              expedition?.icon || { type: 'item', id: 'mt-moon-expedition-map' }
            }
            iconAlt={expedition?.name || expeditionLabelTitle}
            container={document.body}
          />
        )
      })()}

      {actions.taskCutscene?.cutscene === JOHTO_SHADOW_EGG_CUTSCENE.id && (
        <Suspense fallback={null}>
          <EggHatchOverlay
            rarity={JOHTO_SHADOW_EGG_CUTSCENE.rarity}
            reveal={JOHTO_SHADOW_EGG_CUTSCENE}
            onComplete={() => void actions.completeTaskCutscene()}
          />
        </Suspense>
      )}

      {actions.isExitModalOpen && actions.exitModalData && (
        <Suspense fallback={null}>
          <TaskExitDialog
            data={actions.exitModalData}
            open={actions.isExitModalOpen}
            onOpenChange={(open) => {
              actions.setIsExitModalOpen(open)
              if (!open) {
                actions.setIsChatExitBackdropOpen(false)
                const expeditionId = getExpeditionReturn()
                if (expeditionId) {
                  void actions.reopenExpeditionPanel(expeditionId)
                } else {
                  actions.setSelectedItem(null)
                }
              }
            }}
          />
        </Suspense>
      )}

      {actions.isChatExitBackdropOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[49] bg-game-surface"
        />
      )}

      <AlertDialog
        open={actions.isAbandonExpeditionConfirmOpen}
        onOpenChange={actions.setIsAbandonExpeditionConfirmOpen}
      >
        <AlertDialogContent className="border-game-border bg-game-surface text-game-ink">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl text-game-ink">
              Abandon {activeExpeditionLabel}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-game-muted">
              {activeExpeditionConfig?.mapItemId
                ? `This will consume your ${activeExpeditionLabel.toLowerCase()} map and count as a failed run.`
                : 'This will count as a failed run.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-3">
            <AlertDialogCancel className="min-h-11 border-game-border bg-game-surface-raised text-game-ink hover:bg-game-canvas">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={actions.handleAbandonExpedition}
              className="min-h-11 bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
            >
              Abandon {activeExpeditionLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {actions.enterModalTask?.enterModal && (
        <Suspense fallback={<ExploreDialogLoading />}>
          <TaskEnterDialog
          taskId={actions.enterModalTask.id}
          steps={actions.enterModalTask.enterModal}
          blockedSuccessMessage={getTaskEnterBlockedMessage(userData, actions.enterModalTask)}
          open={actions.isEnterModalOpen}
          onOpenChange={(open) => {
            actions.setIsEnterModalOpen(open)
            if (!open) {
              actions.setExpeditionEnterModalTaskId(null)
            }
          }}
          onSuccess={async () => {
            const task = actions.enterModalTask
            const isExpeditionTaskFlow =
              !!task && actions.expeditionEnterModalTaskId === task.id
            if (!task) {
              actions.setIsEnterModalOpen(false)
              actions.setEnterModalTask(null)
              actions.setExpeditionEnterModalTaskId(null)
              return
            }

            const isAlreadyCompleted = (userData?.completedTasks || []).some(
              (entry: any) => entry.taskId === task.id,
            )
            const needsSelection = task.criteria?.some(
              (c: any) => c.type === 'pokemon_owned' && c.consume,
            )
            if (
              needsSelection &&
              !(isExpeditionTaskFlow && isAlreadyCompleted)
            ) {
              actions.setIsEnterModalOpen(false)
              actions.setEnterModalTask(null)
              actions.setSelectedPokemonIds([])
              actions.setSelectedTaskForCompletion(task)
              actions.setIsSelectionModalOpen(true)
              if (!isExpeditionTaskFlow) {
                actions.setExpeditionEnterModalTaskId(null)
              }
              return
            }

            actions.setCompletingTaskId(task.id)
            actions.setLastCompletedTask(task) // Store task object

            const { completeTask } = require('@/utilities/tasks/actions')
            const {
              completeCurrentUserExpeditionTaskStep,
            } = require('@/utilities/expeditions/actions')

            try {
              const result =
              shouldUseCompletedExpeditionTaskReplay({
                isExpeditionTaskFlow,
                isAlreadyCompleted,
                repeatable: task.repeatable,
              })
                ? await completeCurrentUserExpeditionTaskStep(task.id)
                  : await completeTask(task.id, undefined, crypto.randomUUID())
              if (result.success) {
                actions.setSelectedItem(null)
                // A task that completes into the Saffron takeover plays its
                // exit modal over the blackout view before the city goes dark.
                const takeoverStarted = isSaffronTakeoverActive([
                  ...(userData?.completedTasks || []),
                  { taskId: task.id },
                ])
                const invalidated = deriveInvalidatedDomainsFromRewardSummary(
                  result.rewards,
                  {
                    baseDomains: isExpeditionTaskFlow
                      ? ['completedTasks', 'storyState', 'activeExpedition']
                      : ['completedTasks', 'storyState'],
                    requirements: task.requirements,
                    criteria: task.criteria,
                    expeditionProgress: result.expeditionProgress,
                  },
                )
                if (
                  !isExpeditionTaskFlow &&
                  takeoverStarted &&
                  task.exitModal
                ) {
                  actions.setExitModalData(task.exitModal)
                  actions.setIsExitModalOpen(true)
                  actions.setCompletionResult(null)
                  actions.setIsEnterModalOpen(false)
                  actions.setEnterModalTask(null)
                  await refreshUser(true, invalidated)
                  return
                }
                if (
                  !isExpeditionTaskFlow &&
                  usesDirectChatExit(task)
                ) {
                  actions.setExitModalData(task.exitModal)
                  actions.setIsChatExitBackdropOpen(true)
                  actions.setIsExitModalOpen(true)
                  actions.setIsEnterModalOpen(false)
                  actions.setEnterModalTask(null)
                  await refreshUser(true, invalidated)
                  return
                }
                actions.setCompletionResult(result)
                actions.setIsEnterModalOpen(false)
                actions.setEnterModalTask(null)
                await refreshUser(true, invalidated)
              } else {
                actions.setIsEnterModalOpen(false)
                actions.setEnterModalTask(null)
                const { toast } = require('sonner')
                toast.error(result.message || 'Failed to complete task')
              }
            } catch (e) {
              actions.setIsEnterModalOpen(false)
              actions.setEnterModalTask(null)
              const { toast } = require('sonner')
              toast.error('Error completing task')
            } finally {
              actions.setCompletingTaskId(null)
              actions.setExpeditionEnterModalTaskId(null)
            }
          }}
          onFail={actions.handleEnterModalFail}
          />
        </Suspense>
      )}

      {actions.rivalSelectionTask && (
        <Suspense fallback={<ExploreDialogLoading />}>
          <RivalSelectionDialog
            taskId={actions.rivalSelectionTask.id}
            open={actions.isRivalSelectionOpen}
            onOpenChange={(open) => {
              actions.setIsRivalSelectionOpen(open)
              if (!open) {
                actions.setRivalSelectionTask(null)
                actions.setExpeditionEnterModalTaskId(null)
              }
            }}
            onSuccess={async (result) => {
              const task = actions.rivalSelectionTask
              const isExpeditionTaskFlow =
                !!task && actions.expeditionEnterModalTaskId === task.id

              if (isExpeditionTaskFlow) {
                actions.setSelectedItem(null)
                actions.setLastCompletedTask(task)
                actions.setCompletionResult({
                  success: true,
                  message: `${result.rivalName || 'Your rival'} was selected.`,
                  expeditionProgress: result.expeditionProgress,
                })
              } else {
                actions.setSelectedItem(null)
              }

              actions.setRivalSelectionTask(null)
              actions.setExpeditionEnterModalTaskId(null)
              refreshUser(
                true,
                deriveInvalidatedDomainsFromRewardSummary(undefined, {
                  baseDomains: ['completedTasks', 'storyState', 'rivalTrainer'],
                  expeditionProgress: result.expeditionProgress,
                }),
              )
            }}
          />
        </Suspense>
      )}

      {showDailyRefresh && (
        <Suspense fallback={null}>
          <DailyRefreshModal
            open={showDailyRefresh}
            onOpenChange={setShowDailyRefresh}
            onLetsGo={openDailyChallenges}
          />
        </Suspense>
      )}

      {userData?.user && (
        <>
          {actions.showPvpModal && (
            <Suspense fallback={<ExploreDialogLoading />}>
              <PvpModal
                open={actions.showPvpModal}
                onOpenChange={actions.setShowPvpModal}
                configId={actions.pvpConfigId || ''}
                userId={userData.user.id}
              />
            </Suspense>
          )}
          {actions.showQueueModal && (
            <Suspense fallback={<ExploreDialogLoading />}>
              <PvpQueueModal
                open={actions.showQueueModal}
                onOpenChange={actions.setShowQueueModal}
                configId={actions.pvpConfigId || ''}
                userId={userData.user.id}
              />
            </Suspense>
          )}
          {actions.showTcgPvpModal && (
            <Suspense fallback={<ExploreDialogLoading />}>
              <TcgPvpModal
                open={actions.showTcgPvpModal}
                onOpenChange={actions.setShowTcgPvpModal}
                encounterId={actions.tcgPvpConfigId || ''}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
  )
}

// End of file
