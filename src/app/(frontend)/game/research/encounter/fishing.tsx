'use client'

import Image from 'next/image'
import { Sparkle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { AlphaIcon } from '@/components/game/shared/alpha-icon'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { RewardResultOverlay, type GenericResult } from '@/components/game/shared/RewardResultOverlay'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import { ItemSprite } from '@/components/ui/item-sprite'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { useAudio } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { items } from '@/data/items'
import { getCurrency } from '@/data/currencies'
import { HEADBUTT_ICON } from '@/data/headbutt'
import type {
  FishingGameConfig,
  FishingSceneConfig,
  FishingWaterStyle,
  RodType,
} from '@/data/games/fishing/types'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import {
  getPokemonForm,
  getPokemonSpecies,
} from '@/utilities/pokemon/pokedex'
import {
  getPokemonRarityEffect,
  type PokemonRarityId,
  resolvePokemonRarity,
} from '@/utilities/pokemon/rarity-effects'
import {
  getRegionTimeZone,
  getTimeZoneClockTime,
} from '@/utilities/requirements'
import {
  attemptHook,
  castFishingLine,
  getFishingKeepNet,
  keepFishingCatch,
  takeFishingItem,
  releaseFish,
  startFishingCatch,
} from '../games/fishing'
import {
  FISHING_KEEP_NET_CAPACITY,
  type FishingKeepNetEntry,
} from '@/utilities/fishing/keep-net'

const itemNames = new Map(items.map((item) => [item.id, item.name]))

function FishingToolIcon({ itemId, headbutt, size }: { itemId: string; headbutt: boolean; size: number }) {
  return headbutt ? (
    <Image src={HEADBUTT_ICON.id} alt="" width={size} height={size} className="shrink-0 object-contain" />
  ) : (
    <ItemSprite itemId={itemId} alt="" width={size} height={size} />
  )
}

interface FishingHookedData {
  type: 'pokemon' | 'item'
  speciesId?: number
  formId?: string
  isShiny?: boolean
  rarity?: PokemonRarityId
  isAlpha?: boolean
  itemId?: string
  currencyId?: string
  guildId?: string
  quantity?: number
  symbol: string
}

function getFishingRarityPrefix(
  rarity?: PokemonRarityId,
  isShiny?: boolean,
): string {
  const resolvedRarity = resolvePokemonRarity({ rarity, shiny: isShiny })
  return resolvedRarity === 'normal'
    ? ''
    : `${getPokemonRarityEffect(resolvedRarity).label} `
}

function FishingCatchIcon({ data, size }: { data: FishingHookedData; size: number }) {
  if (data.type === 'pokemon') {
    return (
      <PokemonRaritySprite
        formId={data.formId || data.speciesId?.toString() || ''}
        view="home"
        rarity={data.rarity}
        shiny={data.isShiny}
        alt=""
        className="relative size-6 shrink-0"
        imageClassName="pixelated"
        sizes={`${size}px`}
      />
    )
  }
  if (data.currencyId) return <CurrencySprite currencyId={data.currencyId} alt="" width={size} height={size} />
  return <ItemSprite itemId={data.guildId ? 'researchers-journal-page' : data.itemId || ''} alt="" width={size} height={size} />
}

function FishingContentsIcon({ data }: { data: FishingHookedData }) {
  if (data.currencyId) {
    return (
      <CurrencySprite
        currencyId={data.currencyId}
        alt="Fishing contents"
        width={96}
        height={96}
        className="h-full w-full object-contain"
      />
    )
  }

  return (
    <ItemSprite
      itemId={data.guildId ? 'researchers-journal-page' : data.itemId || ''}
      alt="Fishing contents"
      width={96}
      height={96}
      className="h-full w-full object-contain pixelated"
    />
  )
}

function getFishingKeepNetEntryTitle(entry: FishingKeepNetEntry): string {
  if (entry.type !== 'pokemon') {
    return entry.currencyId
      ? `${entry.quantity} ${getCurrency(entry.currencyId)?.name || 'Currency'}`
      : entry.guildId
        ? `${entry.quantity} Guild XP`
        : `${entry.quantity} ${itemNames.get(entry.itemId || '') || 'Item'}`
  }

  return `${getFishingRarityPrefix(entry.rarity, entry.isShiny)}${getPokemonForm(entry.formId)?.name || getPokemonSpecies(entry.speciesId)?.name || 'Pokémon'}${entry.isAlpha ? ' (Alpha)' : ''}`
}

const DEFAULT_SCENE: FishingSceneConfig = {
  portraitBackground: '/backgrounds/fishing-pond-portrait.avif',
  waterStyle: 'pond',
  waterline: { portrait: 56, landscape: 54 },
}

function getTimeTint(category: string) {
  const { hour } = getTimeZoneClockTime(new Date(), getRegionTimeZone(category))

  if (hour >= 5 && hour < 8) {
    return 'bg-[linear-gradient(to_bottom,rgba(255,180,111,0.22),rgba(255,255,255,0.04)_42%,rgba(42,91,126,0.08))]'
  }
  if (hour >= 8 && hour < 17) {
    return 'bg-[linear-gradient(to_bottom,rgba(255,255,255,0.06),rgba(23,162,184,0.04)_54%,rgba(5,76,91,0.08))]'
  }
  if (hour >= 17 && hour < 20) {
    return 'bg-[linear-gradient(to_bottom,rgba(251,146,60,0.2),rgba(88,28,135,0.12)_44%,rgba(8,47,73,0.14))]'
  }
  return 'bg-[linear-gradient(to_bottom,rgba(2,6,23,0.34),rgba(15,23,42,0.2)_44%,rgba(8,47,73,0.22))]'
}

function getWaterTone(style: FishingWaterStyle) {
  switch (style) {
    case 'ocean':
      return {
        caustics: 'from-cyan-200/24 via-sky-300/8 to-transparent',
        shade: 'from-transparent via-cyan-950/8 to-cyan-950/34',
        glint: 'bg-cyan-100/30',
      }
    case 'pool':
      return {
        caustics: 'from-sky-100/28 via-cyan-200/10 to-transparent',
        shade: 'from-transparent via-sky-950/6 to-blue-950/20',
        glint: 'bg-sky-100/40',
      }
    case 'harbor':
      return {
        caustics: 'from-teal-100/18 via-cyan-300/8 to-transparent',
        shade: 'from-transparent via-teal-950/12 to-slate-950/32',
        glint: 'bg-teal-100/28',
      }
    case 'rocky-lake':
      return {
        caustics: 'from-sky-100/18 via-blue-300/8 to-transparent',
        shade: 'from-transparent via-slate-950/12 to-blue-950/30',
        glint: 'bg-sky-100/24',
      }
    default:
      return {
        caustics: 'from-emerald-100/18 via-cyan-200/8 to-transparent',
        shade: 'from-transparent via-teal-950/10 to-emerald-950/28',
        glint: 'bg-emerald-100/26',
      }
  }
}

function FishingScene({
  encounter,
  scene,
  phase,
  selectedRod,
}: {
  encounter: FishingGameConfig
  scene: FishingSceneConfig
  phase: GamePhase
  selectedRod: RodType | null
}) {
  const waterlinePortrait = scene.waterline.portrait
  const waterlineLandscape =
    scene.waterline.landscape ?? scene.waterline.portrait
  const waterTone = getWaterTone(scene.waterStyle)
  const hasActiveBobber =
    !!selectedRod &&
    ['waiting', 'nibble', 'hooked', 'missed', 'early'].includes(phase)
  const isAgitated = phase === 'nibble' || phase === 'hooked'
  const isSplash = phase === 'missed' || phase === 'early'

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-slate-950"
      style={
        {
          '--waterline-portrait': `${waterlinePortrait}%`,
          '--waterline-landscape': `${waterlineLandscape}%`,
          '--scene-bobber-top-portrait': `${waterlinePortrait + 2}%`,
          '--scene-bobber-top-landscape': `${waterlineLandscape + 2}%`,
        } as CSSProperties
      }
    >
      <Image
        src={scene.portraitBackground}
        alt=""
        fill
        priority
        sizes="100vw"
        className={cn(
          'object-cover',
          scene.landscapeBackground && 'landscape:hidden',
        )}
      />
      {scene.landscapeBackground && (
        <Image
          src={scene.landscapeBackground}
          alt=""
          fill
          priority
          sizes="100vw"
          className="hidden object-cover landscape:block"
        />
      )}
      <div
        className={cn(
          'absolute inset-0 mix-blend-multiply pointer-events-none',
          getTimeTint(encounter.category),
        )}
      />
      <div className="absolute inset-x-0 bottom-0 top-[var(--waterline-portrait)] overflow-hidden pointer-events-none landscape:top-[var(--waterline-landscape)]">
        <div
          className={cn(
            'absolute inset-0 bg-gradient-to-b mix-blend-screen opacity-70 motion-safe:animate-[fishing_caustics_9s_ease-in-out_infinite]',
            waterTone.caustics,
          )}
        />
        <div
          className={cn(
            'absolute inset-0 bg-gradient-to-b opacity-90',
            waterTone.shade,
          )}
        />
        <div className="absolute left-[-20%] top-[8%] h-px w-[55%] bg-white/28 blur-[1px] motion-safe:animate-[fishing_glint_7s_ease-in-out_infinite]" />
        <div className="absolute right-[-10%] top-[28%] h-px w-[36%] bg-white/18 blur-[1px] motion-safe:animate-[fishing_glint_11s_ease-in-out_infinite]" />
      </div>
      <div className="absolute left-1/2 top-[var(--scene-bobber-top-portrait)] -translate-x-1/2 -translate-y-1/2 pointer-events-none landscape:top-[var(--scene-bobber-top-landscape)]">
        <div
          className={cn(
            'h-24 w-24 rounded-full border opacity-0',
            waterTone.glint,
            hasActiveBobber &&
              'opacity-45 motion-safe:animate-[fishing_ripple_2.4s_ease-out_infinite]',
            isAgitated &&
              'opacity-75 motion-safe:animate-[fishing_ripple_0.9s_ease-out_infinite]',
          )}
        />
        {isSplash && (
          <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f9f9f9]/70 opacity-80 motion-safe:animate-[fishing_splash_0.65s_ease-out_both]" />
        )}
      </div>
    </div>
  )
}

function KeepNetSlot({
  entry,
  size = 28,
}: {
  entry: FishingKeepNetEntry
  size?: number
}) {
  const title = getFishingKeepNetEntryTitle(entry)

  return (
    <span
      role="img"
      className="relative flex h-8 w-full min-w-0 flex-1 items-center justify-center"
      title={title}
      aria-label={title}
    >
      {entry.type === 'pokemon' ? (
        <PokemonRaritySprite
          formId={entry.formId}
          view="home"
          rarity={entry.rarity}
          shiny={entry.isShiny}
          alt=""
          className="h-full w-full"
          imageClassName="object-contain pixelated"
        />
      ) : entry.currencyId ? (
        <CurrencySprite
          currencyId={entry.currencyId}
          alt=""
          width={size}
          height={size}
        />
      ) : (
        <ItemSprite
          itemId={entry.guildId ? 'researchers-journal-page' : entry.itemId || ''}
          alt=""
          width={size}
          height={size}
        />
      )}
    </span>
  )
}

function KeepNetSwapPicker({
  entries,
  disabled,
  onSelect,
}: {
  entries: FishingKeepNetEntry[]
  disabled: boolean
  onSelect: (index: number) => void
}) {
  return (
    <div className="w-full p-3">
      <p className="mb-2 text-center text-xs font-semibold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
        Net is full. Choose a catch to swap out.
      </p>
      <div className="grid grid-cols-5 gap-2">
        {entries.map((entry, index) => (
          <Button
            key={entry.id}
            type="button"
            variant="ghost"
            disabled={disabled}
            className="h-14 border-0 bg-transparent p-1 shadow-none hover:bg-transparent active:bg-transparent focus-visible:ring-white focus-visible:ring-offset-0"
            onClick={() => onSelect(index)}
            aria-label={`Swap out ${index + 1}: ${getFishingKeepNetEntryTitle(entry)}`}
          >
            <KeepNetSlot entry={entry} size={32} />
          </Button>
        ))}
      </div>
    </div>
  )
}

interface FishingGameProps {
  encounter: FishingGameConfig
  initialState?: any
}

type GamePhase =
  | 'select-rod'
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'nibble'
  | 'hooked'
  | 'missed'
  | 'early'

function HeadbuttScene({ background, shaking }: { background?: string; shaking: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <Image
        src={background || '/backgrounds/grassy-route.avif'}
        alt=""
        fill
        unoptimized
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/65" />
      <div className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2">
        <Image
          src="/sprites/headbutt-tree.svg"
          loading="eager"
          alt=""
          width={192}
          height={192}
          unoptimized
          className={cn(
            'h-[min(34dvh,12rem)] w-[min(34dvh,12rem)] object-contain pixelated drop-shadow-xl',
            shaking && 'origin-bottom motion-safe:animate-[headbutt_tree_shake_0.14s_ease-in-out_infinite]',
          )}
        />
        {shaking && (
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-sm font-bold text-game-ink shadow-md" role="status">
            Now!
          </div>
        )}
      </div>
    </div>
  )
}

export function FishingGame({ encounter }: FishingGameProps) {
  useGameMusic(encounter)
  const { playSfx } = useAudio()
  const router = useRouter()
  const { refreshUser, gameData } = useUser()
  const isHeadbutt = encounter.settings.gatheringMode === 'headbutt'

  const sceneConfig = useMemo<FishingSceneConfig>(
    () =>
      encounter.settings.scene || {
        ...DEFAULT_SCENE,
        portraitBackground:
          encounter.background || DEFAULT_SCENE.portraitBackground,
      },
    [encounter.background, encounter.settings.scene],
  )

  // Rod ownership check
  const inventory = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ),
    [gameData?.inventory],
  )
  const ownedRods = {
    old: (inventory['old-rod'] || 0) > 0,
    good: (inventory['good-rod'] || 0) > 0,
    super: (inventory['super-rod'] || 0) > 0,
  }
  const availableRods = (['old', 'good', 'super'] as RodType[]).filter(
    (rod) => ownedRods[rod] && encounter.settings.rods[rod],
  )

  // State
  const [selectedRod, setSelectedRod] = useState<RodType | null>(isHeadbutt ? 'old' : null)
  const [phase, setPhase] = useState<GamePhase>(isHeadbutt ? 'idle' : 'select-rod')
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  // Casting & Timing
  const [castTime, setCastTime] = useState<number | null>(null)
  const [appearTime, setAppearTime] = useState<number | null>(null)
  const [reactionTime, setReactionTime] = useState<number>(2000)
  const [timeUntilAppear, setTimeUntilAppear] = useState<number | null>(null)
  const [nibbleSymbol, setNibbleSymbol] = useState<string | null>(null)

  // Hooked result
  const [hookedData, setHookedData] = useState<FishingHookedData | null>(null)
  const [keepNet, setKeepNet] = useState<FishingKeepNetEntry[]>([])
  const [isKeepingCatch, setIsKeepingCatch] = useState(false)
  const [isTakingItem, setIsTakingItem] = useState(false)
  const [takeResult, setTakeResult] = useState<GenericResult | null>(null)
  const [takeResultIcon, setTakeResultIcon] = useState<React.ReactNode>(null)
  const [showTakeConfirm, setShowTakeConfirm] = useState(false)
  const [showKeepNetSwap, setShowKeepNetSwap] = useState(false)
  const [netPokemonToCatch, setNetPokemonToCatch] =
    useState<FishingKeepNetEntry | null>(null)
  const [isStartingNetCatch, setIsStartingNetCatch] = useState(false)

  // Refs
  const castTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const appearTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const reactionTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Cleanup
  useEffect(() => {
    return () => {
      if (castTimeoutRef.current) clearTimeout(castTimeoutRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
      if (appearTimeoutRef.current) clearTimeout(appearTimeoutRef.current)
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    void getFishingKeepNet().then((entries) => {
      if (active) setKeepNet(entries)
    })
    return () => {
      active = false
    }
  }, [encounter.id])

  const handleSelectRod = useCallback((rod: RodType) => {
    setSelectedRod(rod)
    setPhase('idle')
  }, [])

  const handleCast = useCallback(async () => {
    if (!selectedRod) return
    setPhase('casting')
    setHookedData(null)

    // Simulate cast animation time
    castTimeoutRef.current = setTimeout(async () => {
      if (!isHeadbutt) setPhase('waiting')
      const res = await castFishingLine(selectedRod)
      if (!res.success) {
        if (res.recoverToExplore) {
          router.replace('/game/explore')
          return
        }
        setPhase('idle')
        return
      }

      setCastTime(res.castTime ?? null)
      setAppearTime(res.appearTime ?? null)

      setReactionTime(res.reactionTime ?? 2000)
      setNibbleSymbol(res.symbol || null)
      setKeepNet(res.keepNet || [])
      if (isHeadbutt) setPhase('waiting')

      // Interval only updates the countdown for UI, does NOT control logic
      const updateTimer = () => {
        const now = Date.now()
        const targetAppearTime = res.appearTime ?? now
        const timeLeft = Math.max(0, targetAppearTime - now)
        setTimeUntilAppear(timeLeft)
      }

      timerRef.current = setInterval(updateTimer, 50)

      const targetAppearTime = res.appearTime ?? Date.now()
      const delay = Math.max(0, targetAppearTime - Date.now())

      appearTimeoutRef.current = setTimeout(() => {
        // If we are still waiting (user didn't early hook), transitions to nibble
        setPhase((prev) => {
          if (prev === 'waiting') {
            clearInterval(timerRef.current!)
            if (navigator.vibrate) navigator.vibrate(200) // Haptic feedback on bite
            return 'nibble'
          }
          return prev
        })
      }, delay)
    }, isHeadbutt ? 0 : 600) // Cast animation duration
  }, [isHeadbutt, router, selectedRod])

  // Phase change side-effects
  useEffect(() => {
    // Logic for NIBBLE phase - start reaction timer
    if (phase === 'nibble') {
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current)

      reactionTimeoutRef.current = setTimeout(() => {
        if (phaseRef.current !== 'nibble') return
        setPhase('missed')
        setHookedData(null)
      }, reactionTime)
    }

    // Cleanup reaction timer when leaving nibble phase (e.g. hooked, early, missed)
    return () => {
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current)
    }
  }, [phase, reactionTime])

  const handleAction = useCallback(async () => {
    if (phase === 'idle') {
      handleCast()
      return
    }

    if (phase === 'waiting') {
      // Early hook!
      if (appearTimeoutRef.current) clearTimeout(appearTimeoutRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
      setPhase('early')
      return
    }

    if (phase === 'nibble') {
      // Correct hook!
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current)

      const res = await attemptHook()
      if (!res.success) {
        setPhase('idle')
        return
      }

      if (res.hooked && res.type) {
        playSfx('good')
        setPhase('hooked')
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]) // Double tap success
        setHookedData({
          type: res.type as 'pokemon' | 'item',
          speciesId: res.speciesId,
          formId: res.formId,
          isShiny: res.isShiny,
          rarity: res.rarity,
          isAlpha: res.isAlpha,
          itemId: res.itemId,
          currencyId: res.currencyId,
          guildId: res.guildId,
          quantity: res.quantity,
          symbol: res.symbol || '?',
        })
      } else {
        playSfx('bad')
        setKeepNet(await getFishingKeepNet())
        setPhase('missed')
      }
    }
  }, [phase, handleCast])

  const handleRelease = useCallback(async () => {
    const res = await releaseFish()
    if (!res.success) {
      return
    }
    setPhase('idle')
    setHookedData(null)
    setShowKeepNetSwap(false)
  }, [])

  const handleKeepCatch = useCallback(async (replaceIndex?: number) => {
    if (isKeepingCatch) return
    if (keepNet.length >= FISHING_KEEP_NET_CAPACITY && replaceIndex === undefined) {
      setShowKeepNetSwap(true)
      return
    }

    setIsKeepingCatch(true)
    try {
      const res = await keepFishingCatch(replaceIndex)
      if (!res.success) {
        if (res.full) setShowKeepNetSwap(true)
        return
      }

      setKeepNet(res.keepNet || [])
      setPhase('idle')
      setHookedData(null)
      setCastTime(null)
      setAppearTime(null)
      setTimeUntilAppear(null)
      setNibbleSymbol(null)
      setShowKeepNetSwap(false)
    } finally {
      setIsKeepingCatch(false)
    }
  }, [isKeepingCatch, keepNet.length])

  const handleTakeItem = useCallback(async () => {
    if (isTakingItem) return
    setIsTakingItem(true)
    try {
      const res = await takeFishingItem()
      if (!res.success) {
        return
      }
      setTakeResultIcon(hookedData ? <FishingContentsIcon data={hookedData} /> : null)
      await refreshUser()
      setPhase('idle')
      setHookedData(null)
      setCastTime(null)
      setAppearTime(null)
      setTimeUntilAppear(null)
      setNibbleSymbol(null)
      setShowKeepNetSwap(false)
      setShowTakeConfirm(false)
      setTakeResult({ success: true, summary: res.summary })
    } finally {
      setIsTakingItem(false)
    }
  }, [hookedData, isTakingItem, refreshUser])

  const handleAttemptCatch = useCallback(async () => {
    const res = await startFishingCatch()
    if (!res.success) {
      return
    }
    const returnPath = `${window.location.pathname}${window.location.search}`
    router.push(
      `/game/locations/encounter?returnTo=${encodeURIComponent(returnPath)}`,
    )
  }, [router])

  const handleAttemptNetCatch = useCallback(async () => {
    if (
      netPokemonToCatch?.type !== 'pokemon' ||
      !selectedRod ||
      isStartingNetCatch
    ) {
      return
    }

    setIsStartingNetCatch(true)
    try {
      const res = await startFishingCatch({
        keepNetEntryId: netPokemonToCatch.id,
        selectedRod,
      })
      if (!res.success) return

      const returnPath = `${window.location.pathname}${window.location.search}`
      router.push(
        `/game/locations/encounter?returnTo=${encodeURIComponent(returnPath)}`,
      )
    } finally {
      setIsStartingNetCatch(false)
    }
  }, [isStartingNetCatch, netPokemonToCatch, router, selectedRod])

  const handleRecast = useCallback(async () => {
    const res = await releaseFish()
    if (!res.success) return
    setKeepNet(await getFishingKeepNet())
    setPhase('idle')
    setHookedData(null)
    setCastTime(null)
    setAppearTime(null)

    setTimeUntilAppear(null)
    setNibbleSymbol(null)
  }, [])

  // --------------------------------------------------------------------------
  // Visual Helpers
  // --------------------------------------------------------------------------

  // Rod item ID mapping
  const rodItemIds: Record<RodType, string> = {
    old: 'old-rod',
    good: 'good-rod',
    super: 'super-rod',
  }

  const rodDisplayNames: Record<RodType, string> = {
    old: 'Old Rod',
    good: 'Good Rod',
    super: 'Super Rod',
  }

  // Bobber colors
  const getBobberColor = (rod: RodType) => {
    switch (rod) {
      case 'old':
        return 'bg-red-600'
      case 'good':
        return 'bg-blue-600'
      case 'super':
        return 'bg-yellow-400'
    }
  }

  // Get Pokemon data for display
  const hookedPokemon =
    hookedData?.type === 'pokemon' && hookedData.speciesId
      ? getPokemonForm(hookedData.formId || '') ||
        getPokemonSpecies(hookedData.speciesId)
      : null

  // --------------------------------------------------------------------------
  // RENDER
  // --------------------------------------------------------------------------

  return (
    <div
      className="relative min-h-dvh flex flex-col font-sans overflow-hidden game-night bg-game-night-canvas select-none touch-none"
      style={
        {
          '--fishing-waterline-portrait': `${sceneConfig.waterline.portrait}%`,
          '--fishing-waterline-landscape': `${sceneConfig.waterline.landscape ?? sceneConfig.waterline.portrait}%`,
          '--fishing-bobber-top-portrait': `${sceneConfig.waterline.portrait + 2}%`,
          '--fishing-bobber-top-landscape': `${(sceneConfig.waterline.landscape ?? sceneConfig.waterline.portrait) + 2}%`,
          '--fishing-hooked-top-portrait': `${sceneConfig.waterline.portrait + 5}%`,
          '--fishing-hooked-top-landscape': `${(sceneConfig.waterline.landscape ?? sceneConfig.waterline.portrait) + 5}%`,
        } as CSSProperties
      }
    >
      {isHeadbutt ? (
        <HeadbuttScene background={encounter.background} shaking={phase === 'nibble'} />
      ) : (
        <FishingScene
          encounter={encounter}
          scene={sceneConfig}
          phase={phase}
          selectedRod={selectedRod}
        />
      )}

      {/* Header UI */}
      <div className="absolute left-0 right-0 top-0 z-50 flex items-start px-0 pt-[max(1rem,env(safe-area-inset-top))] pointer-events-none">
        {/* Rod and keep-net icon strip */}
        {selectedRod && phase !== 'select-rod' && (
          <section
            aria-label={isHeadbutt ? 'Headbutt and keep net' : 'Fishing rod and keep net'}
            className="pointer-events-auto flex w-full items-center gap-2 border-b border-game-night-border/60 bg-game-night-surface/80 px-3 py-2 shadow-lg backdrop-blur-md"
          >
            <FishingToolIcon itemId={rodItemIds[selectedRod]} headbutt={isHeadbutt} size={28} />
            <span aria-hidden="true" className="h-7 w-px shrink-0 bg-game-night-border/70" />
            <div className="grid h-8 min-w-0 flex-1 grid-cols-10 gap-1">
              {Array.from({ length: FISHING_KEEP_NET_CAPACITY }, (_, index) => {
                const entry = keepNet[index]
                if (!entry) {
                  return (
                    <span key={`empty-${index}`} aria-hidden="true" className="h-8 min-w-0" />
                  )
                }

                if (entry.type !== 'pokemon') {
                  return <KeepNetSlot key={entry.id} entry={entry} size={24} />
                }

                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={phase !== 'idle'}
                    aria-label={`Catch ${getFishingKeepNetEntryTitle(entry)} from keep net`}
                    title={`${getFishingKeepNetEntryTitle(entry)} · tap to catch`}
                    className="relative flex h-8 min-w-0 flex-1 items-center justify-center rounded-sm transition-colors hover:bg-game-night-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-game-cream/80 disabled:cursor-default disabled:opacity-60"
                    onClick={() => setNetPokemonToCatch(entry)}
                  >
                    <KeepNetSlot entry={entry} size={24} />
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </div>

      <Dialog
        open={netPokemonToCatch !== null}
        onOpenChange={(open) => {
          if (!open && !isStartingNetCatch) setNetPokemonToCatch(null)
        }}
      >
        <DialogContent className="game-paper-background border-game-border bg-game-surface text-game-ink sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display">Catch from your net?</DialogTitle>
            <DialogDescription>
              Start a {isHeadbutt ? 'catch' : 'normal fishing catch'} with this Pokémon. It leaves the net
              for the attempt; the rest of your keep-net contents follow the
              usual catch rules.
            </DialogDescription>
          </DialogHeader>
          {netPokemonToCatch?.type === 'pokemon' && (
            <div className="flex items-center justify-center gap-3 rounded-md border border-game-border bg-game-surface-raised p-3">
              <PokemonRaritySprite
                formId={netPokemonToCatch.formId}
                view="home"
                rarity={netPokemonToCatch.rarity}
                shiny={netPokemonToCatch.isShiny}
                alt=""
                className="h-14 w-14 shrink-0"
                imageClassName="object-contain pixelated"
              />
              <div className="flex items-center gap-1.5 font-bold text-game-ink">
                {getFishingKeepNetEntryTitle(netPokemonToCatch)}
                {netPokemonToCatch.isAlpha && <AlphaIcon size={18} />}
              </div>
            </div>
          )}
          <DialogFooter className="flex-row justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-game-border bg-game-surface-raised text-game-ink hover:bg-game-surface"
              disabled={isStartingNetCatch}
              onClick={() => setNetPokemonToCatch(null)}
            >
              Stay
            </Button>
            <Button
              type="button"
              className="flex-1 border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
              disabled={isStartingNetCatch || !selectedRod}
              onClick={() => void handleAttemptNetCatch()}
            >
              {isStartingNetCatch ? 'Starting…' : 'Attempt capture'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RewardResultOverlay
        result={takeResult}
        icon={takeResultIcon || undefined}
        iconAlt={isHeadbutt ? 'Tree find' : 'Fishing contents'}
        onClose={() => {
          setTakeResult(null)
          setTakeResultIcon(null)
          router.push('/game/explore')
        }}
        title={isHeadbutt ? 'Headbutt reward' : 'Fishing reward'}
      />

      <Dialog
        open={showTakeConfirm}
        onOpenChange={(open) => {
          if (!isTakingItem) setShowTakeConfirm(open)
        }}
      >
        <DialogContent className="game-paper-background border-game-border bg-game-surface text-game-ink sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display">{isHeadbutt ? 'Leave the trees?' : 'Leave fishing?'}</DialogTitle>
            <DialogDescription>
              By taking this item, you forfeit your keep net. To claim all items
              in your keep net, you’ll need to successfully capture a Pokémon.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-game-border bg-game-surface-raised text-game-ink hover:bg-game-surface"
              disabled={isTakingItem}
              onClick={() => setShowTakeConfirm(false)}
            >
              Stay
            </Button>
            <Button
              type="button"
              className="flex-1 border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
              disabled={isTakingItem}
              onClick={() => void handleTakeItem()}
            >
              {isTakingItem ? 'Taking…' : 'Leave'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 
          GAME AREA 
      */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full h-full pointer-events-none">
        {/* ROD SELECTION PHASE */}
        {phase === 'select-rod' && (
          <div className="pointer-events-auto absolute inset-x-3 bottom-3 pb-[env(safe-area-inset-bottom)]">
            <div className="relative mx-auto max-w-md animate-in text-game-ink fade-in slide-in-from-bottom-6 duration-300 lg:max-w-xl">
              {availableRods.length > 0 ? (
                <Carousel
                  className="w-full max-w-xs mx-auto px-12"
                  opts={{ align: 'center', loop: true }}
                >
                  <CarouselContent>
                    {availableRods.map((rod) => (
                      <CarouselItem key={rod} className="basis-full">
                        <div className="p-1">
                          <Button
                            className="group flex h-auto w-full flex-col items-center gap-3 rounded-xl border border-game-border bg-game-surface-raised py-7 text-game-ink shadow-lg transition-colors hover:bg-game-surface"
                            onClick={() => handleSelectRod(rod)}
                          >
                            <div className="relative h-16 w-16">
                              <ItemSprite
                                itemId={rodItemIds[rod]}
                                alt={rodDisplayNames[rod]}
                                width={64}
                                height={64}
                              />
                            </div>
                            <div className="space-y-1 text-center">
                              <h3 className="font-display text-xl font-semibold text-game-ink">
                                {rodDisplayNames[rod]}
                              </h3>
                              <p className="text-xs uppercase tracking-widest text-game-muted">
                                Tap to select
                              </p>
                            </div>
                          </Button>
                        </div>
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                  <CarouselPrevious className="left-2 border-game-border bg-game-surface-raised text-game-ink hover:bg-game-surface hover:text-game-ink" />
                  <CarouselNext className="right-2 border-game-border bg-game-surface-raised text-game-ink hover:bg-game-surface hover:text-game-ink" />
                </Carousel>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-game-border bg-game-surface-raised p-8 text-center text-game-muted">
                  <p>You do not have a fishing rod yet.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOBBER ANIMATION */}
        {!isHeadbutt && selectedRod &&
          [
            'casting',
            'waiting',
            'nibble',
            'early',
            'missed',
            'hooked',
          ].includes(phase) && (
            <div
              className={cn(
                'absolute transition-all duration-500 ease-in-out',
                // Vertical position based on phase
                phase === 'casting' ? 'top-[-50px] scale-0' : '',
                phase === 'waiting'
                  ? 'top-[var(--fishing-bobber-top-portrait)] landscape:top-[var(--fishing-bobber-top-landscape)] -translate-y-1/2 animate-[bob_2s_ease-in-out_infinite]'
                  : '',
                phase === 'nibble'
                  ? 'top-[var(--fishing-bobber-top-portrait)] landscape:top-[var(--fishing-bobber-top-landscape)] translate-y-2 animate-[shake_0.1s_linear_infinite]'
                  : '',
                // Hooked: Pull down slightly but keep visible for chat bubble
                phase === 'hooked'
                  ? 'top-[var(--fishing-hooked-top-portrait)] landscape:top-[var(--fishing-hooked-top-landscape)] scale-100'
                  : '',
                // Hide on miss/early - Pull down off screen
                phase === 'early' || phase === 'missed' ? 'top-[150%]' : '',
              )}
            >
              {/* The Bobber */}
              <div className="w-8 h-8 rounded-full border-2 border-zinc-900 shadow-xl flex items-center justify-center relative bg-white overflow-hidden">
                <div
                  className={cn(
                    'w-full h-1/2 absolute top-0 border-b-2 border-zinc-900',
                    getBobberColor(selectedRod),
                  )}
                />
                <div className="w-2 h-2 bg-white/50 rounded-full absolute top-1 right-2 z-10" />
                {/* Center Button */}
                <div className="w-2 h-2 bg-white border-2 border-zinc-900 rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 shadow-sm" />
              </div>

              {/* Chat Bubble for Catch Symbol (Nibble or Hooked) */}
              {(phase === 'nibble' || phase === 'hooked') &&
                (nibbleSymbol || hookedData?.symbol) && (
                  <div className="absolute -top-16 left-1/2 -translate-x-1/2 bg-white text-black px-4 py-2 rounded-xl shadow-lg border-2 border-zinc-200 animate-in zoom-in slide-in-from-bottom-4 duration-300 whitespace-nowrap z-50">
                    <div className="text-sm font-bold animate-bounce">
                      {(hookedData?.symbol || nibbleSymbol) === 'alpha' ? (
                        <AlphaIcon size={20} />
                      ) : (hookedData?.symbol || nibbleSymbol) === 'variant' ? (
                        <Sparkle size={20} aria-label="Rarity variant Pokémon" role="img" />
                      ) : (
                        hookedData?.symbol || nibbleSymbol
                      )}
                    </div>
                    {/* Triangle pointer */}
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rotate-45 border-r-2 border-b-2 border-zinc-200" />
                  </div>
                )}
            </div>
          )}

        {/* MESSAGES */}
        {phase === 'early' && (
          <div
            className="absolute top-1/3 animate-bounce"
            role="status"
            aria-live="polite"
          >
            <span className="text-3xl font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
              TOO EARLY!
            </span>
          </div>
        )}
        {phase === 'missed' && (
          <div
            className="absolute top-1/3 animate-bounce"
            role="status"
            aria-live="polite"
          >
            <span className="text-3xl font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
              {isHeadbutt ? 'MISSED THE SHAKE…' : 'GOT AWAY...'}
            </span>
          </div>
        )}

        {/* CATCH RESULT UI (Appears immediately) */}
        {phase === 'hooked' && hookedData && (
          <div className="pointer-events-auto absolute inset-x-3 bottom-3 pb-[env(safe-area-inset-bottom)]">
            <div className="mx-auto flex max-w-sm animate-in flex-col items-center gap-4 px-2 py-3 fade-in slide-in-from-bottom-6 duration-300 lg:max-w-lg">
              <h2 className="flex max-w-[92%] items-center gap-1 text-center text-lg font-bold leading-tight tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                {hookedData.type === 'pokemon' && hookedPokemon ? (
                  <>
                    <span className="line-clamp-1 min-w-0">
                      {getFishingRarityPrefix(hookedData.rarity, hookedData.isShiny)}
                      {hookedPokemon.name}
                    </span>
                    {hookedData.isAlpha && <AlphaIcon size={18} />}
                  </>
                ) : (
                  <span className="line-clamp-1">
                    {hookedData.quantity && hookedData.quantity > 1
                      ? `${hookedData.quantity} `
                      : ''}
                    {hookedData.guildId
                      ? 'Fuchsia Research Institute XP'
                      : hookedData.currencyId
                        ? getCurrency(hookedData.currencyId)?.name || 'Currency'
                        : itemNames.get(hookedData.itemId || '') ||
                          (hookedData.itemId || 'Item').replace(/-/g, ' ')}
                  </span>
                )}
              </h2>
              {hookedData.type === 'pokemon' && hookedPokemon && (
                <>
                  <div className="relative flex h-[150px] w-[150px] items-center justify-center">
                    <div className="relative h-full w-full">
                      <PokemonRaritySprite
                        formId={hookedData.formId || hookedData.speciesId?.toString() || ''}
                        view="home"
                        rarity={hookedData.rarity}
                        shiny={hookedData.isShiny}
                        alt={hookedPokemon.name}
                        className="h-full w-full"
                        imageClassName="object-contain pixelated drop-shadow-xl"
                      />
                      {resolvePokemonRarity({
                        rarity: hookedData.rarity,
                        shiny: hookedData.isShiny,
                      }) === 'shiny' && (
                        <span className="absolute top-0 right-0 text-3xl animate-pulse">
                          ✨
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid w-full grid-cols-3 gap-2">
                    <Button
                      variant="outline"
                      className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                      onClick={handleRelease}
                      aria-label="Release Pokémon"
                    >
                      <FishingToolIcon itemId={rodItemIds[selectedRod!]} headbutt={isHeadbutt} size={24} />
                      <span>Release</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                      onClick={() => handleKeepCatch()}
                      disabled={isKeepingCatch}
                      aria-label="Keep Pokémon in net"
                    >
                      <FishingCatchIcon data={hookedData} size={24} />
                      <span>{isKeepingCatch ? 'Adding…' : 'Net'}</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                      onClick={handleAttemptCatch}
                      aria-label="Catch Pokémon"
                    >
                      <ItemSprite itemId="poke-ball" alt="" width={24} height={24} />
                      <span>Catch</span>
                    </Button>
                  </div>
                  {showKeepNetSwap && keepNet.length >= FISHING_KEEP_NET_CAPACITY && (
                    <KeepNetSwapPicker
                      entries={keepNet}
                      disabled={isKeepingCatch}
                      onSelect={(index) => handleKeepCatch(index)}
                    />
                  )}
                </>
              )}

              {hookedData.type === 'item' &&
                (hookedData.itemId || hookedData.currencyId || hookedData.guildId) && (
                <>
                  <div className="relative flex h-[128px] w-[128px] items-center justify-center">
                    <div className="relative h-full w-full">
                      {hookedData.itemId || hookedData.guildId ? (
                        <ItemSprite
                          itemId={
                            hookedData.guildId
                              ? 'researchers-journal-page'
                              : hookedData.itemId!
                          }
                          alt={hookedData.guildId ? 'Guild XP' : 'Item'}
                          className="w-full h-full object-contain drop-shadow-lg"
                          width={96}
                          height={96}
                        />
                      ) : (
                        <CurrencySprite
                          currencyId={hookedData.currencyId!}
                          alt={getCurrency(hookedData.currencyId!)?.name}
                          className="w-full h-full object-contain drop-shadow-lg"
                          width={96}
                          height={96}
                        />
                      )}
                    </div>
                  </div>

                  <div className="w-full">
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant="outline"
                        className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                        onClick={handleRelease}
                        aria-label="Release item"
                      >
                        <FishingToolIcon itemId={rodItemIds[selectedRod!]} headbutt={isHeadbutt} size={24} />
                        <span>Release</span>
                      </Button>
                      <Button
                        variant="outline"
                        className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                        onClick={() => handleKeepCatch()}
                        disabled={isKeepingCatch}
                        aria-label="Keep item in net"
                      >
                        <FishingCatchIcon data={hookedData} size={24} />
                        <span>{isKeepingCatch ? 'Adding…' : 'Net'}</span>
                      </Button>
                      <Button
                        variant="outline"
                        className="h-12 rounded-xl border border-game-border bg-game-surface-raised text-sm font-semibold tracking-wide text-game-ink shadow-sm hover:bg-game-surface"
                        onClick={() => setShowTakeConfirm(true)}
                        disabled={isTakingItem}
                        aria-label="Take item"
                      >
                        <ItemSprite itemId="poke-ball" alt="" width={24} height={24} />
                        <span>{isTakingItem ? 'Taking…' : 'Take'}</span>
                      </Button>
                    </div>
                  </div>
                  {showKeepNetSwap && keepNet.length >= FISHING_KEEP_NET_CAPACITY && (
                    <KeepNetSwapPicker
                      entries={keepNet}
                      disabled={isKeepingCatch}
                      onSelect={(index) => handleKeepCatch(index)}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 
          ACTION BUTTON (Fixed Bottom)
          Unified button for Cast / Hook / Try Again
      */}
      {selectedRod && phase !== 'select-rod' && phase !== 'hooked' && (
        <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-4 px-4 z-50 pb-safe pointer-events-auto">
          <Button
            size="lg"
            variant="outline"
            className={cn(
              'h-12 w-full max-w-md border border-game-border bg-game-surface-raised text-base !text-game-ink shadow-lg hover:bg-game-surface',
            )}
            onClick={
              phase === 'missed' || phase === 'early'
                ? handleRecast
                : handleAction
            }
            onTouchStart={isHeadbutt ? undefined : (e) => {
              if (phase === 'casting') return
              e.preventDefault()
              if (phase === 'missed' || phase === 'early') {
                handleRecast()
              } else {
                handleAction()
              }
            }}
            disabled={phase === 'casting'}
          >
            {phase === 'idle' && (isHeadbutt ? 'Watch the tree' : 'CAST')}
            {phase === 'casting' && '...'}
            {(phase === 'waiting' || phase === 'nibble') && (isHeadbutt ? 'Headbutt' : 'HOOK!')}
            {(phase === 'missed' || phase === 'early') && 'TRY AGAIN'}
          </Button>
        </div>
      )}

      {/* Tailwind Animations */}
      <style jsx global>{`
        @keyframes headbutt_tree_shake {
          0%, 100% { transform: rotate(-6deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes fishing_caustics {
          0%,
          100% {
            transform: translate3d(-2%, -1%, 0) scale(1.04);
            opacity: 0.5;
          }
          50% {
            transform: translate3d(2%, 1.5%, 0) scale(1.08);
            opacity: 0.82;
          }
        }
        @keyframes fishing_glint {
          0%,
          100% {
            transform: translateX(-16%) scaleX(0.72);
            opacity: 0.08;
          }
          50% {
            transform: translateX(24%) scaleX(1);
            opacity: 0.52;
          }
        }
        @keyframes fishing_ripple {
          0% {
            transform: scale(0.18);
            opacity: 0.72;
          }
          100% {
            transform: scale(1.85);
            opacity: 0;
          }
        }
        @keyframes fishing_splash {
          0% {
            transform: scale(0.35);
            opacity: 0.9;
          }
          100% {
            transform: scale(1.6);
            opacity: 0;
          }
        }
        @keyframes bob {
          0%,
          100% {
            transform: translateY(-50%) translateY(-5px);
          }
          50% {
            transform: translateY(-50%) translateY(5px);
          }
        }
        @keyframes shake {
          0%,
          100% {
            transform: translateY(-50%) rotate(-5deg);
          }
          50% {
            transform: translateY(-50%) rotate(5deg);
          }
        }
        @keyframes wave {
          0% {
            transform: translateX(0) translateZ(0) scaleY(1);
          }
          50% {
            transform: translateX(-25%) translateZ(0) scaleY(0.85);
          }
          100% {
            transform: translateX(-50%) translateZ(0) scaleY(1);
          }
        }
        @keyframes slide {
          from {
            background-position: 0 0;
          }
          to {
            background-position: 1000px 0;
          }
        }
      `}</style>
    </div>
  )
}
