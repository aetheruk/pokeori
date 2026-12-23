'use client'

import { useMenuScroll } from '@/hooks/use-menu-session'

import { useHaptics } from '@haptics/react'
import {
  Box,
  Hammer,
  HelpCircle,
  Loader2,
  MousePointer2,
  RotateCw,
  Sparkles,
  Star,
  Target,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import type { RewardItem } from '@/components/game/reward-carousel'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { GameTimer } from '@/components/game/shared/game-timer'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { SecondaryControlBar } from '@/components/game/shared/SecondaryControlBar'
import { SecretPokemonIcon } from '@/components/game/shared/SecretPokemonIcon'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { AppButton, Button } from '@/components/ui/app-button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { useUser } from '@/context/UserContext'
import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import {
  type ArtisanRecipe,
  type ArtisanRecipeCategory,
  artisanRecipes,
} from '@/data/artisan'
import { getCurrency } from '@/data/currencies'
import { getItemById } from '@/data/items'
import { getSkill } from '@/data/skills/definitions'
import { calculateContentSkillXp, resolveSkillXpConfig } from '@/data/skills/xp'
import { cn } from '@/lib/utils'
import {
  beginArtisanCraft,
  completeArtisanCraft,
} from '@/utilities/artisan/actions'
import {
  getArtisanBalancePosition,
  getArtisanHoldBarWindow,
  getCraftBarPosition,
} from '@/utilities/artisan/craft-quality'
import {
  getArtisanCraftRequiredLevel,
  getPrimaryOutputRewardIndex,
  scaleArtisanCosts,
} from '@/utilities/artisan/rewards'
import type { ArtisanCraftSession } from '@/utilities/artisan/types'
import {
  checkRequirement,
  getRequirementProgress,
} from '@/utilities/requirements'
import { getSkillLevel } from '@/utilities/skills/unlocks'

const categoryLabels: Record<ArtisanRecipeCategory | 'all', string> = {
  all: 'All',
  materials: 'Materials',
  balls: 'Balls',
  lures: 'Lures',
  held: 'Held Items',
  items: 'Items',
  quests: 'Special',
  tcg: 'TCG',
}

type RecipeSubcategoryId =
  | 'dyes'
  | 'powder'
  | 'standard-balls'
  | 'special-balls'
  | 'base-lures'
  | 'advanced-lures'
  | 'master-lures'
  | 'held-type-boosts'
  | 'elemental-stones'
  | 'training'
  | 'evolution-items'
  | 'field-tools'
  | 'battle-supplies'
  | 'medicine'
  | 'relic-fusions'
  | 'quest-gear'
  | 'foil-packs'
  | 'booster-packs'

type RecipeSubcategoryDefinition = {
  id: RecipeSubcategoryId
  category: ArtisanRecipeCategory
  label: string
  iconItemId: string
}

type RecipeCategoryOption = {
  id: ArtisanRecipeCategory | 'all'
  label: string
  count: number
  iconItemId?: string
}

type RecipeSubcategoryOption = {
  id: RecipeSubcategoryId | 'all'
  label: string
  count: number
  iconItemId?: string
}

const RECIPE_SUBCATEGORIES: RecipeSubcategoryDefinition[] = [
  { id: 'dyes', category: 'materials', label: 'Dyes', iconItemId: 'paint-red' },
  {
    id: 'powder',
    category: 'materials',
    label: 'PokePowder',
    iconItemId: 'poke-powder-xs',
  },
  {
    id: 'standard-balls',
    category: 'balls',
    label: 'Standard',
    iconItemId: 'poke-ball',
  },
  {
    id: 'special-balls',
    category: 'balls',
    label: 'Special',
    iconItemId: 'moon-ball',
  },
  {
    id: 'base-lures',
    category: 'lures',
    label: 'Base Lures',
    iconItemId: 'normal-lure',
  },
  {
    id: 'advanced-lures',
    category: 'lures',
    label: 'Advanced Lures',
    iconItemId: 'advanced-normal-lure',
  },
  {
    id: 'master-lures',
    category: 'lures',
    label: 'Master Lures',
    iconItemId: 'master-normal-lure',
  },
  {
    id: 'held-type-boosts',
    category: 'held',
    label: 'Type Boosts',
    iconItemId: 'cotton-scarf',
  },
  {
    id: 'elemental-stones',
    category: 'held',
    label: 'Elemental Stones',
    iconItemId: 'inferior-fire-stone',
  },
  {
    id: 'training',
    category: 'items',
    label: 'Training',
    iconItemId: 'rare-candy-xs-bag',
  },
  {
    id: 'evolution-items',
    category: 'items',
    label: 'Evolution Items',
    iconItemId: 'evolution-catalyst',
  },
  {
    id: 'field-tools',
    category: 'items',
    label: 'Field Tools',
    iconItemId: 'good-rod',
  },
  {
    id: 'battle-supplies',
    category: 'items',
    label: 'Battle Supplies',
    iconItemId: 'battle-observer',
  },
  {
    id: 'medicine',
    category: 'items',
    label: 'Medicine',
    iconItemId: 'battle-potion',
  },
  {
    id: 'relic-fusions',
    category: 'quests',
    label: 'Relic Fusions',
    iconItemId: 'concentrated-fire',
  },
  {
    id: 'quest-gear',
    category: 'quests',
    label: 'Quest Gear',
    iconItemId: 'tiny-bug-armour',
  },
  {
    id: 'foil-packs',
    category: 'tcg',
    label: 'Foil Packs',
    iconItemId: 'empty-foil-pack',
  },
  {
    id: 'booster-packs',
    category: 'tcg',
    label: 'Booster Packs',
    iconItemId: 'pack-base1',
  },
]

const STANDARD_BALL_ITEM_IDS = new Set(['poke-ball', 'great-ball', 'ultra-ball'])

function getItemName(itemId: string) {
  return getItemById(itemId)?.name || itemId
}

function getCurrencyName(currencyId: string) {
  return getCurrency(currencyId)?.name || currencyId
}

function getCostOwned(
  cost: ArtisanRecipe['costs'][number],
  inventory: Record<string, number>,
  currency: Record<string, number>,
) {
  return cost.type === 'currency'
    ? currency[cost.id] || 0
    : inventory[cost.id] || 0
}

function getOutputItemId(recipe: ArtisanRecipe) {
  const reward = recipe.rewards.find((entry) => entry.type === 'item')
  return (
    recipe.iconItemId ||
    reward?.targetId?.toString() ||
    recipe.costs[0]?.id ||
    'poke-ball'
  )
}

function getRecipeSubcategoryId(recipe: ArtisanRecipe): RecipeSubcategoryId {
  switch (recipe.category) {
    case 'materials':
      return recipe.id.startsWith('craft-poke-powder-') ? 'powder' : 'dyes'
    case 'balls': {
      const itemId = recipe.rewards
        .find((reward) => reward.type === 'item')
        ?.targetId?.toString()
      return itemId && STANDARD_BALL_ITEM_IDS.has(itemId)
        ? 'standard-balls'
        : 'special-balls'
    }
    case 'lures':
      if (recipe.id.startsWith('craft-master-')) return 'master-lures'
      if (recipe.id.startsWith('craft-advanced-')) return 'advanced-lures'
      return 'base-lures'
    case 'held':
      return recipe.id.startsWith('craft-inferior-')
        ? 'elemental-stones'
        : 'held-type-boosts'
    case 'items':
      if (
        recipe.id.startsWith('craft-rare-candy-') ||
        recipe.id.endsWith('-berry-candy') ||
        recipe.id === 'craft-research-kit'
      ) {
        return 'training'
      }
      if (recipe.id.startsWith('craft-evolution-catalyst')) {
        return 'evolution-items'
      }
      if (recipe.id === 'craft-good-rod') return 'field-tools'
      if (recipe.id.startsWith('mix-')) return 'medicine'
      return 'battle-supplies'
    case 'quests':
      return recipe.id.startsWith('craft-concentrated-')
        ? 'relic-fusions'
        : 'quest-gear'
    case 'tcg':
      return recipe.id === 'craft-tcg-foil-pack' ? 'foil-packs' : 'booster-packs'
    default: {
      const category: never = recipe.category
      return category
    }
  }
}

function getRecipeSubcategoryLabel(recipe: ArtisanRecipe) {
  return (
    RECIPE_SUBCATEGORIES.find(
      (subcategory) => subcategory.id === getRecipeSubcategoryId(recipe),
    )?.label || categoryLabels[recipe.category]
  )
}

function RecipeNavigationChip({
  label,
  iconItemId,
  count,
  isSelected,
  onSelect,
}: {
  label: string
  iconItemId?: string
  count: number
  isSelected: boolean
  onSelect: () => void
}) {
  const recipeCountLabel = `${count} ${count === 1 ? 'recipe' : 'recipes'}`

  return (
    <button
      type="button"
      data-haptic-manual="true"
      aria-label={`${label}, ${recipeCountLabel}`}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'game-focus-ring flex h-11 min-w-[9.75rem] max-w-[12rem] shrink-0 snap-start items-center gap-2 rounded-xl border px-2 text-left transition-colors',
        isSelected
          ? 'border-game-charcoal bg-game-charcoal text-game-canvas'
          : 'border-game-border bg-game-surface text-game-ink hover:bg-game-surface-raised',
      )}
    >
      {iconItemId ? (
        <ItemSprite
          itemId={iconItemId}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 shrink-0 object-contain"
        />
      ) : (
        <TaskIconDisplay
          icon={{ type: 'local', id: '/fallback/skills/artisan-v2.png' }}
          className="h-7 w-7 shrink-0"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{label}</span>
        <span
          className={cn(
            'mt-0.5 block text-[10px]',
            isSelected ? 'text-game-canvas/75' : 'text-game-muted',
          )}
        >
          {recipeCountLabel}
        </span>
      </span>
    </button>
  )
}

function RecipeNavigation({
  categoryOptions,
  subcategoryOptions,
  activeCategory,
  activeSubcategory,
  onCategorySelect,
  onSubcategorySelect,
}: {
  categoryOptions: RecipeCategoryOption[]
  subcategoryOptions: RecipeSubcategoryOption[]
  activeCategory: ArtisanRecipeCategory | 'all'
  activeSubcategory: RecipeSubcategoryId | 'all'
  onCategorySelect: (category: ArtisanRecipeCategory | 'all') => void
  onSubcategorySelect: (subcategory: RecipeSubcategoryId | 'all') => void
}) {
  return (
    <nav className="w-full min-w-0" aria-label="Recipe navigation">
      <div className="flex min-w-0 flex-col">
        <fieldset className="block w-full min-w-0">
          <legend className="sr-only">Recipe categories</legend>
          <div className="flex w-full min-w-0 max-w-full snap-x snap-proximity gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain py-1 touch-pan-x [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-game-border-strong [&::-webkit-scrollbar-track]:bg-transparent">
            {categoryOptions.map((category) => (
              <RecipeNavigationChip
                key={category.id}
                label={category.label}
                iconItemId={category.iconItemId}
                count={category.count}
                isSelected={activeCategory === category.id}
                onSelect={() => onCategorySelect(category.id)}
              />
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-1 block w-full min-w-0">
          <legend className="sr-only">Recipe subcategories</legend>
          <div className="flex w-full min-w-0 max-w-full snap-x snap-proximity gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain py-1 touch-pan-x [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-game-border-strong [&::-webkit-scrollbar-track]:bg-transparent">
            {subcategoryOptions.map((subcategory) => (
              <RecipeNavigationChip
                key={subcategory.id}
                label={subcategory.label}
                iconItemId={subcategory.iconItemId}
                count={subcategory.count}
                isSelected={activeSubcategory === subcategory.id}
                onSelect={() => onSubcategorySelect(subcategory.id)}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </nav>
  )
}

function formatRewardQuantity(q?: number | { min: number; max: number }) {
  if (!q) return ''
  if (typeof q === 'number') return `x${q}`
  if (typeof q === 'object' && 'min' in q && 'max' in q) {
    return q.min === q.max ? `x${q.min}` : `x${q.min}-${q.max}`
  }
  return ''
}

function mapArtisanRewardToDisplayItem(reward: {
  type: string
  targetId?: string | number
  quantity?: number | { min: number; max: number }
  label?: string
  dropChance?: number
  secret?: boolean
  skill?: string
}): RewardItem | null {
  const quantityStr = formatRewardQuantity(reward.quantity)
  let label: string | ReactNode = reward.label || reward.type
  let icon: ReactNode = <Box className="w-8 h-8 text-game-muted" />
  const subLabel = reward.dropChance ? `${reward.dropChance}%` : ''

  switch (reward.type) {
    case 'item': {
      const itemDef =
        typeof reward.targetId === 'string'
          ? getItemById(reward.targetId)
          : undefined
      label = itemDef ? itemDef.name : String(reward.targetId ?? 'Item')
      if (quantityStr) label += ` ${quantityStr}`
      if (itemDef) {
        icon = (
          <div className="relative w-8 h-8">
            <ItemSprite
              itemId={itemDef.id}
              alt={String(label)}
              className="object-contain pixelated"
              width={32}
              height={32}
            />
          </div>
        )
      }
      break
    }
    case 'card': {
      const isPlural =
        (typeof reward.quantity === 'number' && reward.quantity > 1) ||
        typeof reward.quantity === 'object'
      label = `TCG Card${isPlural ? '(s)' : ''}`
      if (quantityStr) label += ` ${quantityStr}`
      icon = (
        <div className="relative w-8 h-8">
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={32}
            height={32}
            className="object-contain pixelated"
          />
        </div>
      )
      break
    }
    case 'xp': {
      const lookupId = String(reward.targetId || reward.skill || '')
      const skill = getSkill(lookupId)
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 0
      if (skill?.iconId) {
        label = `${qty}x ${skill.name} XP`
        if (skill.iconId.match(/\.(?:avif|png|webp|jpe?g)$/)) {
          icon = (
            <div className="relative w-8 h-8">
              <Image
                src={`/fallback/skills/${skill.iconId}`}
                alt={skill.name}
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
          )
        } else {
          icon = (
            <div className="relative w-8 h-8">
              <ItemSprite
                itemId={skill.iconId}
                alt={skill.name}
                width={32}
                height={32}
                className="object-contain pixelated"
              />
            </div>
          )
        }
      } else {
        label = `${qty}x ${lookupId} XP`
        icon = <Star className="w-6 h-6 text-game-ochre" />
      }
      break
    }
    case 'task_complete': {
      const taskId = String(reward.targetId ?? '')
      if (reward.secret) {
        label = 'Secret to Unlock'
        icon = <SecretPokemonIcon className="w-6 h-6" />
      } else {
        label = `Unlock: ${taskId}`
        icon = <HelpCircle className="w-6 h-6 text-game-ochre" />
      }
      break
    }
    default:
      break
  }

  return { label, subLabel, icon }
}

function getRecipeRewardItems(recipe: ArtisanRecipe): RewardItem[] {
  const primaryOutputRewardIndex = getPrimaryOutputRewardIndex(recipe)
  return recipe.rewards
    .map((reward, index) =>
      mapArtisanRewardToDisplayItem({
        ...reward,
        quantity:
          index === primaryOutputRewardIndex
            ? { min: recipe.outputQuantity.min, max: recipe.outputQuantity.max }
            : reward.quantity,
      }),
    )
    .filter((reward): reward is RewardItem => reward !== null)
}

function getSkillXpReward(recipe: ArtisanRecipe): RewardItem | null {
  const xpConfig = resolveSkillXpConfig(
    'artisan',
    recipe.artisanLevel,
    recipe.skillXp,
  )
  return mapArtisanRewardToDisplayItem({
    type: 'xp',
    skill: xpConfig.skill,
    quantity: calculateContentSkillXp(xpConfig.skill, xpConfig.level),
    dropChance: 100,
  })
}

function formatOutputRange(recipe: ArtisanRecipe) {
  if (getPrimaryOutputRewardIndex(recipe) === null) return 'Rewards'
  return recipe.outputQuantity.min === recipe.outputQuantity.max
    ? `x${recipe.outputQuantity.min}`
    : `x${recipe.outputQuantity.min}-${recipe.outputQuantity.max}`
}

function hasPrimaryOutput(recipe: ArtisanRecipe) {
  return getPrimaryOutputRewardIndex(recipe) !== null
}

function getCraftTypeLabel(recipe: ArtisanRecipe) {
  if (recipe.craftType === 'crush') return 'Crush'
  if (recipe.craftType === 'balance') return 'Balance'
  if (recipe.craftType === 'mix') return 'Mix'
  if (recipe.craftType === 'scatter') return 'Scatter'
  return 'Precise'
}

type CraftQualityLabel = 'Bad' | 'Good' | 'Perfect'

function getCraftTimer(session: ArtisanCraftSession, now: number) {
  return {
    timeLeft: Math.ceil(
      Math.max(0, session.endAt - Math.max(now, session.startAt)) / 1000,
    ),
    totalTime: Math.max(1, Math.ceil((session.endAt - session.startAt) / 1000)),
  }
}

function CraftDialogShell({
  recipe,
  timeLeft,
  totalTime,
  quality,
  open,
  onClose,
  completing,
  footer,
  children,
}: {
  recipe: ArtisanRecipe
  timeLeft: number
  totalTime: number
  quality: CraftQualityLabel
  open: boolean
  onClose: () => void
  completing: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <ResponsivePanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={recipe.name}
      background="/backgrounds/artisan-workshop.avif"
      icon={
        <RecipeOutputIcon
          recipe={recipe}
          className="h-16 w-16 object-contain md:h-20 md:w-20"
        />
      }
      heroTopLeft={
        <GameTimer
          timeLeft={timeLeft}
          totalTime={totalTime}
          size="md"
          tone="scene"
        />
      }
      heroAction={<QualityCircle quality={quality} />}
      showCloseButton={!completing}
      dismissible={false}
      className="game-paper-first game-paper-background bg-game-canvas text-game-ink"
    >
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-8">
        <div className="flex min-h-0 flex-1 flex-col gap-5">{children}</div>
        {footer ? (
          <div className="sticky bottom-0 z-10 mt-5 border-t border-game-border/75 bg-game-canvas/95 pt-4 backdrop-blur-sm">
            {footer}
          </div>
        ) : null}
      </div>
    </ResponsivePanel>
  )
}

function QualityCircle({ quality }: { quality: CraftQualityLabel }) {
  return (
    <div
      role="status"
      className={cn(
        'flex size-16 items-center justify-center rounded-full border-2 bg-game-night-canvas/70 px-2 text-center text-[10px] font-black uppercase tracking-[0.12em] text-white shadow-lg backdrop-blur-md',
        quality === 'Perfect'
          ? 'border-game-moss bg-game-moss/35'
          : quality === 'Good'
            ? 'border-game-ochre bg-game-ochre/35'
            : 'border-game-danger bg-game-danger/35',
      )}
      aria-label={`Craft quality: ${quality}`}
    >
      {quality}
    </div>
  )
}

function getRecipeState(
  recipe: ArtisanRecipe,
  artisanLevel: number,
  inventory: Record<string, number>,
  currency: Record<string, number>,
  gameData: any,
  craftMultiplier = 1,
) {
  const requiredArtisanLevel = getArtisanCraftRequiredLevel(
    recipe,
    craftMultiplier,
  )
  const levelLocked = artisanLevel < requiredArtisanLevel
  const requirementsHidden =
    !!recipe.requirements?.length &&
    (!gameData ||
      recipe.requirements.some(
        (requirement) => !checkRequirement(gameData, requirement),
      ))
  const criteriaLocked =
    !!recipe.criteria?.length &&
    (!gameData ||
      recipe.criteria.some(
        (criterion) => !checkRequirement(gameData, criterion),
      ))
  const costs = scaleArtisanCosts(recipe.costs, craftMultiplier)
  const missingCosts = costs.filter(
    (cost) => getCostOwned(cost, inventory, currency) < cost.amount,
  )
  const locked = levelLocked || criteriaLocked
  const canCraft = !locked && missingCosts.length === 0
  const lockReason = levelLocked
    ? `Artisan Level ${requiredArtisanLevel} required`
    : criteriaLocked
      ? 'Craft criteria not met'
      : missingCosts.length > 0
        ? 'Missing materials'
        : 'Ready'

  return {
    levelLocked,
    requirementsHidden,
    criteriaLocked,
    missingCosts,
    locked,
    canCraft,
    lockReason,
  }
}

function RecipeOutputIcon({
  recipe,
  className,
}: {
  recipe: ArtisanRecipe
  className?: string
}) {
  const itemId = getOutputItemId(recipe)
  return (
    <ItemSprite
      itemId={itemId}
      alt={getItemName(itemId)}
      width={48}
      height={48}
      className={className}
      normalizeVisibleBounds
    />
  )
}

function RecipeCostChip({
  cost,
  owned,
}: {
  cost: ArtisanRecipe['costs'][number]
  owned: number
}) {
  const hasEnough = owned >= cost.amount
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest',
        hasEnough
          ? 'border-game-border bg-game-surface-raised text-game-muted'
          : 'border-game-danger/30 bg-game-danger/10 text-game-danger',
      )}
    >
      {cost.type === 'currency' ? (
        <CurrencySprite
          currencyId={cost.id}
          alt={getCurrencyName(cost.id)}
          width={20}
          height={20}
          className="h-5 w-5 object-contain"
        />
      ) : (
        <ItemSprite
          itemId={cost.id}
          alt={getItemName(cost.id)}
          width={20}
          height={20}
          className="h-5 w-5 object-contain"
        />
      )}
      <span className={hasEnough ? 'text-game-ink' : 'text-game-danger'}>
        {owned}
      </span>
      <span className="text-game-muted">/</span>
      <span>{cost.amount}</span>
    </div>
  )
}

interface HoldReleaseDialogProps {
  recipe: ArtisanRecipe | null
  session: ArtisanCraftSession | null
  open: boolean
  completing: boolean
  onRelease: (heldDurationMs: number[]) => void
  onClose: () => void
}

function HoldReleaseDialog({
  recipe,
  session,
  open,
  completing,
  onRelease,
  onClose,
}: HoldReleaseDialogProps) {
  const [holding, setHolding] = useState(false)
  const [progress, setProgress] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [attempts, setAttempts] = useState<number[]>([])
  const holdStartedAtRef = useRef<number | null>(null)

  const release = useCallback(() => {
    if (!holding || completing) return
    const heldDurationMs = holdStartedAtRef.current
      ? Date.now() - holdStartedAtRef.current
      : 0
    const nextAttempts = [...attempts, heldDurationMs].slice(0, 3)
    setHolding(false)
    setAttempts(nextAttempts)
    holdStartedAtRef.current = null
    setProgress(0)
    if (nextAttempts.length >= 3) {
      onRelease(nextAttempts)
    }
  }, [attempts, completing, holding, onRelease])

  useEffect(() => {
    if (!open || !session) {
      setHolding(false)
      setProgress(0)
      setAttempts((current) => (current.length > 0 ? [] : current))
      holdStartedAtRef.current = null
      return
    }

    if (!holding) {
      setProgress(0)
      return
    }

    let frame = 0
    const tick = () => {
      const duration = session.endAt - session.startAt
      const holdStartedAt = holdStartedAtRef.current || Date.now()
      const current = getCraftBarPosition(
        (Date.now() - holdStartedAt) / duration,
      )
      setProgress(current)
      if (current >= 1) {
        release()
        return
      }
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [holding, open, release, session])

  useEffect(() => {
    if (!open || !session) {
      setNow(Date.now())
      return
    }

    setNow(Date.now())
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [open, session])

  useEffect(() => {
    if (!holding) return
    window.addEventListener('pointerup', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('blur', release)
    }
  }, [holding, release])

  const startHold = useCallback(() => {
    if (holding || completing || attempts.length >= 3) return
    holdStartedAtRef.current = Date.now()
    setProgress(0)
    setHolding(true)
  }, [attempts.length, completing, holding])

  if (!recipe || !session) return null

  const duration = session.endAt - session.startAt
  const fallbackTargetElapsed = session.targetAt - session.startAt
  const holdTargetOffsets =
    session.holdTargetOffsetsMs && session.holdTargetOffsetsMs.length > 0
      ? session.holdTargetOffsetsMs
      : [fallbackTargetElapsed]
  const activeAttemptIndex = Math.min(
    attempts.length,
    holdTargetOffsets.length - 1,
  )
  const targetElapsed =
    holdTargetOffsets[activeAttemptIndex] ?? fallbackTargetElapsed
  const targetWindow = getArtisanHoldBarWindow(
    targetElapsed,
    session.perfectWindowMs,
    duration,
  )
  const hitCount = attempts.filter((heldDuration, index) => {
    const attemptTarget = holdTargetOffsets[index] ?? fallbackTargetElapsed
    return Math.abs(heldDuration - attemptTarget) <= session.perfectWindowMs
  }).length
  const { timeLeft, totalTime } = getCraftTimer(session, now)
  const quality: CraftQualityLabel =
    hitCount >= 3 ? 'Perfect' : hitCount >= 2 ? 'Good' : 'Bad'

  return (
    <CraftDialogShell
      recipe={recipe}
      timeLeft={timeLeft}
      totalTime={totalTime}
      quality={quality}
      open={open}
      onClose={onClose}
      completing={completing}
      footer={
        <button
          type="button"
          disabled={completing}
          onPointerDown={startHold}
          onPointerCancel={() => {
            holdStartedAtRef.current = null
            setHolding(false)
            setProgress(0)
          }}
          onKeyDown={(event) => {
            if ((event.key === ' ' || event.key === 'Enter') && !holding) {
              startHold()
            }
          }}
          onKeyUp={(event) => {
            if (event.key === ' ' || event.key === 'Enter') release()
          }}
          className={cn(
            'game-focus-ring flex h-16 w-full items-center justify-center rounded-xl border text-sm font-black uppercase tracking-[0.2em] transition-colors disabled:opacity-70',
            holding
              ? 'border-game-ochre bg-game-ochre/20 text-game-ink shadow-inner'
              : 'border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong',
          )}
        >
          {completing ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <span className="flex items-center gap-2">
              <MousePointer2 className="h-4 w-4" />
              {holding ? 'Release' : 'Hold'}
            </span>
          )}
        </button>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-5">
            <div className="relative h-10 overflow-hidden rounded-full border border-game-border bg-game-canvas shadow-inner">
              <div
                className="absolute top-0 h-full border-x border-game-moss bg-game-moss/25"
                style={{
                  left: `${targetWindow.left}%`,
                  width: `${targetWindow.width}%`,
                }}
              />
              <div
                className="absolute left-0 top-0 h-full bg-game-ochre transition-[width]"
                style={{ width: `${progress * 100}%` }}
              />
              <div
                className="absolute top-1/2 h-12 w-1.5 -translate-y-1/2 rounded-full bg-game-ink"
                style={{ left: `calc(${progress * 100}% - 2px)` }}
              />
            </div>

            <div className="flex justify-center gap-2">
              {[0, 1, 2].map((index) => {
                const attempt = attempts[index]
                const attemptTarget =
                  holdTargetOffsets[index] ?? fallbackTargetElapsed
                const hit =
                  typeof attempt === 'number' &&
                  Math.abs(attempt - attemptTarget) <= session.perfectWindowMs
                return (
                  <span
                    key={index}
                    className={cn(
                      'h-2.5 w-8 rounded-full border',
                      typeof attempt !== 'number'
                        ? 'border-game-border bg-game-canvas'
                        : hit
                          ? 'border-game-moss bg-game-moss'
                          : 'border-game-clay/50 bg-game-clay/25',
                    )}
                  />
                )
              })}
            </div>
      </div>
    </CraftDialogShell>
  )
}

interface CrushDialogProps {
  recipe: ArtisanRecipe | null
  session: ArtisanCraftSession | null
  open: boolean
  completing: boolean
  onComplete: (tapCount: number) => void
  onClose: () => void
}

function CrushDialog({
  recipe,
  session,
  open,
  completing,
  onComplete,
  onClose,
}: CrushDialogProps) {
  const [tapCount, setTapCount] = useState(0)
  const [now, setNow] = useState(Date.now())
  const completedRef = useRef(false)
  const tapCountRef = useRef(0)

  useEffect(() => {
    if (!open || !session) {
      setTapCount(0)
      tapCountRef.current = 0
      completedRef.current = false
      return
    }

    setNow(Date.now())
    const interval = window.setInterval(() => {
      const nextNow = Date.now()
      setNow(nextNow)
      if (nextNow >= session.endAt && !completedRef.current) {
        completedRef.current = true
        window.clearInterval(interval)
        onComplete(tapCountRef.current)
      }
    }, 50)

    return () => window.clearInterval(interval)
  }, [onComplete, open, session])

  if (!recipe || !session) return null

  const started = now >= session.startAt
  const finished = now >= session.endAt
  const goodTapCount = session.goodTapCount || 13
  const perfectTapCount = session.perfectTapCount || 16
  const quality: CraftQualityLabel =
    tapCount >= perfectTapCount
      ? 'Perfect'
      : tapCount >= goodTapCount
        ? 'Good'
        : 'Bad'
  const { timeLeft, totalTime } = getCraftTimer(session, now)

  const tap = () => {
    if (!started || finished || completing || completedRef.current) return
    setTapCount((current) => {
      const next = current + 1
      tapCountRef.current = next
      return next
    })
  }

  return (
    <CraftDialogShell
      recipe={recipe}
      timeLeft={timeLeft}
      totalTime={totalTime}
      quality={quality}
      open={open}
      onClose={onClose}
      completing={completing}
      footer={
        <Button
          type="button"
          disabled={!started || finished || completing}
          onPointerDown={tap}
          className={cn(
            'game-focus-ring h-16 w-full rounded-xl border text-sm font-black uppercase tracking-[0.2em] transition-colors',
            started
              ? 'border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong'
              : 'border-game-border bg-game-canvas text-game-muted',
          )}
        >
          {completing || completedRef.current ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <span className="flex items-center gap-2">
              <MousePointer2 className="h-4 w-4" />
              Tap
            </span>
          )}
        </Button>
      }
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="font-display text-7xl font-bold tracking-tight text-game-ink">
          {tapCount}
        </div>
      </div>
    </CraftDialogShell>
  )
}

interface ScatterTarget {
  id: string
  itemId: string
  x: number
  y: number
  size: number
}

interface ScatterDialogProps {
  recipe: ArtisanRecipe | null
  session: ArtisanCraftSession | null
  open: boolean
  completing: boolean
  onComplete: (tapCount: number) => void
  onClose: () => void
}

function createScatterTarget(
  recipe: ArtisanRecipe,
  index: number,
): ScatterTarget {
  const cost = recipe.costs[index % Math.max(1, recipe.costs.length)]

  return {
    id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
    itemId: cost?.id || getOutputItemId(recipe),
    x: 10 + Math.random() * 70,
    y: 10 + Math.random() * 58,
    size: 48 + Math.floor(Math.random() * 14),
  }
}

function ScatterDialog({
  recipe,
  session,
  open,
  completing,
  onComplete,
  onClose,
}: ScatterDialogProps) {
  const [tapCount, setTapCount] = useState(0)
  const [targets, setTargets] = useState<ScatterTarget[]>([])
  const [now, setNow] = useState(Date.now())
  const completedRef = useRef(false)
  const tapCountRef = useRef(0)
  const spawnIndexRef = useRef(0)

  useEffect(() => {
    if (!open || !session || !recipe) {
      setTapCount(0)
      setTargets([])
      tapCountRef.current = 0
      spawnIndexRef.current = 0
      completedRef.current = false
      return
    }

    setNow(Date.now())
    setTargets(
      Array.from({ length: 5 }, (_, index) =>
        createScatterTarget(recipe, index),
      ),
    )
    spawnIndexRef.current = 5

    const interval = window.setInterval(() => {
      const nextNow = Date.now()
      setNow(nextNow)

      if (nextNow >= session.endAt && !completedRef.current) {
        completedRef.current = true
        window.clearInterval(interval)
        onComplete(tapCountRef.current)
        return
      }

      if (nextNow < session.startAt) return

      setTargets((current) => {
        if (current.length >= 8) return current
        const nextIndex = spawnIndexRef.current
        spawnIndexRef.current += 1
        return [...current, createScatterTarget(recipe, nextIndex)]
      })
    }, 360)

    return () => window.clearInterval(interval)
  }, [onComplete, open, recipe, session])

  if (!recipe || !session) return null

  const started = now >= session.startAt
  const finished = now >= session.endAt
  const quality: CraftQualityLabel =
    tapCount >= (session.perfectTapCount || 20)
      ? 'Perfect'
      : tapCount >= (session.goodTapCount || 12)
        ? 'Good'
        : 'Bad'
  const { timeLeft, totalTime } = getCraftTimer(session, now)

  const tapTarget = (targetId: string) => {
    if (!started || finished || completing || completedRef.current) return
    setTargets((current) => current.filter((target) => target.id !== targetId))
    setTapCount((current) => {
      const next = current + 1
      tapCountRef.current = next
      return next
    })
  }

  return (
    <CraftDialogShell
      recipe={recipe}
      timeLeft={timeLeft}
      totalTime={totalTime}
      quality={quality}
      open={open}
      onClose={onClose}
      completing={completing}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-end text-sm font-black text-game-ink">
          {tapCount}
        </div>
        <div className="relative min-h-[16rem] flex-1 overflow-hidden rounded-xl border border-game-border bg-game-canvas">
              {targets.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  disabled={!started || finished || completing}
                  onPointerDown={() => tapTarget(target.id)}
                  className={cn(
                    'game-focus-ring absolute flex touch-none items-center justify-center rounded-full border border-game-ochre/45 bg-game-surface shadow-sm transition-colors active:bg-game-ochre/15 disabled:opacity-50',
                    started && !finished
                      ? 'hover:border-game-clay'
                      : 'grayscale',
                  )}
                  style={{
                    left: `${target.x}%`,
                    top: `${target.y}%`,
                    width: target.size,
                    height: target.size,
                  }}
                  aria-label={`Tap ${getItemName(target.itemId)}`}
                >
                  <ItemSprite
                    itemId={target.itemId}
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 object-contain"
                  />
                </button>
              ))}
              {!started ? (
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black uppercase tracking-[0.28em] text-game-muted">
                  Ready
                </div>
              ) : null}
            </div>

        {completing || completedRef.current ? (
          <div className="flex h-10 items-center justify-center text-game-moss-strong">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : null}
      </div>
    </CraftDialogShell>
  )
}

interface BalanceDialogProps {
  recipe: ArtisanRecipe | null
  session: ArtisanCraftSession | null
  open: boolean
  completing: boolean
  onComplete: (lockElapsedMs: number[]) => void
  onClose: () => void
}

const balanceStages = ['Lock in', 'Lock in', 'Lock in']

export function BalanceDialog({
  recipe,
  session,
  open,
  completing,
  onComplete,
  onClose,
}: BalanceDialogProps) {
  const [now, setNow] = useState(Date.now())
  const [locks, setLocks] = useState<number[]>([])
  const completedRef = useRef(false)
  const locksRef = useRef<number[]>([])

  useEffect(() => {
    if (!open || !session) {
      setNow(Date.now())
      setLocks([])
      locksRef.current = []
      completedRef.current = false
      return
    }

    setNow(Date.now())
    const frame = window.setInterval(() => {
      const nextNow = Date.now()
      setNow(nextNow)
      if (nextNow >= session.endAt && !completedRef.current) {
        completedRef.current = true
        window.clearInterval(frame)
        onComplete(locksRef.current)
      }
    }, 33)

    return () => window.clearInterval(frame)
  }, [onComplete, open, session])

  if (!recipe || !session) return null

  const started = now >= session.startAt
  const finished = now >= session.endAt
  const duration = session.endAt - session.startAt
  const elapsedMs = Math.min(duration, Math.max(0, now - session.startAt))
  const targets = session.balanceTargets || [0.45, 0.55, 0.5]
  const perfectWindow = session.balancePerfectWindow || 0.07
  const position = getArtisanBalancePosition(elapsedMs, session.balancePeriodMs)

  const lockCurrent = () => {
    const inputAt = Date.now()
    if (
      inputAt < session.startAt ||
      inputAt >= session.endAt ||
      completing ||
      completedRef.current ||
      locksRef.current.length >= 3
    )
      return
    const lockElapsedMs = Math.min(
      duration,
      Math.max(0, inputAt - session.startAt),
    )
    const nextLocks = [...locksRef.current, lockElapsedMs]
    locksRef.current = nextLocks
    setLocks(nextLocks)

    if (nextLocks.length >= 3) {
      completedRef.current = true
      onComplete(nextLocks)
    }
  }

  const getLockQuality = (index: number) => {
    const lockElapsed = locks[index]
    if (typeof lockElapsed !== 'number') return 'Waiting'
    const lockedPosition = getArtisanBalancePosition(
      lockElapsed,
      session.balancePeriodMs,
    )
    const delta = Math.abs(lockedPosition - targets[index])
    if (delta <= perfectWindow) return 'Good'
    return 'Bad'
  }
  const goodLocks = locks.filter((_, index) => getLockQuality(index) === 'Good').length
  const quality: CraftQualityLabel =
    goodLocks >= 3 ? 'Perfect' : goodLocks >= 2 ? 'Good' : 'Bad'
  const { timeLeft, totalTime } = getCraftTimer(session, now)

  return (
    <CraftDialogShell
      recipe={recipe}
      timeLeft={timeLeft}
      totalTime={totalTime}
      quality={quality}
      open={open}
      onClose={onClose}
      completing={completing}
      footer={
        <Button
          type="button"
          disabled={!started || finished || completing || completedRef.current}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return
            lockCurrent()
          }}
          onClick={(event) => {
            // Pointer input is scored above at press time. Detail 0 keeps
            // keyboard and assistive-technology activation available
            // without counting the synthetic post-touch click twice.
            if (event.detail === 0 && event.nativeEvent.isTrusted) {
              lockCurrent()
            }
          }}
          className={cn(
            'game-focus-ring h-16 w-full touch-manipulation select-none rounded-xl border text-sm font-black uppercase tracking-[0.2em] transition-colors',
            started
              ? 'border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong'
              : 'border-game-border bg-game-canvas text-game-muted',
          )}
        >
          {completing || completedRef.current ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <span className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Lock in
            </span>
          )}
        </Button>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4">
        <div className="grid grid-cols-3 gap-3">
              {balanceStages.map((stage, index) => {
                const target = targets[index] || 0.5
                const isActive = started && locks.length === index && !finished
                const lockedElapsed = locks[index]
                const markerPosition =
                  typeof lockedElapsed === 'number'
                    ? getArtisanBalancePosition(
                        lockedElapsed,
                        session.balancePeriodMs,
                      )
                    : isActive
                      ? position
                      : 0

                return (
                  <div
                    key={`${stage}-${index}`}
                    className={cn(
                      'rounded-xl p-2',
                      isActive
                        ? 'bg-game-ochre/10 ring-1 ring-game-ochre'
                        : 'ring-1 ring-transparent',
                    )}
                  >
                    <div className="relative h-36 overflow-hidden rounded-full border border-game-border bg-game-canvas">
                      <div
                        className="absolute left-0 right-0 border-y border-game-moss bg-game-moss/25"
                        style={{
                          bottom: `${Math.max(0, (target - perfectWindow) * 100)}%`,
                          height: `${Math.min(1, perfectWindow * 2) * 100}%`,
                        }}
                      />
                      {(isActive || typeof lockedElapsed === 'number') && (
                        <div
                          className={cn(
                            'absolute left-1/2 h-3 w-8 -translate-x-1/2 translate-y-1/2 rounded-full',
                            typeof lockedElapsed === 'number'
                              ? 'bg-game-ink'
                              : 'bg-game-ochre',
                          )}
                          style={{ bottom: `${markerPosition * 100}%` }}
                        />
                      )}
                    </div>
                    <div className="mt-2 text-center text-[10px] font-black uppercase tracking-widest text-game-muted">
                      {getLockQuality(index)}
                    </div>
                  </div>
                )
              })}
            </div>

      </div>
    </CraftDialogShell>
  )
}

interface MixDialogProps {
  recipe: ArtisanRecipe | null
  session: ArtisanCraftSession | null
  open: boolean
  completing: boolean
  onComplete: (rotations: number) => void
  onClose: () => void
}

function getPointerAngle(
  event: PointerEvent | ReactPointerEvent<HTMLElement>,
  element: HTMLElement,
) {
  const rect = element.getBoundingClientRect()
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2
  return Math.atan2(event.clientY - centerY, event.clientX - centerX)
}

function MixDialog({
  recipe,
  session,
  open,
  completing,
  onComplete,
  onClose,
}: MixDialogProps) {
  const [now, setNow] = useState(Date.now())
  const [rotations, setRotations] = useState(0)
  const [angle, setAngle] = useState(0)
  const dialRef = useRef<HTMLDivElement | null>(null)
  const completedRef = useRef(false)
  const draggingRef = useRef(false)
  const lastAngleRef = useRef<number | null>(null)
  const rotationRef = useRef(0)

  useEffect(() => {
    if (!open || !session) {
      setNow(Date.now())
      setRotations(0)
      setAngle(0)
      completedRef.current = false
      draggingRef.current = false
      lastAngleRef.current = null
      rotationRef.current = 0
      return
    }

    setNow(Date.now())
    const interval = window.setInterval(() => {
      const nextNow = Date.now()
      setNow(nextNow)
      if (nextNow >= session.endAt && !completedRef.current) {
        completedRef.current = true
        window.clearInterval(interval)
        onComplete(rotationRef.current)
      }
    }, 33)

    return () => window.clearInterval(interval)
  }, [onComplete, open, session])

  useEffect(() => {
    if (!open) return

    const move = (event: PointerEvent) => {
      if (
        !draggingRef.current ||
        !dialRef.current ||
        completedRef.current ||
        completing
      )
        return
      const nextAngle = getPointerAngle(event, dialRef.current)
      const previousAngle = lastAngleRef.current
      lastAngleRef.current = nextAngle
      setAngle(nextAngle)

      if (previousAngle === null) return
      let delta = nextAngle - previousAngle
      if (delta > Math.PI) delta -= Math.PI * 2
      if (delta < -Math.PI) delta += Math.PI * 2
      rotationRef.current += Math.abs(delta) / (Math.PI * 2)
      setRotations(rotationRef.current)
    }

    const stop = () => {
      draggingRef.current = false
      lastAngleRef.current = null
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
    }
  }, [completing, open])

  if (!recipe || !session) return null

  const started = now >= session.startAt
  const finished = now >= session.endAt
  const goodRotations = session.mixGoodRotations || 2.25
  const perfectRotations = session.mixPerfectRotations || 3.5
  const quality: CraftQualityLabel =
    rotations >= perfectRotations
      ? 'Perfect'
      : rotations >= goodRotations
        ? 'Good'
        : 'Bad'
  const { timeLeft, totalTime } = getCraftTimer(session, now)

  const startMix = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      !started ||
      finished ||
      completing ||
      completedRef.current ||
      !dialRef.current
    )
      return
    draggingRef.current = true
    lastAngleRef.current = getPointerAngle(event, dialRef.current)
    setAngle(lastAngleRef.current)
  }

  return (
    <CraftDialogShell
      recipe={recipe}
      timeLeft={timeLeft}
      totalTime={totalTime}
      quality={quality}
      open={open}
      onClose={onClose}
      completing={completing}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div
          ref={dialRef}
          onPointerDown={startMix}
          className={cn(
            'mx-auto flex aspect-square w-full max-w-64 touch-none items-center justify-center rounded-full border bg-game-canvas shadow-inner',
            started && !finished
              ? 'cursor-grab border-game-ochre active:cursor-grabbing'
              : 'border-game-border opacity-70',
          )}
        >
          <div
            className="relative flex h-32 w-32 items-center justify-center rounded-full border border-game-border bg-game-surface shadow-sm"
            style={{ transform: `rotate(${angle}rad)` }}
          >
            <div className="absolute left-1/2 top-3 h-10 w-2 -translate-x-1/2 rounded-full bg-game-ochre" />
            <RotateCw className="h-10 w-10 text-game-clay" />
            <span className="absolute bottom-3 font-mono text-xs font-black text-game-muted">
              {rotations.toFixed(1)}×
            </span>
          </div>
        </div>
      </div>
      {completing || completedRef.current ? (
        <div className="flex h-10 items-center justify-center text-game-moss-strong">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : null}
    </CraftDialogShell>
  )
}

export function ArtisanPanel({
  initialIngredientId,
}: {
  initialIngredientId?: string | null
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { trigger: triggerHaptic } = useHaptics()
  const scrollClickGuard = useScrollClickGuard()
  const { user, gameData, refreshUser } = useUser()
  const ingredientId =
    initialIngredientId !== undefined
      ? initialIngredientId
      : searchParams.get('ingredient')
  const [loadingRecipe, setLoadingRecipe] = useState<string | null>(null)
  const [selectedRecipe, setSelectedRecipe] = useState<ArtisanRecipe | null>(
    null,
  )
  const [activeCategory, setActiveCategoryState] = useState<
    ArtisanRecipeCategory | 'all'
  >(() =>
    ingredientId
      ? 'all'
      : useGameAccountStore.getState().tabUi.artisan.activeCategory,
  )
  const [activeSubcategory, setActiveSubcategoryState] = useState<
    RecipeSubcategoryId | 'all'
  >(() =>
    ingredientId
      ? 'all'
      : (useGameAccountStore.getState().tabUi.artisan
          .activeSubcategory as RecipeSubcategoryId | 'all'),
  )
  const setActiveCategory = useCallback(
    (next: ArtisanRecipeCategory | 'all') => {
      setActiveCategoryState(next)
      useGameAccountStore.getState().setArtisanUi({ activeCategory: next })
    },
    [],
  )
  const setActiveSubcategory = useCallback(
    (next: RecipeSubcategoryId | 'all') => {
      setActiveSubcategoryState(next)
      useGameAccountStore.getState().setArtisanUi({ activeSubcategory: next })
    },
    [],
  )
  const listRef = useMenuScroll('artisan', activeCategory, activeSubcategory, ingredientId)
  const [qteRecipe, setQteRecipe] = useState<ArtisanRecipe | null>(null)
  const [craftSession, setCraftSession] = useState<ArtisanCraftSession | null>(
    null,
  )
  const [craftDialogOpen, setCraftDialogOpen] = useState(false)
  const [completingCraft, setCompletingCraft] = useState(false)
  const [craftResult, setCraftResult] = useState<{
    success: boolean
    failed?: boolean
    materialsLost?: boolean
    quality?: string
    recipeId?: string
    recipeName?: string
    rewards?: any
    icon?: { type: 'item'; id: string }
    craftMultiplier?: number
    canReplay?: boolean
  } | null>(null)

  const inventory = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ),
    [gameData?.inventory],
  )
  const currency = useMemo(
    () => (user?.currency || {}) as Record<string, number>,
    [user?.currency],
  )
  const artisanLevel = getSkillLevel(user?.skills as any, 'artisan')
  const ingredientItem = ingredientId ? getItemById(ingredientId) : undefined

  const recipeStates = useMemo(
    () =>
      new Map(
        artisanRecipes.map((recipe) => [
          recipe.id,
          getRecipeState(recipe, artisanLevel, inventory, currency, gameData),
        ]),
      ),
    [artisanLevel, currency, gameData, inventory],
  )

  const visibleRecipePool = useMemo(() => {
    return artisanRecipes.filter((recipe) => {
      if (recipeStates.get(recipe.id)?.requirementsHidden) return false
      if (
        ingredientId &&
        !recipe.costs.some(
          (cost) => cost.type !== 'currency' && cost.id === ingredientId,
        )
      ) {
        return false
      }
      return true
    })
  }, [ingredientId, recipeStates])

  const counts = useMemo(() => {
    const next: Record<ArtisanRecipeCategory | 'all', number> = {
      all: visibleRecipePool.length,
      materials: 0,
      balls: 0,
      lures: 0,
      held: 0,
      items: 0,
      quests: 0,
      tcg: 0,
    }

    for (const recipe of visibleRecipePool) {
      next[recipe.category] += 1
    }
    return next
  }, [visibleRecipePool])

  const categoryOptions = useMemo<RecipeCategoryOption[]>(() => {
    const categories = [
      'all',
      'materials',
      'balls',
      'lures',
      'held',
      'items',
      'quests',
      'tcg',
    ] as const

    return categories
      .filter((category) => category === 'all' || counts[category] > 0)
      .map((category) => ({
        id: category,
        label: categoryLabels[category],
        count: counts[category],
        iconItemId:
          category === 'all'
            ? undefined
            : getOutputItemId(
                visibleRecipePool.find((recipe) => recipe.category === category)!,
              ),
      }))
  }, [counts, visibleRecipePool])

  const subcategoryCounts = useMemo(() => {
    const next = Object.fromEntries(
      RECIPE_SUBCATEGORIES.map(({ id }) => [id, 0]),
    ) as Record<RecipeSubcategoryId, number>

    for (const recipe of visibleRecipePool) {
      next[getRecipeSubcategoryId(recipe)] += 1
    }
    return next
  }, [visibleRecipePool])

  const subcategoryOptions = useMemo<RecipeSubcategoryOption[]>(() => {
    const definitions = RECIPE_SUBCATEGORIES.filter(
      (subcategory) =>
        activeCategory === 'all' || subcategory.category === activeCategory,
    )
    const total =
      activeCategory === 'all' ? counts.all : counts[activeCategory]

    return [
      {
        id: 'all',
        label:
          activeCategory === 'all'
            ? 'All Recipes'
            : `All ${categoryLabels[activeCategory]}`,
        count: total,
      },
      ...definitions
        .filter((subcategory) => subcategoryCounts[subcategory.id] > 0)
        .map((subcategory) => ({
          id: subcategory.id,
          label: subcategory.label,
          iconItemId: subcategory.iconItemId,
          count: subcategoryCounts[subcategory.id],
        })),
    ]
  }, [activeCategory, counts, subcategoryCounts])

  useEffect(() => {
    if (activeCategory !== 'all' && counts[activeCategory] === 0) {
      setActiveCategory('all')
    }
  }, [activeCategory, counts])

  useEffect(() => {
    if (
      activeSubcategory !== 'all' &&
      !subcategoryOptions.some((subcategory) => subcategory.id === activeSubcategory)
    ) {
      setActiveSubcategory('all')
    }
  }, [activeSubcategory, subcategoryOptions])

  useEffect(() => {
    if (craftDialogOpen || (!qteRecipe && !craftSession)) return

    const timeout = window.setTimeout(() => {
      setQteRecipe(null)
      setCraftSession(null)
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [craftDialogOpen, craftSession, qteRecipe])

  const visibleRecipes = useMemo(() => {
    return [...visibleRecipePool]
      .filter((recipe: ArtisanRecipe) => {
        if (activeCategory !== 'all' && recipe.category !== activeCategory)
          return false
        if (
          activeSubcategory !== 'all' &&
          getRecipeSubcategoryId(recipe) !== activeSubcategory
        ) {
          return false
        }
        return true
      })
      .sort(
        (a: ArtisanRecipe, b: ArtisanRecipe) =>
          a.artisanLevel - b.artisanLevel ||
          a.name.localeCompare(b.name) ||
          a.id.localeCompare(b.id),
      )
  }, [activeCategory, activeSubcategory, visibleRecipePool])

  const clearIngredientFilter = useCallback(() => {
    router.replace('/game/artisan', { scroll: false })
  }, [router])

  const startCraft = useCallback(
    async (recipe: ArtisanRecipe, craftMultiplier = 1) => {
      if (loadingRecipe || completingCraft) return false
      setLoadingRecipe(recipe.id)
      const response = await beginArtisanCraft(recipe.id, craftMultiplier)
      setLoadingRecipe(null)

      if (!response.success) {
        toast.error(response.error || 'Craft failed')
        return false
      }

      setSelectedRecipe(null)
      setQteRecipe(recipe)
      setCraftSession(response.session as ArtisanCraftSession)
      setCraftDialogOpen(true)
      return true
    },
    [completingCraft, loadingRecipe],
  )

  const closeCraftDialog = useCallback(() => {
    if (completingCraft) return
    setCraftDialogOpen(false)
  }, [completingCraft])

  const finishCraft = useCallback(
    async (craftInput: number | number[]) => {
      if (!craftSession || completingCraft) return
      setCompletingCraft(true)
      const response = await completeArtisanCraft(craftSession.id, craftInput)
      setCompletingCraft(false)
      setCraftDialogOpen(false)

      if (!response.success) {
        toast.error(response.error || 'Craft failed')
        return
      }

      const completedRecipe = artisanRecipes.find(
        (recipe) => recipe.id === response.recipeId,
      )
      const outputItemId = completedRecipe
        ? getOutputItemId(completedRecipe)
        : undefined

      setCraftResult({
        success: !response.failed,
        failed: response.failed,
        materialsLost: response.materialsLost,
        quality: response.quality,
        recipeId: response.recipeId,
        recipeName: response.recipeName,
        rewards: response.summary,
        icon: outputItemId ? { type: 'item', id: outputItemId } : undefined,
        craftMultiplier: response.craftMultiplier,
        canReplay: response.canReplay,
      })
      refreshUser(true, ['inventory', 'tcg', 'completedTasks'])
    },
    [completingCraft, craftSession, refreshUser],
  )

  const replayRecipe = craftResult
    ? artisanRecipes.find((recipe) => recipe.id === craftResult.recipeId)
    : undefined
  const replayMultiplier = craftResult?.craftMultiplier || 1

  const handleReplayCraft = useCallback(async () => {
    if (!replayRecipe || !craftResult?.canReplay) return
    const started = await startCraft(replayRecipe, replayMultiplier)
    if (started) setCraftResult(null)
  }, [craftResult?.canReplay, replayMultiplier, replayRecipe, startCraft])

  const selectedState = selectedRecipe
    ? recipeStates.get(selectedRecipe.id)
    : undefined
  const selectedBulkVisible =
    !!selectedRecipe?.bulk &&
    selectedRecipe.bulk > 1 &&
    artisanLevel >=
      getArtisanCraftRequiredLevel(selectedRecipe, selectedRecipe.bulk)
  const selectedBulkState =
    selectedBulkVisible && selectedRecipe?.bulk
      ? getRecipeState(
          selectedRecipe,
          artisanLevel,
          inventory,
          currency,
          gameData,
          selectedRecipe.bulk,
        )
      : undefined
  const [criteriaMapper, setCriteriaMapper] = useState<
    | typeof import('@/components/game/shared/criteria-mapping').mapCriteriaToDisplayItem
    | null
  >(null)
  const selectedRecipeHasCriteria = Boolean(selectedRecipe?.criteria?.length)
  useEffect(() => {
    if (!selectedRecipeHasCriteria || criteriaMapper) return
    let active = true
    void import('@/components/game/shared/criteria-mapping').then((mod) => {
      if (active) setCriteriaMapper(() => mod.mapCriteriaToDisplayItem)
    })
    return () => {
      active = false
    }
  }, [criteriaMapper, selectedRecipeHasCriteria])

  const selectedRequirements =
    selectedRecipe && gameData && selectedRecipeHasCriteria && criteriaMapper
      ? [...(selectedRecipe.criteria || [])].map((condition) => {
          const progress = getRequirementProgress(gameData, condition)

          return {
            ...criteriaMapper(condition, {
              activeCompanion: gameData.pokemon.find(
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
        })
      : []
  const selectedRewards = selectedRecipe
    ? [
        ...getRecipeRewardItems(selectedRecipe),
        ...(getSkillXpReward(selectedRecipe)
          ? [getSkillXpReward(selectedRecipe)!]
          : []),
      ]
    : []

  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      {qteRecipe?.craftType === 'crush' ? (
        <CrushDialog
          recipe={qteRecipe}
          session={craftSession}
          open={craftDialogOpen && !!qteRecipe && !!craftSession}
          completing={completingCraft}
          onComplete={finishCraft}
          onClose={closeCraftDialog}
        />
      ) : qteRecipe?.craftType === 'balance' ? (
        <BalanceDialog
          recipe={qteRecipe}
          session={craftSession}
          open={craftDialogOpen && !!qteRecipe && !!craftSession}
          completing={completingCraft}
          onComplete={finishCraft}
          onClose={closeCraftDialog}
        />
      ) : qteRecipe?.craftType === 'mix' ? (
        <MixDialog
          recipe={qteRecipe}
          session={craftSession}
          open={craftDialogOpen && !!qteRecipe && !!craftSession}
          completing={completingCraft}
          onComplete={finishCraft}
          onClose={closeCraftDialog}
        />
      ) : qteRecipe?.craftType === 'scatter' ? (
        <ScatterDialog
          recipe={qteRecipe}
          session={craftSession}
          open={craftDialogOpen && !!qteRecipe && !!craftSession}
          completing={completingCraft}
          onComplete={finishCraft}
          onClose={closeCraftDialog}
        />
      ) : qteRecipe?.craftType === 'precise' ? (
        <HoldReleaseDialog
          recipe={qteRecipe}
          session={craftSession}
          open={craftDialogOpen && !!qteRecipe && !!craftSession}
          completing={completingCraft}
          onRelease={finishCraft}
          onClose={closeCraftDialog}
        />
      ) : null}

      <PremiumHeader
        title="Artisan"
        subtitle="Craft Items"
        icon={
          <TaskIconDisplay
            icon={{ type: 'local', id: '/fallback/skills/artisan-v2.png' }}
            className="h-10 w-10"
            normalizeVisibleBounds
            outlineVisiblePixels
          />
        }
        showEffects
      />

      <SecondaryControlBar className="order-last py-2 lg:order-none lg:border-b lg:border-t-0 lg:bg-game-surface/60 lg:shadow-none lg:backdrop-blur-none">
        <RecipeNavigation
          categoryOptions={categoryOptions}
          subcategoryOptions={subcategoryOptions}
          activeCategory={activeCategory}
          activeSubcategory={activeSubcategory}
          onCategorySelect={(category) => {
            triggerHaptic('selection')
            setActiveCategory(category)
            setActiveSubcategory('all')
          }}
          onSubcategorySelect={(subcategory) => {
            triggerHaptic('selection')
            setActiveSubcategory(subcategory)
          }}
        />
      </SecondaryControlBar>

      {craftResult && (
        <RewardResultOverlay
          result={craftResult}
          onClose={() => setCraftResult(null)}
          icon={craftResult.icon}
          title={craftResult.failed ? 'CRAFT FAILED' : 'CRAFT COMPLETE'}
          message={
            craftResult.failed
              ? craftResult.materialsLost
                ? `${craftResult.recipeName || 'Craft'} failed. Materials were consumed.`
                : `${craftResult.recipeName || 'Craft'} failed. Materials were preserved.`
              : `${craftResult.recipeName || 'Craft'} finished with ${craftResult.quality || 'completed'} quality.`
          }
          secondaryAction={
            craftResult.canReplay && replayRecipe ? (
              <Button
                size="lg"
                type="button"
                disabled={loadingRecipe === replayRecipe.id || completingCraft}
                aria-busy={loadingRecipe === replayRecipe.id}
                onClick={() => void handleReplayCraft()}
              >
                {loadingRecipe === replayRecipe.id
                  ? 'Preparing…'
                  : replayMultiplier > 1
                    ? `Play Again ×${replayMultiplier}`
                    : 'Play Again'}
              </Button>
            ) : undefined
          }
        />
      )}

      <div
        className="min-h-0 flex-1 touch-pan-y overflow-y-auto px-4 pt-4 pb-6 md:px-6"
        ref={listRef}
        {...scrollClickGuard}
      >
        <div>
          <SectionDivider
            className="mb-6"
            textColor="text-game-moss-strong"
            variant="chip"
          >
            {subcategoryOptions.find(
              (option) => option.id === activeSubcategory,
            )?.label || categoryLabels[activeCategory]}
          </SectionDivider>
          {ingredientId && (
            <div className="mb-4 flex min-h-14 items-center justify-between gap-3 rounded-md border border-game-border bg-game-surface px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <ItemSprite
                  itemId={ingredientId}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-game-muted">
                    Recipes using
                  </div>
                  <div className="truncate text-sm font-semibold text-game-ink">
                    {ingredientItem?.name || ingredientId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={clearIngredientFilter}
                className="game-focus-ring flex min-h-10 shrink-0 items-center rounded-md border border-game-border bg-game-surface-raised px-3 text-xs font-bold text-game-ink hover:bg-game-canvas"
              >
                Clear filter
              </button>
            </div>
          )}
          {visibleRecipes.length === 0 ? (
            <div
              className="rounded-md border border-dashed border-game-border bg-game-surface py-16 text-center text-sm font-medium text-game-muted"
              role="status"
              aria-live="polite"
            >
              {ingredientId
                ? `No available recipes include ${ingredientItem?.name || ingredientId}.`
                : 'No recipes in this category.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
              {visibleRecipes.map((recipe) => {
                const state = recipeStates.get(recipe.id)!
                const bulkMultiplier = recipe.bulk
                const bulkVisible =
                  typeof bulkMultiplier === 'number' &&
                  bulkMultiplier > 1 &&
                  artisanLevel >=
                    getArtisanCraftRequiredLevel(recipe, bulkMultiplier)
                const bulkState = bulkVisible
                  ? getRecipeState(
                      recipe,
                      artisanLevel,
                      inventory,
                      currency,
                      gameData,
                      bulkMultiplier,
                    )
                  : undefined
                return (
                  <div
                    key={recipe.id}
                    data-scroll-anchor={recipe.id}
                    className={cn(
                      'relative flex items-center gap-4 overflow-hidden rounded-md rounded-tr-none border bg-game-surface p-4 [content-visibility:auto] [contain-intrinsic-size:auto_104px] focus-within:[content-visibility:visible]',
                      state.canCraft
                        ? 'border-game-clay/45'
                        : 'border-game-card-border',
                    )}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
                      style={{
                        backgroundImage:
                          'url(/backgrounds/artisan-workshop.avif)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-game-surface-raised/76 via-game-surface/56 to-game-surface/10"
                    />
                    <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
                      <TaskIconDisplay
                        icon={{ type: 'item', id: getOutputItemId(recipe) }}
                        normalizeVisibleBounds
                        outlineVisiblePixels
                        className={cn('h-9 w-9', state.locked && 'grayscale')}
                      />
                    </div>

                    <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end self-stretch text-right">
                      <h3 className="-mr-4 -mt-4 line-clamp-2 w-fit max-w-full rounded-md rounded-tl-none rounded-tr-none rounded-br-none bg-game-charcoal px-2 py-1 text-xs font-bold leading-tight tracking-[0.08em] text-white">
                        {recipe.name}
                        <span className="ml-1 font-mono text-game-battle-orange">
                          Lvl{recipe.artisanLevel}
                        </span>
                      </h3>

                      <div className="relative z-20 mt-auto flex max-w-full flex-wrap justify-end gap-2 pt-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-haptic-manual="true"
                          aria-label={`View ${recipe.name} recipe`}
                          aria-haspopup="dialog"
                          title={`View ${recipe.name} recipe`}
                          onClick={() => {
                            triggerHaptic('selection')
                            setSelectedRecipe(recipe)
                          }}
                          className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/50 p-0 shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/75"
                        >
                          <TaskIconDisplay
                            icon={{ type: 'item', id: 'explorers-journal' }}
                            normalizeVisibleBounds
                            className="h-7 w-7"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          data-haptic-manual="true"
                          disabled={
                            !state.canCraft ||
                            loadingRecipe === recipe.id ||
                            completingCraft
                          }
                          onClick={(event) => {
                            event.stopPropagation()
                            triggerHaptic('selection')
                            startCraft(recipe)
                          }}
                          className={cn(
                            'size-11 rounded-md border bg-game-surface-raised/50 p-0 shadow-none backdrop-blur-[2px] hover:bg-game-surface-raised/75 active:bg-game-surface-raised/90',
                            state.canCraft
                              ? 'border-game-clay/35 text-game-clay-strong hover:border-game-clay/60'
                              : 'border-game-charcoal/15 text-game-muted',
                          )}
                          aria-label={`Craft ${recipe.name}`}
                          title={`Craft ${recipe.name}`}
                        >
                          {loadingRecipe === recipe.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <TaskIconDisplay
                              icon={{
                                type: 'local',
                                id: '/fallback/skills/artisan-v2.png',
                              }}
                              normalizeVisibleBounds
                              className="h-7 w-7"
                            />
                          )}
                        </Button>
                        {bulkVisible && bulkMultiplier ? (
                          <Button
                            type="button"
                            size="icon"
                            data-haptic-manual="true"
                            variant="ghost"
                            disabled={
                              !bulkState?.canCraft ||
                              loadingRecipe === recipe.id ||
                              completingCraft
                            }
                            onClick={(event) => {
                              event.stopPropagation()
                              triggerHaptic('selection')
                              startCraft(recipe, bulkMultiplier)
                            }}
                            className="size-11 rounded-md border border-game-charcoal/15 bg-game-surface-raised/50 p-0 font-mono text-[11px] font-bold text-game-charcoal shadow-none backdrop-blur-[2px] hover:border-game-charcoal/30 hover:bg-game-surface-raised/75 active:bg-game-surface-raised/90"
                            aria-label={`Craft ${recipe.name} x${bulkMultiplier}`}
                            title={`Craft ${recipe.name} x${bulkMultiplier}`}
                          >
                            x{bulkMultiplier}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <GameInfoModal
        open={!!selectedRecipe}
        onOpenChange={(open) => !open && setSelectedRecipe(null)}
        title={selectedRecipe?.name || ''}
        description={selectedRecipe?.description}
        descriptionInHero
        category={
          selectedRecipe
            ? `Artisan · ${categoryLabels[selectedRecipe.category]} · ${getRecipeSubcategoryLabel(selectedRecipe)}`
            : undefined
        }
        icon={
          selectedRecipe ? (
            <RecipeOutputIcon
              recipe={selectedRecipe}
              className="h-12 w-12 object-contain"
            />
          ) : null
        }
        properties={
          selectedRecipe
            ? [
                {
                  icon: <Hammer className="h-4 w-4" />,
                  label: 'Level',
                  value: selectedRecipe.artisanLevel,
                },
                {
                  icon: <Sparkles className="h-4 w-4" />,
                  label: 'Craft',
                  value: getCraftTypeLabel(selectedRecipe),
                },
                {
                  icon: <Target className="h-4 w-4" />,
                  label: 'Output',
                  value: formatOutputRange(selectedRecipe),
                },
              ]
            : undefined
        }
        criteria={
          selectedRequirements.length > 0 ? selectedRequirements : undefined
        }
        rewards={selectedRewards.length > 0 ? selectedRewards : undefined}
        actionButton={
          selectedRecipe ? (
            <div className="flex w-full items-center gap-2">
              <AppButton
                disabled={
                  !selectedState?.canCraft ||
                  loadingRecipe === selectedRecipe.id ||
                  completingCraft
                }
                aria-busy={
                  loadingRecipe === selectedRecipe.id || completingCraft
                }
                aria-label={
                  loadingRecipe === selectedRecipe.id
                    ? `Starting craft for ${selectedRecipe.name}`
                    : `Start craft for ${selectedRecipe.name}`
                }
                onClick={() => startCraft(selectedRecipe)}
                className="flex-1"
                variant={selectedState?.canCraft ? 'default' : 'outline'}
              >
                {loadingRecipe === selectedRecipe.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : selectedState?.canCraft ? (
                  'Start Craft'
                ) : (
                  selectedState?.lockReason || 'Locked'
                )}
              </AppButton>
              {selectedBulkVisible && selectedRecipe.bulk ? (
                <AppButton
                  disabled={
                    !selectedBulkState?.canCraft ||
                    loadingRecipe === selectedRecipe.id ||
                    completingCraft
                  }
                  onClick={() =>
                    startCraft(selectedRecipe, selectedRecipe.bulk)
                  }
                  className="h-10 min-w-10 shrink-0 px-3"
                  size="sm"
                  variant={
                    selectedBulkState?.canCraft ? 'secondary' : 'outline'
                  }
                  title={`Craft x${selectedRecipe.bulk}`}
                >
                  x{selectedRecipe.bulk}
                </AppButton>
              ) : null}
            </div>
          ) : null
        }
        background="/backgrounds/artisan-workshop.avif"
        presentation="drawer"
      >
        {selectedRecipe ? (
          <div className="space-y-4">
            <SectionDivider>Ingredients</SectionDivider>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {selectedRecipe.costs.map((cost) => {
                const owned = getCostOwned(cost, inventory, currency)
                const hasEnough = owned >= cost.amount
                return (
                  <div
                    key={cost.id}
                    className={cn(
                      'flex items-center gap-3 rounded-md border bg-game-surface p-3',
                      hasEnough
                        ? 'border-game-border'
                        : 'border-game-danger/30 bg-game-danger/10',
                    )}
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center">
                      {cost.type === 'currency' ? (
                        <CurrencySprite
                          currencyId={cost.id}
                          alt={getCurrencyName(cost.id)}
                          width={40}
                          height={40}
                          className="h-10 w-10 object-contain"
                        />
                      ) : (
                        <ItemSprite
                          itemId={cost.id}
                          alt={getItemName(cost.id)}
                          width={40}
                          height={40}
                          className="h-10 w-10 object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-game-ink">
                        {cost.type === 'currency'
                          ? getCurrencyName(cost.id)
                          : getItemName(cost.id)}
                      </div>
                      <div
                        className={cn(
                          'mt-1 text-[10px] font-black uppercase tracking-widest',
                          hasEnough
                            ? 'text-game-moss-strong'
                            : 'text-game-danger',
                        )}
                      >
                        Owned {owned} / Need {cost.amount}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
      </GameInfoModal>
    </div>
  )
}
