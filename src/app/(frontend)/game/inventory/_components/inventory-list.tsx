'use client'

import { GameLoadingState } from '@/components/game/shared/GameLoadingState'

import { useMenuScroll } from '@/hooks/use-menu-session'

import { useHaptics } from '@haptics/react'
import { Flame, Hammer, PackageOpen, Sparkles, Wand2 } from 'lucide-react'
import Image from 'next/image'
import { RUMBLE_PACK_ID, type RumbleDraw } from '@/data/items/entries/rumble-figures'
import { RumblePackReveal } from '@/components/game/shared/RumblePackReveal'
import { useRouter } from 'next/navigation'
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { PremiumSearch } from '@/components/game/shared/PremiumSearch'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { SecondaryControlBar } from '@/components/game/shared/SecondaryControlBar'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { SectionDivider } from '@/components/ui/section-divider'
import { useGameActions, useCollectionData } from '@/context/UserContext'
import { inventoryIndex } from '@/utilities/inventory-index'
import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import { currencies } from '@/data/currencies'
import { getItemById, items } from '@/data/items'
import {
  getInventoryDisplayPlacement,
  getInventorySubCategoryLabel,
  INVENTORY_GROUP_LABELS,
  INVENTORY_GROUP_ORDER,
  INVENTORY_SUBCATEGORY_ORDER,
  type InventoryDisplayGroup,
  type InventoryDisplaySubCategory,
} from '@/data/items/types'
import { getStampRallyState, POKE_MILES_ID, STAMP_CARD_ITEM_ID } from '@/data/stamp-rally'
import {
  BOOK_OF_CHANNELING_ITEM_ID,
  getSpiritChannelingActivityIdForMemento,
  isSpiritChannelingMementoItem,
} from '@/data/spirit-channeling-public'
import { TaskIcon } from '@/data/types'
import { cn } from '@/lib/utils'
import { isPokemonTargetedInventoryItem } from '@/utilities/pokemon/item-target-check'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { getItemSkillLockReason } from '@/utilities/skills/unlocks'
import {
  useAllBoosterPacks as applyAllBoosterPacks,
  useBoosterPack as applyBoosterPack,
  useConsumable as applyConsumable,
  useScratchCard as applyScratchCard,
  useRumblePack as applyRumblePack,
} from '../actions'

const StampCardInventoryModal = lazy(() =>
  import('@/components/game/stamp-rally/stamp-rally-frame').then((module) => ({
    default: module.StampCardInventoryModal,
  })),
)

const ScratchCardModal = lazy(() =>
  import('./scratch-card-modal').then((module) => ({
    default: module.ScratchCardModal,
  })),
)

const CardDrawReveal = lazy(() =>
  import('@/components/tcg/CardDrawReveal').then((module) => ({
    default: module.CardDrawReveal,
  })),
)

const TmMoveDetails = lazy(() => import('./tm-move-details'))

import type { TcgCard } from '@/data/tcg/types'

type InventoryListItem = {
  id: string
  itemId: string
  quantity: number
  details: (typeof items)[number]
  displayGroup: InventoryDisplayGroup
  displaySubCategory: InventoryDisplaySubCategory
  canChannel: boolean
}

type InventoryCurrencyBalance = (typeof currencies)[number] & {
  amount: number
}

const INVENTORY_GROUP_ICON_PREFERENCES: Partial<
  Record<InventoryDisplayGroup, string[]>
> = {
  encounter: ['poke-ball'],
  crafting: ['wood-scraps-t1'],
  'key-items': ['kanto-badge-case'],
  training: ['rare-candy-xs'],
}

const INVENTORY_SUBCATEGORY_ICON_PREFERENCES: Partial<
  Record<InventoryDisplaySubCategory, string[]>
> = {
  'capture-tools': ['poke-ball'],
  'battle-kit': ['battle-potion'],
  'encounter-tools': ['escape-rope'],
  candies: ['rare-candy-xs'],
  berries: ['oran-berry'],
  materials: ['wood-scraps-t1'],
  dyes: ['paint-red'],
  gems: ['fire-gem'],
  powder: ['poke-powder-xs'],
  'key-items': ['kanto-badge-case'],
  badges: ['badge-kanto-boulder'],
  'evolution-items': ['fire-stone'],
  vitamins: ['hp-up'],
  trainer: ['research-kit'],
  'scratch-cards': ['rocket-scratch'],
  books: ['book-of-shouts'],
}

function getRepresentativeInventoryItem(
  inventoryItems: InventoryListItem[],
  preferredItemIds: string[] = [],
) {
  for (const preferredItemId of preferredItemIds) {
    const preferredItem = inventoryItems.find(
      (item) => item.itemId === preferredItemId,
    )
    if (preferredItem) return preferredItem
  }

  return inventoryItems[0]
}

function InventoryNavChip({
  label,
  itemId,
  currencyId,
  all = false,
  quantity,
  countLabel,
  isSelected,
  onSelect,
}: {
  label: string
  itemId?: string
  currencyId?: string
  all?: boolean
  quantity: number
  countLabel?: string
  isSelected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      data-haptic-manual="true"
      aria-label={`${label}, ${countLabel || `${quantity} ${quantity === 1 ? 'item' : 'items'}`}`}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'game-focus-ring flex h-11 min-w-[9.75rem] max-w-[12rem] shrink-0 snap-start items-center gap-2 rounded-xl border px-2 text-left transition-colors',
        isSelected
          ? 'border-game-charcoal bg-game-charcoal text-game-canvas'
          : 'border-game-border bg-game-surface text-game-ink hover:bg-game-surface-raised',
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center"
      >
        {all ? (
          <TaskIconDisplay
            icon={{ type: 'local', id: '/fallback/skills/inventory-v2.png' }}
            className="h-7 w-7"
          />
        ) : itemId ? (
          <ItemSprite
            itemId={itemId}
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
        ) : currencyId ? (
          <CurrencySprite
            currencyId={currencyId}
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{label}</span>
        <span
          className={cn(
            'mt-0.5 block text-[10px]',
            isSelected ? 'text-game-canvas/75' : 'text-game-muted',
          )}
        >
          {countLabel ||
            `${quantity.toLocaleString()} ${quantity === 1 ? 'item' : 'items'}`}
        </span>
      </span>
    </button>
  )
}

function getItemActionLabel(
  item: (typeof items)[number],
  canChannel = false,
): string | null {
  if (item.id===RUMBLE_PACK_ID) return 'Open'
  if (canChannel) return 'Channel'
  if (
    item.effects?.grantRandomPokemonMaterials ||
    item.effects?.grantRandomDyeNuts ||
    item.effects?.grantRandomPoolItems ||
    item.effects?.openRewards
  ) return 'Open'
  if (isArtisanIngredientItem(item)) return 'Craft'
  if (item.category === 'booster-pack') return 'Open'
  if (item.category === 'scratch-card') return 'Scratch'
  if (
    item.effects?.grantSkillXp ||
    item.effects?.grantPokemonResearchXp ||
    item.effects?.unlockResearchTmsThroughLevel ||
    item.effects?.grantRandomPokemonMaterials ||
    item.effects?.startBattle ||
    item.effects?.startEncounter ||
    item.effects?.startResearch ||
    item.effects?.startMinigame ||
    item.category === 'ability-patch' ||
    item.category === 'vitamin' ||
    item.category === 'candy'
  ) {
    return item.effects?.grantRandomPokemonMaterials
      ? 'Open'
      : item.effects?.startBattle
        ? 'Battle'
        : item.effects?.startEncounter
          ? 'Encounter'
          : item.effects?.startResearch
            ? 'Research'
            : item.effects?.startMinigame
              ? 'Play'
              : 'Use'
  }

  if (item.battleEffect) return 'Battle Only'
  return null
}

function isArtisanIngredientItem(item: (typeof items)[number]) {
  return (
    !isSpiritChannelingMementoItem(item.id) &&
    getInventoryDisplayPlacement(item).group === 'crafting'
  )
}

function getInventoryItemPlacement(item: (typeof items)[number]) {
  if (item.category === 'valuable' && isSpiritChannelingMementoItem(item.id)) {
    return { group: 'key-items' as const, subCategory: 'key-items' as const }
  }

  return getInventoryDisplayPlacement(item)
}

function canChannelItem(
  itemId: string,
  inventoryMap: Record<string, number>,
  gameResults:
    | {
        gameId: string
        wins: number
        losses: number
        lastPlayed?: string
      }[]
    | undefined,
) {
  if (!isSpiritChannelingMementoItem(itemId)) return false
  if ((inventoryMap[BOOK_OF_CHANNELING_ITEM_ID] || 0) <= 0) return false
  const activityId = getSpiritChannelingActivityIdForMemento(itemId)
  return !(gameResults || []).some(
    (entry) => entry.gameId === activityId && (entry.wins || 0) > 0,
  )
}

function getInventoryItemDescription(
  item: (typeof items)[number] | null,
  hasChannelingBook: boolean,
) {
  if (!item) return undefined
  if (isSpiritChannelingMementoItem(item.id) && !hasChannelingBook) {
    return 'A small keepsake with a faint, unusual presence.'
  }

  return item.description
}

function getEmptyMessage(
  activeGroup: InventoryDisplayGroup | null,
  activeSubCategory: InventoryDisplaySubCategory | null,
  hasSearch: boolean,
) {
  if (hasSearch)
    return 'No matching items. Try a different name, category, or effect.'

  switch (activeSubCategory || activeGroup) {
    case 'capture-tools':
    case 'encounter':
      return 'No Poké Balls yet. Buy them from shops or earn them from tasks.'
    case 'battle-kit':
      return 'No battle items yet. Shops and battles are the fastest way to stock up.'
    case 'encounter-tools':
      return 'No tools yet. Explore and check specialty shops.'
    case 'candies':
      return 'No training treats yet. Research, battles, and rewards can add candies.'
    case 'berries':
      return 'No berries yet. Research and field rewards can add berries.'
    case 'materials':
    case 'crafting':
      return 'No crafting materials yet. Gather ingredients from catches and field studies.'
    case 'dyes':
      return 'No dyes yet. Craft them from matching berries or find them in field rewards.'
    case 'gems':
      return 'No gems yet. Gather them from catches and field studies.'
    case 'powder':
      return 'No PokePowder yet. Craft it from matching Pokémon candies.'
    case 'tcg':
      return 'No collection items yet. Find binders, booster packs or Rumble figures in shops and rewards.'
    case 'booster-packs':
      return 'No booster packs yet. Find them in shops and rewards.'
    case 'binders':
      return 'No binders yet. Look for binders in shops and rewards.'
    case 'training':
    case 'evolution-items':
    case 'vitamins':
    case 'ability-patches':
      return 'No training items yet. These usually come from tougher shops and rewards.'
    case 'trainer':
      return 'No Trainer items yet. Journals and research supplies can grant skill experience.'
    case 'rumble-figures':
      return 'No Rumble figures yet. Open a Rumble Pack to start your collection.'
    case 'key-items':
      return 'No key items yet. Complete tasks and explore to find useful keepsakes.'
    case 'currency':
      return 'No currencies in your wallet yet.'
    case 'scratch-cards':
      return 'No scratch cards yet. Find them in shops and rewards.'
    case 'books':
      return 'No books yet. Complete research and exploration tasks to collect them.'
    case 'tms':
      return 'No TMs/HMs in this pocket yet.'
    default:
      return 'No items found in this pocket yet.'
  }
}

function getInventoryDisplayLabel(
  activeGroup: InventoryDisplayGroup | null,
  activeSubCategory: InventoryDisplaySubCategory | null,
) {
  if (!activeGroup) return 'All Items'

  const groupLabel = INVENTORY_GROUP_LABELS[activeGroup]
  if (!activeSubCategory) return groupLabel

  const subLabel = getInventorySubCategoryLabel(activeSubCategory)
  if (activeGroup === 'tms' && activeSubCategory === 'tms') return groupLabel

  return `${groupLabel} · ${subLabel}`
}

export function InventoryList() {
  const { trigger: triggerHaptic } = useHaptics()
  const scrollClickGuard = useScrollClickGuard()
  const { user, gameData } = useCollectionData()
  const { refreshUser } = useGameActions()
  const router = useRouter()
  const [activeGroup, setActiveGroupState] =
    useState<InventoryDisplayGroup | null>(
      () => useGameAccountStore.getState().tabUi.inventory.activeGroup,
    )
  const [activeSubCategory, setActiveSubCategoryState] =
    useState<InventoryDisplaySubCategory | null>(
      () => useGameAccountStore.getState().tabUi.inventory.activeSubCategory,
    )
  const [searchQuery, setSearchQueryState] = useState(
    () => useGameAccountStore.getState().tabUi.inventory.searchQuery,
  )
  const setActiveGroup = useCallback((next: InventoryDisplayGroup | null) => {
    setActiveGroupState(next)
    useGameAccountStore.getState().setInventoryUi({ activeGroup: next })
  }, [])
  const setActiveSubCategory = useCallback(
    (next: InventoryDisplaySubCategory | null) => {
      setActiveSubCategoryState(next)
      useGameAccountStore.getState().setInventoryUi({ activeSubCategory: next })
    },
    [],
  )
  const setSearchQuery = useCallback((next: string) => {
    setSearchQueryState(next)
    useGameAccountStore.getState().setInventoryUi({ searchQuery: next })
  }, [])
  const listRef = useMenuScroll('inventory', activeGroup, activeSubCategory, searchQuery)
  const [selectedItem, setSelectedItem] = useState<
    (typeof items)[number] | null
  >(null)
  const [isUsing, setIsUsing] = useState(false)
  const rumbleRequestId=useRef<string|null>(null)
  const [rumbleDraws,setRumbleDraws]=useState<RumbleDraw[]|null>(null)
  const [scratchData, setScratchData] = useState<{
    open: boolean
    background: string
    icon: TaskIcon
    rewards: any[]
    summary?: RewardSummary
  } | null>(null)

  const [rewardResult, setRewardResult] = useState<{
    open: boolean
    summary: RewardSummary
    item: (typeof items)[number]
  } | null>(null)

  const [packData, setPackData] = useState<{
    cards: TcgCard[]
    skipReveal?: boolean
  } | null>(null)

  const inventoryMap = inventoryIndex(gameData?.inventory)
  const currencyBalances = useMemo<InventoryCurrencyBalance[]>(() => {
    const userCurrency = (user?.currency || {}) as Record<string, number>

    return currencies
      .map((currency) => ({
        ...currency,
        amount: userCurrency[currency.id] || 0,
      }))
      .filter((currency) => currency.amount > 0)
  }, [user?.currency])

  const inventory = useMemo(() => {
    return Object.entries(inventoryMap)
      .filter(([_, quantity]) => quantity > 0)
      .map(([itemId, quantity]) => ({
        id: itemId,
        itemId,
        quantity,
      }))
  }, [inventoryMap])

  const inventoryWithDetails = useMemo<InventoryListItem[]>(
    () =>
      inventory
        .map((invItem) => {
          const itemDetails = getItemById(invItem.itemId)
          if (!itemDetails) {
            return null
          }

          const placement = getInventoryItemPlacement(itemDetails)

          return {
            ...invItem,
            details: itemDetails,
            displayGroup: placement.group,
            displaySubCategory: placement.subCategory,
            canChannel: canChannelItem(
              itemDetails.id,
              inventoryMap,
              gameData?.gameResults,
            ),
          }
        })
        .filter((item): item is InventoryListItem => item !== null),
    [gameData?.gameResults, inventory, inventoryMap],
  )

  const groupCounts = useMemo(() => {
    return inventoryWithDetails.reduce(
      (counts, item) => {
        counts[item.displayGroup] =
          (counts[item.displayGroup] || 0) + item.quantity
        return counts
      },
      {} as Partial<Record<InventoryDisplayGroup, number>>,
    )
  }, [inventoryWithDetails])

  const groups = useMemo(() => {
    const uniqueGroups = new Set(
      inventoryWithDetails.map((item) => item.displayGroup),
    )
    if (currencyBalances.length > 0) uniqueGroups.add('key-items')

    return Array.from(uniqueGroups).sort((a, b) => {
      const idxA = INVENTORY_GROUP_ORDER.indexOf(a)
      const idxB = INVENTORY_GROUP_ORDER.indexOf(b)

      if (idxA !== -1 && idxB !== -1) return idxA - idxB
      if (idxA !== -1) return -1
      if (idxB !== -1) return 1

      return a.localeCompare(b)
    })
  }, [currencyBalances.length, inventoryWithDetails])

  const subCategories = useMemo(() => {
    if (!activeGroup) {
      return []
    }

    const uniqueSubCategories = new Set(
      inventoryWithDetails
        .filter((item) => item.displayGroup === activeGroup)
        .map((item) => item.displaySubCategory),
    )
    if (activeGroup === 'key-items') uniqueSubCategories.add('currency')
    const preferredOrder = INVENTORY_SUBCATEGORY_ORDER[activeGroup] || []

    return Array.from(uniqueSubCategories).sort((a, b) => {
      const idxA = preferredOrder.indexOf(a)
      const idxB = preferredOrder.indexOf(b)

      if (idxA !== -1 && idxB !== -1) return idxA - idxB
      if (idxA !== -1) return -1
      if (idxB !== -1) return 1

      return getInventorySubCategoryLabel(a).localeCompare(
        getInventorySubCategoryLabel(b),
      )
    })
  }, [inventoryWithDetails, activeGroup])

  const groupNavOptions = useMemo(() => {
    if (groups.length === 0) return []

    const allQuantity =
      inventoryWithDetails.reduce((total, item) => total + item.quantity, 0) +
      currencyBalances.length

    return [
      {
        group: null,
        label: 'All',
        all: true,
        itemId: undefined,
        quantity: allQuantity,
        countLabel: `${allQuantity.toLocaleString()} ${allQuantity === 1 ? 'item' : 'items'}`,
      },
      ...groups.map((group) => {
        const groupItems = inventoryWithDetails.filter(
          (item) => item.displayGroup === group,
        )
        const representative = getRepresentativeInventoryItem(
          groupItems,
          INVENTORY_GROUP_ICON_PREFERENCES[group],
        )
        const quantity = groupCounts[group] || 0
        const currencyCount = currencyBalances.length

        return {
          group,
          label: INVENTORY_GROUP_LABELS[group] || group,
          all: false,
          itemId: representative?.itemId,
          quantity,
          countLabel:
            group === 'key-items' && quantity === 0 && currencyCount > 0
              ? `${currencyCount} ${currencyCount === 1 ? 'currency' : 'currencies'}`
              : undefined,
        }
      }),
    ]
  }, [currencyBalances.length, groups, groupCounts, inventoryWithDetails])

  const subCategoryNavOptions = useMemo(
    () =>
      subCategories.map((subCategory) => {
        const subCategoryItems = inventoryWithDetails.filter(
          (item) =>
            item.displayGroup === activeGroup &&
            item.displaySubCategory === subCategory,
        )
        const representative = getRepresentativeInventoryItem(
          subCategoryItems,
          INVENTORY_SUBCATEGORY_ICON_PREFERENCES[subCategory],
        )
        const quantity =
          subCategory === 'currency'
            ? currencyBalances.length
            : inventoryWithDetails
                .filter(
                  (item) =>
                    item.displayGroup === activeGroup &&
                    item.displaySubCategory === subCategory,
                )
                .reduce((total, item) => total + item.quantity, 0)

        return {
          subCategory,
          itemId: representative?.itemId,
          currencyId:
            subCategory === 'currency' ? currencyBalances[0]?.id : undefined,
          quantity,
          countLabel:
            subCategory === 'currency'
              ? `${quantity.toLocaleString()} ${quantity === 1 ? 'currency' : 'currencies'}`
              : undefined,
        }
      }),
    [activeGroup, currencyBalances, inventoryWithDetails, subCategories],
  )

  useEffect(() => {
    if (groups.length === 0) {
      setActiveGroup(null)
      return
    }

    if (activeGroup && !groups.includes(activeGroup)) {
      setActiveGroup(groups[0])
    }
  }, [groups, activeGroup])

  useEffect(() => {
    if (!activeGroup || subCategories.length === 0) {
      setActiveSubCategory(null)
      return
    }

    if (!activeSubCategory || !subCategories.includes(activeSubCategory)) {
      setActiveSubCategory(subCategories[0])
    }
  }, [activeGroup, subCategories, activeSubCategory])

  const filteredInventory = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase()

    return inventoryWithDetails
      .filter((item) => {
        if (!normalizedSearch) {
          if (activeGroup && item.displayGroup !== activeGroup) return false
          return (
            !activeSubCategory || item.displaySubCategory === activeSubCategory
          )
        }

        const searchableText = [
          item.details.name,
          item.details.description,
          item.details.id,
          item.details.category,
          INVENTORY_GROUP_LABELS[item.displayGroup],
          getInventorySubCategoryLabel(item.displaySubCategory),
          getItemActionLabel(item.details, item.canChannel),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        return searchableText.includes(normalizedSearch)
      })
      .sort((a, b) => a.details.name.localeCompare(b.details.name))
  }, [inventoryWithDetails, activeGroup, activeSubCategory, searchQuery])

  const filteredCurrencyBalances = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase()
    if (!normalizedSearch) {
      return !activeGroup ||
        (activeGroup === 'key-items' && activeSubCategory === 'currency')
        ? currencyBalances
        : []
    }

    return currencyBalances.filter((currency) =>
      `${currency.name} ${currency.id} currency`
        .toLowerCase()
        .includes(normalizedSearch),
    )
  }, [activeGroup, activeSubCategory, currencyBalances, searchQuery])

  const selectedItemDisplayPlacement = useMemo(
    () => (selectedItem ? getInventoryItemPlacement(selectedItem) : null),
    [selectedItem],
  )
  const isTmOrHmItem = useMemo(
    () =>
      !!(
        selectedItemDisplayPlacement &&
        selectedItemDisplayPlacement.group === 'tms' &&
        selectedItemDisplayPlacement.subCategory === 'tms'
      ),
    [selectedItemDisplayPlacement],
  )

  const activeDisplayLabel = getInventoryDisplayLabel(
    activeGroup,
    activeSubCategory,
  )
  const selectedItemQuantity = selectedItem
    ? inventoryMap[selectedItem.id] || 0
    : 0
  const selectedPokemonItemLockReason =
    selectedItem && isPokemonTargetedInventoryItem(selectedItem)
      ? getItemSkillLockReason(selectedItem, user?.skills)
      : null
  const selectedItemCanChannel = selectedItem
    ? canChannelItem(selectedItem.id, inventoryMap, gameData?.gameResults)
    : false
  const hasChannelingBook = (inventoryMap[BOOK_OF_CHANNELING_ITEM_ID] || 0) > 0
  const selectedItemIsBook = selectedItem?.category === 'books'
  const selectedStampCard = selectedItem?.id === STAMP_CARD_ITEM_ID
  const selectedItemDescription = getInventoryItemDescription(
    selectedItem,
    hasChannelingBook,
  )

  const openArtisanForItem = useCallback(
    (item: (typeof items)[number]) => {
      setSelectedItem(null)
      router.push(`/game/artisan?ingredient=${encodeURIComponent(item.id)}`)
    },
    [router],
  )

  const handleUseInventoryItem = useCallback(
    async (item: (typeof items)[number]) => {
      if (isUsing) return

      if (canChannelItem(item.id, inventoryMap, gameData?.gameResults)) {
        router.push(`/game/spirit-channeling?memento=${item.id}`)
        setSelectedItem(null)
        return
      }

      if (isPokemonTargetedInventoryItem(item)) {
        const lockReason = getItemSkillLockReason(item, user?.skills)
        if (lockReason) {
          toast.error(lockReason)
          return
        }
        router.push(`/game/pokemon?selectFor=${item.id}`)
        setSelectedItem(null)
        return
      }

      setIsUsing(true)
      try {
        if (item.id===RUMBLE_PACK_ID) {
          rumbleRequestId.current ??= crypto.randomUUID()
          const result=await applyRumblePack(rumbleRequestId.current)
          if(result.success){rumbleRequestId.current=null;setSelectedItem(null);setRumbleDraws(result.draws);void refreshUser(true,['inventory'])}
          else {rumbleRequestId.current=null;toast.error(result.error||'Could not open Rumble Pack')}
          return
        }
        if (item.category === 'booster-pack') {
          const result = await applyBoosterPack(item.id, crypto.randomUUID())
          if (result.success && result.cards && item.boosterPack) {
            setSelectedItem(null)
            refreshUser(true, ['inventory', 'tcg'])
            setPackData({
              cards: result.cards,
              skipReveal: false,
            })
          } else {
            toast.error((result as any).error || 'Failed to open pack')
          }
          return
        }

        if (item.category === 'scratch-card') {
          const result = await applyScratchCard(item.id, crypto.randomUUID())
          if (
            result.success &&
            result.background &&
            result.icon &&
            result.rewards
          ) {
            setSelectedItem(null)
            refreshUser(true, ['inventory', 'pokedex', 'tcg', 'pokemon'])
            setScratchData({
              open: true,
              background: result.background,
              icon: result.icon,
              rewards: result.rewards,
              summary: result.summary,
            })
          } else {
            toast.error(result.error || 'Failed to scratch card')
          }
          return
        }

        if (
          item.effects?.grantSkillXp ||
          item.effects?.openRewards ||
          item.effects?.grantRandomPokemonMaterials ||
          item.effects?.grantRandomDyeNuts ||
          item.effects?.grantRandomPoolItems ||
          item.effects?.grantPokemonResearchXp?.formId ||
          item.effects?.startBattle ||
          item.effects?.startEncounter ||
          item.effects?.startResearch ||
          item.effects?.startMinigame
        ) {
          const result = await applyConsumable(item.id, crypto.randomUUID())
          if (result.success && result.summary) {
            refreshUser(true, ['inventory', 'pokedex', 'tcg', 'pokemon', 'gameResults'])
            setRewardResult({
              open: true,
              summary: result.summary,
              item,
            })
            setSelectedItem(null)
          } else if (result.success && result.redirect) {
            router.push(result.redirect)
            setSelectedItem(null)
          } else {
            toast.error(result.error || 'Failed to use item')
          }
        }
      } catch {
        toast.error('An error occurred')
      } finally {
        setIsUsing(false)
      }
    },
    [
      gameData?.gameResults,
      inventoryMap,
      isUsing,
      refreshUser,
      router,
      user?.skills,
    ],
  )

  const handleOpenAllBoosterPacks = useCallback(
    async (item: (typeof items)[number]) => {
      if (isUsing || item.category !== 'booster-pack') return

      setIsUsing(true)
      try {
        const result = await applyAllBoosterPacks(item.id, crypto.randomUUID())
        if (result.success && result.cards) {
          setSelectedItem(null)
          refreshUser(true, ['inventory', 'tcg'])
          setPackData({
            cards: result.cards,
            skipReveal: true,
          })
          return
        }

        toast.error((result as any).error || 'Failed to open packs')
      } catch {
        toast.error('An error occurred')
      } finally {
        setIsUsing(false)
      }
    },
    [isUsing, refreshUser],
  )

  return (
    <div className="game-paper-first game-paper-background flex flex-col h-full overflow-hidden bg-game-canvas text-game-ink">
      <PremiumHeader
        title="INVENTORY"
        subtitle="Storage"
        icon={
          <TaskIconDisplay
            icon={{ type: 'local', id: '/fallback/skills/inventory-v2.png' }}
            className="h-10 w-10"
            normalizeVisibleBounds
            outlineVisiblePixels
            priority
          />
        }
      />

      {groupNavOptions.length > 0 && (
        <SecondaryControlBar responsiveOrder>
          <fieldset
            aria-label="Inventory pockets"
            className="block w-full min-w-0"
          >
            <div className="flex w-full min-w-0 max-w-full snap-x snap-proximity gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain py-1 touch-pan-x [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-game-border-strong [&::-webkit-scrollbar-track]:bg-transparent">
              {groupNavOptions.map(
                ({ group, label, itemId, all, quantity, countLabel }) => (
                  <InventoryNavChip
                    key={group}
                    label={label}
                    itemId={itemId}
                    all={all}
                    quantity={quantity}
                    countLabel={countLabel}
                    isSelected={activeGroup === group}
                    onSelect={() => {
                      triggerHaptic('selection')
                      setActiveGroup(group)
                    }}
                  />
                ),
              )}
            </div>
          </fieldset>

          {subCategoryNavOptions.length > 0 && (
            <fieldset
              aria-label="Inventory sections"
              className="mt-1 block w-full min-w-0"
            >
              <div className="flex w-full min-w-0 max-w-full snap-x snap-proximity gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain py-1 touch-pan-x [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-game-border-strong [&::-webkit-scrollbar-track]:bg-transparent">
                {subCategoryNavOptions.map(
                  ({
                    subCategory,
                    itemId,
                    currencyId,
                    quantity,
                    countLabel,
                  }) => (
                    <InventoryNavChip
                      key={subCategory}
                      label={getInventorySubCategoryLabel(subCategory)}
                      itemId={itemId}
                      currencyId={currencyId}
                      quantity={quantity}
                      countLabel={countLabel}
                      isSelected={activeSubCategory === subCategory}
                      onSelect={() => {
                        triggerHaptic('selection')
                        setActiveSubCategory(subCategory)
                      }}
                    />
                  ),
                )}
              </div>
            </fieldset>
          )}
        </SecondaryControlBar>
      )}

      {/* Main Content - Scrollable with padding */}
      <div
        className="flex-1 min-h-0 touch-pan-y overflow-y-auto px-4 pt-4 pb-4 md:px-6"
        ref={listRef}
        {...scrollClickGuard}
      >
        <div className="mb-5">
          <PremiumSearch
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onClear={() => setSearchQuery('')}
            showClear={searchQuery.length > 0}
            placeholder="Search items"
          />
        </div>

        <SectionDivider
          className="mb-6"
          textColor="text-game-moss-strong"
          variant="chip"
        >
          {searchQuery.trim() ? 'Search Results' : activeDisplayLabel}
        </SectionDivider>

        {filteredInventory.length === 0 &&
        filteredCurrencyBalances.length === 0 ? (
          <div
            className="mx-auto max-w-xl rounded-md border border-dashed border-game-border-strong bg-game-canvas/60 px-4 py-10 text-center text-sm font-medium text-game-muted"
            role="status"
            aria-live="polite"
          >
            {getEmptyMessage(
              activeGroup,
              activeSubCategory,
              searchQuery.trim().length > 0,
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {filteredCurrencyBalances.map((currency) => (
              <InventoryCurrencyCard
                key={`currency-${currency.id}`}
                currency={currency}
              />
            ))}
            {filteredInventory.map((item) => (
              <InventoryItemCard
                key={item.id}
                item={item}
                onClick={(details) => {
                  triggerHaptic('selection')
                  setSelectedItem(details)
                }}
                onAction={(details) => {
                  triggerHaptic('selection')
                  if (isArtisanIngredientItem(details)) {
                    openArtisanForItem(details)
                    return
                  }

                  handleUseInventoryItem(details)
                }}
                onBulkAction={(details) => {
                  triggerHaptic('selection')
                  handleOpenAllBoosterPacks(details)
                }}
                disabledAction={isUsing}
              />
            ))}
          </div>
        )}
      </div>

      {selectedStampCard && (
        <Suspense fallback={null}>
          <StampCardInventoryModal
            card={getStampRallyState(user?.stampRally)?.card ?? null}
            balance={user?.currency?.[POKE_MILES_ID] ?? 0}
            onClose={() => setSelectedItem(null)}
          />
        </Suspense>
      )}
      <GameInfoModal
        open={!!selectedItem && !selectedStampCard}
        onOpenChange={(open) => !open && setSelectedItem(null)}
        title={selectedItem?.name || ''}
        description={
          isTmOrHmItem || selectedItemIsBook
            ? undefined
            : selectedItemDescription
        }
        descriptionInHero={!selectedItemIsBook}
        background="/backgrounds/artisan-workshop.avif"
        propertiesSectionTitle="INFO"
        afterProperties={
          selectedItemIsBook && selectedItemDescription ? (
            <div className="space-y-4">
              <SectionDivider>BOOK CONTENT</SectionDivider>
              <div className="border-y border-game-border/75 py-4">
                <p className="whitespace-pre-wrap text-left text-sm font-medium leading-relaxed text-game-ink md:text-base">
                  {selectedItemDescription}
                </p>
              </div>
            </div>
          ) : undefined
        }
        category={
          selectedItemDisplayPlacement
            ? selectedItemDisplayPlacement.group === 'tms' &&
              selectedItemDisplayPlacement.subCategory === 'tms'
              ? INVENTORY_GROUP_LABELS[selectedItemDisplayPlacement.group]
              : `${INVENTORY_GROUP_LABELS[selectedItemDisplayPlacement.group]} · ${getInventorySubCategoryLabel(selectedItemDisplayPlacement.subCategory)}`
            : undefined
        }
        icon={
          selectedItem ? (
            <ItemSprite
              itemId={selectedItem.id}
              alt={selectedItem.name}
              width={64}
              height={64}
              className="w-12 h-12 object-contain"
              normalizeVisibleBounds
            />
          ) : null
        }
        properties={
          selectedItem && !isTmOrHmItem
            ? [
                {
                  label: 'Owned',
                  value: selectedItemQuantity,
                  icon: <PackageOpen className="w-4 h-4" />,
                },
                ...(selectedItem.consume === false
                  ? [
                      {
                        label: 'Consumed',
                        value: 'No',
                        icon: <Sparkles className="w-4 h-4" />,
                      },
                    ]
                  : []),
                ...(selectedItem.battleEffect
                  ? [
                      {
                        label: 'Effect',
                        value: selectedItem.battleEffect.type,
                        icon: <Wand2 className="w-4 h-4" />,
                      },
                    ]
                  : []),
              ]
            : undefined
        }
        autoScrollRewards={false}
        presentation="drawer"
        actionButton={
          selectedItemCanChannel && selectedItem ? (
            <Button
              className="w-full bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
              disabled={isUsing}
              onClick={() => handleUseInventoryItem(selectedItem)}
            >
              <span className="flex items-center gap-2">
                <Flame className="h-4 w-4" />
                Channel
              </span>
            </Button>
          ) : selectedItem &&
            isArtisanIngredientItem(selectedItem) &&
            !selectedItem.effects?.grantRandomPokemonMaterials && !selectedItem.effects?.openRewards ? (
            <div className="flex w-full flex-col gap-2">
              {isPokemonTargetedInventoryItem(selectedItem) && (
                <Button
                  className="w-full bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
                  disabled={!!selectedPokemonItemLockReason || isUsing}
                  onClick={() => handleUseInventoryItem(selectedItem)}
                >
                  {selectedPokemonItemLockReason ? 'Locked' : 'Use Item'}
                </Button>
              )}
              <Button
                variant={isPokemonTargetedInventoryItem(selectedItem) ? 'outline' : 'default'}
                className={isPokemonTargetedInventoryItem(selectedItem)
                  ? 'w-full font-bold'
                  : 'w-full bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong'}
                onClick={() => openArtisanForItem(selectedItem)}
              >
                <span className="flex items-center gap-2">
                  <Hammer className="h-4 w-4" />
                  Find recipes
                </span>
              </Button>
            </div>
          ) : selectedItem?.id===RUMBLE_PACK_ID ? (
            <Button className="w-full bg-game-charcoal text-game-cream" disabled={isUsing} onClick={()=>handleUseInventoryItem(selectedItem)}>{isUsing?'Opening…':'Open Rumble Pack'}</Button>
          ) : selectedItem?.category === 'booster-pack' ? (
            <div className="flex w-full items-center gap-2">
              <Button
                className="flex-1 bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong"
                disabled={isUsing}
                onClick={() => handleUseInventoryItem(selectedItem)}
              >
                {isUsing ? 'Opening…' : 'Open pack'}
              </Button>
              <Button
                type="button"
                size="icon"
                className="relative h-11 w-11 rounded-xl bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                disabled={isUsing || selectedItemQuantity <= 0}
                onClick={() => handleOpenAllBoosterPacks(selectedItem)}
                aria-label={`Open all ${selectedItem.name}`}
                title={`Open all ${selectedItem.name}`}
              >
                <span className="relative flex h-7 w-7 items-center justify-center">
                  <TaskIconDisplay
                    icon={{ type: 'item', id: 'empty-foil-pack' }}
                    normalizeVisibleBounds
                    className="h-7 w-7"
                  />
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-sm bg-game-charcoal px-1 text-[7px] font-black leading-tight text-white">
                    ALL
                  </span>
                </span>
              </Button>
            </div>
          ) : selectedItem?.category === 'scratch-card' ? (
            <Button
              className="w-full bg-game-charcoal text-game-cream font-bold hover:bg-game-charcoal-strong"
              disabled={isUsing}
              onClick={() => handleUseInventoryItem(selectedItem)}
            >
              {isUsing ? 'Scratching...' : 'Scratch!'}
            </Button>
          ) : selectedItem?.effects?.grantSkillXp ||
            selectedItem?.effects?.openRewards ||
            selectedItem?.effects?.grantRandomPokemonMaterials ||
            selectedItem?.effects?.grantRandomDyeNuts ||
            selectedItem?.effects?.grantRandomPoolItems ||
            selectedItem?.effects?.grantPokemonResearchXp?.formId ||
            selectedItem?.effects?.startBattle ||
            selectedItem?.effects?.startEncounter ||
            selectedItem?.effects?.startResearch ||
            selectedItem?.effects?.startMinigame ? (
            <Button
              className="w-full bg-game-charcoal text-game-cream font-bold hover:bg-game-charcoal-strong"
              disabled={isUsing}
              onClick={() => handleUseInventoryItem(selectedItem)}
            >
              {isUsing
                ? 'Using...'
                : selectedItem.effects?.openRewards
                  ? 'Open Bag'
                  : selectedItem.effects?.grantRandomPokemonMaterials
                    || selectedItem.effects?.grantRandomDyeNuts
                    || selectedItem.effects?.grantRandomPoolItems
                    ? 'Open Pouch'
                    : 'Use Item'}
            </Button>
          ) : selectedItem?.category === 'ability-patch' ||
            selectedItem?.category === 'vitamin' ||
            selectedItem?.category === 'candy' ||
            selectedItem?.effects?.unlockResearchTmsThroughLevel ||
            (selectedItem?.effects?.grantPokemonResearchXp &&
              !selectedItem?.effects?.grantPokemonResearchXp.formId) ? (
            <Button
              className="w-full bg-game-charcoal text-game-cream font-bold hover:bg-game-charcoal-strong"
              disabled={!!selectedPokemonItemLockReason}
              onClick={() => handleUseInventoryItem(selectedItem)}
            >
              {selectedPokemonItemLockReason ? 'Locked' : 'Use Item'}
            </Button>
          ) : undefined
        }
      >
        {selectedItem?.moveId && (
          <Suspense fallback={<p className="text-sm text-game-muted" role="status">Loading move details…</p>}>
            <TmMoveDetails itemName={selectedItem.name} moveId={selectedItem.moveId} />
          </Suspense>
        )}
      </GameInfoModal>
      {scratchData?.open && (
        <Suspense fallback={null}>
          <ScratchCardModal
            open={scratchData.open}
            onOpenChange={(open) => !open && setScratchData(null)}
            background={scratchData.background || ''}
            icon={scratchData.icon || { type: 'item', id: 'unknown' }}
            rewards={scratchData.rewards || []}
            summary={scratchData.summary}
            onClose={() => {
              setScratchData(null)
              refreshUser(true, ['inventory', 'pokedex', 'tcg', 'pokemon'])
            }}
          />
        </Suspense>
      )}

      {/* Reward Result Overlay for Consumables */}
      {rewardResult && (
        <RewardResultOverlay
          onClose={() => setRewardResult(null)}
          result={{
            success: true,
            message: `You used ${rewardResult.item.name}!`,
            rewards: rewardResult.summary as any,
          }}
          title="Item Used"
          message={`You used ${rewardResult.item.name}!`}
          icon={{ type: 'item', id: rewardResult.item.id }}
          iconAlt={rewardResult.item.name}
        />
      )}
      {rumbleDraws&&<RumblePackReveal draws={rumbleDraws} onComplete={()=>{setRumbleDraws(null);void refreshUser(true,["inventory"])}}/>}
      {packData?.cards && (
        <Suspense
          fallback={<GameLoadingState label="Preparing cards" fullscreen overlay />}
        >
          <CardDrawReveal
            cards={packData.cards}
            skipReveal={packData.skipReveal}
            onComplete={() => {
              setPackData(null)
              refreshUser(true, ['inventory', 'tcg'])
            }}
          />
        </Suspense>
      )}
    </div>
  )
}

function InventoryCurrencyCard({
  currency,
}: {
  currency: InventoryCurrencyBalance
}) {
  return (
    <div className="relative flex min-h-24 items-center gap-4 overflow-hidden rounded-md rounded-tr-none border border-game-card-border bg-game-surface p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
        style={{ backgroundImage: 'url(/backgrounds/inventory.avif)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-game-surface-raised/76 via-game-surface/56 to-game-surface/10"
      />
      <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
        <CurrencySprite
          currencyId={currency.id}
          alt={currency.name}
          width={48}
          height={48}
          className="h-9 w-9 object-contain"
        />
      </div>
      <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end self-stretch text-right">
        <h3
          className="-mr-4 -mt-4 line-clamp-2 w-fit max-w-full rounded-md rounded-tl-none rounded-tr-none rounded-br-none bg-game-charcoal px-2 py-1 text-xs font-bold leading-tight tracking-[0.12em] text-white"
          title={currency.name}
        >
          {currency.name}
          <span className="ml-1 font-mono text-game-battle-orange">
            <span className="sr-only">Balance: </span>
            <span aria-hidden="true">×</span>
            {currency.amount.toLocaleString()}
          </span>
        </h3>
      </div>
    </div>
  )
}

// Memoized inventory item card to prevent unnecessary re-renders
const InventoryItemCard = memo(function InventoryItemCard({
  item,
  onClick,
  onAction,
  onBulkAction,
  disabledAction,
}: {
  item: InventoryListItem
  onClick: (details: (typeof items)[number]) => void
  onAction: (details: (typeof items)[number]) => void
  onBulkAction?: (details: (typeof items)[number]) => void
  disabledAction: boolean
}) {
  const actionLabel = getItemActionLabel(item.details, item.canChannel)
  const isCrafting = isArtisanIngredientItem(item.details)
  const isUsable = !!actionLabel && actionLabel !== 'Battle Only'
  const actionIcon: TaskIcon =
    item.itemId===RUMBLE_PACK_ID ? {type:'item',id:RUMBLE_PACK_ID} : item.details.category === 'booster-pack'
      ? { type: 'item', id: 'empty-foil-pack' }
      : item.details.category === 'scratch-card'
        ? { type: 'item', id: item.itemId }
        : isCrafting
          ? { type: 'local', id: '/fallback/skills/artisan-v2.png' }
          : item.canChannel
            ? { type: 'pokemon', id: '92' }
            : { type: 'item', id: 'poke-ball' }
  const showBulkOpen =
    item.details.category === 'booster-pack' &&
    item.quantity > 1 &&
    !!onBulkAction

  return (
    <div data-scroll-anchor={item.id} className="relative flex items-center gap-4 overflow-hidden rounded-md rounded-tr-none border border-game-card-border bg-game-surface p-4 [content-visibility:auto] [contain-intrinsic-size:auto_104px] focus-within:[content-visibility:visible]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
        style={{ backgroundImage: 'url(/backgrounds/inventory.avif)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-game-surface-raised/76 via-game-surface/56 to-game-surface/10"
      />
      <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
        <TaskIconDisplay
          icon={{ type: 'item', id: item.itemId }}
          normalizeVisibleBounds
          outlineVisiblePixels
          className="h-9 w-9"
        />
      </div>

      {/* Details */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end self-stretch text-right">
        <h3 className="-mr-4 -mt-4 line-clamp-2 w-fit max-w-full rounded-md rounded-tl-none rounded-tr-none rounded-br-none bg-game-charcoal px-2 py-1 text-xs font-bold leading-tight tracking-[0.12em] text-white">
          {item.details.name}
          {item.details.rumbleFigure ? (
            <span className="ml-1 text-amber-300" role="img" aria-label={`${item.details.rumbleFigure.stars} stars`}>{'★'.repeat(item.details.rumbleFigure.stars)}</span>
          ) : (
            <span className="ml-1 font-mono text-game-battle-orange">
              <span className="sr-only">Quantity: </span>
              <span aria-hidden="true">×</span>
              {item.quantity}
            </span>
          )}
        </h3>
        <div className="relative z-20 mt-auto flex max-w-full flex-wrap justify-end gap-2 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-haptic-manual="true"
            className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/50 p-0 text-game-charcoal shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/75 active:bg-game-surface-raised/90"
            onClick={() => onClick(item.details)}
            aria-haspopup="dialog"
            aria-label={`View ${item.details.name}`}
            title={`View ${item.details.name}`}
          >
            <TaskIconDisplay
              icon={{ type: 'item', id: 'explorers-journal' }}
              normalizeVisibleBounds
              className="h-7 w-7"
            />
          </Button>
          {isUsable && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-haptic-manual="true"
              disabled={disabledAction}
              className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/50 p-0 text-game-charcoal shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/75 active:bg-game-surface-raised/90"
              onClick={() => onAction(item.details)}
              aria-label={`${actionLabel} ${item.details.name}`}
              title={`${actionLabel} ${item.details.name}`}
            >
              <TaskIconDisplay
                icon={actionIcon}
                normalizeVisibleBounds
                className="h-7 w-7"
              />
            </Button>
          )}
          {showBulkOpen && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-haptic-manual="true"
              disabled={disabledAction}
              className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/50 p-0 text-game-charcoal shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/75 active:bg-game-surface-raised/90"
              onClick={(event) => {
                event.stopPropagation()
                onBulkAction(item.details)
              }}
              aria-label={`Open all ${item.details.name}`}
              title={`Open all ${item.details.name}`}
            >
              <span className="relative flex h-7 w-7 items-center justify-center">
                <TaskIconDisplay
                  icon={{ type: 'item', id: 'empty-foil-pack' }}
                  normalizeVisibleBounds
                  className="h-7 w-7"
                />
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-sm bg-game-charcoal px-1 text-[7px] font-black leading-tight text-white">
                  ALL
                </span>
              </span>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
})
