'use client'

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
  Timer,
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
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type PropsWithChildren,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useInView } from 'react-intersection-observer'
import { toast } from 'sonner'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { PremiumSelect } from '@/components/game/shared/PremiumSelect'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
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
import { useUser } from '@/context/UserContext'
import { items } from '@/data/items'
import type { PokemonData } from '@/data/pokemon-data'
import pokemonData from '@/data/pokemon-data'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import type { Pokemon } from '@/payload-types'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'
import {
  getPokemonRarityEffect,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import {
  isValidBattleTeamPosition,
  MAX_BATTLE_TEAM_SIZE,
  validateBattleTeamPlacements,
  type BattleTeamPlacement,
} from '@/utilities/pokemon/battle-team'
import {
  getPokemonItemUnavailableReason,
  isPokemonTargetedInventoryItem,
} from '@/utilities/pokemon/item-usability'
import { getPokemonLevelCap } from '@/utilities/pokemon/experience'
import { hasPendingResearchTmUnlock } from '@/utilities/research/research-levels'
import {
  applyItemToPokemon,
  createBox,
  deleteBox,
  getPokemon,
  identifyPokemon,
  hatchEgg,
  releasePokemonBulk,
  reorderBattleTeam,
  renameBox,
  setPokemonRosterRole,
} from '../actions'
import { PokemonDetailsDialog } from './pokemon-details-dialog'
import { GridAdventurePartyManager } from '../../research/encounter/grid-adventure-party-manager'
import { getPokemonBoxInitialState } from '../actions/box'

const POKEMON_BOX_PAGE_SIZE = 18
const BOX_DROP_ZONE_ID = 'pokemon-box-drop-zone'
const PARTNER_DRAG_PREFIX = 'partner:'

function normalizePokemonBackgroundPath(path?: string | null) {
  if (!path) return null

  const filename = path.split('/').pop()
  if (!filename) return null

  return `/backgrounds/${filename
    .replace(/\.(png|jpe?g|webp)$/i, '.avif')
    .replaceAll('_', '-')}`
}

type RosterSelection =
  | { role: 'battle-team' }
  | { role: 'companion' }

type BoxEgg = {
  id: string
  foundAt: string
  hatchAt: string
  rarity?: string | null
  sourceLocation?: string | null
  sourceBackground?: string | null
}

type InitialPokemonBoxState = {
  docs: Pokemon[]
  hasNextPage: boolean
  nextPage: number | null | undefined
  eggs: BoxEgg[]
  totalPokemonCount: number
  battleTeam: Pokemon[]
  companion: Pokemon | null
}

export function PokemonList({
  initialBoxState,
}: {
  initialBoxState: InitialPokemonBoxState
}) {
  const { user, gameData, refreshUser } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectForItem = searchParams.get('selectFor')
  const itemToUse = selectForItem
    ? items.find((i) => i.id === selectForItem)
    : null
  const isSelectingPokemonForItem = !!itemToUse
  const selectedItemUsesDetailsDialog = Boolean(
    itemToUse?.effects?.maximizeOneIv || itemToUse?.effects?.fusePokemon,
  )

  const [isPanelExpanded, setIsPanelExpanded] = useState(false)
  const [isBattleTeamManagerOpen, setIsBattleTeamManagerOpen] = useState(false)
  const [rosterSelectedPokemonId, setRosterSelectedPokemonId] = useState<string | null>(null)
  const inventoryMap = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ),
    [gameData?.inventory],
  )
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
    initialBoxState.docs,
  )
  const [eggs, setEggs] = useState<BoxEgg[]>(initialBoxState.eggs)
  const [hatchingEggId, setHatchingEggId] = useState<string | null>(null)
  const [eggHatchResult, setEggHatchResult] = useState<any | null>(null)
  const [eggHatchAnimation, setEggHatchAnimation] = useState<any | null>(null)
  const [battleTeam, setBattleTeam] = useState<Pokemon[]>(
    initialBoxState.battleTeam,
  )
  const [companion, setCompanion] = useState<Pokemon | null>(
    initialBoxState.companion,
  )

  const [hasNextPage, setHasNextPage] = useState(initialBoxState.hasNextPage)
  const [nextPage, setNextPage] = useState(initialBoxState.nextPage ?? null)
  const [loading, setLoading] = useState(false)
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null)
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
    initialBoxState.totalPokemonCount,
  )

  // The box is separate from the scoped user snapshot. Reconcile a prefetched
  // box on entry without clearing the grid or overwriting edits/pagination that
  // the player has made while the request was in flight.
  const reconcileInitialBox = useEffectEvent(
    (fresh: InitialPokemonBoxState) => {
      if (
        selectedBoxId !== null ||
        loading ||
        pokemonList !== initialBoxState.docs ||
        eggs !== initialBoxState.eggs ||
        battleTeam !== initialBoxState.battleTeam ||
        companion !== initialBoxState.companion ||
        totalPokemonCount !== initialBoxState.totalPokemonCount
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
    let cancelled = false
    void getPokemonBoxInitialState()
      .then((fresh) => {
        if (!cancelled) reconcileInitialBox(fresh)
      })
      .catch((error) => {
        console.error('Unable to refresh the Pokemon box on entry', error)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const canBulkReleasePokemon = useCallback(
    (pokemon: Pokemon) =>
      !isSelectingPokemonForItem &&
      !pokemon.locked &&
      !pokemon.onBattleTeam &&
      !pokemon.partner &&
      !pokemon.isCompanion,
    [isSelectingPokemonForItem],
  )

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

      await refreshUser()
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
        refreshUser()
        toast.error(result.message || 'Could not reorder the battle team.')
        return false
      }
      refreshUser()
      return true
    } catch (error) {
      setBattleTeam(previousBattleTeam)
      refreshUser()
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
      await refreshUser()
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
        refreshUser()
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
    if (loading || !hasNextPage || !nextPage) return
    setLoading(true)
    try {
      const result = await getPokemon(
        nextPage,
        POKEMON_BOX_PAGE_SIZE,
        selectedBoxId,
      )
      const newDocs = result.docs.filter(
        (p) => !p.onBattleTeam && !p.isCompanion,
      )
      setPokemonList((prev) => {
        const existingIds = new Set(prev.map((p) => p.id))
        const uniqueNewDocs = newDocs.filter((p) => !existingIds.has(p.id))
        return [...prev, ...uniqueNewDocs]
      })
      setHasNextPage(result.hasNextPage)
      setNextPage(result.nextPage ?? null)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [loading, hasNextPage, nextPage, selectedBoxId])

  useEffect(() => {
    if (inView) loadMore()
  }, [inView, loadMore])

  const handleBoxChange = useCallback(
    async (boxId: string | null) => {
      exitBulkReleaseMode()
      setSelectedBoxId(boxId)
      setLoading(true)
      setPokemonList([])
      try {
        const result = await getPokemon(1, POKEMON_BOX_PAGE_SIZE, boxId)
        setPokemonList(
          result.docs.filter((p) => !p.onBattleTeam && !p.isCompanion),
        )
        setHasNextPage(result.hasNextPage)
        setNextPage(result.nextPage ?? null)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    },
    [exitBulkReleaseMode],
  )

  const hatchBoxEgg = async (egg: BoxEgg) => {
    setHatchingEggId(egg.id)
    try {
      const result = await hatchEgg(egg.id, crypto.randomUUID())
      if (!result.success) {
        toast.error(result.message)
        return
      }
      setEggs((current) => current.filter((entry) => entry.id !== egg.id))
      await refreshUser()
      await handleBoxChange(selectedBoxId)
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
      refreshUser()
    }
  }

  const handleRenameBox = async () => {
    if (!renameBoxName.trim() || typeof selectedBoxId !== 'string') return
    const result = await renameBox(selectedBoxId, renameBoxName)
    if (result.success) {
      setRenameBoxName('')
      setIsRenamingBox(false)
      refreshUser()
    }
  }

  const handleDeleteBox = async () => {
    if (typeof selectedBoxId !== 'string') return
    const result = await deleteBox(selectedBoxId)
    if (result.success) {
      handleBoxChange(null)
      setIsDeletingBox(false)
      toast.success('Box deleted')
      refreshUser()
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
    refreshUser()
  }

  const belongsInSelectedBox = (pokemon: Pokemon) => {
    if (selectedBoxId === null) {
      return !pokemon.boxId
    }
    return pokemon.boxId === selectedBoxId
  }

  const syncPokemonAssignment = (updated: Pokemon) => {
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
      await refreshUser()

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
    const species = (pokemonData as PokemonData).find(
      (s) => s.id === pokemon.speciesId,
    )
    const form = species?.forms.find((f) => f.id === pokemon.formId)
    const name = pokemon.name || form?.name || 'Unknown'
    const pokemonBackground = normalizePokemonBackgroundPath(
      (pokemon as Pokemon & { background?: string | null }).background,
    )
    const selectedItemUnavailableReason =
      itemToUse &&
      pokemon.identified &&
      isPokemonTargetedInventoryItem(itemToUse)
        ? getPokemonItemUnavailableReason(
            itemToUse,
            {
              isShadow: pokemon.isShadow,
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
        {pokemonBackground && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] bg-game-surface"
          >
            <Image
              src={pokemonBackground}
              alt=""
              fill
              sizes="(max-width: 768px) 16vw, 120px"
              className="object-cover opacity-75"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-game-surface/15 via-transparent to-game-ink/35" />
          </div>
        )}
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
        <PokemonDetailsDialog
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
            refreshUser()
          }}
          onRelease={(id) => {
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

  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <PremiumHeader
        title="POKEMON BOX"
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
            Hold a Pokemon for team options.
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
              Choose a Pokemon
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
          <PokemonBoxDropZone className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-6 w-full max-w-7xl mx-auto custom-scrollbar xl:min-w-0 xl:max-w-none">
            <div className="w-full flex-1">
              <div className="min-h-[40vh] p-4">
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]">
                  {visibleEggs.map((egg) => (
                    <div
                      key={`egg-${egg.id}`}
                      className="relative aspect-square w-full select-none touch-manipulation"
                    >
                      {renderEggCard(egg)}
                    </div>
                  ))}
                  {pokemonList.map((p) => (
                    <div
                      key={p.id}
                      className="relative aspect-square w-full select-none touch-manipulation"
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
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <PremiumSelect
                      value={selectedBoxId ?? 'unorganized'}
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

      <GridAdventurePartyManager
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
      />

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
              onClick={handleConfirmBulkRelease}
              disabled={isBulkReleasingPokemon || bulkReleaseIds.length === 0}
              className="min-h-11 flex-1 bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
            >
              {isBulkReleasingPokemon ? 'Releasing...' : 'Release All'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RewardResultOverlay
        result={releaseResult}
        onClose={() => {
          setReleaseResult(null)
          setReleasedPokemonResult(null)
          refreshUser()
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
      />
      {eggHatchAnimation && (
        <EggHatchOverlay
          rarity={eggHatchAnimation.eggRarity}
          onComplete={() => {
            setEggHatchResult(eggHatchAnimation)
            setEggHatchAnimation(null)
          }}
        />
      )}
      <RewardResultOverlay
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
      />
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
            refreshUser()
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

function EggCard({
  egg,
  hatchingEggId,
  onHatch,
}: {
  egg: BoxEgg
  hatchingEggId: string | null
  onHatch: (egg: BoxEgg) => void | Promise<void>
}) {
  const { formatted: timeLeft, timeLeft: timeLeftMs } = useCountdown(
    egg.hatchAt,
  )
  const rarity = resolvePokemonRarity({ rarity: egg.rarity })
  const rarityEffect = getPokemonRarityEffect(rarity)
  const isVariantEgg = rarity !== 'normal'
  const hatchAtMs = new Date(egg.hatchAt).getTime()
  const foundAtMs = new Date(egg.foundAt).getTime()
  const ready = hatchAtMs <= Date.now()
  const timeRemainingMs = Math.max(0, timeLeftMs, hatchAtMs - Date.now())
  const totalDurationMs = Math.max(1, hatchAtMs - foundAtMs)
  const warmingProgress = ready
    ? 1
    : Math.min(1, Math.max(0, 1 - timeRemainingMs / totalDurationMs))
  const wobbleUrgency = Math.min(1, warmingProgress)
  const wobbleStyle = {
    '--egg-wobble-angle': `${1.5 + wobbleUrgency * 5}deg`,
    '--egg-wobble-shift': `${1 + wobbleUrgency * 4}px`,
    '--egg-wobble-duration': `${Math.max(0.42, 1.35 - wobbleUrgency * 0.85)}s`,
  } as CSSProperties
  const progressPercent = Math.round(warmingProgress * 100)
  const progressCircumference = 2 * Math.PI * 43
  const progressOffset = progressCircumference * (1 - warmingProgress)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Card className="game-focus-ring group relative aspect-square h-full w-full cursor-pointer border border-game-card-border bg-game-surface-raised p-1.5 transition-colors hover:border-game-moss/45 hover:bg-game-surface">
          <PokemonRarityEggSprite
            rarity={rarity}
            alt={
              isVariantEgg ? `${rarityEffect.label} Pokemon Egg` : 'Pokemon Egg'
            }
            className="h-full w-full"
            imageClassName="h-full w-full"
          />
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-[380px] gap-0 overflow-hidden border-game-border bg-game-surface-raised p-0 text-game-ink sm:max-w-[380px]">
        <DialogHeader className="border-b border-game-border px-5 pb-4 pt-5">
          <p className="game-field-label">Day-care find</p>
          <DialogTitle className="font-serif text-2xl">
            {isVariantEgg ? `${rarityEffect.label} Egg` : 'A mystery egg'}
          </DialogTitle>
          <DialogDescription>
            An unhatched{isVariantEgg ? ` ${rarityEffect.label}` : ''} Pokémon
            egg
            {egg.sourceLocation ? ` found at ${egg.sourceLocation}` : ''}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-game-border bg-game-canvas px-4 py-5 text-center">
            <div className="relative mx-auto h-52 w-52" aria-hidden="true">
              <svg
                className="absolute inset-0 h-full w-full -rotate-90 text-game-border-strong"
                viewBox="0 0 100 100"
                fill="none"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="43"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle
                  className="text-game-ochre transition-[stroke-dashoffset] duration-700 ease-out"
                  cx="50"
                  cy="50"
                  r="43"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={progressCircumference}
                  strokeDashoffset={progressOffset}
                />
              </svg>
              <div className="absolute inset-5 flex items-center justify-center rounded-full bg-game-surface-raised">
                <div
                  className={cn(!ready && 'pokeori-egg-wobble')}
                  style={wobbleStyle}
                >
                  <PokemonRarityEggSprite
                    rarity={rarity}
                    alt={
                      isVariantEgg
                        ? `${rarityEffect.label} Pokemon Egg`
                        : 'Mystery Pokemon Egg'
                    }
                    className="h-36 w-36"
                    imageClassName="h-full w-full"
                    sizes="144px"
                  />
                </div>
              </div>
            </div>

            <div className="mt-3" role="status" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-game-muted">
                {ready ? 'Ready to hatch' : 'Warming up'}
              </p>
              <div className="mt-1 flex items-center justify-center gap-2 text-game-ink">
                <Timer className="h-5 w-5 text-game-moss" aria-hidden="true" />
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {ready ? '00:00:00' : timeLeft}
                </span>
              </div>
            </div>
          </div>

          <div
            className="space-y-2"
            role="progressbar"
            aria-label="Egg warming progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <div className="flex items-center justify-between text-xs text-game-muted">
              <span>{ready ? 'The shell is warm' : 'Warming the shell'}</span>
              <span className="font-mono tabular-nums">{progressPercent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-game-canvas">
              <div
                className="h-full rounded-full bg-game-ochre transition-[width] duration-700 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-game-border px-5 py-4">
          {ready ? (
            <Button
              className="min-h-11 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
              disabled={hatchingEggId === egg.id}
              onClick={() => onHatch(egg)}
            >
              {hatchingEggId === egg.id
                ? 'Preparing hatch…'
                : 'Hatch · 50 Crystals'}
            </Button>
          ) : (
            <p className="w-full text-center text-sm text-game-muted">
              Return when the timer reaches zero to hatch this egg.
            </p>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EggHatchOverlay({
  rarity,
  onComplete,
}: {
  rarity?: string | null
  onComplete: () => void
}) {
  const [phase, setPhase] = useState<'warm' | 'cracking' | 'flash' | 'reveal'>(
    'warm',
  )
  useEffect(() => {
    const cracking = setTimeout(() => setPhase('cracking'), 900)
    const flash = setTimeout(() => setPhase('flash'), 2050)
    const reveal = setTimeout(() => setPhase('reveal'), 2390)
    const done = setTimeout(onComplete, 3020)
    return () => {
      clearTimeout(cracking)
      clearTimeout(flash)
      clearTimeout(reveal)
      clearTimeout(done)
    }
  }, [onComplete])
  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="game-night !fixed !inset-0 z-[100] m-0 flex !h-[100dvh] !min-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 items-center justify-center overflow-hidden rounded-none border-none bg-game-night-canvas p-0"
      >
        <DialogTitle className="sr-only">An Egg is hatching</DialogTitle>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgb(80_112_77_/_0.24),transparent_42%)]" />
        <div
          className={cn(
            'relative z-10 flex flex-col items-center transition-[transform,opacity] duration-500 ease-out',
            phase === 'cracking' && 'scale-105',
            phase === 'flash' && 'scale-125 opacity-0',
            phase === 'reveal' && 'scale-110 opacity-100',
          )}
        >
          <div
            className={cn(
              phase === 'warm' && 'pokeori-egg-wobble',
              phase === 'cracking' && 'pokeori-egg-hatch-wobble',
            )}
            style={
              {
                '--egg-wobble-angle': '2deg',
                '--egg-wobble-shift': '2px',
                '--egg-wobble-duration': '1.1s',
              } as CSSProperties
            }
          >
            <PokemonRarityEggSprite
              rarity={rarity}
              alt="Hatching Egg"
              className="h-64 w-64"
              imageClassName="h-full w-full"
              sizes="256px"
            />
          </div>
          <p className="mt-8 min-h-10 text-center font-serif text-3xl text-game-cream">
            {phase === 'warm' && 'Something is stirring…'}
            {phase === 'cracking' && 'It’s going to hatch!'}
            {phase === 'flash' && 'Oh?'}
            {phase === 'reveal' && 'A new friend is emerging…'}
          </p>
        </div>
        <div
          className={cn(
            'pointer-events-none absolute inset-0 z-20 bg-[#fffaf0] opacity-0 transition-opacity duration-300',
            phase === 'flash' && 'opacity-100',
          )}
          aria-hidden="true"
        />
      </DialogContent>
    </Dialog>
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
  className,
  children,
}: PropsWithChildren<{ className: string }>) {
  const { setNodeRef, isOver } = useDroppable({ id: BOX_DROP_ZONE_ID })

  return (
    <div
      ref={setNodeRef}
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
