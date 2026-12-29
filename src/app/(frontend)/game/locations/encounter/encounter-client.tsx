'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Backpack, Sparkles } from 'lucide-react'
import nextDynamic from 'next/dynamic'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AiOutlineLoading3Quarters as Loader2 } from 'react-icons/ai'
import { FaRunning } from 'react-icons/fa'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import type { AbilityConfig } from '@/data/abilities'
import { items } from '@/data/items'
import {
  getEncounterSecondChanceModifier,
  getTypeLureAnswerEquivalent,
  getTypeLureType,
  isEncounterItemUsableForPokemon,
  isMidEncounterUsableItem,
} from '@/data/items/types'
import { cn } from '@/lib/utils'
import type { ConfirmedGameResources } from '@/utilities/confirmed-game-resources'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import { canBeginEarlyCapture, getCaptureRingScale } from '@/utilities/pokemon/capture-timing'
import { resolveEncounterMusic } from '@/utilities/pokemon/encounter-music'
import { beginCaptureAim } from './actions/capture-aim'
import {
  getPokemonForm,
  getPokemonImageUrl,
  getPokemonSpecies,
} from '@/utilities/pokemon/pokedex'
import { RewardSummary } from '@/utilities/rewards/reward-logic'
import {
  attemptAbilityEscape,
  attemptCapture,
  completeEncounterQte,
  endSafariExpedition,
  getEncounter,
  getQuizQuestion,
  performSafariAction,
  researchEscape,
  runAway,
  submitAnswer,
  useEncounterItem as applyEncounterItem,
} from './actions'

// Dynamic import for CardDrawReveal to reduce initial bundle (framer-motion + canvas-confetti)
const CardDrawReveal = nextDynamic(
  () =>
    import('@/components/tcg/CardDrawReveal').then((mod) => mod.CardDrawReveal),
  {
    loading: () => (
      <GameLoadingState label="Preparing results" fullscreen overlay />
    ),
    ssr: false,
  },
)

import type { CaptureAnimationStatus } from '@/components/CaptureAnimation'
import { CaptureAnimation } from '@/components/CaptureAnimation'
import { MOON_STONE_EVOLVERS, ULTRA_BEASTS } from '@/data/lists/special-pokemon'
import type { Location } from '@/data/locations'
import type { TaskExitModal } from '@/data/tasks/types'
import type { TcgCard } from '@/data/tcg/types'
import type { ThrowQuality } from '@/utilities/pokemon/catch-balance'
import {
  applyCatchAbilityModifier,
  applyQuestionBonusToCatchRate,
  getBallQuestionBonus,
  getHardBallCatchRate,
  getThrowQuality,
  getThrowStageBonus,
} from '@/utilities/pokemon/catch-balance'
import type {
  EncounterQteCompletionPayload,
  PublicEncounterQte,
} from '@/utilities/pokemon/encounter-qte'
import type { FlattenedPokemon } from '@/utilities/pokemon/pokedex'
import {
  getPokemonRarityEffect,
  type PokemonRarityId,
} from '@/utilities/pokemon/rarity-effects'
import {
  canUseItemWithSkillRequirements,
  getExplorerEncounterItemLimit,
  getSkillLevel,
} from '@/utilities/skills/unlocks'
import {
  getSafariFleeChance,
  SAFARI_BASE_FLEE_RATE,
} from '@/utilities/pokemon/safari-catch'

// Dynamic import for LevelUpModal to avoid bundling canvas-confetti in initial load
const LevelUpModal = nextDynamic(
  () =>
    import('@/components/game/level-up-modal').then((mod) => mod.LevelUpModal),
  {
    loading: () => (
      <GameLoadingState label="Preparing results" fullscreen overlay />
    ),
    ssr: false,
  },
)

import { isCatchStreakMilestone } from '@/utilities/pokemon/catch-streak'
import { GameTimer } from '@/components/game/shared/game-timer'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { CaptureScene } from './_components/capture-scene'
import type { CaptureThrowPayload } from './_components/draggable-pokeball'
import { EncounterQte } from './_components/encounter-qte'
import { EncounterResults } from './_components/encounter-results'
import { ItemFlickQte } from './_components/item-flick-qte'
import { QuestionPrompt } from './_components/question-prompt'
import { SafariBallControl } from './_components/safari-ball-control'
import { AlphaIcon } from '@/components/game/shared/alpha-icon'
import { AlphaParticles } from '@/components/game/shared/alpha-particles'

interface EncounterData {
  gridAdventureContext?: {
    encounterId: string
    objectKey: string
    rollSnapshot?: number
  }
  gridAdventureReturnOutcome?: 'won'
  locationSnapshot?: import('@/data/types').Location
  locationMeta?: Pick<
    import('@/data/types').Location,
    'id' | 'name' | 'category' | 'subCategory' | 'music' | 'background' | 'levelRange'
  > | null
  pokemonId: number
  formId: string
  pokemonName: string
  isShiny: boolean
  isAlpha?: boolean
  rarity?: PokemonRarityId
  gender?: 'male' | 'female' | 'genderless'
  startTime: number
  expiry: number
  duration: number
  currentCatchRate: number
  questionsAnsweredCount: number
  captureAttempts?: number
  catchStreak?: number
  barrier?: {
    strength: number
    regeneration?: number
    active: boolean
    progress: number
  }
  fleeRate?: number
  inventory: { itemId: string; quantity: number }[]
  locationId: string
  background?: string
  encounterLevel?: number
  kidMode?: boolean
  itemsUsed?: string[]
  encounterItemId?: string
  hasCaughtEncounterSpecies?: boolean
  activeAbility?: AbilityConfig
  abilityEscapeAttempted?: boolean
  companionFormId?: string
  companionShiny?: boolean
  companionLevel?: number
  formResearchLevel?: number
  isEligibleForReplay?: boolean
  rockSmashGameId?: string
  specialEncounter?: {
    type: 'silph-scope-ghost'
    requiredItemId: string
    hasRequiredItem: boolean
    failMessage?: string
  }
  qte?: PublicEncounterQte
  encounterMode?: 'standard' | 'safari'
  safari?: {
    stage: number
    actions: number
    ballsRemaining: number
  }
}

interface Question {
  id: string
  attemptId?: string
  question: string
  options: Array<
    | string
    | {
        value: string
        label: string
        disabledUntil?: number
        highlighted?: boolean
        highlightedUntil?: number
      }
  >
}

function getBallAdjustedCatchRate(
  ballId: string,
  species: FlattenedPokemon | null,
  pokemonId: number,
  formId: string,
  locationId: string,
  currentCatchRate: number,
  turnCount: number,
  targetLevel: number,
  userActiveLevel: number | undefined,
  hasCaughtEncounterSpecies: boolean,
  isShadow: boolean,
  activeAbility?: AbilityConfig,
  sourceFormId?: string,
  extraQuestionBonus = 0,
  captureAttempt = 0,
): number {
  const hour = new Date().getHours()
  const baseRate = species?.capture_rate || 100
  const isUltraBeast = ULTRA_BEASTS.includes(pokemonId)
  const effectiveBallId = ballId === 'safari-ball' ? 'poke-ball' : ballId
  const hardCatchRate = getHardBallCatchRate({
    ballId: effectiveBallId,
    isUltraBeast,
    isShadow,
  })
  if (hardCatchRate !== undefined) return hardCatchRate
  if (ballId === 'master-ball') return 255

  const questionBonus = getBallQuestionBonus({
    ballId: effectiveBallId,
    species,
    turnCount,
    captureAttempt,
    targetLevel,
    userActiveLevel,
    isCaughtBefore: hasCaughtEncounterSpecies,
    isNight: hour >= 18 || hour < 6,
    isUltraBeast,
    isMoonStoneEvolver: MOON_STONE_EVOLVERS.includes(pokemonId),
  })

  const ballAdjustedRate = applyQuestionBonusToCatchRate(
    currentCatchRate,
    baseRate,
    questionBonus + extraQuestionBonus,
  )

  return applyCatchAbilityModifier(ballAdjustedRate, {
    activeAbility,
    formId,
    speciesId: pokemonId,
    sourceFormId,
    locationId,
    types: species?.types,
    isNight: hour >= 18 || hour < 6,
  })
}

function getEncounterItemSummary(item: (typeof items)[number]): string {
  const secondChanceModifier = getEncounterSecondChanceModifier(item)
  if (secondChanceModifier > 0) {
    return `Second Chance +${secondChanceModifier}%`
  }

  if (getTypeLureType(item.id)) {
    return `Catch Chance +${getTypeLureAnswerEquivalent(item.id)}x`
  }

  if (item.id === 'chaos-stone') return 'Random catch effect'
  if (item.id === 'escape-rope') return 'Escape safely'

  return item.description
}

function isExpiredEncounterResponse(result: any) {
  return (
    !!result?.encounterExpired ||
    result?.error === 'Encounter expired or invalid' ||
    result?.message === 'Encounter expired or invalid'
  )
}

function shouldEnterCaptureFromResponse(result: any) {
  return (
    !!result?.enterCapture ||
    result?.error === 'Time is up!' ||
    result?.message === 'Time is up!'
  )
}

// ---------------------------------------------------------------------------
// CatchRateRing — animated SVG arc progress ring
// ---------------------------------------------------------------------------
function CatchRateRing({ percentage }: { percentage: number }) {
  const size = 52
  const stroke = 4
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (percentage / 100) * circ

  const color =
    percentage >= 67
      ? '#22c55e' // green
      : percentage >= 34
        ? '#f59e0b' // amber
        : '#ef4444' // red

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#27272a"
          strokeWidth={stroke}
        />
        {/* Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 0.4s ease, stroke 0.4s ease',
          }}
        />
      </svg>
      {/* Label */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[10px] font-bold leading-none" style={{ color }}>
          {percentage}%
        </span>
      </div>
    </div>
  )
}

function getSafariChanceTone(percentage: number, lowerIsBetter = false) {
  const favorableChance = lowerIsBetter ? 100 - percentage : percentage
  if (favorableChance >= 67) {
    return {
      accent: '#5f794f',
      track: 'rgb(95 121 79 / 0.18)',
    }
  }
  if (favorableChance >= 34) {
    return {
      accent: '#287f7a',
      track: 'rgb(40 127 122 / 0.18)',
    }
  }
  return {
      accent: '#9a4337',
      track: 'rgb(154 67 55 / 0.18)',
  }
}

function SafariChanceCircle({
  percentage,
  label,
  icon,
  lowerIsBetter = false,
}: {
  percentage: number
  label: string
  icon: ReactNode
  lowerIsBetter?: boolean
}) {
  const safePercentage = Math.max(0, Math.min(100, percentage))
  const tone = getSafariChanceTone(safePercentage, lowerIsBetter)

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div
        className="relative flex size-36 items-center justify-center rounded-full p-1.5 shadow-[0_10px_24px_rgba(75,62,39,0.14)] sm:size-44"
        style={{
          background: `conic-gradient(from -90deg, ${tone.accent} 0 ${safePercentage}%, ${tone.track} ${safePercentage}% 100%)`,
        }}
      >
        <div className="flex size-full flex-col items-center justify-center rounded-full border border-game-border/50 bg-game-canvas/90 text-game-ink backdrop-blur-sm">
          <div className="flex size-16 items-center justify-center sm:size-20">
            {icon}
          </div>
          <span
            className="font-mono text-sm font-black tabular-nums sm:text-base"
            style={{ color: tone.accent }}
          >
            {safePercentage}%
          </span>
        </div>
      </div>
      <span className="text-center text-[10px] font-black uppercase tracking-[0.14em] text-game-muted sm:text-xs">
        {label}
      </span>
    </div>
  )
}

function SafariOdds({
  catchChance,
  fleeChance,
  formId,
  pokemonName,
  rarity,
  shiny,
  gender,
}: {
  catchChance: number
  fleeChance: number
  formId: string
  pokemonName: string
  rarity?: PokemonRarityId
  shiny?: boolean
  gender?: 'male' | 'female' | 'genderless'
}) {
  return (
    <section
      className="flex min-h-0 w-full flex-1 items-center justify-center px-2 py-4 sm:px-4"
      aria-label={`Catch chance ${catchChance} percent. Flee chance ${fleeChance} percent.`}
    >
      <div className="grid w-full max-w-md grid-cols-2 gap-4 sm:gap-8">
        <SafariChanceCircle
          percentage={catchChance}
          label="Catch chance"
          icon={
            <ItemSprite
              itemId="safari-ball"
              alt=""
              width={72}
              height={72}
              className="size-14 object-contain pixelated sm:size-16"
            />
          }
        />
        <SafariChanceCircle
          percentage={fleeChance}
          label="Flee chance"
          lowerIsBetter
          icon={
            <PokemonRaritySprite
              formId={formId}
              view="home"
              rarity={rarity}
              shiny={shiny}
              female={gender === 'female'}
              alt={pokemonName}
              className="size-16 sm:size-20"
              imageClassName="drop-shadow-xl"
              sizes="80px"
            />
          }
        />
      </div>
    </section>
  )
}

const GLITCH_LINES = [
  'Y00U BETTER LEAAAAAVE!',
  'R//U//N//R//U//N',
  'GEEEET OUUUUUUT!',
  'R//U//N//R//U//N',
  'PAAAAAAAAAAAAIN',
]

function SilphScopeGhostSequence({ stage }: { stage: 'glitch' | 'black' }) {
  return (
    <div className="absolute inset-0 z-[80] overflow-hidden bg-zinc-950 text-violet-200 pointer-events-auto">
      {stage === 'glitch' ? (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.24),transparent_62%)]" />
          <div className="absolute inset-0 opacity-35 bg-[linear-gradient(rgba(192,132,252,0.12)_50%,transparent_50%)] bg-[length:100%_6px]" />
          {Array.from({ length: 34 }).map((_, index) => (
            <motion.div
              key={index}
              className="absolute h-px bg-violet-400/45"
              style={{
                top: `${(index * 37) % 100}%`,
                left: `${(index * 19) % 80}%`,
                width: `${18 + (index % 5) * 12}%`,
              }}
              animate={{
                x: [0, index % 2 === 0 ? 28 : -28, 0],
                opacity: [0.15, 0.9, 0.2],
              }}
              transition={{
                duration: 0.35 + (index % 4) * 0.08,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          ))}
          <div className="relative z-10 flex h-full flex-col">
            <div className="h-[28%] flex items-center justify-center">
              <motion.div
                className="font-mono text-5xl font-black tracking-[0.35em] text-fuchsia-300/35 blur-[1px]"
                animate={{
                  x: [-12, 10, -5, 14],
                  y: [0, -4, 3, 0],
                  opacity: [0.18, 0.75, 0.28, 0.6],
                }}
                transition={{ duration: 0.18, repeat: Infinity }}
              >
                ?#?%
              </motion.div>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-3 p-4">
              <motion.div
                className="rounded-3xl border border-fuchsia-400/35 bg-black/75 px-4 py-6 text-center shadow-[0_0_44px_rgba(168,85,247,0.32)]"
                animate={{
                  x: [-4, 5, -9, 2],
                  skewX: [-4, 3, -2, 0],
                  filter: ['blur(0px)', 'blur(1px)', 'blur(0px)'],
                }}
                transition={{ duration: 0.16, repeat: Infinity }}
              >
                <span className="font-mono text-xl font-black uppercase tracking-widest text-fuchsia-100">
                  W#@T !5 T_H@T??!
                </span>
              </motion.div>
              {GLITCH_LINES.slice(0, 5).map((line, index) => (
                <motion.div
                  key={line}
                  className="rounded-2xl border border-violet-400/25 bg-zinc-950/90 px-4 py-4 font-mono text-sm font-black uppercase tracking-[0.25em] text-violet-200 shadow-[inset_0_0_22px_rgba(88,28,135,0.45)]"
                  animate={{
                    x: index % 2 === 0 ? [-18, 22, -6] : [16, -20, 7],
                    opacity: [0.45, 1, 0.35],
                    filter: ['blur(0px)', 'blur(2px)', 'blur(0.5px)'],
                  }}
                  transition={{
                    duration: 0.2 + index * 0.03,
                    repeat: Infinity,
                  }}
                >
                  {line}
                </motion.div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <motion.div
          className="absolute inset-0 flex items-center justify-center bg-black"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
        />
      )}
    </div>
  )
}

export default function EncounterPage() {
  const [sessionKey, setSessionKey] = useState(0)
  const replayEncounter = useCallback(() => {
    setSessionKey((key) => key + 1)
  }, [])

  return <EncounterPageSession key={sessionKey} onReplay={replayEncounter} />
}

function EncounterPageSession({ onReplay }: { onReplay: () => void }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnPathParam = searchParams.get('returnTo')
  const requestedReturnPath =
    returnPathParam?.startsWith('/') && !returnPathParam.startsWith('//')
      ? returnPathParam
      : null
  const { user, refreshUser, applyConfirmedResources } = useUser()
  const [encounter, setEncounter] = useState<EncounterData | null>(null)
  const returnPath =
    (encounter?.gridAdventureContext
      ? `/game/games/grid-puzzle?gridReturn=1&gameId=${encodeURIComponent(encounter.gridAdventureContext.encounterId)}`
      : requestedReturnPath)
  const [loading, setLoading] = useState(true)
  const [timeLeft, setTimeLeft] = useState(0)
  const [phase, setPhase] = useState<'quiz' | 'safari' | 'capture' | 'result'>(
    'quiz',
  )
  // An early aim is just a view of the existing quiz phase, not a free escape.
  const [earlyAimOpen, setEarlyAimOpen] = useState(false)
  const earlyAimActive = phase === 'quiz' && earlyAimOpen
  const captureView = phase === 'capture' || earlyAimActive
  const earlyAimOpenedRef = useRef(false)
  const [catchRate, setCatchRate] = useState(0)
  const [currentLocation, setCurrentLocation] = useState<Pick<
    Location,
    | 'id'
    | 'name'
    | 'category'
    | 'subCategory'
    | 'music'
    | 'background'
    | 'levelRange'
  > | null>(null)

  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
  const [questionLoading, setQuestionLoading] = useState(false)
  const [answerStatus, setAnswerStatus] = useState<
    'correct' | 'incorrect' | null
  >(null)
  const [submittingAnswer, setSubmittingAnswer] = useState(false)
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    null,
  )
  const [hasRevealedName, setHasRevealedName] = useState(false)

  const [captureResult, setCaptureResult] = useState<{
    success: boolean
    caught: boolean
    pokemonName?: string
    resultMessage?: string
    rewards?: RewardSummary
    messages?: string[]
    failMessage?: string
    encounterFailed?: boolean
    safariRetry?: boolean
    secondChance?: boolean
    keepNetLost?: boolean
    throwQuality?: ThrowQuality
    throwStageBonus?: number
    formId?: string
    pokemonId?: number
    expeditionProgress?: {
      expeditionId: string
      expeditionName: string
      currentStep: number
      totalSteps: number
      losses: number
      maxLosses: number
      livesLeft: number
      canFail?: boolean
      status: 'active' | 'ready_to_claim' | 'failed'
      progressed: boolean
    }
  } | null>(null)

  const [showLevelUpModal, setShowLevelUpModal] = useState(false)
  const [taskExitModalData, setTaskExitModalData] =
    useState<TaskExitModal | null>(null)
  const [showTaskExitModal, setShowTaskExitModal] = useState(false)
  const [researchBreakthroughsToReveal, setResearchBreakthroughsToReveal] =
    useState<any[]>([])
  const [currentResearchBreakthrough, setCurrentResearchBreakthrough] =
    useState<any | null>(null)

  const [showCaptureAnimation, setShowCaptureAnimation] = useState(false)
  const [captureAnimationData, setCaptureAnimationData] = useState<{
    ballId: string
    status: CaptureAnimationStatus
    caught?: boolean
    encounterFailed?: boolean
    safariRetry?: boolean
    failMessage?: string
    pokemonName?: string
    resultMessage?: string
    rewards?: RewardSummary
    messages?: string[]
    secondChance?: boolean
    keepNetLost?: boolean
    throwQuality?: ThrowQuality
    throwStageBonus?: number
    expeditionProgress?: {
      expeditionId: string
      expeditionName: string
      currentStep: number
      totalSteps: number
      losses: number
      maxLosses: number
      livesLeft: number
      canFail?: boolean
      status: 'active' | 'ready_to_claim' | 'failed'
      progressed: boolean
    }
    throwFrom?: { x: number; y: number }
    throwTarget?: { x: number; y: number }
  } | null>(null)
  const [hasAttemptedCapture, setHasAttemptedCapture] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [captureBallContacted, setCaptureBallContacted] = useState(false)
  const [throwFeedback, setThrowFeedback] = useState<{
    id: number
    quality: ThrowQuality
  } | null>(null)

  const [showCardReveal, setShowCardReveal] = useState(false)
  const [cardsToReveal, setCardsToReveal] = useState<TcgCard[]>([])

  const [showItemsModal, setShowItemsModal] = useState(false)
  const [usingItem, setUsingItem] = useState(false)
  const [ghostStage, setGhostStage] = useState<'glitch' | 'black'>('glitch')
  const [activeQte, setActiveQte] = useState<PublicEncounterQte | null>(null)
  const [submittingQte, setSubmittingQte] = useState(false)
  const [submittingSafariAction, setSubmittingSafariAction] = useState(false)
  const [captureRingScale, setCaptureRingScale] = useState(1)
  const [captureAimReady, setCaptureAimReady] = useState(false)
  const captureTimingRef = useRef<{ id: string; age: number; receivedAt: number } | null>(null)
  const captureInFlightRef = useRef(false)
  const pokemonTargetRef = useRef<HTMLDivElement | null>(null)
  const ghostSequenceStartedRef = useRef(false)
  const expiredExitStartedRef = useRef(false)
  const answerFeedbackTimeoutRef = useRef<number | null>(null)

  const clearAnswerFeedbackTimer = useCallback(() => {
    if (answerFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(answerFeedbackTimeoutRef.current)
      answerFeedbackTimeoutRef.current = null
    }
  }, [])

  // Ball selection state
  // Filter balls to only show those the user has in inventory
  const balls = encounter
    ? encounter.encounterMode === 'safari'
      ? items.filter(
          (i) =>
            i.id === 'safari-ball' &&
            canUseItemWithSkillRequirements(i, user?.skills) &&
            (encounter.safari?.ballsRemaining || 0) > 0,
        )
      : items.filter(
          (i) =>
            i.category === 'ball' &&
            canUseItemWithSkillRequirements(i, user?.skills) &&
            (encounter.inventory.find((inv) => inv.itemId === i.id)?.quantity ||
              0) > 0,
        )
    : []

  const species = encounter
    ? getPokemonForm(encounter.formId) || getPokemonSpecies(encounter.pokemonId)
    : null
  const maxEncounterItems = getExplorerEncounterItemLimit(
    getSkillLevel(user?.skills, 'catching'),
  )
  const encounterItemsUsed = encounter?.itemsUsed?.length || 0
  const encounterItemsRemaining = Math.max(
    0,
    maxEncounterItems - encounterItemsUsed,
  )

  const [selectedBallIndex, setSelectedBallIndex] = useState(0)

  // Audio from context
  const { playSfx, playMusic, stopMusic } = useAudioActions()
  const startLocationMusic = useCallback(() => {
    if (!currentLocation) return
    playMusic(resolveEncounterMusic(currentLocation, encounter?.isAlpha === true), {
      loop: true,
      volume: 0.3,
    })
  }, [currentLocation, encounter?.isAlpha, playMusic])

  const exitExpiredEncounter = useCallback(
    (result?: any) => {
      if (expiredExitStartedRef.current) return
      expiredExitStartedRef.current = true
      toast.error(result?.error || result?.message || 'Encounter expired')
      setActiveQte(null)
      setCurrentQuestion(null)
      setSelectedOptionIndex(null)
      setAnswerStatus(null)
      clearAnswerFeedbackTimer()
      setSubmittingAnswer(false)
      setShowItemsModal(false)
      setShowCaptureAnimation(false)
      setCaptureAnimationData(null)
      setCaptureBallContacted(false)
      setThrowFeedback(null)
      setIsCapturing(false)
      setHasAttemptedCapture(false)
      setSubmittingQte(false)
      setUsingItem(false)
      setSubmittingSafariAction(false)
      setEncounter(null)
      setLoading(true)
      stopMusic({ fade: true })
      if (returnPath) {
        const separator = returnPath.includes('?') ? '&' : '?'
        const outcome = encounter?.gridAdventureReturnOutcome || 'lost'
        router.replace(`${returnPath}${separator}outcome=${outcome}`)
      } else {
        router.replace('/game/explore')
      }
    },
    [clearAnswerFeedbackTimer, encounter?.gridAdventureReturnOutcome, returnPath, router, stopMusic],
  )

  const enterCaptureFromTimeUp = useCallback(() => {
    setActiveQte(null)
    setCurrentQuestion(null)
    setSelectedOptionIndex(null)
    setAnswerStatus(null)
    clearAnswerFeedbackTimer()
    setSubmittingAnswer(false)
    setShowItemsModal(false)
    setSubmittingQte(false)
    setUsingItem(false)
    setTimeLeft(0)
    setPhase('capture')
  }, [clearAnswerFeedbackTimer])

  // Start music on mount
  useEffect(() => {
    if (!currentLocation) return
    startLocationMusic()
  }, [
    currentLocation?.id,
    currentLocation?.music,
    currentLocation?.subCategory,
    startLocationMusic,
  ])

  // Stop music when encounter ends
  useEffect(() => {
    if (phase === 'result') {
      stopMusic({ fade: true })
    }
  }, [phase, stopMusic])

  useEffect(() => {
    return () => clearAnswerFeedbackTimer()
  }, [clearAnswerFeedbackTimer])

  // Helper functions using audio context
  const playSelectSfx = () => playSfx('select')
  const playGoodSfx = () => playSfx('good')
  const playBadSfx = () => playSfx('bad')

  useEffect(() => {
    if (!isCapturing) captureInFlightRef.current = false
    const isCaptureAimPhase =
      captureView ||
      (phase === 'safari' && encounter?.encounterMode === 'safari')
    if (
      !isCaptureAimPhase ||
      showCaptureAnimation ||
      isCapturing
    ) {
      setCaptureRingScale(1)
      setCaptureAimReady(false)
      captureTimingRef.current = null
      return
    }

    let frame = 0
    let disposed = false
    const tick = () => {
      const timing = captureTimingRef.current
      if (disposed || !timing) return
      const elapsed = timing.age + performance.now() - timing.receivedAt
      setCaptureRingScale(getCaptureRingScale(elapsed))
      frame = window.requestAnimationFrame(tick)
    }
    void (async () => {
      const response = await recoverGameAction(
        () => beginCaptureAim(earlyAimActive ? 'early' : undefined),
        'Unable to prepare this throw. Retry to aim.',
        // A timer expiry can legitimately prevent early aiming; the natural
        // capture view will prepare its own challenge without a restart prompt.
        (value) => value.success || earlyAimActive ? undefined : value.error || 'Unable to prepare this throw.',
      )
      if (!disposed && earlyAimActive && !response.success) {
        setEarlyAimOpen(false)
        return
      }
      if (disposed || !response.success || !response.timing) return
      captureTimingRef.current = { id: response.timing.id, age: response.timing.serverNow - response.timing.startedAt, receivedAt: performance.now() }
      setCaptureAimReady(true)
      frame = window.requestAnimationFrame(tick)
    })()
    return () => { disposed = true; window.cancelAnimationFrame(frame) }
  }, [
    encounter?.currentCatchRate,
    encounter?.encounterMode,
    encounter?.safari?.actions,
    captureView,
    earlyAimActive,
    hasAttemptedCapture,
    isCapturing,
    phase,
    showCaptureAnimation,
  ])

  useEffect(() => {
    const init = async () => {
      const data = await getEncounter()
      if (!data) {
        router.replace('/game/explore')
        return
      }
      setEncounter(data)
      const location = data.locationSnapshot || data.locationMeta
      setCurrentLocation(location || null)
      setCatchRate(data.currentCatchRate)
      setActiveQte(data.qte || null)
      setLoading(false)
      if (data.encounterMode === 'safari') {
        setPhase('safari')
        setHasRevealedName(true)
        return
      }
      if (
        data.specialEncounter?.type !== 'silph-scope-ghost' ||
        data.specialEncounter.hasRequiredItem
      ) {
        loadNextQuestion(data.pokemonId, data.kidMode, data.formId)
      }
    }
    init()
  }, [router])

  const isSilphScopeGhostLocked =
    encounter?.specialEncounter?.type === 'silph-scope-ghost' &&
    !encounter.specialEncounter.hasRequiredItem

  useEffect(() => {
    if (
      !isSilphScopeGhostLocked ||
      !encounter ||
      ghostSequenceStartedRef.current
    ) {
      return
    }

    ghostSequenceStartedRef.current = true
    const blackTimer = window.setTimeout(() => {
      setGhostStage('black')
      playBadSfx()
    }, 2800)
    const failTimer = window.setTimeout(async () => {
      let expeditionProgress: any
      try {
        const result = await runAway()
        expeditionProgress = (result as any)?.expeditionProgress
      } catch (error) {
        console.error('[Encounter] Failed to clear ghost encounter:', error)
      }
      setCaptureResult({
        success: true,
        caught: false,
        failMessage:
          encounter.specialEncounter?.failMessage ||
          'The ghostly presence forced you away.',
        pokemonName: 'Ghost',
        expeditionProgress,
      })
      setPhase('result')
    }, 3700)

    return () => {
      window.clearTimeout(blackTimer)
      window.clearTimeout(failTimer)
    }
  }, [isSilphScopeGhostLocked, encounter])

  useEffect(() => {
    if (!encounter || encounter.encounterMode === 'safari') {
      setTimeLeft(0)
      return
    }

    const interval = setInterval(() => {
      const now = Date.now()
      const remaining = Math.max(0, Math.ceil((encounter.expiry - now) / 1000))
      setTimeLeft(remaining)

      if (remaining <= 0 && (phase === 'quiz' || phase === 'safari')) {
        if (
          phase === 'safari' &&
          (encounter.safari?.ballsRemaining || 0) <= 0
        ) {
          setPhase('safari')
        } else {
          setPhase('capture')
        }
      }
    }, 100)

    return () => clearInterval(interval)
  }, [encounter, phase])

  const loadNextQuestion = async (
    pokemonId: number,
    kidMode?: boolean,
    formId?: string,
  ) => {
    setQuestionLoading(true)
    const q = await getQuizQuestion(pokemonId, kidMode, formId)
    if (q) {
      clearAnswerFeedbackTimer()
      setAnswerStatus(null)
      setSelectedOptionIndex(null)
      setCurrentQuestion(q)
    }
    setQuestionLoading(false)
  }

  const handleSafariAction = useCallback(
    async (action: 'feed' | 'tamato') => {
      if (!encounter || submittingSafariAction) return
      setSubmittingSafariAction(true)
      playSelectSfx()
      try {
        const response = await performSafariAction(action, crypto.randomUUID())
        if (response.success) {
          if (response.encounterFailed) {
            playBadSfx()
            setCaptureResult({
              success: true,
              caught: false,
              failMessage: response.failMessage,
              pokemonName: encounter.pokemonName,
              formId: response.formId,
              pokemonId: response.pokemonId,
              expeditionProgress: response.expeditionProgress,
            })
            setPhase('result')
            return
          }

          playGoodSfx()
          setCatchRate(response.newCatchRate)
          setEncounter((current) =>
            current
              ? {
                  ...current,
                  currentCatchRate: response.newCatchRate,
                  fleeRate: response.fleeRate,
                  safari: response.safari,
                }
              : current,
          )
        } else if (shouldEnterCaptureFromResponse(response)) {
          setPhase('capture')
        } else if (isExpiredEncounterResponse(response)) {
          exitExpiredEncounter(response)
        } else {
          toast.error(response.error || 'That action failed.')
        }
      } finally {
        setSubmittingSafariAction(false)
      }
    },
    [encounter, exitExpiredEncounter, submittingSafariAction],
  )

  const handleEndSafariExpedition = useCallback(async () => {
    if (submittingSafariAction) return
    setSubmittingSafariAction(true)
    try {
      const response = await endSafariExpedition()
      if (!response.success) {
        if (response.message === 'No active expedition is available.') {
          exitExpiredEncounter(response)
          return
        }
        toast.error(response.message || 'Unable to end the expedition.')
        return
      }

      setCaptureResult({
        success: true,
        caught: false,
        failMessage: 'The expedition ended after you ran out of Safari Balls.',
        pokemonName: encounter?.pokemonName,
        expeditionProgress: response.expedition,
      })
      setPhase('result')
    } finally {
      setSubmittingSafariAction(false)
    }
  }, [encounter?.pokemonName, exitExpiredEncounter, submittingSafariAction])

  const showBundledNextQuestion = useCallback(
    (question: Question) => {
      clearAnswerFeedbackTimer()
      answerFeedbackTimeoutRef.current = window.setTimeout(() => {
        setCurrentQuestion(question)
        setQuestionLoading(false)
        setAnswerStatus(null)
        setSelectedOptionIndex(null)
        answerFeedbackTimeoutRef.current = null
      }, 300)
    },
    [clearAnswerFeedbackTimer],
  )

  const applyPromptResult = useCallback(
    (result: any) => {
      if (!encounter) return false

      const hasQtePayload = Object.hasOwn(result, 'qte')
      setEncounter((prev) =>
        prev
          ? {
              ...prev,
              currentCatchRate: result.newCatchRate ?? prev.currentCatchRate,
              questionsAnsweredCount: (prev.questionsAnsweredCount || 0) + 1,
              barrier:
                result.barrier !== undefined
                  ? result.barrier || undefined
                  : prev.barrier,
              expiry: result.newExpiry ?? prev.expiry,
              duration: result.newExpiry
                ? Math.floor((result.newExpiry - prev.startTime) / 1000)
                : prev.duration,
              qte: hasQtePayload ? result.qte || undefined : prev.qte,
            }
          : prev,
      )
      if (hasQtePayload) {
        setActiveQte(result.qte || null)
        if (result.qte) {
          setCurrentQuestion(null)
        }
      }

      if (result.encounterFailed) {
        playBadSfx()
        setAnswerStatus('incorrect')
        setCaptureResult({
          success: true,
          caught: false,
          failMessage: result.failMessage || 'The encounter was lost.',
          pokemonName: encounter.pokemonName,
          formId: result.formId,
          pokemonId: result.pokemonId,
          expeditionProgress: result.expeditionProgress,
        })
        if (result.abilityLost) {
          void refreshUser(true, ['pokemon', 'abilityDex']).catch(() => {})
        }
        setPhase('result')
        return false
      }

      if (result.correct) {
        playGoodSfx()
        setAnswerStatus('correct')
        setHasRevealedName(true)
        if (result.newCatchRate !== undefined) {
          setCatchRate(result.newCatchRate)
          if (result.newCatchRate >= 255) {
            setPhase('capture')
          }
        }
        if (result.abilityMessage) {
          toast.success(result.abilityMessage)
        }
      } else {
        playBadSfx()
        setAnswerStatus('incorrect')
        if (result.newCatchRate !== undefined) {
          setCatchRate(result.newCatchRate)
        }
      }

      clearAnswerFeedbackTimer()
      answerFeedbackTimeoutRef.current = window.setTimeout(() => {
        setAnswerStatus(null)
        setSelectedOptionIndex(null)
        answerFeedbackTimeoutRef.current = null
      }, 600)

      return !result.qte && (result.newCatchRate ?? 0) < 255
    },
    [clearAnswerFeedbackTimer, encounter, refreshUser],
  )

  const handleAnswer = useCallback(
    async (answer: string, idx: number) => {
      if (!currentQuestion || !encounter || submittingAnswer) return

      setSelectedOptionIndex(idx)
      setSubmittingAnswer(true)
      try {
        const result = await submitAnswer(
          currentQuestion.id,
          answer,
          currentQuestion.attemptId,
          idx,
        )
        if (result.success) {
          const shouldLoadQuestion = applyPromptResult(result)
          if (shouldLoadQuestion) {
            if ((result as any).nextQuestion) {
              showBundledNextQuestion((result as any).nextQuestion)
            } else {
              loadNextQuestion(
                encounter.pokemonId,
                encounter.kidMode,
                encounter.formId,
              )
            }
          }
        } else if (shouldEnterCaptureFromResponse(result)) {
          enterCaptureFromTimeUp()
        } else if (isExpiredEncounterResponse(result)) {
          exitExpiredEncounter(result)
        } else {
          setSelectedOptionIndex(null)
          toast.error((result as any).error || 'Failed to submit answer')
        }
      } finally {
        setSubmittingAnswer(false)
      }
    },
    [
      applyPromptResult,
      currentQuestion,
      encounter,
      enterCaptureFromTimeUp,
      exitExpiredEncounter,
      showBundledNextQuestion,
      submittingAnswer,
    ],
  )

  const handleCapture = useCallback(
    async (throwInput: CaptureThrowPayload) => {
      if (isCapturing || captureInFlightRef.current) return
      const ball = balls[selectedBallIndex]
      if (!ball) return
      captureInFlightRef.current = true
      const timing = captureTimingRef.current
      const proof = timing ? { challengeId: timing.id, elapsedMs: Math.round(timing.age + performance.now() - timing.receivedAt) } : undefined
      const actionId = crypto.randomUUID()

      // Play select sound effect
      playSelectSfx()

      setIsCapturing(true)
      setHasAttemptedCapture(true)
      setCaptureBallContacted(false)
      setThrowFeedback({
        id: Date.now(),
        quality: getThrowQuality(throwInput),
      })
      setCaptureAnimationData({
        ballId: ball.id,
        status: 'pending',
        throwQuality: getThrowQuality(throwInput),
        throwFrom: throwInput.visual.from,
        throwTarget: throwInput.visual.target,
      })
      setShowCaptureAnimation(true)

      try {
        const result = await recoverGameAction(() => attemptCapture(ball.id, { timing: proof }, actionId), 'The throw result could not be confirmed. Retry this same throw.')
        if ('code' in result && result.code === 'ENCOUNTER_RESTORED') { window.location.reload(); return }
        if ('code' in result && result.code === 'CAPTURE_TIMING_INVALID' && 'noCharge' in result && result.noCharge) {
          setShowCaptureAnimation(false)
          setCaptureAnimationData(null)
          setIsCapturing(false)
          setHasAttemptedCapture(false)
          toast.error('Throw timing was interrupted. Aim again; no Poké Ball was used.')
          return
        }
        if (result.success && 'caught' in result) {
          const captureData = result as {
            success: boolean
            caught: boolean
            pokemonName?: string
            resultMessage?: string
            rewards?: RewardSummary
            messages?: string[]
            failMessage?: string
            secondChance?: boolean
            catchStreak?: number
            keepNetLost?: boolean
            throwQuality?: ThrowQuality
            throwStageBonus?: number
            confirmedResources?: ConfirmedGameResources
            expeditionProgress?: {
              expeditionId: string
              expeditionName: string
              currentStep: number
              totalSteps: number
              losses: number
              maxLosses: number
              livesLeft: number
              canFail?: boolean
              status: 'active' | 'ready_to_claim' | 'failed'
              progressed: boolean
            }
          }
          if (captureData.confirmedResources) {
            void applyConfirmedResources(captureData.confirmedResources).catch(console.error)
          }
          if (captureData.secondChance) {
            setEncounter((current) => current ? {
              ...current,
              captureAttempts: (current.captureAttempts || 0) + 1,
              catchStreak: captureData.catchStreak ?? current.catchStreak,
            } : current)
          }
          setCaptureAnimationData((current) => ({
            ballId: current?.ballId || ball.id,
            status: captureData.caught ? 'caught' : 'failed',
            caught: captureData.caught,
            pokemonName: captureData.pokemonName,
            resultMessage: captureData.resultMessage,
            rewards: captureData.rewards,
            messages: captureData.messages,
            encounterFailed: (captureData as any).encounterFailed,
            safariRetry: (captureData as any).safariRetry,
            failMessage: captureData.failMessage,
            secondChance: captureData.secondChance,
            keepNetLost: captureData.keepNetLost,
            throwQuality: captureData.throwQuality,
            throwStageBonus: captureData.throwStageBonus,
            expeditionProgress: captureData.expeditionProgress,
            throwFrom: current?.throwFrom ?? throwInput.visual.from,
            throwTarget: current?.throwTarget ?? throwInput.visual.target,
          }))
          // The confirmed bag balance is visible now; other data refreshes on return.

          // Check for card rewards
          const rewards = captureData.rewards
          if (rewards && rewards.cards.length > 0) {
            // Map RewardSummary cards to TcgCard format for display
            // We might need to fetch full card data if RewardSummary doesn't have enough
            // But for now let's try to map what we have
            const cards = rewards.cards.map((c) => ({
              id: c.id,
              name: c.name,
              images: c.images || { small: '', large: '' },
              rarity: c.rarity || 'Common',
              // Fill other required TcgCard fields with defaults/placeholders
              number: '',
              artist: null,
              supertype: 'Pokémon',
              subtypes: [],
              nationalPokedexNumbers: [],
              isNew: c.isNew,
            })) as TcgCard[]
            setCardsToReveal(cards)
          }
        } else {
          if (isExpiredEncounterResponse(result)) {
            exitExpiredEncounter(result)
            return
          }
          toast.error(result.message || 'Capture failed')
          setCaptureAnimationData((current) =>
            current
              ? { ...current, status: 'error', caught: false }
              : {
                  ballId: ball.id,
                  status: 'error',
                  caught: false,
                  throwFrom: throwInput.visual.from,
                  throwTarget: throwInput.visual.target,
                },
          )
        }
      } catch (error) {
        // Log errors only in development
        if (process.env.NODE_ENV === 'development') {
          console.error(error)
        }
        toast.error('An error occurred')
        setCaptureAnimationData((current) =>
          current
            ? { ...current, status: 'error', caught: false }
            : {
                ballId: ball.id,
                status: 'error',
                caught: false,
                throwFrom: throwInput.visual.from,
                throwTarget: throwInput.visual.target,
              },
        )
      }
    },
    [isCapturing, balls, selectedBallIndex, exitExpiredEncounter, applyConfirmedResources],
  )

  const handleQteComplete = useCallback(
    async (payload: EncounterQteCompletionPayload) => {
      if (!activeQte || submittingQte) return
      setSubmittingQte(true)
      try {
        const response = await recoverGameAction(() => completeEncounterQte(activeQte.id, payload), 'The encounter action could not be confirmed. Retry this same action.')
        if (response.success) {
          setActiveQte(null)
          const shouldLoadQuestion = applyPromptResult(response)
          if (shouldLoadQuestion && encounter) {
            if ((response as any).nextQuestion) {
              showBundledNextQuestion((response as any).nextQuestion)
            } else {
              loadNextQuestion(
                encounter.pokemonId,
                encounter.kidMode,
                encounter.formId,
              )
            }
          }
        } else if (shouldEnterCaptureFromResponse(response)) {
          enterCaptureFromTimeUp()
        } else if (isExpiredEncounterResponse(response)) {
          exitExpiredEncounter(response)
        } else {
          setActiveQte(null)
        }
      } finally {
        setSubmittingQte(false)
      }
    },
    [
      activeQte,
      applyPromptResult,
      encounter,
      enterCaptureFromTimeUp,
      exitExpiredEncounter,
      showBundledNextQuestion,
      submittingQte,
    ],
  )

  const handleCaptureAnimationComplete = useCallback(
    (rewards?: RewardSummary) => {
      setShowCaptureAnimation(false)
      if (captureAnimationData?.status === 'error') {
        setHasAttemptedCapture(false)
        setCaptureAnimationData(null)
        setCaptureBallContacted(false)
        setThrowFeedback(null)
        setIsCapturing(false)
        return
      }

      if (!captureAnimationData?.caught && captureAnimationData?.secondChance) {
        if (captureAnimationData.keepNetLost) {
          toast.error('Your keep net was lost. The Pokémon stayed nearby; try again.')
        } else {
          toast.success('The Pokemon stayed nearby. Try again!')
        }
        setHasAttemptedCapture(false)
        setCaptureAnimationData(null)
        setCaptureBallContacted(false)
        setThrowFeedback(null)
        setIsCapturing(false)
        void getEncounter().then((latest) => {
          if (latest) {
            setEncounter(latest)
            setCatchRate(latest.currentCatchRate)
          }
        })
        return
      }

      if (!captureAnimationData?.caught && captureAnimationData?.safariRetry) {
        if (captureAnimationData.keepNetLost) {
          toast.error('Your keep net was lost. The Pokémon stayed nearby; try again.')
        } else {
          toast.success('The Pokémon stayed nearby. You can try again.')
        }
        setHasAttemptedCapture(false)
        setCaptureAnimationData(null)
        setCaptureBallContacted(false)
        setThrowFeedback(null)
        setIsCapturing(false)
        void getEncounter().then((latest) => {
          if (latest) {
            setEncounter(latest)
            setCatchRate(latest.currentCatchRate)
            setPhase('safari')
          }
        })
        return
      }

      setCaptureResult({
        success: true,
        caught: captureAnimationData?.caught || false,
        pokemonName: captureAnimationData?.pokemonName,
        resultMessage: captureAnimationData?.resultMessage,
        rewards,
        messages: captureAnimationData?.messages,
        failMessage:
          captureAnimationData?.failMessage ||
          (captureAnimationData?.keepNetLost
            ? 'The Pokémon got away. Your keep net was lost.'
            : undefined),
        encounterFailed: captureAnimationData?.encounterFailed,
        secondChance: captureAnimationData?.secondChance,
        expeditionProgress: captureAnimationData?.expeditionProgress,
      })

      if (rewards?.levelUp) {
        setShowLevelUpModal(true)
      }

      const rewardTaskExitModal =
        rewards?.taskExitModals && rewards.taskExitModals.length > 0
          ? rewards.taskExitModals[0]
          : null

      if (rewardTaskExitModal) {
        setTaskExitModalData(rewardTaskExitModal)
        if (cardsToReveal.length === 0) {
          setShowTaskExitModal(true)
        }
      } else if (rewards?.tasksCompleted && rewards.tasksCompleted.length > 0) {
        const completedIds = rewards.tasksCompleted.map((entry: any) =>
          String(entry.id),
        )
        const shouldOpenImmediately = cardsToReveal.length === 0
        void import('@/data/tasks').then(({ getTaskById }) => {
          for (const taskId of completedIds) {
            const task = getTaskById(taskId)
            if (task?.exitModal) {
              setTaskExitModalData(task.exitModal)
              if (shouldOpenImmediately) {
                setShowTaskExitModal(true)
              }
              break
            }
          }
        })
      }

      if (
        rewards?.researchBreakthroughs &&
        rewards.researchBreakthroughs.length > 0
      ) {
        setResearchBreakthroughsToReveal(rewards.researchBreakthroughs.slice(1))
        setCurrentResearchBreakthrough(rewards.researchBreakthroughs[0])
      }

      setIsCapturing(false)

      // Show card reveal if there are cards
      if (cardsToReveal.length > 0) {
        setShowCardReveal(true)
      } else {
        setPhase('result')
      }
    },
    [captureAnimationData, cardsToReveal.length],
  )

  const handleCaptureAnimationContact = useCallback(() => {
    setCaptureBallContacted(true)
  }, [])

  const handleCaptureAnimationResolve = useCallback(
    (status: CaptureAnimationStatus) => {
      playSfx(status === 'caught' ? 'catch' : 'escape')
    },
    [playSfx],
  )

  const nextBall = useCallback(() => {
    playSelectSfx()
    setSelectedBallIndex((prev) => (prev + 1) % balls.length)
  }, [balls.length])

  const prevBall = useCallback(() => {
    playSelectSfx()
    setSelectedBallIndex((prev) => (prev - 1 + balls.length) % balls.length)
  }, [balls.length])

  const handleRunAway = useCallback(async () => {
    // Play flee sound effect
    playSfx('flee')

    try {
      const result = await runAway()
      if (!result.success) {
        if (isExpiredEncounterResponse(result)) {
          exitExpiredEncounter(result)
          return
        }
        toast.error(result.message || 'Failed to run away')
        return
      }

      setCaptureResult({
        success: true,
        caught: false,
        failMessage: result.message || "You didn't attempt a capture.",
        pokemonName: encounter?.pokemonName,
        expeditionProgress: (result as any).expeditionProgress,
      })
      setPhase('result')
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Error running away:', error)
      }
      // Even on error, we should probably exit
      router.replace('/game/explore')
    }
  }, [router, encounter, exitExpiredEncounter, playSfx])

  const handleUseItem = useCallback(
    async (itemId: string) => {
      if (usingItem || !encounter) return
      setUsingItem(true)
      try {
        const actionId = crypto.randomUUID()
        const result = await recoverGameAction(() => applyEncounterItem(itemId, actionId), 'The item action could not be confirmed. Retry this same item use.')
        if ('code' in result && result.code === 'ENCOUNTER_RESTORED') { window.location.reload(); return }
        if (result.success) {
          // Update local state
          const updatedEncounter = { ...encounter }

          if (result.newCatchRate !== undefined) {
            updatedEncounter.currentCatchRate = result.newCatchRate
            setCatchRate(result.newCatchRate)
          }
          if ((result as any).barrier !== undefined) {
            updatedEncounter.barrier = (result as any).barrier || undefined
          }

          // Add to itemsUsed
          updatedEncounter.itemsUsed = [
            ...(updatedEncounter.itemsUsed || []),
            itemId,
          ]

          // Update Inventory in local state
          updatedEncounter.inventory = updatedEncounter.inventory
            .map((i) => {
              if (i.itemId === itemId) return { ...i, quantity: i.quantity - 1 }
              return i
            })
            .filter((i) => i.quantity > 0)

          setEncounter(updatedEncounter)

          if (result.fled) {
            setCaptureResult({
              success: true,
              caught: false,
              failMessage: result.message,
              pokemonName: encounter.pokemonName,
              expeditionProgress: (result as any).expeditionProgress,
            })
            setPhase('result')
          } else {
            toast.success(result.message)
          }
          setShowItemsModal(false)
        } else {
          if (shouldEnterCaptureFromResponse(result)) {
            enterCaptureFromTimeUp()
            return
          }
          if (isExpiredEncounterResponse(result)) {
            exitExpiredEncounter(result)
            return
          }
          toast.error((result as any).error || 'Failed to use item')
        }
      } catch (e) {
        toast.error('Failed to use item')
      } finally {
        setUsingItem(false)
      }
    },
    [usingItem, encounter, enterCaptureFromTimeUp, exitExpiredEncounter],
  )

  const handleAbilityEscape = useCallback(async () => {
    if (usingItem || !encounter) return
    setUsingItem(true)
    try {
      const result = await attemptAbilityEscape()
      if (result.success) {
        if (result.escaped) {
          setCaptureResult({
            success: true,
            caught: false,
            failMessage: result.message || 'Escaped using ability!',
            pokemonName: encounter.pokemonName,
            expeditionProgress: (result as any).expeditionProgress,
          })
          setPhase('result')
        } else {
          toast.error(result.message || 'Ability failed to escape')

          // Refresh encounter state to update abilityEscapeAttempted
          const newEncounter = await getEncounter()
          if (newEncounter) setEncounter(newEncounter)
        }
      } else {
        if (shouldEnterCaptureFromResponse(result)) {
          enterCaptureFromTimeUp()
          return
        }
        if (isExpiredEncounterResponse(result)) {
          exitExpiredEncounter(result)
          return
        }
        toast.error(result.message)
      }
    } catch (e) {
      toast.error('Failed to escape')
    } finally {
      // If we didn't divert to handleUseItem (which we tried to handle), ensure we reset.
      // Ideally we shouldn't reset if we are transitioning to handleUseItem which sets it to true?
      // Let's refactor:
      // If we fall through to finally, we reset.
      // If we called handleUseItem, we probably want to let IT handle the state.
      // But we can't easily prevent finally.
      // A simple solution: check if we are still "capturing" or something?
      // Or just delay the fallback call?
      setUsingItem(false)
    }
  }, [
    usingItem,
    encounter,
    handleUseItem,
    enterCaptureFromTimeUp,
    exitExpiredEncounter,
  ])

  if (loading || !encounter) {
    return (
      <GameLoadingState label="Preparing encounter" fullscreen />
    )
  }

  const encounterRarity =
    encounter.rarity ?? (encounter.isShiny ? 'shiny' : 'normal')
  const encounterRarityLabel = getPokemonRarityEffect(encounterRarity).label
  const isSafariEncounter = encounter.encounterMode === 'safari'
  const now = Date.now()
  const showEarlyAimToggle = phase === 'quiz' && now < encounter.expiry && (
    earlyAimActive || (
      balls.length > 0 &&
      canBeginEarlyCapture({ ...encounter, currentCatchRate: catchRate, qte: activeQte }, now)
    )
  )
  const toggleEarlyAim = () => {
    if (Date.now() >= encounter.expiry) return
    if (!earlyAimActive && !earlyAimOpenedRef.current) {
      earlyAimOpenedRef.current = true
      if (!encounter.questionsAnsweredCount && !encounter.captureAttempts) {
        const quickBallIndex = balls.findIndex(({ id }) => id === 'quick-ball')
        if (quickBallIndex >= 0) setSelectedBallIndex(quickBallIndex)
      }
    }
    setCaptureAimReady(false)
    captureTimingRef.current = null
    setEarlyAimOpen(!earlyAimActive)
  }
  const selectedBall =
    (isSafariEncounter && balls[0]) ||
    (captureView && balls[selectedBallIndex]
      ? balls[selectedBallIndex]
      : null)
  const targetLevel =
    currentLocation?.levelRange?.min ?? encounter?.encounterLevel ?? 1
  const levelBallTargetLevel =
    currentLocation?.levelRange?.max ?? encounter?.encounterLevel ?? targetLevel
  const barrierActive = encounter?.barrier?.active === true
  const visibleCatchRate = catchRate
  const throwDisplayStageBonus =
    (captureView || (phase === 'safari' && isSafariEncounter)) &&
    throwFeedback
      ? getThrowStageBonus(throwFeedback.quality)
      : 0
  const adjustedCatchRate = selectedBall
      ? getBallAdjustedCatchRate(
          selectedBall.id,
          species,
          encounter?.pokemonId || 0,
          encounter?.formId || '',
          encounter?.locationId || '',
          visibleCatchRate,
          encounter?.questionsAnsweredCount || 0,
          selectedBall.id === 'level-ball' ? levelBallTargetLevel : targetLevel,
          encounter?.companionLevel,
          !!encounter?.hasCaughtEncounterSpecies,
          encounter?.rarity === 'shadow',
          encounter?.activeAbility,
          encounter?.companionFormId,
          throwDisplayStageBonus,
          encounter.captureAttempts || 0,
        )
      : applyCatchAbilityModifier(visibleCatchRate, {
          activeAbility: encounter?.activeAbility,
          formId: encounter?.formId || '',
          speciesId: encounter?.pokemonId,
          sourceFormId: encounter?.companionFormId,
          locationId: encounter?.locationId || '',
          types: species?.types,
          isNight: new Date().getHours() >= 18 || new Date().getHours() < 6,
        })

  const catchPercentage = Math.min(
    100,
    Math.round((adjustedCatchRate / 255) * 100),
  )
  const safariFleePercentage = isSafariEncounter
    ? Math.round(
        getSafariFleeChance({
          baseFleeRate: encounter.fleeRate || SAFARI_BASE_FLEE_RATE,
        }),
      )
    : 0
  const currentThrowQuality = getThrowQuality({ ringScale: captureRingScale })
  const movingRingScale = 0.14 + captureRingScale
  const movingRingClass =
    currentThrowQuality === 'excellent'
      ? 'border-teal-100 shadow-[0_0_26px_rgba(153,246,228,0.9)]'
      : currentThrowQuality === 'great'
        ? 'border-teal-200 shadow-[0_0_22px_rgba(94,234,212,0.72)]'
        : currentThrowQuality === 'nice'
          ? 'border-teal-400 shadow-[0_0_18px_rgba(45,212,191,0.55)]'
          : 'border-white/70 shadow-[0_0_14px_rgba(255,255,255,0.24)]'

  // Show full-screen result screen
  if (phase === 'result' && captureResult) {
    const location =
      encounter.locationSnapshot || encounter.locationMeta || currentLocation
    return (
      <EncounterResults
        captureResult={captureResult as any}
        encounter={encounter}
        locationName={location?.name || 'Location'}
        background={
          encounter?.background ||
          encounter?.locationSnapshot?.background ||
          location?.background
        }
        refreshUser={refreshUser}
        taskExitModalData={taskExitModalData}
        showTaskExitModal={showTaskExitModal}
        setShowTaskExitModal={setShowTaskExitModal}
        setTaskExitModalData={setTaskExitModalData}
        showLevelUpModal={showLevelUpModal}
        setShowLevelUpModal={setShowLevelUpModal}
        currentResearchBreakthrough={currentResearchBreakthrough}
        setCurrentResearchBreakthrough={setCurrentResearchBreakthrough}
        researchBreakthroughsToReveal={researchBreakthroughsToReveal}
        setResearchBreakthroughsToReveal={setResearchBreakthroughsToReveal}
        showCardReveal={showCardReveal}
        setShowCardReveal={setShowCardReveal}
        cardsToReveal={cardsToReveal}
        setCardsToReveal={setCardsToReveal}
        setPhase={setPhase as any}
        onReplayStart={startLocationMusic}
        onReplay={onReplay}
        returnPath={returnPath}
      />
    )
  }

  return (
    <div className="game-desktop-activity-stage game-activity-chrome game-night relative flex h-dvh w-full flex-col overflow-hidden bg-game-night-canvas text-game-night-ink xl:mx-auto xl:my-4 xl:h-[calc(100dvh-2rem)] xl:max-w-[1180px] xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)] xl:grid-rows-[minmax(0,1fr)_auto]">
      {captureResult?.rewards?.levelUp && (
        <LevelUpModal
          open={showLevelUpModal}
          onOpenChange={setShowLevelUpModal}
          newLevel={captureResult.rewards.levelUp.newLevel}
          skillId={captureResult.rewards.levelUp.skillId || 'catching'}
          onClose={() => setShowLevelUpModal(false)}
        />
      )}

      {taskExitModalData && (
        <TaskExitDialog
          data={taskExitModalData}
          open={showTaskExitModal}
          onOpenChange={setShowTaskExitModal}
        />
      )}

      {showCardReveal && (
        <CardDrawReveal
          cards={cardsToReveal}
          onComplete={() => {
            setShowCardReveal(false)
            // Show task exit modal if one is queued
            if (taskExitModalData) {
              setShowTaskExitModal(true)
            } else {
              setPhase('result')
            }
          }}
        />
      )}

      {showCaptureAnimation && captureAnimationData && (
        <CaptureAnimation
          ballId={captureAnimationData.ballId}
          status={captureAnimationData.status}
          throwFrom={captureAnimationData.throwFrom}
          throwTarget={captureAnimationData.throwTarget}
          rewards={captureAnimationData.rewards}
          onComplete={handleCaptureAnimationComplete}
          onContact={handleCaptureAnimationContact}
          onResolve={handleCaptureAnimationResolve}
        />
      )}

      {/* Top 28% - Pokemon Display - Reduced height for better visibility */}
      <div className="relative flex h-[28%] shrink-0 items-center justify-center bg-game-night-canvas xl:col-start-1 xl:row-start-1 xl:h-auto xl:min-h-0">
        {/* Location Background */}
        {(encounter?.background || currentLocation?.background) && (
          <div
            className="absolute inset-0 z-0"
            style={{
              backgroundImage: `url(${encounter?.background || currentLocation?.background})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />
        )}

        {/* Timer - Top Right */}
        {/* Timer - Top Right */}
        {!isSilphScopeGhostLocked && !isSafariEncounter && (
          <div className="absolute top-4 right-4 z-10">
            <GameTimer timeLeft={timeLeft} totalTime={encounter.duration} />
          </div>
        )}

        {typeof encounter.catchStreak === 'number' && (
          <div
            role="status"
            aria-label={`Catch streak: ${encounter.catchStreak}`}
            className={cn(
              'pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-game-night-border bg-game-night-surface/90 px-2.5 py-1 text-xs font-semibold text-game-night-ink',
              isCatchStreakMilestone(encounter.catchStreak + 1) && 'border-game-ochre text-game-ochre',
            )}
          >
            Streak {encounter.catchStreak}
          </div>
        )}
        {/* Catch Rate Arc Ring - Top Left */}
        {!isSilphScopeGhostLocked && !isSafariEncounter && (
          <div className="absolute top-3 left-3 z-10">
            <CatchRateRing percentage={catchPercentage} />
          </div>
        )}

        {/* Answer feedback flash overlay on sprite area */}
        {showEarlyAimToggle && (
          <button
            type="button"
            aria-label={earlyAimActive ? 'Back to questions' : 'Aim a Poké Ball'}
            aria-pressed={earlyAimActive}
            title={earlyAimActive ? 'Back to questions' : 'Aim a Poké Ball'}
            disabled={isCapturing || showCaptureAnimation || submittingAnswer || submittingQte || usingItem || showItemsModal || questionLoading || answerStatus !== null}
            onClick={toggleEarlyAim}
            className="absolute bottom-3 right-3 z-40 grid size-11 place-items-center rounded-md bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
          >
            {earlyAimActive ? (
              <Image
                src={getPokemonImageUrl(
                  encounter.formId,
                  'sprite',
                  getPokemonRarityEffect(encounterRarity).sourcePalette === 'shiny',
                  encounter.gender,
                )}
                alt=""
                width={36}
                height={36}
                className="pointer-events-none size-9 object-contain pixelated drop-shadow-md"
              />
            ) : (
              <ItemSprite
                itemId="poke-ball"
                alt=""
                width={32}
                height={32}
                className="pointer-events-none size-8 object-contain pixelated drop-shadow-md"
              />
            )}
          </button>
        )}

        <AnimatePresence>
          {answerStatus && (
            <motion.div
              key={answerStatus}
              className={cn(
                'absolute inset-0 z-10 pointer-events-none',
                answerStatus === 'correct'
                  ? 'bg-game-health/50'
                  : 'bg-red-500/20',
              )}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            />
          )}
        </AnimatePresence>

        {/* Pokemon Sprite + Name reveal */}
        <div className="flex flex-col items-center gap-1">
          {encounter.companionFormId && !isSilphScopeGhostLocked && (
            <div className="game-icon-orb game-icon-orb-catch game-icon-orb-art absolute bottom-2 left-2 z-10 h-12 w-12 border-game-danger/70 p-1 md:h-16 md:w-16">
              <Image
                src={getPokemonImageUrl(
                  encounter.companionFormId,
                  'sprite',
                  !!encounter.companionShiny,
                )}
                alt="Companion"
                width={48}
                height={48}
                className="w-full h-full object-contain pixelated"
              />
            </div>
          )}
          <div ref={pokemonTargetRef} className="relative w-40 h-40">
            {encounter.isAlpha && !isSilphScopeGhostLocked && (
              <AlphaParticles className="-inset-x-5 -inset-y-8 z-0" />
            )}
            {(captureView ||
              (phase === 'safari' && isSafariEncounter)) &&
              !showCaptureAnimation &&
              !isCapturing &&
              !hasAttemptedCapture &&
              !isSilphScopeGhostLocked && (
                <>
                  <div className="pointer-events-none absolute -inset-5 z-20 rounded-full border border-teal-500/45 bg-teal-500/5 shadow-[0_0_24px_rgba(20,184,166,0.22)]" />
                  <div
                    className="pointer-events-none absolute -inset-5 z-20 rounded-full border border-teal-300/55 bg-teal-300/5 shadow-[0_0_20px_rgba(45,212,191,0.28)]"
                    style={{ transform: 'scale(0.72)' }}
                  />
                  <div
                    className="pointer-events-none absolute -inset-5 z-20 rounded-full border border-teal-100/70 bg-teal-200/8 shadow-[0_0_18px_rgba(153,246,228,0.36)]"
                    style={{ transform: 'scale(0.44)' }}
                  />
                  <div
                    className="pointer-events-none absolute -inset-5 z-20 rounded-full border border-teal-50/95 bg-teal-100/12 shadow-[0_0_24px_rgba(204,251,241,0.62)]"
                    style={{ transform: 'scale(0.21)' }}
                  />
                  <div
                    className={cn(
                      'pointer-events-none absolute -inset-5 z-30 rounded-full border transition-colors duration-75',
                      movingRingClass,
                    )}
                    style={{
                      transform: `scale(${movingRingScale})`,
                      opacity: currentThrowQuality === 'poor' ? 0.56 : 1,
                    }}
                  />
                </>
              )}
            <AnimatePresence>
              {throwFeedback &&
                (captureView ||
                  (phase === 'safari' && isSafariEncounter)) && (
                  <motion.div
                    key={throwFeedback.id}
                    className="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 rounded-full border border-game-charcoal/35 bg-game-surface-raised/95 px-3 py-1 text-xs font-black uppercase tracking-wider text-game-charcoal-strong shadow-lg"
                    initial={{ opacity: 0, y: 8, scale: 0.9 }}
                    animate={{ opacity: 1, y: -10, scale: 1 }}
                    exit={{ opacity: 0, y: -22, scale: 0.94 }}
                    transition={{ duration: 0.22 }}
                  >
                    {throwFeedback.quality}
                    {throwDisplayStageBonus !== 0 && (
                      <span className="ml-1 text-game-charcoal-strong">
                        {throwDisplayStageBonus > 0 ? '+' : ''}
                        {throwDisplayStageBonus}
                      </span>
                    )}
                  </motion.div>
                )}
            </AnimatePresence>
            {barrierActive && !isSilphScopeGhostLocked && (
              <motion.div
                className="absolute -inset-2 z-10 rounded-full border-4 pointer-events-none"
                style={{
                  borderColor: 'color-mix(in srgb, #67e8f9 78%, white)',
                  backgroundColor: 'color-mix(in srgb, #67e8f9 16%, transparent)',
                  boxShadow: '0 0 34px color-mix(in srgb, #67e8f9 52%, transparent), inset 0 0 28px color-mix(in srgb, #67e8f9 30%, transparent)',
                }}
                initial={{ scale: 0.86, opacity: 0 }}
                animate={{
                  scale: [1, 1.035, 1],
                  opacity: 1,
                }}
                transition={{
                  scale: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
                  opacity: { duration: 0.2 },
                }}
              >
                <div
                  className="absolute inset-3 rounded-full border"
                  style={{
                    borderColor: 'color-mix(in srgb, #67e8f9 34%, white)',
                  }}
                />
              </motion.div>
            )}
            {isSilphScopeGhostLocked ? null : hasAttemptedCapture &&
              !showCaptureAnimation &&
              captureAnimationData?.caught ? (
              // Show the caught ball only after the capture animation has completed.
              <div className="w-full h-full flex items-center justify-center animate-in zoom-in duration-500">
                <ItemSprite
                  itemId={captureAnimationData.ballId}
                  alt="Pokeball"
                  width={128}
                  height={128}
                  className="w-32 h-32 object-contain pixelated drop-shadow-2xl"
                />
              </div>
            ) : captureBallContacted ? null : (
              // Show Pokemon (normal bouncing state)
              <>
                <PokemonRaritySprite
                  formId={encounter.formId}
                  view="home"
                  rarity={encounter.rarity}
                  shiny={encounter.isShiny}
                  female={encounter.gender === 'female'}
                  alt="Pokemon"
                  className={cn(
                    'h-full w-full',
                    encounter.isAlpha && 'relative z-10',
                  )}
                  imageClassName={cn(
                    'pixelated drop-shadow-2xl',
                    !hasAttemptedCapture && 'animate-bounce-slow',
                  )}
                  sizes="160px"
                />
                {encounter.isShiny && (
                  <div className="absolute top-0 right-0 animate-pulse text-2xl text-game-ochre">
                    ✨
                  </div>
                )}
              </>
            )}
          </div>

          {/* Reveal the Pokemon name for normal encounters, or its rarity for variants. */}
          <AnimatePresence>
            {hasRevealedName && !isSilphScopeGhostLocked && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center gap-1 rounded-full border border-game-night-border/60 bg-game-night-surface/85 px-3 py-0.5 text-xs font-semibold text-game-night-ink backdrop-blur-sm"
              >
                {encounterRarity === 'normal'
                  ? encounter.pokemonName
                  : encounterRarityLabel}
                {encounter.isAlpha && <AlphaIcon />}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div
        className={cn(
          'game-paper-background relative flex flex-1 flex-col justify-center border-t border-game-border bg-game-canvas p-4 text-game-ink xl:col-start-2 xl:row-start-1 xl:row-span-2 xl:min-h-0 xl:border-l xl:border-t-0 xl:p-5',
          captureView
            ? 'overflow-visible z-20 lg:overflow-y-auto'
            : 'overflow-hidden lg:overflow-y-auto',
        )}
      >
        <AnimatePresence mode="wait">
          {phase === 'quiz' && !earlyAimActive &&
            (isSilphScopeGhostLocked ? null : activeQte ? (
              <EncounterQte
                qte={activeQte}
                pokemonName={encounter.pokemonName}
                formId={encounter.formId}
                rarity={encounter.rarity}
                shiny={encounter.isShiny}
                gender={encounter.gender}
                onComplete={handleQteComplete}
              />
            ) : (
              <QuestionPrompt
                currentQuestion={currentQuestion}
                questionLoading={questionLoading}
                answerStatus={answerStatus}
                selectedOptionIndex={selectedOptionIndex}
                submittingAnswer={submittingAnswer}
                kidMode={encounter.kidMode}
                appearance="catch"
                handleAnswer={handleAnswer as any}
              />
            ))}
        </AnimatePresence>

        {phase === 'safari' && (
          <motion.div
            key="safari-actions"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto flex h-full w-full max-w-xl flex-col items-center justify-end"
          >
            {(encounter.safari?.ballsRemaining || 0) > 0 ? (
              <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                <SafariOdds
                  catchChance={catchPercentage}
                  fleeChance={safariFleePercentage}
                  formId={encounter.formId}
                  pokemonName={encounter.pokemonName}
                  rarity={encounter.rarity}
                  shiny={encounter.isShiny}
                  gender={encounter.gender}
                />
                <ItemFlickQte
                  compact
                  showInfinity
                  centerContent={
                    <SafariBallControl
                      ball={balls[0]}
                      quantity={encounter.safari?.ballsRemaining || 0}
                      targetRef={pokemonTargetRef}
                      ringScale={captureRingScale}
                      aimReady={captureAimReady}
                      disabled={
                        submittingSafariAction ||
                        isCapturing ||
                        showCaptureAnimation
                      }
                      onThrow={handleCapture}
                    />
                  }
                  disabled={
                    submittingSafariAction ||
                    isCapturing ||
                    showCaptureAnimation
                  }
                  repeatable
                  options={[
                    { id: 'oran-berry', label: 'Oran Berry' },
                    { id: 'tamato-berry', label: 'Tamato Berry' },
                  ]}
                  onThrow={(itemId) =>
                    void handleSafariAction(
                      itemId === 'oran-berry' ? 'feed' : 'tamato',
                    )
                  }
                />
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 border-game-charcoal/60 bg-game-charcoal/10 text-game-clay hover:bg-game-charcoal/15"
                  disabled={submittingSafariAction}
                  onClick={handleEndSafariExpedition}
                >
                  End Expedition
                </Button>
              </div>
            )}
          </motion.div>
        )}

        {captureView && (
          <CaptureScene
            balls={balls}
            selectedBallIndex={selectedBallIndex}
            isCapturing={isCapturing}
            showCaptureAnimation={showCaptureAnimation}
            ringScale={captureRingScale}
            aimReady={captureAimReady}
            targetRef={pokemonTargetRef}
            inventory={
              encounter.inventory as { itemId: string; quantity: number }[]
            }
            handleCapture={handleCapture}
            nextBall={nextBall}
            prevBall={prevBall}
            handleRunAway={earlyAimActive ? toggleEarlyAim : handleRunAway}
            earlyAim={earlyAimActive}
          />
        )}
      </div>

      {/* Global Encounter Buttons (Footer) */}
      {!isSilphScopeGhostLocked && encounter.encounterMode !== 'safari' && (
        <div className="relative shrink-0 border-t border-game-border bg-game-surface/96 pb-[env(safe-area-inset-bottom)] text-game-ink backdrop-blur-xl xl:col-start-1 xl:row-start-2 xl:border-t xl:border-r-0">
          <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3">
            {/* Items Button */}
            <Button
              type="button"
              variant="outline"
              className={cn(
                'h-12 flex-1 gap-2 border-game-border bg-game-surface-raised text-game-ink hover:border-game-moss/35 hover:bg-game-canvas',
                (encounter?.barrier || encounterItemsRemaining <= 0) &&
                  'cursor-not-allowed opacity-50 grayscale hover:border-game-border hover:bg-game-surface-raised hover:text-game-muted',
              )}
              onClick={() => setShowItemsModal(true)}
              disabled={
                isCapturing || !!encounter?.barrier || encounterItemsRemaining <= 0
              }
              aria-busy={isCapturing}
              title={
                encounter?.barrier
                  ? 'Items are unavailable while the barrier holds.'
                  : 'Items'
              }
            >
              <Backpack className="h-5 w-5 text-game-moss-strong" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Items
              </span>
              {encounterItemsRemaining > 0 && (
                <span className="ml-1 text-[10px] font-bold text-game-muted">
                  ({encounterItemsRemaining})
                </span>
              )}
            </Button>

            {/* Run Button */}
            {(() => {
              const isCapturePhase = phase === 'capture' || phase === 'safari'

              // Research Level 3+: Guaranteed free escape in any phase
              const hasResearchEscape = (encounter.formResearchLevel || 0) >= 3

              // If in strict capture phase, allow free running
              const canFreeRun = isCapturePhase || hasResearchEscape

              const ropeCount =
                encounter.inventory.find((inv) => inv.itemId === 'escape-rope')
                  ?.quantity || 0
              const hasRope = ropeCount > 0
              const hasEscapeAbility =
                encounter.activeAbility?.effects?.some(
                  (effect) => effect.type === 'active-escape',
                ) &&
                !encounter.abilityEscapeAttempted

              const canEscape = canFreeRun || hasRope || hasEscapeAbility

              return (
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    'h-12 w-auto gap-2 border-game-border bg-game-surface-raised px-5 text-game-ink hover:border-game-moss/35 hover:bg-game-canvas',
                    !canEscape &&
                      'cursor-not-allowed opacity-50 grayscale hover:border-game-border hover:bg-game-surface-raised hover:text-game-muted',
                  )}
                  onClick={() => {
                    if (hasResearchEscape) {
                      researchEscape().then((result) => {
                        if (result.escaped) {
                          setCaptureResult({
                            success: true,
                            caught: false,
                            failMessage:
                              result.message ||
                              'Escaped using research knowledge!',
                            pokemonName: encounter.pokemonName,
                          })
                          setPhase('result')
                        }
                      })
                    } else if (canFreeRun) {
                      handleRunAway()
                    } else if (hasEscapeAbility) {
                      handleAbilityEscape()
                    } else {
                      handleUseItem('escape-rope')
                    }
                  }}
                  disabled={isCapturing || !canEscape}
                  aria-busy={isCapturing}
                  title={
                    canFreeRun
                      ? 'Run Away'
                      : hasEscapeAbility
                        ? `Use ${encounter.activeAbility?.name}`
                        : hasRope
                          ? 'Use Escape Rope'
                          : 'No Escape Ropes!'
                  }
                >
                  <div
                    className={cn(
                      'shrink-0 relative flex items-center justify-center',
                      hasEscapeAbility && !canFreeRun
                        ? 'h-7 w-7'
                        : 'h-5 w-5',
                    )}
                  >
                    {canFreeRun ? (
                      <FaRunning className="h-full w-full text-game-moss-strong" />
                    ) : hasEscapeAbility ? (
                      encounter.companionFormId ? (
                        <Image
                          src={getPokemonImageUrl(
                            encounter.companionFormId,
                            'sprite',
                            !!encounter.companionShiny,
                          )}
                          alt={`${encounter.activeAbility?.name} ability`}
                          width={32}
                          height={32}
                          className="h-8 w-8 max-w-none object-contain pixelated"
                        />
                      ) : (
                        <Sparkles className="h-full w-full text-game-ochre" />
                      )
                    ) : (
                      <ItemSprite
                        itemId="escape-rope"
                        alt="Escape Rope"
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                  <span
                    className={cn(
                      'hidden sm:inline font-bold uppercase tracking-wider text-xs',
                      !canEscape && 'text-game-muted',
                    )}
                  >
                    {canFreeRun
                      ? 'Run'
                      : hasEscapeAbility
                        ? `Run (${encounter.activeAbility?.name})`
                        : 'Run'}
                  </span>
                  {!canFreeRun && !hasEscapeAbility && hasRope && (
                    <span className="ml-1 text-[10px] font-bold text-game-muted">
                      ({ropeCount})
                    </span>
                  )}
                </Button>
              )
            })()}
          </div>
        </div>
      )}

      {isSilphScopeGhostLocked && (
        <SilphScopeGhostSequence stage={ghostStage} />
      )}

      <ResponsivePanel
        open={showItemsModal && !encounter?.barrier}
        onOpenChange={setShowItemsModal}
        title="Use Item"
        description="Choose a field tool for this encounter."
        icon={
          <ItemSprite
            itemId={`${(species?.types?.[0] || 'normal').toLowerCase()}-gem`}
            alt={`${species?.types?.[0] || 'Normal'} type gem`}
            width={56}
            height={56}
            className="size-14 object-contain"
            normalizeVisibleBounds
          />
        }
        desktopWidth="min(34vw, 420px)"
        mobileMaxHeight="76dvh"
        className="bg-game-surface text-game-ink"
      >
        <div className="max-h-[calc(76dvh-80px)] overflow-y-auto px-5 py-4 lg:max-h-[calc(100dvh-90px)]">
          <div className="grid grid-cols-1 gap-3">
            {(() => {
              if (!encounter) return null

              // 1. Get all valid encounter items from inventory
              const validItems = items
                .filter(
                  (i) =>
                    isMidEncounterUsableItem(i) &&
                    i.id !== 'escape-rope' &&
                    canUseItemWithSkillRequirements(i, user?.skills),
                )
                .filter(
                  (i) =>
                    (encounter.inventory.find((inv) => inv.itemId === i.id)
                      ?.quantity || 0) > 0,
                )

              // 2. Filter type-specific tools based on the current Pokemon
              const filteredItems = validItems.filter((item) => {
                return isEncounterItemUsableForPokemon(item, species?.types)
              })

              if (filteredItems.length === 0) {
                return (
                  <div
                    className="rounded-md border border-dashed border-game-border bg-game-canvas py-8 text-center text-game-muted"
                    role="status"
                    aria-live="polite"
                  >
                    No field tools can be used for this Pokémon.
                  </div>
                )
              }

              // 3. Group Items
              const gems = filteredItems.filter((i) => i.id.endsWith('-gem'))
              const others = filteredItems.filter((i) => !i.id.endsWith('-gem'))

              return (
                <div className="space-y-6">
                  {/* Gems Section */}
                  {gems.length > 0 && (
                    <div className="space-y-3">
                      <SectionDivider
                        className="min-h-8 [&>div:first-child]:text-sm [&>div:first-child]:font-bold [&>div:first-child]:tracking-[0.04em]"
                        textColor="text-game-ink"
                      >
                        Type gems
                      </SectionDivider>
                      <div className="grid grid-cols-1 gap-3">
                        {gems.map((item) => (
                          <Button
                            key={item.id}
                            type="button"
                            variant="outline"
                            className="h-auto justify-start gap-3 border-game-border bg-game-surface-raised p-3 text-game-ink hover:border-game-moss/35 hover:bg-game-canvas"
                            onClick={() => handleUseItem(item.id)}
                            disabled={usingItem}
                            aria-busy={usingItem}
                          >
                            <div className="w-10 h-10 shrink-0">
                              <ItemSprite
                                itemId={item.id}
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="flex-1 text-left">
                              <div className="font-bold flex items-center justify-between">
                                <span>{item.name}</span>
                                <span className="text-sm font-normal text-game-muted">
                                  x
                                  {encounter.inventory.find(
                                    (inv) => inv.itemId === item.id,
                                  )?.quantity || 0}
                                </span>
                              </div>
                              <div className="line-clamp-2 text-xs text-game-muted">
                                {getEncounterItemSummary(item)}
                              </div>
                            </div>
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Others Section */}
                  {others.length > 0 && (
                    <div className="space-y-3">
                      <SectionDivider
                        className="min-h-8 [&>div:first-child]:text-sm [&>div:first-child]:font-bold [&>div:first-child]:tracking-[0.04em]"
                        textColor="text-game-ink"
                      >
                        Other items
                      </SectionDivider>
                      <div className="grid grid-cols-1 gap-3">
                        {others.map((item) => (
                          <Button
                            key={item.id}
                            type="button"
                            variant="outline"
                            className="h-auto justify-start gap-3 border-game-border bg-game-surface-raised p-3 text-game-ink hover:border-game-moss/35 hover:bg-game-canvas"
                            onClick={() => handleUseItem(item.id)}
                            disabled={usingItem}
                            aria-busy={usingItem}
                          >
                            <div className="w-10 h-10 shrink-0">
                              <ItemSprite
                                itemId={item.id}
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="flex-1 text-left">
                              <div className="font-bold flex items-center justify-between">
                                <span>{item.name}</span>
                                <span className="text-sm font-normal text-game-muted">
                                  x
                                  {encounter.inventory.find(
                                    (inv) => inv.itemId === item.id,
                                  )?.quantity || 0}
                                </span>
                              </div>
                              <div className="line-clamp-2 text-xs text-game-muted">
                                {getEncounterItemSummary(item)}
                              </div>
                            </div>
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        </div>
      </ResponsivePanel>
    </div>
  )
}
