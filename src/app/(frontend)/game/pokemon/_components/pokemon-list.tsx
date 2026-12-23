'use client'

import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { useMenuScroll } from '@/hooks/use-menu-session'

import { createLatestRequest } from '@/utilities/latest-request'
import { fetchPokemonBoxInitialState, fetchPokemonBoxPage } from '@/utilities/pokemon/box-client'
import {
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Diamond,
  Heart,
  Loader2,
  Pencil,
  Plus,
  Square,
  Swords,
  Trash2,
  Triangle,
} from 'lucide-react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  type PointerEvent as ReactPointerEvent,
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useInView } from 'react-intersection-observer'
import { toast } from 'sonner'
import {
  MAIN_BOX_CACHE_KEY,
  POKEMON_BOX_STALE_MS,
  useGameAccountStore,
} from '@/app/(frontend)/store/game-account-store'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { PremiumSelect } from '@/components/game/shared/PremiumSelect'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ItemSprite } from '@/components/ui/item-sprite'
import { Label } from '@/components/ui/label'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { useGameActions, useCollectionData } from '@/context/UserContext'
import { inventoryIndex } from '@/utilities/inventory-index'
import { isFreshServerSnapshot } from '@/utilities/game-data-snapshot'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { cn } from '@/lib/utils'
import type { Pokemon } from '@/payload-types'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'
import { isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked } from '@/utilities/pokemon/release-lock'
import { useRarePokemonLossConfirmation } from '@/components/game/shared/rare-pokemon-loss-confirmation'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import {
  isValidBattleTeamPosition,
  MAX_BATTLE_TEAM_SIZE,
  validateBattleTeamPlacements,
  type BattleTeamPlacement,
} from '@/utilities/pokemon/battle-team'
import { getPokemonLevelCap } from '@/utilities/pokemon/experience'
import { hasPendingResearchTmUnlock } from '@/utilities/research/tm-progress'
import {
  applyItemToPokemon,
  createBox,
  deleteBox,
  identifyPokemon,
  hatchEgg,
  releasePokemonBulk,
  reorderBattleTeam,
  renameBox,
  setPokemonRosterRole,
} from '../actions'
import { BoxDetailsTrigger } from './box-details-trigger'
import { EggCard, EggHatchOverlay, type BoxEgg } from './box-egg'
import { BoxTileBackground } from './box-tile-background'
import type { GridAdventurePartyManager } from '../../research/encounter/grid-adventure-party-manager'

const POKEMON_BOX_PAGE_SIZE = 18
const BOX_DROP_ZONE_ID = 'pokemon-box-drop-zone'
const PARTNER_DRAG_PREFIX = 'partner:'

type RosterSelection =
  | { role: 'battle-team' }
  | { role: 'companion' }

type InitialPokemonBoxState = {
  docs: Pokemon[]
  hasNextPage: boolean
  nextPage: number | null | undefined
  eggs: BoxEgg[]
  totalPokemonCount: number
  battleTeam: Pokemon[]
  companion: Pokemon | null
  readStartedAt?: string
}

const EMPTY_BOX_STATE: InitialPokemonBoxState = {
  docs: [],
  hasNextPage: false,
  nextPage: null,
  eggs: [],
  totalPokemonCount: 0,
  battleTeam: [],
  companion: null,
}

let selectionTools: Promise<typeof import('./box-item-selection')> | undefined
function loadSelectionTools() {
  selectionTools ??= import('./box-item-selection').catch(error => {
    selectionTools = undefined
    throw error
  })
  return selectionTools
}

export function PokemonList({
  initialBoxState,
}: {
  initialBoxState?: InitialPokemonBoxState
}) {
  const { user, gameData } = useCollectionData()
  const { refreshUser } = useGameActions()
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectForItem = searchParams.get('selectFor')
  const selection = selectForItem ? use(loadSelectionTools()) : null
  const itemToUse = selectForItem ? selection?.getItemById(selectForItem) ?? null : null
  const isSelectingPokemonForItem = !!itemToUse
  const selectedItemUsesDetailsDialog = Boolean(
    itemToUse?.effects?.maximizeOneIv || itemToUse?.effects?.fusePokemon,
  )

  // Read cached box state synchronously on client revisits (when initialBoxState
  // is not explicitly supplied by a test fixture).
  const initialCachedBox = useRef(
    initialBoxState ? null : useGameAccountStore.getState().pokemonBox,
  ).current
  const resolvedInitialBox = useMemo<InitialPokemonBoxState>(() => {
    if (initialBoxState) return initialBoxState
    if (!initialCachedBox) return EMPTY_BOX_STATE
    const pageKey = initialCachedBox.selectedBoxId ?? MAIN_BOX_CACHE_KEY
    const cachedPage =
      initialCachedBox.byBoxId[pageKey] ??
      initialCachedBox.byBoxId[MAIN_BOX_CACHE_KEY]
    return {
      docs: cachedPage?.docs ?? [],
      hasNextPage: cachedPage?.hasNextPage ?? false,
      nextPage: cachedPage?.nextPage ?? null,
      eggs: initialCachedBox.eggs,
      totalPokemonCount: initialCachedBox.totalPokemonCount,
      battleTeam: initialCachedBox.battleTeam,
      companion: initialCachedBox.companion,
      readStartedAt: initialCachedBox.readStartedAt,
    }
  }, [initialBoxState, initialCachedBox])

  const [hasLoadedBox, setHasLoadedBox] = useState(
    Boolean(initialBoxState || initialCachedBox),
  )
  const [isPanelExpanded, setIsPanelExpandedState] = useState(
    () =>
      initialBoxState
        ? false
        : useGameAccountStore.getState().tabUi.pokemon.isPanelExpanded,
  )
  const setIsPanelExpanded = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setIsPanelExpandedState((prev) => {
        const value = typeof next === 'function' ? next(prev) : next
        if (!initialBoxState) {
          useGameAccountStore.getState().setPokemonUi({ isPanelExpanded: value })
        }
        return value
      })
    },
    [initialBoxState],
  )
  const [isBattleTeamManagerOpen, setBattleTeamManagerVisible] = useState(false)
  const [TeamManager, setTeamManager] = useState<typeof GridAdventurePartyManager | null>(null)
  const managerLoading = useRef(false)
  const setIsBattleTeamManagerOpen = useCallback((open: boolean) => {
    setBattleTeamManagerVisible(open)
    if (!open || TeamManager || managerLoading.current) return
    managerLoading.current = true
    void import('../../research/encounter/grid-adventure-party-manager')
      .then(({ GridAdventurePartyManager: manager }) => setTeamManager(() => manager))
      .catch(() => {
        setBattleTeamManagerVisible(false)
        toast.error('Couldn’t open the battle team. Try again.')
      })
      .finally(() => { managerLoading.current = false })
  }, [TeamManager])
  const [rosterSelectedPokemonId, setRosterSelectedPokemonId] = useState<string | null>(null)
  const inventoryMap = inventoryIndex(gameData?.inventory)
  const researchLevelByForm = useMemo(
    () => new Map(
      gameData?.pokedex?.map((entry) => [
        `${entry.speciesId}:${entry.formId}`,
        entry.researchLevel ?? 0,
      ]),
    ),
    [gameData?.pokedex],
  )

  const [pokemonList, setPokemonList] = useState<Pokemon[]>(
    resolvedInitialBox.docs,
  )
  const [eggs, setEggs] = useState<BoxEgg[]>(resolvedInitialBox.eggs)
  const [hatchingEggId, setHatchingEggId] = useState<string | null>(null)
  const [eggHatchResult, setEggHatchResult] = useState<any | null>(null)
  const [eggHatchAnimation, setEggHatchAnimation] = useState<any | null>(null)
  const [battleTeam, setBattleTeam] = useState<Pokemon[]>(
    resolvedInitialBox.battleTeam,
  )
  const [companion, setCompanion] = useState<Pokemon | null>(
    resolvedInitialBox.companion,
  )

  const [hasNextPage, setHasNextPage] = useState(resolvedInitialBox.hasNextPage)
  const [nextPage, setNextPage] = useState(resolvedInitialBox.nextPage ?? null)
  const [loading, setLoading] = useState(false)
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(
    initialBoxState ? null : (initialCachedBox?.selectedBoxId ?? null),
  )
  const [openingBox, setOpeningBox] = useState<{ id: string | null } | null>(null)
  const [boxReadError, setBoxReadError] = useState<
    { type: 'select'; boxId: string | null } | { type: 'page' | 'initial' } | null
  >(null)
  const boxReads = useRef(createLatestRequest()).current
  const activeBoxRead = useRef<number | null>(null)
  const activeBoxController = useRef<AbortController | null>(null)
  const [initialRetry, setInitialRetry] = useState(0)
  const desiredBoxId = useRef<string | null>(
    initialBoxState ? null : (initialCachedBox?.selectedBoxId ?? null),
  )
  const boxWriteVersion = useRef(0)
  const [isCreatingBox, setIsCreatingBox] = useState(false)
  const [isRenamingBox, setIsRenamingBox] = useState(false)
  const [isDeletingBox, setIsDeletingBox] = useState(false)
  const [newBoxName, setNewBoxName] = useState('')
  const [renameBoxName, setRenameBoxName] = useState('')
  const { ref, inView } = useInView()

  const [quickMenuPokemon, setQuickMenuPokemon] = useState<Pokemon | null>(null)
  const [rosterSelection, setRosterSelection] =
    useState<RosterSelection | null>(null)
  const [isAssigningRoster, setIsAssigningRoster] = useState(false)
  const [isReorderingBattleTeam, setIsReorderingBattleTeam] = useState(false)
  const battleTeamSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
  const [releaseResult, setReleaseResult] = useState<any | null>(null)
  const [releasedPokemonResult, setReleasedPokemonResult] =
    useState<Pokemon | null>(null)
  const [isBulkReleaseMode, setIsBulkReleaseMode] = useState(false)
  const [bulkReleaseIds, setBulkReleaseIds] = useState<string[]>([])
  const [bulkReleaseConfirmOpen, setBulkReleaseConfirmOpen] = useState(false)
  const [isBulkReleasingPokemon, setIsBulkReleasingPokemon] = useState(false)
  const [usingItemOnPokemonId, setUsingItemOnPokemonId] = useState<
    string | null
  >(null)
  const [itemRewardResult, setItemRewardResult] = useState<{
    itemId: string
    itemName: string
    summary: RewardSummary
    leaveSelection: boolean
    message: string
  } | null>(null)

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressTriggeredRef = useRef(false)
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null)
  const [totalPokemonCount, setTotalPokemonCount] = useState(
    resolvedInitialBox.totalPokemonCount,
  )

  // Persist live box state into the account-scoped store so returning from
  // another tab renders the player's current box, pagination, and roster on frame 1.
  useEffect(() => {
    if (initialBoxState || !hasLoadedBox) return
    const store = useGameAccountStore.getState()
    const key = selectedBoxId ?? MAIN_BOX_CACHE_KEY
    if (!store.pokemonBox) {
      store.setPokemonBoxInitialState({
        docs: pokemonList,
        hasNextPage,
        nextPage,
        eggs,
        totalPokemonCount,
        battleTeam,
        companion,
      })
      return
    }
    store.patchPokemonBox((prev) => ({
      ...prev,
      selectedBoxId,
      battleTeam,
      companion,
      eggs,
      totalPokemonCount,
      byBoxId: {
        ...prev.byBoxId,
        [key]: {
          docs: pokemonList,
          hasNextPage,
          nextPage,
          loadedAt: prev.byBoxId[key]?.loadedAt ?? Date.now(),
        },
      },
    }))
  }, [
    battleTeam,
    companion,
    eggs,
    hasLoadedBox,
    hasNextPage,
    initialBoxState,
    nextPage,
    pokemonList,
    selectedBoxId,
    totalPokemonCount,
  ])

  // The box is separate from the scoped user snapshot. Reconcile a prefetched
  // or stale cached box on entry without clearing the grid or overwriting
  // edits/pagination that the player has made while the request was in flight.
  const reconcileInitialBox = useEffectEvent(
    (fresh: InitialPokemonBoxState) => {
      if (!initialBoxState) {
        useGameAccountStore.getState().setPokemonBoxInitialState(fresh)
      }
      if (!hasLoadedBox) {
        setPokemonList(fresh.docs)
        setEggs(fresh.eggs)
        setBattleTeam(fresh.battleTeam)
        setCompanion(fresh.companion)
        setHasNextPage(fresh.hasNextPage)
        setNextPage(fresh.nextPage ?? null)
        setTotalPokemonCount(fresh.totalPokemonCount)
        setHasLoadedBox(true)
        return
      }
      if (
        selectedBoxId !== null ||
        loading ||
        pokemonList !== resolvedInitialBox.docs ||
        eggs !== resolvedInitialBox.eggs ||
        battleTeam !== resolvedInitialBox.battleTeam ||
        companion !== resolvedInitialBox.companion ||
        totalPokemonCount !== resolvedInitialBox.totalPokemonCount
      )
        return

      setPokemonList(fresh.docs)
      setEggs(fresh.eggs)
      setBattleTeam(fresh.battleTeam)
      setCompanion(fresh.companion)
      setHasNextPage(fresh.hasNextPage)
      setNextPage(fresh.nextPage ?? null)
      setTotalPokemonCount(fresh.totalPokemonCount)
    },
  )

  useEffect(() => {
    if (initialRetry === 0) {
      if (
        initialBoxState &&
        isFreshServerSnapshot(initialBoxState.readStartedAt)
      ) {
        return
      }
      if (!initialBoxState) {
        const cached = useGameAccountStore.getState().pokemonBox
        if (cached) {
          if (!hasLoadedBox) {
            const pageKey = cached.selectedBoxId ?? MAIN_BOX_CACHE_KEY
            const cachedPage =
              cached.byBoxId[pageKey] ?? cached.byBoxId[MAIN_BOX_CACHE_KEY]
            reconcileInitialBox({
              docs: cachedPage?.docs ?? [],
              hasNextPage: cachedPage?.hasNextPage ?? false,
              nextPage: cachedPage?.nextPage ?? null,
              eggs: cached.eggs,
              totalPokemonCount: cached.totalPokemonCount,
              battleTeam: cached.battleTeam,
              companion: cached.companion,
              readStartedAt: cached.readStartedAt,
            })
          }
          if (
            !cached.dirty &&
            Date.now() - cached.loadedAt < POKEMON_BOX_STALE_MS
          ) {
            return
          }
        }
      }
    }
    const controller = new AbortController()
    const request = boxReads.begin()
    const initialLoad = !initialBoxState
      ? useGameAccountStore
          .getState()
          .prefetchPokemonBox({ force: initialRetry > 0 })
      : fetchPokemonBoxInitialState(controller.signal)
    void initialLoad
      .then((fresh) => {
        if (fresh && !controller.signal.aborted && boxReads.isLatest(request)) {
          reconcileInitialBox(fresh)
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted && boxReads.isLatest(request)) {
          console.warn('Unable to refresh the Pokemon box on entry', error)
          setBoxReadError({ type: 'initial' })
        }
      })
    return () => controller.abort()
  }, [boxReads, initialBoxState, initialRetry])

  useEffect(() => () => activeBoxController.current?.abort(), [])

  const canBulkReleasePokemon = useCallback(
    (pokemon: Pokemon) =>
      !isSelectingPokemonForItem &&
      !isFirstPartnerPokemon(pokemon) &&
      !isPokemonReleaseLocked(pokemon) &&
      !pokemon.locked &&
      !pokemon.onBattleTeam &&
      !pokemon.partner &&
      !pokemon.isCompanion &&
      !pokemon.fusedWithPokemonId &&
      !pokemon.fusedIntoPokemonId,
    [isSelectingPokemonForItem],
  )
  const { confirmPermanentLoss, rarePokemonLossWarning } = useRarePokemonLossConfirmation()

  const exitBulkReleaseMode = useCallback(() => {
    setIsBulkReleaseMode(false)
    setBulkReleaseIds([])
    setBulkReleaseConfirmOpen(false)
  }, [])

  const toggleBulkReleaseSelection = useCallback(
    (pokemon: Pokemon) => {
      if (!canBulkReleasePokemon(pokemon)) {
        toast.error('That Pokemon cannot be released.')
        return
      }

      setBulkReleaseIds((prev) =>
        prev.includes(pokemon.id)
          ? prev.filter((id) => id !== pokemon.id)
          : [...prev, pokemon.id],
      )
    },
    [canBulkReleasePokemon],
  )

  const visibleBulkReleaseIds = useMemo(
    () => new Set(pokemonList.map((pokemon) => pokemon.id)),
    [pokemonList],
  )

  useEffect(() => {
    setBulkReleaseIds((prev) =>
      prev.filter((pokemonId) => visibleBulkReleaseIds.has(pokemonId)),
    )
  }, [visibleBulkReleaseIds])

  useEffect(() => {
    if (isSelectingPokemonForItem && isBulkReleaseMode) exitBulkReleaseMode()
  }, [exitBulkReleaseMode, isBulkReleaseMode, isSelectingPokemonForItem])

  const assignRosterRole = async (
    pokemon: Pokemon,
    role: 'box' | 'battle-team' | 'companion',
    position?: number,
  ) => {
    if (
      role === 'battle-team' &&
      battleTeam.length >= MAX_BATTLE_TEAM_SIZE &&
      !pokemon.onBattleTeam
    ) {
      toast.error('Your battle team is full.')
      return false
    }
    setIsAssigningRoster(true)
    try {
      const result = await setPokemonRosterRole(
        pokemon.id,
        role,
        role === 'box' ? (selectedBoxId ?? null) : undefined,
        position,
      )
      if (!result.success) {
        toast.error(result.message || 'Could not update Pokemon assignment')
        return false
      }

      // Keep the roster panels and box responsive while the server refresh is
      // settling. The assignment menu is used as a quick, local interaction,
      // so waiting for refreshUser alone leaves the Pokemon visibly in its old
      // location for a moment (and can be especially noticeable on mobile).
      syncPokemonAssignment({
        ...pokemon,
        onBattleTeam: role === 'battle-team',
        battleTeamPosition:
          role === 'battle-team'
            ? (result.battleTeamPosition ?? position ?? 1)
            : null,
        isCompanion: role === 'companion',
        boxId:
          role === 'box'
            ? (result.boxId ?? selectedBoxId ?? null)
            : pokemon.boxId,
      })

      if (
        role === 'box' &&
        'battleTeamPlacements' in result &&
        result.battleTeamPlacements
      ) {
        const positionByPokemonId = new Map(
          result.battleTeamPlacements.map(({ pokemonId, position }) => [
            pokemonId,
            position,
          ]),
        )
        setBattleTeam((current) =>
          current
            .map((member) => ({
              ...member,
              battleTeamPosition:
                positionByPokemonId.get(member.id) ?? member.battleTeamPosition,
            }))
            .sort(
              (a, b) =>
                (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0),
            ),
        )
      }

      void refreshUser(true, ['pokemon']).catch(console.error)
      return true
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not update Pokemon assignment',
      )
      return false
    } finally {
      setIsAssigningRoster(false)
    }
  }

  const beginRosterSelection = (selection: RosterSelection) => {
    setRosterSelection(selection)
    setIsPanelExpanded(false)
    setIsBattleTeamManagerOpen(false)
  }

  const choosePokemonForRoster = async (pokemon: Pokemon) => {
    if (!rosterSelection || isAssigningRoster) return
    const success = await assignRosterRole(
      pokemon,
      rosterSelection.role,
    )
    if (success) {
      setRosterSelection(null)
      setRosterSelectedPokemonId(pokemon.id)
      setIsBattleTeamManagerOpen(true)
    }
  }

  const getBattleTeamPlacements = () => {
    const usedPositions = new Set<number>()
    const sortedPokemon = [...battleTeam].sort((a, b) => {
      const aPosition = isValidBattleTeamPosition(a.battleTeamPosition)
        ? a.battleTeamPosition
        : Number.MAX_SAFE_INTEGER
      const bPosition = isValidBattleTeamPosition(b.battleTeamPosition)
        ? b.battleTeamPosition
        : Number.MAX_SAFE_INTEGER
      return aPosition - bPosition
    })

    return sortedPokemon.map<BattleTeamPlacement>((pokemon) => {
      const storedPosition = isValidBattleTeamPosition(
        pokemon.battleTeamPosition,
      )
        ? pokemon.battleTeamPosition
        : null
      const position =
        storedPosition && !usedPositions.has(storedPosition)
          ? storedPosition
          : Array.from(
              { length: MAX_BATTLE_TEAM_SIZE },
              (_, index) => index + 1,
            ).find((candidate) => !usedPositions.has(candidate))

      if (!position) {
        throw new Error('Battle team has no valid slot available')
      }

      usedPositions.add(position)
      return { pokemonId: pokemon.id, position }
    })
  }

  const saveBattleTeamLayout = async (
    placements: BattleTeamPlacement[],
    occupiedPositions: readonly number[],
  ) => {
    if (isReorderingBattleTeam) return false

    const validation = validateBattleTeamPlacements(
      placements,
      battleTeam.map((pokemon) => pokemon.id),
      occupiedPositions,
    )
    if (!validation.valid) {
      toast.error(validation.message)
      return false
    }

    const previousBattleTeam = battleTeam
    const positionByPokemonId = new Map(
      validation.placements.map(({ pokemonId, position }) => [
        pokemonId,
        position,
      ]),
    )
    const applyPlacements = (current: Pokemon[]) =>
      current
        .map((pokemon) => ({
          ...pokemon,
          battleTeamPosition:
            positionByPokemonId.get(pokemon.id) ?? pokemon.battleTeamPosition,
        }))
        .sort(
          (a, b) => (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0),
        )

    // Reflect the swap before waiting on the network. The server remains the
    // authority; this is rolled back if its fresh layout check rejects it.
    setBattleTeam(applyPlacements(previousBattleTeam))
    setIsReorderingBattleTeam(true)
    try {
      const result = await reorderBattleTeam(validation.placements)
      if (!result.success) {
        setBattleTeam(previousBattleTeam)
        void refreshUser(true, ['pokemon']).catch(console.error)
        toast.error(result.message || 'Could not reorder the battle team.')
        return false
      }
      void refreshUser(true, ['pokemon']).catch(console.error)
      return true
    } catch (error) {
      setBattleTeam(previousBattleTeam)
      void refreshUser(true, ['pokemon']).catch(console.error)
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not reorder the battle team.',
      )
      return false
    } finally {
      setIsReorderingBattleTeam(false)
    }
  }

  const handleRosterDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || isReorderingBattleTeam || isAssigningRoster) return

    const activeId = String(active.id)
    const overId = String(over.id)
    const isPartnerDrag = activeId.startsWith(PARTNER_DRAG_PREFIX)
    const pokemonId = isPartnerDrag
      ? activeId.slice(PARTNER_DRAG_PREFIX.length)
      : activeId

    if (overId === BOX_DROP_ZONE_ID) {
      const pokemon = isPartnerDrag
        ? companion
        : battleTeam.find((candidate) => candidate.id === pokemonId)
      if (pokemon) await assignRosterRole(pokemon, 'box')
      return
    }

    // A partner can only be dragged back to the box. Battle-team slots are
    // deliberately not valid destinations for the partner drag source.
    if (isPartnerDrag) return

    let currentPlacements: BattleTeamPlacement[]
    try {
      currentPlacements = getBattleTeamPlacements()
    } catch {
      toast.error('Your battle team is out of date. Refreshing it now.')
      await refreshUser(true, ['pokemon'])
      return
    }
    if (overId === activeId) return
    const oldIndex = currentPlacements.findIndex(
      ({ pokemonId: currentPokemonId }) => currentPokemonId === pokemonId,
    )
    const newIndex = currentPlacements.findIndex(
      ({ pokemonId: currentPokemonId }) => currentPokemonId === overId,
    )
    if (oldIndex < 0 || newIndex < 0) return

    const reorderedIds = arrayMove(
      currentPlacements.map(
        ({ pokemonId: currentPokemonId }) => currentPokemonId,
      ),
      oldIndex,
      newIndex,
    )
    const occupiedPositions = currentPlacements.map(({ position }) => position)
    await saveBattleTeamLayout(
      reorderedIds.map((reorderedPokemonId, index) => ({
        pokemonId: reorderedPokemonId,
        position: occupiedPositions[index],
      })),
      occupiedPositions,
    )
  }

  const startLongPress = (
    pokemon: Pokemon,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (isBulkReleaseMode || isSelectingPokemonForItem || rosterSelection)
      return
    longPressTriggeredRef.current = false
    longPressStartRef.current = { x: event.clientX, y: event.clientY }
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    holdTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true
      longPressStartRef.current = null
      setQuickMenuPokemon(pokemon)
    }, 520)
  }

  const cancelLongPress = () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    holdTimerRef.current = null
    longPressStartRef.current = null
  }

  const handleLongPressPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const start = longPressStartRef.current
    if (!start) return

    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) {
      cancelLongPress()
    }
  }

  const handleConfirmBulkRelease = async () => {
    if (bulkReleaseIds.length === 0 || isBulkReleasingPokemon) return

    const selectedIds = [...bulkReleaseIds]
    setIsBulkReleasingPokemon(true)
    try {
      const result = await releasePokemonBulk(selectedIds, crypto.randomUUID())
      if (result.success) {
        boxWriteVersion.current += 1
        const releasedIds = new Set((result as any).releasedIds || selectedIds)
        setPokemonList((prev) => prev.filter((p) => !releasedIds.has(p.id)))
        setBattleTeam((prev) => prev.filter((p) => !releasedIds.has(p.id)))
        if (companion && releasedIds.has(companion.id)) setCompanion(null)
        setTotalPokemonCount((prev: number) =>
          Math.max(0, prev - releasedIds.size),
        )
        setBulkReleaseIds([])
        setIsBulkReleaseMode(false)
        setBulkReleaseConfirmOpen(false)
        setReleasedPokemonResult(null)
        setReleaseResult({
          success: true,
          rewards: result.summary,
        })
        refreshUser(true, ['pokemon', 'inventory'])
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not release Pokemon',
      )
    } finally {
      setIsBulkReleasingPokemon(false)
    }
  }

  const loadMore = useCallback(async () => {
    if (activeBoxRead.current !== null || !hasNextPage || !nextPage) return
    const request = boxReads.begin()
    activeBoxRead.current = request
    const controller = new AbortController()
    activeBoxController.current = controller
    setBoxReadError(null)
    setLoading(true)
    try {
      const version = boxWriteVersion.current
      const result = await fetchPokemonBoxPage(nextPage, POKEMON_BOX_PAGE_SIZE, selectedBoxId, controller.signal)
      if (!boxReads.isLatest(request) || version !== boxWriteVersion.current) return
      const newDocs = result.docs.filter((p) => !p.onBattleTeam && !p.isCompanion)
      setPokemonList((prev) => {
        const existingIds = new Set(prev.map((p) => p.id))
        return [...prev, ...newDocs.filter((p) => !existingIds.has(p.id))]
      })
      setHasNextPage(result.hasNextPage)
      setNextPage(result.nextPage ?? null)
    } catch (error) {
      if (controller.signal.aborted || !boxReads.isLatest(request)) return
      console.warn('Could not load another Pokémon box page', error)
      setBoxReadError({ type: 'page' })
    } finally {
      if (boxReads.isLatest(request)) {
        activeBoxRead.current = null
        activeBoxController.current = null
        setLoading(false)
      }
    }
  }, [boxReads, hasNextPage, nextPage, selectedBoxId])

  useEffect(() => {
    if (inView && !loading && !boxReadError) void loadMore()
  }, [inView, loading, loadMore, boxReadError])

  const handleBoxChange = useCallback(
    async (boxId: string | null) => {
      const request = boxReads.begin()
      activeBoxRead.current = request
      activeBoxController.current?.abort()
      const controller = new AbortController()
      activeBoxController.current = controller
      desiredBoxId.current = boxId
      exitBulkReleaseMode()
      setBoxReadError(null)
      setOpeningBox({ id: boxId })
      setLoading(true)
      try {
        let result: Awaited<ReturnType<typeof fetchPokemonBoxPage>>
        let version: number
        do {
          version = boxWriteVersion.current
          result = await fetchPokemonBoxPage(1, POKEMON_BOX_PAGE_SIZE, boxId, controller.signal)
          if (!boxReads.isLatest(request)) return
        } while (version !== boxWriteVersion.current)
        setSelectedBoxId(boxId)
        setPokemonList(result.docs.filter((p) => !p.onBattleTeam && !p.isCompanion))
        setHasNextPage(result.hasNextPage)
        setNextPage(result.nextPage ?? null)
      } catch (error) {
        if (controller.signal.aborted || !boxReads.isLatest(request)) return
        console.warn('Could not open Pokémon box', error)
        desiredBoxId.current = selectedBoxId
        setBoxReadError({ type: 'select', boxId })
      } finally {
        if (boxReads.isLatest(request)) {
          activeBoxRead.current = null
          activeBoxController.current = null
          setOpeningBox(null)
          setLoading(false)
        }
      }
    },
    [boxReads, exitBulkReleaseMode, selectedBoxId],
  )

  const hatchBoxEgg = async (egg: BoxEgg) => {
    setHatchingEggId(egg.id)
    try {
      const result = await hatchEgg(egg.id, crypto.randomUUID())
      if (!result.success) {
        toast.error(result.message)
        return
      }
      boxWriteVersion.current += 1
      setEggs((current) => current.filter((entry) => entry.id !== egg.id))
      await refreshUser(true, ['pokemon', 'pokedex', 'ordinaryEggCount'])
      if (desiredBoxId.current === selectedBoxId) await handleBoxChange(selectedBoxId)
      setEggHatchAnimation({
        ...result,
        eggRarity: resolvePokemonRarity({ rarity: egg.rarity }),
      })
    } finally {
      setHatchingEggId(null)
    }
  }

  const renderEggCard = (egg: BoxEgg) => {
    return (
      <EggCard egg={egg} hatchingEggId={hatchingEggId} onHatch={hatchBoxEgg} />
    )
  }

  const visibleEggs = selectedBoxId === null ? eggs : []

  const handleCreateBox = async () => {
    if (!newBoxName.trim()) return
    const result = await createBox(newBoxName)
    if (result.success) {
      setNewBoxName('')
      setIsCreatingBox(false)
      refreshUser(true, ['storyState'])
    }
  }

  const handleRenameBox = async () => {
    if (!renameBoxName.trim() || typeof selectedBoxId !== 'string') return
    const result = await renameBox(selectedBoxId, renameBoxName)
    if (result.success) {
      setRenameBoxName('')
      setIsRenamingBox(false)
      refreshUser(true, ['storyState'])
    }
  }

  const handleDeleteBox = async () => {
    if (typeof selectedBoxId !== 'string') return
    const result = await deleteBox(selectedBoxId)
    if (result.success) {
      handleBoxChange(null)
      setIsDeletingBox(false)
      toast.success('Box deleted')
      refreshUser(true, ['storyState'])
    } else {
      toast.error(result.message)
    }
  }

  const handleIdentify = async (id: string) => {
    const updated = await identifyPokemon(
      id,
      user?.skills?.catching?.level || 1,
    )
    setPokemonList((prev) => prev.map((p) => (p.id === id ? updated : p)))
    setBattleTeam((prev) => prev.map((p) => (p.id === id ? updated : p)))
    refreshUser(true, ['pokemon', 'pokedex'])
  }

  const belongsInSelectedBox = (pokemon: Pokemon) => {
    if (selectedBoxId === null) {
      return !pokemon.boxId
    }
    return pokemon.boxId === selectedBoxId
  }

  const syncPokemonAssignment = (updated: Pokemon) => {
    boxWriteVersion.current += 1
    setBattleTeam((prev) => {
      const withoutUpdated = prev.filter((p) => p.id !== updated.id)
      if (!updated.onBattleTeam) return withoutUpdated
      return [...withoutUpdated, updated].sort(
        (a, b) => (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0),
      )
    })

    setCompanion((prev) => {
      if (updated.isCompanion) return updated
      if (prev?.id === updated.id) return null
      return prev
    })

    if (updated.isCompanion && companion && companion.id !== updated.id) {
      const oldCompanion = { ...companion, isCompanion: false }
      if (belongsInSelectedBox(oldCompanion)) {
        setPokemonList((prev) => {
          if (prev.some((p) => p.id === oldCompanion.id)) {
            return prev.map((p) =>
              p.id === oldCompanion.id ? oldCompanion : p,
            )
          }
          return [oldCompanion, ...prev]
        })
      }
    }

    setPokemonList((prev) => {
      const withoutUpdated = prev.filter((p) => p.id !== updated.id)
      if (
        updated.onBattleTeam ||
        updated.isCompanion ||
        !belongsInSelectedBox(updated)
      ) {
        return withoutUpdated
      }

      return prev.some((p) => p.id === updated.id)
        ? prev.map((p) => (p.id === updated.id ? updated : p))
        : [updated, ...withoutUpdated]
    })
  }

  const handleUseSelectedItemOnPokemon = async (pokemon: Pokemon) => {
    if (!itemToUse || usingItemOnPokemonId) return
    if (!pokemon.identified) {
      toast.error('Identify this Pokemon before using an item on it.')
      return
    }

    setUsingItemOnPokemonId(pokemon.id)
    try {
      const result = await applyItemToPokemon(
        pokemon.id,
        itemToUse.id,
        undefined,
        crypto.randomUUID(),
      )
      if (!result.success) {
        toast.error(result.error || 'Failed to use item')
        return
      }

      toast.success(result.message)
      if (result.pokemon) syncPokemonAssignment(result.pokemon)
      await refreshUser(true, ['inventory', 'pokemon', 'pokedex', 'abilityDex'])

      const currentQuantity = inventoryMap[itemToUse.id] || 0
      if (result.summary) {
        setItemRewardResult({
          itemId: itemToUse.id,
          itemName: itemToUse.name,
          summary: result.summary as RewardSummary,
          leaveSelection: currentQuantity <= 1,
          message: result.message || `Used ${itemToUse.name}.`,
        })
      } else if (currentQuantity <= 1) {
        router.replace('/game/pokemon')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to use item')
    } finally {
      setUsingItemOnPokemonId(null)
    }
  }

  const renderPokemonCard = (
    pokemon: Pokemon,
    options?: {
      showRosterBadge?: boolean
      disableHoldMenu?: boolean
      showMoveResearchBadge?: boolean
    },
  ) => {
    const name = pokemon.name || getPokemonForm(pokemon.formId)?.name || 'Unknown'
    const selectedItemUnavailableReason =
      itemToUse &&
      pokemon.identified &&
      selection?.isPokemonTargetedInventoryItem(itemToUse)
        ? selection.getPokemonItemUnavailableReason(
            itemToUse,
            {
              rarity: pokemon.rarity,
              shiny: pokemon.shiny,
              isShadow: pokemon.isShadow,
              isRadiant: pokemon.isRadiant,
              speciesId: pokemon.speciesId,
              formId: pokemon.formId,
              level: pokemon.level,
              experience: pokemon.experience,
              evs: pokemon.evs,
              ivs: pokemon.ivs,
              nature: pokemon.nature,
              friendship: pokemon.friendship,
              ability:
                typeof pokemon.ability === 'string'
                  ? pokemon.ability
                  : undefined,
              teraType: pokemon.teraType,
              fusionItemId: pokemon.fusionItemId,
              fusionBaseFormId: pokemon.fusionBaseFormId,
              fusedWithPokemonId: pokemon.fusedWithPokemonId,
              fusedIntoPokemonId: pokemon.fusedIntoPokemonId,
              levelCap: getPokemonLevelCap(inventoryMap),
            },
            user?.skills,
            inventoryMap,
          )
        : null
    const isBulkReleaseSelected = bulkReleaseIds.includes(pokemon.id)
    const isBulkReleaseSelectable = canBulkReleasePokemon(pokemon)
    const isCardInteractive =
      pokemon.identified || isBulkReleaseMode || !!rosterSelection
    const showMoveResearchBadge = Boolean(
      options?.showMoveResearchBadge &&
        pokemon.identified &&
        gameData &&
        hasPendingResearchTmUnlock(
          pokemon.formId,
          researchLevelByForm.get(`${pokemon.speciesId}:${pokemon.formId}`) ?? 0,
          inventoryMap,
        ),
    )
    const markings = [
      {
        key: 'markingSquare',
        className: 'top-1.5 left-1.5 text-game-moss',
        Icon: Square,
      },
      {
        key: 'markingCircle',
        className: 'top-1.5 right-1.5 text-game-danger',
        Icon: Circle,
      },
      {
        key: 'markingTriangle',
        className: 'bottom-1.5 left-1.5 text-game-moss-strong',
        Icon: Triangle,
      },
      {
        key: 'markingDiamond',
        className: 'bottom-1.5 right-1.5 text-game-ochre',
        Icon: Diamond,
      },
    ] as const
    const cardContent = (
      <Card
        title={showMoveResearchBadge ? `${name}: Moves left to research` : name}
        data-haptic-disabled="true"
        role={isCardInteractive ? 'button' : undefined}
        tabIndex={isCardInteractive ? 0 : undefined}
        aria-label={isCardInteractive ? name : undefined}
        aria-description={showMoveResearchBadge ? 'Moves left to research' : undefined}
        className={cn(
          'game-focus-ring group relative aspect-square flex items-center justify-center overflow-hidden border border-game-card-border bg-game-surface-raised p-1.5 transition-colors',
          pokemon.locked
            ? 'bg-game-danger/10'
            : 'hover:border-game-moss/45 hover:bg-game-surface',
          pokemon.identified && 'cursor-pointer',
          isBulkReleaseMode && 'cursor-pointer',
          isBulkReleaseMode &&
            isBulkReleaseSelectable &&
            'ring-1 ring-game-danger/30 hover:ring-game-danger/70',
          isBulkReleaseMode &&
            isBulkReleaseSelected &&
            'bg-game-clay/10 ring-2 ring-game-clay',
          isBulkReleaseMode &&
            !isBulkReleaseSelectable &&
            'cursor-not-allowed opacity-50 saturate-50',
          isSelectingPokemonForItem &&
            pokemon.identified &&
            !selectedItemUnavailableReason &&
            'ring-1 ring-game-moss/45 hover:ring-game-moss',
          isSelectingPokemonForItem &&
            pokemon.identified &&
            selectedItemUnavailableReason &&
            'cursor-not-allowed opacity-50 saturate-50',
          usingItemOnPokemonId === pokemon.id &&
            'pointer-events-none opacity-60',
        )}
        onClick={(event) => {
          if (longPressTriggeredRef.current) {
            event.preventDefault()
            event.stopPropagation()
            longPressTriggeredRef.current = false
            return
          }

          if (rosterSelection) {
            event.preventDefault()
            event.stopPropagation()
            choosePokemonForRoster(pokemon)
            return
          }

          if (isBulkReleaseMode) {
            event.preventDefault()
            event.stopPropagation()
            toggleBulkReleaseSelection(pokemon)
            return
          }

          if (
            isSelectingPokemonForItem &&
            pokemon.identified &&
            selectedItemUnavailableReason
          ) {
            event.preventDefault()
            event.stopPropagation()
            toast.error(selectedItemUnavailableReason)
            return
          }

          if (
            isSelectingPokemonForItem &&
            pokemon.identified &&
            !selectedItemUsesDetailsDialog
          ) {
            event.preventDefault()
            event.stopPropagation()
            handleUseSelectedItemOnPokemon(pokemon)
          }
        }}
        onKeyDown={(event) => {
          if (
            isCardInteractive &&
            (event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault()
            event.currentTarget.click()
          }
        }}
        onPointerDown={
          options?.disableHoldMenu
            ? undefined
            : (event) => startLongPress(pokemon, event)
        }
        onPointerMove={handleLongPressPointerMove}
        onPointerUp={() => {
          cancelLongPress()
        }}
        onPointerCancel={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onContextMenu={(event) => {
          if (longPressTriggeredRef.current) event.preventDefault()
        }}
      >
        {isBulkReleaseMode && (
          <div
            className={cn(
              'absolute top-1 right-1 z-50 flex h-5 w-5 items-center justify-center rounded-md border shadow',
              isBulkReleaseSelected
                ? 'border-game-clay bg-game-clay text-game-cream'
                : 'border-game-border bg-game-surface text-transparent',
            )}
          >
            {isBulkReleaseSelected && <Check className="h-3 w-3" />}
          </div>
        )}
        {options?.showRosterBadge !== false && (
          <div className="absolute top-1 left-1 z-30 flex gap-1">
            {pokemon.onBattleTeam && (
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-game-moss text-game-cream shadow-sm">
                <Swords className="w-3 h-3" />
              </span>
            )}
            {pokemon.isCompanion && (
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-game-clay text-game-cream shadow-sm">
                <Heart className="w-3 h-3" />
              </span>
            )}
          </div>
        )}
        {markings.map(({ key, className, Icon }) =>
          pokemon[key] ? (
            <Icon
              key={key}
              className={cn(
                'pointer-events-none absolute z-40 h-[9.2px] w-[9.2px] fill-current',
                className,
              )}
            />
          ) : null,
        )}
        {showMoveResearchBadge && (
          <Image
            src="/sprites/items/tm/tm-normal.avif"
            alt=""
            width={12}
            height={12}
            unoptimized
            className="pixelated pointer-events-none absolute bottom-1 left-1/2 z-30 h-3 w-3 -translate-x-1/2 drop-shadow-sm"
          />
        )}
        <BoxTileBackground path={pokemon.background} />
        <div className="absolute inset-0 flex items-center justify-center p-2">
          <PokemonRaritySprite
            formId={pokemon.formId}
            view="front"
            rarity={pokemon.rarity}
            shiny={pokemon.shiny}
            isShadow={pokemon.isShadow}
            isRadiant={pokemon.isRadiant}
            female={getOwnedPokemonGender(pokemon) === 'female'}
            alt={name}
            className="h-full w-full"
            imageClassName={cn(
              'relative z-10 drop-shadow-md',
              !pokemon.identified && 'brightness-0 opacity-50',
            )}
          />
        </div>
        {!pokemon.identified && !isBulkReleaseMode && (
          <div className="absolute bottom-0 z-20 flex w-full justify-center bg-game-ink/70 p-1">
            <Button
              size="sm"
              data-haptic-disabled="true"
              className="h-10 w-full max-w-[90%] bg-game-ochre text-[10px] font-bold !text-game-cream hover:bg-game-ochre/90"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleIdentify(pokemon.id)
              }}
            >
              Identify
            </Button>
          </div>
        )}
        {usingItemOnPokemonId === pokemon.id && (
          <div className="absolute inset-0 z-40 flex items-center justify-center rounded-xl bg-game-ink/70">
            <Loader2 className="h-6 w-6 animate-spin text-game-cream" />
          </div>
        )}
      </Card>
    )
    if (isBulkReleaseMode) {
      return cardContent
    }

    if (pokemon.identified) {
      if (isSelectingPokemonForItem && selectedItemUnavailableReason) {
        return cardContent
      }

      if (isSelectingPokemonForItem && !selectedItemUsesDetailsDialog) {
        return cardContent
      }

      return (
        <BoxDetailsTrigger
          pokemon={pokemon}
          battleTeam={battleTeam}
          boxes={user?.boxes || []}
          inventory={Object.entries(inventoryMap).map(([itemId, quantity]) => ({
            itemId,
            quantity,
          }))}
          onRename={(u) => {
            syncPokemonAssignment(u)
          }}
          onPokemonAdded={(addedPokemon) => {
            setBattleTeam((prev) =>
              [
                ...prev.filter((p) => p.id !== addedPokemon.id),
                addedPokemon,
              ].sort(
                (a, b) =>
                  (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0),
              ),
            )
            setPokemonList((prev) =>
              prev.filter((p) => p.id !== addedPokemon.id),
            )
            setTotalPokemonCount((prev) => prev + 1)
            refreshUser(true, ['pokemon', 'pokedex', 'inventory'])
          }}
          onRelease={(id) => {
            boxWriteVersion.current += 1
            setPokemonList((prev) => prev.filter((p) => p.id !== id))
            setBattleTeam((prev) => prev.filter((p) => p.id !== id))
            if (companion?.id === id) setCompanion(null)
            setTotalPokemonCount((prev) => Math.max(0, prev - 1))
          }}
          defaultOpenUseItem={
            isSelectingPokemonForItem && selectedItemUsesDetailsDialog
          }
          highlightItemId={
            selectedItemUsesDetailsDialog ? itemToUse?.id : undefined
          }
          trigger={cardContent}
        />
      )
    }
    return cardContent
  }

  const bulkReleaseWouldEmptyCollection =
    bulkReleaseIds.length > 0 && bulkReleaseIds.length >= totalPokemonCount

  if (!user) return null
  if (!hasLoadedBox && !boxReadError) {
    return <GamePageSkeleton variant="pokemon" />
  }

  return (
    <div data-box-ready={hasLoadedBox || undefined} className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <PremiumHeader
        title="Pokémon Box"
        subtitle={`${totalPokemonCount} / ${user?.maxPokemon || 50}`}
        icon={
          <TaskIconDisplay
            icon={{ type: 'item', id: 'poke-ball' }}
            className="h-10 w-10"
            normalizeVisibleBounds
            outlineVisiblePixels
            priority
          />
        }
      />
      {!itemToUse && !isBulkReleaseMode && (
        <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-7xl items-center justify-between gap-3 border-b border-game-border pb-3">
          <p className="text-xs text-game-muted">
            Hold a Pokémon for team options.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 border-game-border bg-game-surface-raised text-game-ink hover:border-game-danger/45 hover:bg-game-danger/10 hover:text-game-danger"
            onClick={() => setIsBulkReleaseMode(true)}
          >
            <Trash2 className="h-3.5 w-3.5 text-game-danger" />
            Release
          </Button>
        </div>
      )}
      {rosterSelection && !itemToUse && (
        <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-7xl items-center justify-between gap-3 rounded-md border border-game-moss/35 bg-game-moss/10 px-4 py-3 text-game-ink">
          <div className="min-w-0">
            <p className="font-display text-base font-semibold">
              Choose a Pokémon
            </p>
            <p className="truncate text-xs text-game-muted">
              {rosterSelection.role === 'companion'
                ? 'Select your new partner from this box.'
                : 'Select a Pokémon to add to your battle team.'}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 border-game-border bg-game-surface-raised text-game-ink"
            onClick={() => {
              setRosterSelection(null)
              setIsBattleTeamManagerOpen(true)
            }}
          >
            Cancel
          </Button>
        </div>
      )}
      {itemToUse && (
        <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-7xl items-center justify-between gap-3 rounded-xl border border-game-moss/35 bg-game-moss/10 px-4 py-3 text-sm text-game-ink">
          <div className="min-w-0">
            <div className="font-black uppercase tracking-wide">
              Choose a Pokemon
            </div>
            <div className="truncate text-xs text-game-muted">
              Tap a Pokemon to use {itemToUse.name}.
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 border-game-moss/45 bg-transparent text-game-moss-strong hover:bg-game-moss/10"
            onClick={() => router.replace('/game/pokemon')}
          >
            Cancel
          </Button>
        </div>
      )}
      {isBulkReleaseMode && !itemToUse && (
        <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-7xl items-center justify-between gap-3 rounded-md border border-game-danger/30 bg-game-danger/10 px-4 py-3 text-sm text-game-ink">
          <div className="min-w-0">
            <div className="font-display font-semibold text-game-danger">
              Select Pokemon to release
            </div>
            <div className="truncate text-xs text-game-muted">
              {bulkReleaseWouldEmptyCollection
                ? 'Keep at least 1 Pokemon'
                : `${bulkReleaseIds.length} selected`}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-game-border bg-game-surface-raised text-game-ink hover:bg-game-canvas"
              onClick={exitBulkReleaseMode}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={
                bulkReleaseIds.length === 0 || bulkReleaseWouldEmptyCollection
              }
              className="min-h-11 bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong disabled:opacity-50"
              onClick={() => setBulkReleaseConfirmOpen(true)}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Release {bulkReleaseIds.length}
            </Button>
          </div>
        </div>
      )}
      <DndContext
        sensors={battleTeamSensors}
        collisionDetection={closestCenter}
        onDragEnd={handleRosterDragEnd}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <PokemonBoxDropZone boxId={selectedBoxId} className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-6 w-full max-w-7xl mx-auto custom-scrollbar xl:min-w-0 xl:max-w-none">
            <div className="w-full flex-1">
              <div className="min-h-[40vh] p-4">
                <div className="grid grid-cols-4 items-end gap-2 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]">
                  {visibleEggs.map((egg) => (
                    <div
                      key={`egg-${egg.id}`}
                      className="w-full min-w-0 select-none touch-manipulation"
                    >
                      {renderEggCard(egg)}
                    </div>
                  ))}
                  {pokemonList.map((p) => (
                    <div
                      key={p.id}
                      data-scroll-anchor={p.id}
                      className="relative aspect-square w-full select-none touch-manipulation [content-visibility:auto] focus-within:[content-visibility:visible]"
                    >
                      {renderPokemonCard(p, { showMoveResearchBadge: true })}
                    </div>
                  ))}
                </div>
              </div>
              {pokemonList.length === 0 && visibleEggs.length === 0 && (
                <div
                  className="mx-auto flex max-w-md flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-game-border-strong bg-game-canvas/70 px-6 py-10 text-center text-game-muted"
                  role="status"
                  aria-live="polite"
                >
                  <Image
                    src="/ui/pokeori/desktop/empty-box.png"
                    alt=""
                    aria-hidden="true"
                    width={220}
                    height={180}
                    className="h-28 w-36 object-contain opacity-90 sm:h-36 sm:w-44"
                  />
                  <div>
                    <p className="text-sm font-black uppercase tracking-[0.08em] text-game-ink">
                      Box is empty
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-game-muted">
                      Catch or receive a Pokémon to start filling your field
                      box.
                    </p>
                  </div>
                </div>
              )}
              {hasNextPage && (
                <div ref={ref} className="flex justify-center py-8">
                  {loading && (
                    <Loader2 className="h-6 w-6 animate-spin text-game-muted" />
                  )}
                </div>
              )}
            </div>
          </PokemonBoxDropZone>

          <div className="w-full shrink-0 border-t border-game-border bg-game-surface/96 shadow-[0_-10px_30px_rgba(75,62,39,0.14)] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setIsPanelExpanded(!isPanelExpanded)}
              className="hidden"
              aria-expanded={isPanelExpanded}
              aria-controls="pokemon-team-panel"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-game-muted group-hover:text-game-moss-strong">
                  {isPanelExpanded ? 'Collapse Team' : 'Expand Team'}
                </span>
                {isPanelExpanded ? (
                  <ChevronDown className="h-3 w-3 text-game-muted group-hover:text-game-moss" />
                ) : (
                  <ChevronUp className="h-3 w-3 text-game-muted group-hover:text-game-moss" />
                )}
              </div>
            </button>

            <div
              id="pokemon-team-panel"
              className="hidden"
            >
              <div className="min-h-0 overflow-hidden">
                <div className="w-full max-w-7xl mx-auto px-4 md:px-6 py-3">
                  <div className="flex flex-col gap-4 items-stretch">
                    <div className="flex-1 min-w-0 w-full">
                      <div className="h-full rounded-md border border-game-border bg-game-surface p-2">
                        <div className="flex items-center justify-center mb-2 px-1 relative">
                          <div className="flex items-center gap-2">
                            <Swords className="h-3 w-3 text-game-moss-strong" />
                            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-game-ink">
                              Battle Team
                            </h3>
                          </div>
                          <div className="absolute right-1 font-mono text-[10px] text-game-muted">
                            {battleTeam.length}/{MAX_BATTLE_TEAM_SIZE}
                          </div>
                        </div>
                        <SortableContext
                          items={[...battleTeam]
                            .sort(
                              (a, b) =>
                                (a.battleTeamPosition || 0) -
                                (b.battleTeamPosition || 0),
                            )
                            .map((pokemon) => pokemon.id)}
                          strategy={rectSortingStrategy}
                        >
                          <div className="grid w-full grid-cols-3 gap-2">
                            {[...Array(MAX_BATTLE_TEAM_SIZE)].map((_, i) => {
                              const p = battleTeam.find(
                                (pokemon) =>
                                  pokemon.battleTeamPosition === i + 1,
                              )
                              return p ? (
                                <SortableBattleTeamMember
                                  key={p.id}
                                  pokemonId={p.id}
                                  disabled={isReorderingBattleTeam}
                                >
                                  {renderPokemonCard(p, {
                                    showRosterBadge: false,
                                    disableHoldMenu: true,
                                  })}
                                </SortableBattleTeamMember>
                              ) : (
                                <button
                                  key={`empty-${i}`}
                                  type="button"
                                  onClick={() =>
                                    beginRosterSelection({ role: 'battle-team' })
                                  }
                                  className="game-focus-ring group/slot flex aspect-square w-full max-w-[104px] items-center justify-center rounded-md border border-dashed border-game-border bg-game-surface-raised hover:border-game-moss/50 hover:bg-game-moss/5"
                                  aria-label={`Choose a Pokemon for battle team slot ${i + 1}`}
                                >
                                  <span className="text-[10px] font-bold text-game-muted group-hover/slot:text-game-moss-strong">
                                    {i + 1}
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                        </SortableContext>
                      </div>
                    </div>
                    <div className="w-full shrink-0">
                      <div className="flex h-full flex-col rounded-md border border-game-border bg-game-surface p-2">
                        <div className="flex items-center justify-center gap-2 mb-2 px-1">
                          <Heart className="h-3 w-3 text-game-moss-strong" />
                          <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-game-ink">
                            Partner
                          </h3>
                        </div>
                        <div className="mx-auto h-24 w-24">
                          {companion ? (
                            <DraggablePartner
                              pokemonId={companion.id}
                              disabled={
                                isAssigningRoster || isReorderingBattleTeam
                              }
                            >
                              {renderPokemonCard(companion, {
                                showRosterBadge: false,
                                disableHoldMenu: true,
                              })}
                            </DraggablePartner>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                beginRosterSelection({ role: 'companion' })
                              }
                              className="game-focus-ring group/slot flex h-full w-full items-center justify-center rounded-md border border-dashed border-game-border bg-game-surface-raised hover:border-game-moss/50 hover:bg-game-moss/5"
                              aria-label="Choose a partner Pokemon"
                            >
                              <Plus className="h-4 w-4 text-game-muted group-hover/slot:text-game-moss-strong" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full shrink-0 bg-game-surface-raised px-4 py-3">
              <div className="max-w-7xl mx-auto relative">
                {openingBox && <p role="status" className="mb-2 text-sm text-game-muted">Opening box…</p>}
                {boxReadError && (
                  <div className="mb-2 flex items-center gap-2">
                    <p role="status" className="text-sm text-game-muted">
                      {boxReadError.type === 'select' ? 'Couldn’t open that box.' : boxReadError.type === 'page' ? 'Couldn’t load more Pokémon.' : 'Couldn’t refresh the box. Showing your last loaded data.'}
                    </p>
                    <Button type="button" variant="outline" onClick={() => {
                      if (boxReadError.type === 'select') void handleBoxChange(boxReadError.boxId)
                      else if (boxReadError.type === 'page') void loadMore()
                      else { setBoxReadError(null); setInitialRetry((count) => count + 1) }
                    }}>Retry</Button>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <PremiumSelect
                      value={(openingBox ? openingBox.id : selectedBoxId) ?? 'unorganized'}
                      ariaLabel="Choose Pokémon box"
                      onValueChange={(val) =>
                        handleBoxChange(val === 'unorganized' ? null : val)
                      }
                      options={[
                        { id: 'unorganized', label: 'Unorganized' },
                        ...(user?.boxes || [])
                          .filter((box) => !!box.id)
                          .map((box) => ({
                            id: box.id as string,
                            label: box.name as string,
                          })),
                      ]}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {(user?.boxes?.length || 0) < (user?.maxBoxes || 5) && (
                      <Dialog
                        open={isCreatingBox}
                        onOpenChange={setIsCreatingBox}
                      >
                        <DialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-10 w-10 border-game-border bg-game-surface text-game-moss-strong"
                            aria-label="Create storage box"
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="border-game-border bg-game-surface text-game-ink sm:max-w-[425px]">
                          <DialogHeader>
                            <DialogTitle>Create a box</DialogTitle>
                            <DialogDescription>
                              Give this storage box a short, memorable name.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                              <Label className="text-right text-xs text-game-muted">
                                Name
                              </Label>
                              <Input
                                value={newBoxName}
                                onChange={(e) => setNewBoxName(e.target.value)}
                                className="col-span-3 h-10 border-game-border bg-game-surface-raised text-game-ink"
                                maxLength={12}
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button
                              onClick={handleCreateBox}
                              className="h-10 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                            >
                              Create Box
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      onClick={() => {
                        setRosterSelectedPokemonId(null)
                        setIsBattleTeamManagerOpen(true)
                      }}
                      aria-label="Manage battle team and partner"
                      title="Manage battle team"
                      className="h-10 w-10 border-game-border bg-game-surface text-game-ink hover:border-game-moss/50"
                    >
                      <ItemSprite itemId="poke-ball" alt="" width={30} height={30} />
                    </Button>
                    {typeof selectedBoxId === 'string' &&
                      selectedBoxId !== 'battle-team' && (
                        <>
                          <Dialog
                            open={isRenamingBox}
                            onOpenChange={setIsRenamingBox}
                          >
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setRenameBoxName(
                                    user?.boxes?.find(
                                      (b) => b.id === selectedBoxId,
                                    )?.name || '',
                                  )
                                }
                                className="h-10 w-10 text-game-muted hover:text-game-ink"
                                aria-label="Rename selected box"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="border-game-border bg-game-surface text-game-ink">
                              <DialogHeader>
                                <DialogTitle>Rename box</DialogTitle>
                                <DialogDescription>
                                  Choose a new name for this collection.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                  <Label className="text-right text-xs text-game-muted">
                                    Name
                                  </Label>
                                  <Input
                                    value={renameBoxName}
                                    onChange={(e) =>
                                      setRenameBoxName(e.target.value)
                                    }
                                    className="col-span-3 h-10 border-game-border bg-game-surface-raised text-game-ink"
                                    maxLength={12}
                                  />
                                </div>
                              </div>
                              <DialogFooter>
                                <Button
                                  onClick={handleRenameBox}
                                  className="h-10 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                                >
                                  Save
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                          <Dialog
                            open={isDeletingBox}
                            onOpenChange={setIsDeletingBox}
                          >
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-10 w-10 text-game-clay-strong"
                                aria-label="Delete selected box"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="border-game-border bg-game-surface text-game-ink">
                              <DialogHeader>
                                <DialogTitle>Delete box?</DialogTitle>
                                <DialogDescription>
                                  The box must be empty. This cannot be undone.
                                </DialogDescription>
                              </DialogHeader>
                              <DialogFooter className="mt-4 flex flex-row gap-2">
                                <Button
                                  variant="ghost"
                                  onClick={() => setIsDeletingBox(false)}
                                  className="h-10 flex-1"
                                >
                                  Cancel
                                </Button>
                                <Button
                                  onClick={handleDeleteBox}
                                  variant="destructive"
                                  className="h-10 flex-1"
                                >
                                  Delete
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </>
                      )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DndContext>

      {TeamManager ? <TeamManager
        box={{
          open: isBattleTeamManagerOpen,
          selectedPokemonId: rosterSelectedPokemonId,
          battleTeam,
          companion,
          onOpenChange: setIsBattleTeamManagerOpen,
          onChooseFromBox: (role) => beginRosterSelection({ role }),
          onRemove: (pokemon) => assignRosterRole(pokemon, 'box'),
          onPokemonUpdated: syncPokemonAssignment,
          onTeamPositionsChanged: (placements) => {
            const positions = new Map(placements.map(({ pokemonId, position }) => [pokemonId, position]))
            setBattleTeam((current) => current.map((pokemon) => ({
              ...pokemon,
              battleTeamPosition: positions.get(pokemon.id) ?? pokemon.battleTeamPosition,
            })).sort((a, b) => (a.battleTeamPosition || 0) - (b.battleTeamPosition || 0)))
          },
        }}
      /> : isBattleTeamManagerOpen ? (
        <div role="status" className="pointer-events-none absolute inset-x-3 bottom-3 z-30 text-center text-sm text-game-ink">Loading battle team…</div>
      ) : null}

      <ResponsivePanel
        open={!!quickMenuPokemon}
        onOpenChange={(open) => !open && setQuickMenuPokemon(null)}
        title={quickMenuPokemon?.name || 'Pokemon options'}
        description="Choose where this Pokemon belongs."
        icon={
          quickMenuPokemon ? (
            <PokemonRaritySprite
              formId={quickMenuPokemon.formId}
              view="home"
              rarity={quickMenuPokemon.rarity}
              shiny={quickMenuPokemon.shiny}
              isShadow={quickMenuPokemon.isShadow}
              isRadiant={quickMenuPokemon.isRadiant}
              alt=""
              sizes="96px"
              className="h-20 w-20 md:h-24 md:w-24"
              normalizeVisibleBounds
            />
          ) : undefined
        }
        background="/backgrounds/forest.avif"
        heroLabel="Pokémon"
        desktopWidth="360px"
        mobileMaxHeight="60dvh"
        className="bg-game-surface text-game-ink"
      >
        {quickMenuPokemon && (
          <div
            className="grid gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            aria-busy={isAssigningRoster}
          >
            {!quickMenuPokemon.onBattleTeam && (
              <Button
                type="button"
                variant="outline"
                disabled={
                  battleTeam.length >= MAX_BATTLE_TEAM_SIZE || isAssigningRoster
                }
                aria-busy={isAssigningRoster}
                className="h-12 justify-start border-game-border bg-game-surface-raised text-game-ink hover:border-game-moss/45 hover:bg-game-moss/5"
                onClick={async () => {
                  if (await assignRosterRole(quickMenuPokemon, 'battle-team')) {
                    setQuickMenuPokemon(null)
                  }
                }}
              >
                {isAssigningRoster ? (
                  <Loader2 className="h-4 w-4 animate-spin text-game-moss-strong" />
                ) : (
                  <Swords className="h-4 w-4 text-game-moss-strong" />
                )}
                {isAssigningRoster
                  ? 'Adding to battle team…'
                  : 'Add to battle team'}
              </Button>
            )}
            {!quickMenuPokemon.isCompanion && (
              <Button
                type="button"
                variant="outline"
                disabled={isAssigningRoster}
                aria-busy={isAssigningRoster}
                className="h-12 justify-start border-game-border bg-game-surface-raised text-game-ink hover:border-game-moss/45 hover:bg-game-moss/5"
                onClick={async () => {
                  if (await assignRosterRole(quickMenuPokemon, 'companion')) {
                    setQuickMenuPokemon(null)
                  }
                }}
              >
                {isAssigningRoster ? (
                  <Loader2 className="h-4 w-4 animate-spin text-game-danger" />
                ) : (
                  <Heart className="h-4 w-4 text-game-danger" />
                )}
                {isAssigningRoster ? 'Making partner…' : 'Make partner'}
              </Button>
            )}
            {(quickMenuPokemon.onBattleTeam ||
              quickMenuPokemon.isCompanion) && (
              <Button
                type="button"
                variant="outline"
                disabled={isAssigningRoster}
                aria-busy={isAssigningRoster}
                className="h-12 justify-start border-game-border bg-game-surface-raised text-game-ink hover:bg-game-canvas"
                onClick={async () => {
                  if (await assignRosterRole(quickMenuPokemon, 'box')) {
                    setQuickMenuPokemon(null)
                  }
                }}
              >
                {isAssigningRoster ? (
                  <Loader2 className="h-4 w-4 animate-spin text-game-muted" />
                ) : (
                  <Box className="h-4 w-4 text-game-muted" />
                )}
                {isAssigningRoster
                  ? 'Moving to current box…'
                  : 'Move to current box'}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-game-muted hover:bg-game-canvas hover:text-game-ink"
              onClick={() => setQuickMenuPokemon(null)}
            >
              Close
            </Button>
          </div>
        )}
      </ResponsivePanel>

      <Dialog
        open={bulkReleaseConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !isBulkReleasingPokemon) setBulkReleaseConfirmOpen(false)
        }}
      >
        <DialogContent className="border-game-border bg-game-surface text-game-ink">
          <DialogTitle className="sr-only">Bulk Release Pokemon</DialogTitle>
          <div className="w-full text-center mt-2">
            <SectionDivider>
              Release {bulkReleaseIds.length} Pokemon?
            </SectionDivider>
          </div>
          <DialogDescription className="text-center text-game-muted">
            Their rewards will be collected together. This cannot be undone.
          </DialogDescription>
          <DialogFooter className="mt-4 flex flex-row gap-2">
            <Button
              variant="ghost"
              onClick={() => setBulkReleaseConfirmOpen(false)}
              disabled={isBulkReleasingPokemon}
              className="h-10 flex-1 border border-game-border bg-game-surface-raised text-game-ink hover:bg-game-canvas"
            >
              Cancel
            </Button>
            <Button
              onClick={() => confirmPermanentLoss(bulkReleaseIds, pokemonList, () => {
                void handleConfirmBulkRelease()
              })}
              disabled={isBulkReleasingPokemon || bulkReleaseIds.length === 0}
              className="min-h-11 flex-1 bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
            >
              {isBulkReleasingPokemon ? 'Releasing...' : 'Release All'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {rarePokemonLossWarning}
      {releaseResult && <RewardResultOverlay
        result={releaseResult}
        onClose={() => {
          setReleaseResult(null)
          setReleasedPokemonResult(null)
          refreshUser(true, ['pokemon', 'inventory'])
        }}
        icon={
          releasedPokemonResult
            ? { type: 'pokemon', id: releasedPokemonResult.formId }
            : undefined
        }
        iconAlt={releasedPokemonResult?.name || 'Released Pokemon'}
        title={releasedPokemonResult ? 'Goodbye' : 'Released'}
        message={
          releasedPokemonResult
            ? "It's been fun."
            : 'Rewards collected together.'
        }
      />}
      {eggHatchAnimation && (
        <EggHatchOverlay
          rarity={eggHatchAnimation.eggRarity}
          onComplete={() => {
            setEggHatchResult(eggHatchAnimation)
            setEggHatchAnimation(null)
          }}
        />
      )}
      {eggHatchResult && <RewardResultOverlay
        result={eggHatchResult}
        onClose={() => setEggHatchResult(null)}
        icon={
          eggHatchResult?.summary?.pokemon?.[0]
            ? {
                type: 'pokemon',
                id: eggHatchResult.summary.pokemon[0].speciesId,
              }
            : undefined
        }
        iconAlt="Hatched Pokemon"
        title="Egg Hatched"
        message={eggHatchResult?.message}
      />}
      {itemRewardResult && (
        <RewardResultOverlay
          result={{
            success: true,
            message: itemRewardResult.message,
            rewards: itemRewardResult.summary,
          }}
          onClose={() => {
            const leaveSelection = itemRewardResult.leaveSelection
            setItemRewardResult(null)
            refreshUser(true, ['pokemon', 'inventory', 'pokedex'])
            if (leaveSelection) router.replace('/game/pokemon')
          }}
          title={`${itemRewardResult.itemName} Used`}
          message={itemRewardResult.message}
          icon={{ type: 'item', id: itemRewardResult.itemId }}
          iconAlt={itemRewardResult.itemName}
        />
      )}
    </div>
  )
}

function SortableBattleTeamMember({
  pokemonId,
  disabled,
  children,
}: PropsWithChildren<{ pokemonId: string; disabled: boolean }>) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: pokemonId, disabled })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        touchAction: 'none',
      }}
      className={cn(
        'relative aspect-square w-full max-w-[104px] cursor-grab active:cursor-grabbing',
        isDragging && 'z-50 opacity-50',
      )}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  )
}

function DraggablePartner({
  pokemonId,
  disabled,
  children,
}: PropsWithChildren<{ pokemonId: string; disabled: boolean }>) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `${PARTNER_DRAG_PREFIX}${pokemonId}`,
      disabled,
    })

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        touchAction: 'none',
      }}
      className={cn(
        'relative h-full w-full cursor-grab active:cursor-grabbing',
        isDragging && 'z-50 opacity-50',
      )}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  )
}

function PokemonBoxDropZone({
  boxId,
  className,
  children,
}: PropsWithChildren<{ className: string; boxId: string | null }>) {
  const { setNodeRef, isOver } = useDroppable({ id: BOX_DROP_ZONE_ID })
  const scrollClickGuard = useScrollClickGuard()
  const listRef = useMenuScroll('box', boxId)
  const attach = useCallback((node: HTMLDivElement | null) => {
    listRef.current = node
    setNodeRef(node)
  }, [listRef, setNodeRef])

  return (
    <div
      ref={attach}
      {...scrollClickGuard}
      className={cn(
        className,
        'transition-colors',
        isOver && 'bg-game-moss/5 ring-2 ring-inset ring-game-moss/30',
      )}
    >
      {children}
    </div>
  )
}
