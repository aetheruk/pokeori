'use client'

import { Loader2, RefreshCw, Swords, Trophy } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Component,
  type ErrorInfo,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { MdCatchingPokemon } from 'react-icons/md'
import { toast } from 'sonner'
import { attemptBattleCapture } from '../actions/alpha-capture'
import { AlphaIcon } from '@/components/game/shared/alpha-icon'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import type { BattleStance, BattleState } from '@/utilities/battle/types'
import {
  getDefaultDoublesTarget,
  getEligibleDoublesActorSlots,
  stageDoublesAction,
  type DoublesAction,
  type DoublesTarget,
} from '@/utilities/battle/doubles-state'
import {
  clearBattleState,
  getBattlePanelData,
  getBattleState,
} from '../actions'
import { submitBattleActionRequest } from '@/utilities/battle/action-api'

const CardDrawReveal = lazy(() =>
  import('@/components/tcg/CardDrawReveal').then((module) => ({
    default: module.CardDrawReveal,
  })),
)

import { AnimatePresence, motion } from 'framer-motion'
import { ResearchLevelUpModal } from '@/app/(frontend)/game/pokedex/_components/ResearchLevelUpModal'
import { VSAnimation } from '@/components/game/battles/VSAnimation'
import { LevelUpModal } from '@/components/game/level-up-modal'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'
import { GameResult } from '@/components/game/ResearchResult'
import { markExpeditionReturn } from '@/components/game/features/explore/expedition-return'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { BattleExpeditionProgressIcon } from './battle-expedition-progress-icon'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { SectionDivider } from '@/components/ui/section-divider'
import { useGameActions } from '@/context/UserContext'
import { getBattleById } from '@/data/battles'
import { getMove } from '@/data/moves'
import type { TcgCard } from '@/data/tcg/types'
import { getIcon } from '@/data/user/icons'
import { getTrainerBattleResultDialogue } from '@/data/battles/trainer-result-dialogue'
import { useBattleManager } from '@/utilities/battle/engine/useBattleManager'
import { needsPlayerLeadSelection } from '@/utilities/battle/switching'
import { isGridExploreReturnPath } from '@/utilities/games/grid-explore-return'
import type { BattlePowersData } from '../powers/powers-data'
import { BattleActionMenu } from './battle-action-menu'
import { type BattleContextType, BattleProvider } from './battle-context'
import { BattleScene } from './battle-scene'

interface BattleInterfaceProps {
  initialState: BattleState
}

type PendingBattleAction = {
  kind: string
  label: string
  stance?: BattleStance
  itemId?: string
  pokemonIndex?: number
  moveId?: string
}

interface CardRevealErrorBoundaryProps {
  children: ReactNode
  onSkip: () => void
}

interface CardRevealErrorBoundaryState {
  hasError: boolean
}

function createClientActionId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

class CardRevealErrorBoundary extends Component<
  CardRevealErrorBoundaryProps,
  CardRevealErrorBoundaryState
> {
  public state: CardRevealErrorBoundaryState = { hasError: false }

  public static getDerivedStateFromError(): CardRevealErrorBoundaryState {
    return { hasError: true }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Battle card reveal failed to load:', error, errorInfo)
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center game-activity-chrome p-6 text-game-ink">
          <div className="game-activity-panel w-full max-w-sm p-5 text-center">
            <h2 className="text-lg font-bold">Cards added</h2>
            <p className="mt-2 text-sm text-game-muted">
              The card reveal animation could not load, but your rewards were
              already granted.
            </p>
            <Button
              type="button"
              className="game-accent-button mt-4 w-full border border-game-charcoal bg-game-charcoal hover:bg-game-charcoal-strong"
              onClick={this.props.onSkip}
            >
              Continue
            </Button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export function BattleInterface({ initialState }: BattleInterfaceProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnTo = searchParams.get('returnTo')
  const gridPuzzleReturnTo =
    returnTo?.startsWith('/') && !returnTo.startsWith('//') ? returnTo : null
  const isGridExploreActivity = isGridExploreReturnPath(gridPuzzleReturnTo)
  const { refreshUser } = useGameActions()
  const {
    battleState,
    anim,
    isProcessing,
    isWaitingForOpponent,
    pushTurnResult,
    showResultScreen,
    setShowResultScreen,
    showCardReveal,
    setShowCardReveal,
    cardsToReveal,
    setCardsToReveal,
    showLevelUpModal,
    setShowLevelUpModal,
    showTaskExitModal,
    setShowTaskExitModal,
    taskExitModalData,
    setTaskExitModalData,
    researchBreakthroughs,
    forceSyncToTargetState,
  } = useBattleManager(initialState)

  const [showVsAnimation, setShowVsAnimation] = useState(
    initialState.turn === 1 && !!initialState.enemyTrainer,
  )
  const [selectedType, setSelectedType] = useState<string | null>(null)
  const [selectedDoublesSlot, setSelectedDoublesSlot] = useState<0 | 1>(0)
  const [selectedDoublesTarget, setSelectedDoublesTarget] =
    useState<DoublesTarget>(() => getDefaultDoublesTarget(initialState))
  const [doublesDraft, setDoublesDraft] = useState<
    BattleContextType['doublesDraft']
  >({})
  const [hasPowerKeyItems, setHasPowerKeyItems] = useState(false)
  const [currentResearchBreakthrough, setCurrentResearchBreakthrough] =
    useState<any | null>(null)
  const [researchBreakthroughsToReveal, setResearchBreakthroughsToReveal] =
    useState<any[]>([])
  const hasQueuedResearchBreakthroughsRef = useRef(false)
  const [availableMoves, setAvailableMoves] = useState<
    BattleContextType['availableMoves']
  >([])
  const [battlePowersData, setBattlePowersData] =
    useState<BattlePowersData | null>(null)
  const [isBattlePanelLoading, setIsBattlePanelLoading] = useState(false)
  const [isWaitingForServer, setIsWaitingForServer] = useState(false)
  const [isReplayLoading, setIsReplayLoading] = useState(false)
  const [isCaptureStarting, setIsCaptureStarting] = useState(false)
  const [pendingBattleAction, setPendingBattleAction] =
    useState<PendingBattleAction | null>(null)
  const actionTokenRef = useRef(0)
  const isMountedRef = useRef(true)
  const resultBattleConfig = useMemo(
    () =>
      battleState.dynamicBattleConfig || getBattleById(battleState.battleId),
    [battleState.battleId, battleState.dynamicBattleConfig],
  )
  const resultIcon = useMemo(() => {
    if (resultBattleConfig?.dynamicOpponent === 'rival') {
      const rivalIconId = battleState.enemyTrainer?.icon
      const rivalIcon = rivalIconId ? getIcon(rivalIconId)?.icon : undefined
      if (rivalIcon) return rivalIcon
    }

    return resultBattleConfig?.icon
  }, [battleState.enemyTrainer?.icon, resultBattleConfig])
  const trainerResultDialogue = useMemo(
    () =>
      getTrainerBattleResultDialogue(
        resultBattleConfig,
        battleState.enemyName,
      ),
    [battleState.enemyName, resultBattleConfig],
  )
  const trainerResultMessage =
    battleState.status === 'won'
      ? trainerResultDialogue.winMessage
      : battleState.status === 'lost'
        ? trainerResultDialogue.loseMessage
        : undefined

  const { playSfx, playMusic, stopMusic } = useAudioActions()
  const [showAlphaIntro, setShowAlphaIntro] = useState(false)
  const isAlphaBattle = initialState.enemyTeam.some((pokemon) => pokemon.isAlpha)

  useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
      actionTokenRef.current += 1
    }
  }, [])

  useEffect(() => {
    if (initialState.status !== 'ongoing') return

    const musicUrl = isAlphaBattle
      ? '/music/battle.m4a'
      : initialState.config?.music || '/music/battle.m4a'
    playMusic(musicUrl, { loop: true, volume: 0.3 })

    return () => {
      stopMusic({ delayMs: 750 })
    }
  }, [
    initialState.battleId,
    initialState.config?.music,
    isAlphaBattle,
    initialState.status,
    playMusic,
    stopMusic,
  ])

  useEffect(() => {
    if (!isAlphaBattle || initialState.status !== 'ongoing') return

    setShowAlphaIntro(true)
    const timeout = window.setTimeout(() => setShowAlphaIntro(false), 2100)
    return () => window.clearTimeout(timeout)
  }, [initialState.battleId, initialState.status, isAlphaBattle])

  useEffect(() => {
    if (battleState.status !== 'ongoing') {
      stopMusic({ fade: true })
    }
  }, [battleState.status, stopMusic])

  const activePlayerMon = battleState.playerTeam[battleState.activePlayerIndex]
  const activeEnemyMon = battleState.enemyTeam[battleState.activeEnemyIndex]
  const expeditionProgress = battleState.expeditionProgress
  const activePlayerTypeKey = (activePlayerMon?.types || []).join('|')

  useEffect(() => {
    if (!activePlayerMon) return

    let cancelled = false

    const fetchBattlePanel = async () => {
      setIsBattlePanelLoading(true)
      setBattlePowersData(null)
      try {
        const panel = await getBattlePanelData(
          activePlayerMon.types,
          activePlayerMon.formId,
          activePlayerMon.level,
        )

        if (cancelled) return

        setAvailableMoves(
          (panel.moves || []).filter(
            (move) =>
              battleState.format === 'double' || !getMove(move.id)?.doublesOnly,
          ),
        )

        if (panel.powers.success) {
          const d = panel.powers.data
          setBattlePowersData(d)
          setHasPowerKeyItems(
            d.hasTera ||
              d.hasMega ||
              d.hasZRing ||
              d.hasDynamax ||
              d.hasShouts ||
              d.hasVictory ||
              d.hasCircadian ||
              d.dimensionalShift?.time ||
              d.dimensionalShift?.space ||
              d.dimensionalShift?.chaos,
          )
        } else {
          setBattlePowersData(null)
          setHasPowerKeyItems(false)
        }
      } catch (error) {
        console.error('Failed battle panel fetch', error)
        if (!cancelled) {
          setBattlePowersData(null)
          setHasPowerKeyItems(false)
          setAvailableMoves([])
        }
      } finally {
        if (!cancelled) {
          setIsBattlePanelLoading(false)
        }
      }
    }

    void fetchBattlePanel()

    return () => {
      cancelled = true
    }
  }, [
    battleState.battleId,
    battleState.status,
    activePlayerMon?.formId,
    activePlayerMon?.level,
    activePlayerTypeKey,
  ])

  useEffect(() => {
    const activeTypes = activePlayerMon?.types || []
    if (
      activeTypes.length > 0 &&
      (!selectedType || !activeTypes.includes(selectedType))
    ) {
      setSelectedType(activeTypes[0])
    }
  }, [activePlayerMon?.formId, activePlayerTypeKey, selectedType])

  useEffect(() => {
    if (researchBreakthroughs.length === 0) {
      hasQueuedResearchBreakthroughsRef.current = false
      return
    }

    if (
      researchBreakthroughs.length > 0 &&
      !currentResearchBreakthrough &&
      !hasQueuedResearchBreakthroughsRef.current
    ) {
      hasQueuedResearchBreakthroughsRef.current = true
      setCurrentResearchBreakthrough(researchBreakthroughs[0])
      setResearchBreakthroughsToReveal(researchBreakthroughs.slice(1))
    }
  }, [researchBreakthroughs, currentResearchBreakthrough])

  const wrapAction = useCallback(
    async (
      action: (clientActionId: string) => Promise<any>,
      pendingAction: PendingBattleAction,
    ) => {
      if (
        isProcessing ||
        isWaitingForServer ||
        battleState.status !== 'ongoing'
      )
        return
      const actionToken = ++actionTokenRef.current
      const clientActionId = createClientActionId()
      setIsWaitingForServer(true)
      setPendingBattleAction(pendingAction)
      try {
        const result = await action(clientActionId)
        if (!isMountedRef.current) return
        if (actionTokenRef.current !== actionToken) return

        if (result?.success) {
          pushTurnResult(result)
          return
        }

        if (result?.state) {
          pushTurnResult({
            success: true,
            state: result.state,
            waiting: result.waiting,
          })
        }

        if (result?.error || result?.message) {
          console.warn(
            'Battle action rejected:',
            result.error || result.message,
          )
          toast.error(result.error || result.message)
        }
      } catch (err) {
        console.error('Battle action error:', err)
        if (isMountedRef.current) toast.error('An error occurred')
      } finally {
        if (isMountedRef.current && actionTokenRef.current === actionToken) {
          setIsWaitingForServer(false)
          setPendingBattleAction(null)
        }
      }
    },
    [isProcessing, isWaitingForServer, battleState.status, pushTurnResult],
  )

  useEffect(() => {
    if (!isWaitingForServer) return

    const timer = window.setTimeout(async () => {
      const recoveryToken = ++actionTokenRef.current

      try {
        const latestState = await getBattleState()
        if (!isMountedRef.current) return
        if (actionTokenRef.current !== recoveryToken) return

        if (latestState) {
          pushTurnResult({ success: true, state: latestState })
          forceSyncToTargetState()
        } else {
          toast.error('Battle state could not be restored')
        }
      } catch (error) {
        console.error('Battle action recovery failed:', error)
        if (isMountedRef.current && actionTokenRef.current === recoveryToken) {
          toast.error('Battle action timed out')
        }
      } finally {
        if (isMountedRef.current && actionTokenRef.current === recoveryToken) {
          setIsWaitingForServer(false)
          setPendingBattleAction(null)
        }
      }
    }, 15000)

    return () => window.clearTimeout(timer)
  }, [isWaitingForServer, pushTurnResult, forceSyncToTargetState])

  useEffect(() => {
    if (!isWaitingForOpponent || !battleState.isPvp) return

    let cancelled = false
    let attempts = 0
    let timerId: number | null = null
    const latestLog = battleState.history[0]

    const poll = async () => {
      try {
        const latestState = await getBattleState()
        if (cancelled || !latestState) return

        const latestStateLog = latestState.history[0]
        const hasResolvedUpdate =
          latestState.turn !== battleState.turn ||
          latestState.status !== battleState.status ||
          latestState.activePlayerIndex !== battleState.activePlayerIndex ||
          latestState.activeEnemyIndex !== battleState.activeEnemyIndex ||
          latestStateLog?.turn !== latestLog?.turn ||
          latestStateLog?.message !== latestLog?.message

        if (hasResolvedUpdate) {
          pushTurnResult({ success: true, state: latestState })
          return
        }
      } catch (error) {
        console.error('PVP turn poll failed:', error)
      }

      if (cancelled) return
      attempts += 1
      timerId = window.setTimeout(poll, attempts < 14 ? 750 : 1500)
    }

    timerId = window.setTimeout(poll, 750)

    return () => {
      cancelled = true
      if (timerId !== null) window.clearTimeout(timerId)
    }
  }, [
    battleState.activeEnemyIndex,
    battleState.activePlayerIndex,
    battleState.history,
    battleState.isPvp,
    battleState.status,
    battleState.turn,
    isWaitingForOpponent,
    pushTurnResult,
  ])

  const handleStanceSelect = useCallback(
    (stance: BattleStance) =>
      wrapAction(
        async (clientActionId) => {
          if (!selectedType) return { success: false }
          playSfx('select')
          return await submitBattleActionRequest({
            kind: 'stance',
            stance,
            attackType: selectedType,
            clientActionId,
          })
        },
        {
          kind: 'stance',
          label: `${stance.charAt(0).toUpperCase()}${stance.slice(1)} attack`,
          stance,
        },
      ),
    [playSfx, selectedType, wrapAction],
  )

  const handleUseMove = useCallback(
    (id: string) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'move',
            moveId: id,
            selectedType: selectedType || undefined,
            clientActionId,
          }),
        {
          kind: 'move',
          label: availableMoves.find((move) => move.id === id)?.name || 'Move',
          moveId: id,
        },
      ),
    [availableMoves, selectedType, wrapAction],
  )
  const handleUseItem = useCallback(
    (id: string, targetPokemonIndex?: number) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'item',
            itemId: id,
            pokemonIndex: targetPokemonIndex,
            clientActionId,
          }),
        {
          kind: 'item',
          label: 'Using item',
          itemId: id,
          pokemonIndex: targetPokemonIndex,
        },
      ),
    [wrapAction],
  )
  const handleSwapPokemon = useCallback(
    (idx: number) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'swap',
            pokemonIndex: idx,
            clientActionId,
          }),
        {
          kind: 'swap',
          label: `Switching to ${battleState.playerTeam[idx]?.name || 'Pokemon'}`,
          pokemonIndex: idx,
        },
      ),
    [battleState.playerTeam, wrapAction],
  )
  const handleUseTera = useCallback(
    () =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({ kind: 'tera', clientActionId }),
        {
          kind: 'power',
          label: 'Terastallizing',
        },
      ),
    [wrapAction],
  )
  const handleUseMega = useCallback(
    (id: string) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'mega',
            formId: id,
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Mega Evolution',
        },
      ),
    [wrapAction],
  )
  const handleUseZMove = useCallback(
    (slot?: 0 | 1) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({ kind: 'z-move', slot, clientActionId }),
        {
          kind: 'power',
          label: 'Preparing Z-Move',
        },
      ),
    [wrapAction],
  )
  const handleUseDynamax = useCallback(
    () =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({ kind: 'dynamax', clientActionId }),
        {
          kind: 'power',
          label: 'Dynamaxing',
        },
      ),
    [wrapAction],
  )
  const handleUseVictory = useCallback(
    (id: string) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'victory',
            itemId: id,
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Victory Power',
          itemId: id,
        },
      ),
    [wrapAction],
  )
  const handleUseWeather = useCallback(
    () =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'weather',
            battleId: battleState.battleId,
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Weather Power',
        },
      ),
    [battleState.battleId, wrapAction],
  )
  const handleUseShout = useCallback(
    () =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'shout',
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Battle Shout',
        },
      ),
    [wrapAction],
  )
  const handleUseCircadian = useCallback(
    () =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'circadian',
            battleId: battleState.battleId,
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Circadian Power',
        },
      ),
    [battleState.battleId, wrapAction],
  )
  const handleUseDimensionalShift = useCallback(
    (type: 'time' | 'space' | 'chaos') =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'dimensional-shift',
            shiftType: type,
            clientActionId,
          }),
        {
          kind: 'power',
          label: 'Dimensional Shift',
        },
      ),
    [wrapAction],
  )

  const handleSurrender = useCallback(
    () =>
      wrapAction(
        async (clientActionId) => {
          playSfx('flee')
          return submitBattleActionRequest({
            kind: 'surrender',
            clientActionId,
          })
        },
        {
          kind: 'surrender',
          label: 'Surrendering',
        },
      ),
    [playSfx, wrapAction],
  )

  const handleDoublesSubmit = useCallback(
    (actions: DoublesAction[]) => {
      if (isWaitingForOpponent) return
      return wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'doubles',
            actions,
            clientActionId,
          }),
        { kind: 'doubles', label: 'Resolving double turn' },
      )
    },
    [wrapAction, isWaitingForOpponent],
  )
  const handleDoublesReplace = useCallback(
    (slot: 0 | 1, pokemonIndex: number) =>
      wrapAction(
        (clientActionId) =>
          submitBattleActionRequest({
            kind: 'doubles-replace',
            slot,
            pokemonIndex,
            clientActionId,
          }),
        { kind: 'swap', label: 'Sending in a replacement', pokemonIndex },
      ),
    [wrapAction],
  )

  const handleDoublesChooseAction = useCallback(
    (action: DoublesAction) => {
      if (
        isProcessing ||
        isWaitingForServer ||
        isWaitingForOpponent ||
        battleState.status !== 'ongoing'
      )
        return
      const staged = stageDoublesAction(battleState, doublesDraft, action)
      if (!staged) return
      setDoublesDraft(staged.draft)
      if (staged.nextSlot !== undefined) {
        setSelectedDoublesSlot(staged.nextSlot)
        setSelectedDoublesTarget(getDefaultDoublesTarget(battleState))
        return
      }
      if (staged.actions) void handleDoublesSubmit(staged.actions)
    },
    [
      battleState,
      doublesDraft,
      handleDoublesSubmit,
      isProcessing,
      isWaitingForServer,
      isWaitingForOpponent,
    ],
  )

  const handleDoublesChooseActor = useCallback(
    (slot: 0 | 1) => {
      if (
        isProcessing ||
        isWaitingForServer ||
        isWaitingForOpponent ||
        battleState.status !== 'ongoing' ||
        doublesDraft[slot]
      )
        return
      setSelectedDoublesSlot(slot)
      setSelectedDoublesTarget(getDefaultDoublesTarget(battleState))
    },
    [
      battleState,
      doublesDraft,
      isProcessing,
      isWaitingForOpponent,
      isWaitingForServer,
    ],
  )

  const selectableDoublesSlots =
    battleState.format === 'double'
      ? getEligibleDoublesActorSlots(battleState).filter(
          (slot) => !doublesDraft[slot],
        )
      : []

  const playerHasTeraEffect = !!activePlayerMon?.teraTypeOverride
  const choosingLead = needsPlayerLeadSelection(battleState)

  const contextValue = useMemo<BattleContextType>(
    () => ({
      battleState,
      activePlayerMon: activePlayerMon as any,
      activeEnemyMon: activeEnemyMon as any,
      selectedType,
      setSelectedType,
      selectedDoublesSlot,
      setSelectedDoublesSlot,
      doublesDraft,
      setDoublesDraft,
      selectedDoublesTarget,
      setSelectedDoublesTarget,
      handleDoublesChooseAction,
      isAnimating: isProcessing,
      isWaitingForServer,
      isWaitingForOpponent,
      pendingBattleAction,
      isBattlePanelLoading,
      hasPowerKeyItems,
      availableMoves,
      battlePowersData,
      playerHasTeraEffect,
      handleStanceSelect,
      handleUseItem,
      handleUseTera,
      handleUseMega,
      handleUseZMove,
      handleUseDynamax,
      handleUseMove,
      handleUseVictory,
      handleUseWeather,
      handleUseShout,
      handleUseCircadian,
      handleUseDimensionalShift,
      handleSwapPokemon,
      handleSurrender,
      handleDoublesSubmit,
      handleDoublesReplace,
    }),
    [
      battleState,
      activePlayerMon,
      activeEnemyMon,
      selectedType,
      selectedDoublesSlot,
      doublesDraft,
      selectedDoublesTarget,
      handleDoublesChooseAction,
      isProcessing,
      isWaitingForServer,
      isWaitingForOpponent,
      pendingBattleAction,
      isBattlePanelLoading,
      hasPowerKeyItems,
      availableMoves,
      battlePowersData,
      playerHasTeraEffect,
      handleStanceSelect,
      handleUseItem,
      handleUseTera,
      handleUseMega,
      handleUseZMove,
      handleUseDynamax,
      handleUseMove,
      handleUseVictory,
      handleUseWeather,
      handleUseShout,
      handleUseCircadian,
      handleUseDimensionalShift,
      handleSwapPokemon,
      handleSurrender,
      handleDoublesSubmit,
      handleDoublesReplace,
    ],
  )

  if (!activePlayerMon || !activeEnemyMon) return <div>Sync Error</div>

  return (
    <BattleProvider value={contextValue}>
      <div className="game-desktop-activity-stage game-activity-chrome relative flex h-full min-h-0 flex-col overflow-hidden xl:my-4 xl:h-[calc(100%-2rem)]">
        <AnimatePresence>
          {showAlphaIntro && (
            <motion.div
              key={`alpha-intro-${initialState.battleId}`}
              className="pointer-events-none absolute inset-0 z-[90] flex items-center justify-center bg-game-night/55"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0.45, 1, 0.45, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.1, ease: 'easeInOut' }}
              aria-hidden="true"
            >
              <motion.div
                className="rounded-full bg-game-ochre/15 p-8 shadow-[0_0_90px_rgba(244,190,82,0.65)]"
                initial={{ scale: 0.55, rotate: -12 }}
                animate={{ scale: [0.55, 1.08, 1, 1.08, 1], rotate: 0 }}
                transition={{ duration: 2.1, ease: 'easeOut' }}
              >
                <AlphaIcon size={144} className="object-contain" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {showVsAnimation &&
            battleState.playerTrainer &&
            battleState.enemyTrainer && (
              <VSAnimation
                background={battleState.background}
                player={battleState.playerTrainer}
                enemy={battleState.enemyTrainer}
                onComplete={() => setShowVsAnimation(false)}
              />
            )}
        </AnimatePresence>
        <BattleScene
          battleState={battleState}
          anim={anim}
          selectedDoublesSlot={selectedDoublesSlot}
          selectedDoublesTarget={selectedDoublesTarget}
          onChooseDoublesTarget={setSelectedDoublesTarget}
          selectableDoublesSlots={selectableDoublesSlots}
          onChooseDoublesActor={handleDoublesChooseActor}
          disableDoublesTargetSelection={
            isProcessing ||
            isWaitingForServer ||
            battleState.status !== 'ongoing' ||
            !!battleState.pendingPlayerReplacementSlots?.length
          }
          isWaitingForOpponent={isWaitingForOpponent}
          hidePlayer={choosingLead}
          playerHasTeraEffect={contextValue.playerHasTeraEffect}
          playerHasZPowerEffect={!!activePlayerMon.zMoveReady}
          enemyHasTeraEffect={!!activeEnemyMon.teraTypeOverride}
          enemyHasZPowerEffect={false}
        />
        <BattleActionMenu />
      </div>

      {showResultScreen && (
        <div className="fixed inset-0 z-[100] bg-game-canvas">
          {battleState.rewards?.levelUp && (
            <LevelUpModal
              open={showLevelUpModal}
              onOpenChange={setShowLevelUpModal}
              newLevel={battleState.rewards.levelUp.newLevel}
              skillId={battleState.rewards.levelUp.skillId || 'battling'}
              onClose={() => setShowLevelUpModal(false)}
            />
          )}
          {currentResearchBreakthrough && (
            <ResearchLevelUpModal
              open={!!currentResearchBreakthrough}
              onOpenChange={(open) => {
                if (!open) {
                  const next = researchBreakthroughsToReveal[0]
                  setCurrentResearchBreakthrough(next || null)
                  setResearchBreakthroughsToReveal(
                    researchBreakthroughsToReveal.slice(1),
                  )
                }
              }}
              formId={currentResearchBreakthrough.formId}
              pokemonName={currentResearchBreakthrough.pokemonName}
              newLevel={currentResearchBreakthrough.newLevel}
              skillXpGranted={currentResearchBreakthrough.skillXpGranted}
              onClose={() => {
                const next = researchBreakthroughsToReveal[0]
                setCurrentResearchBreakthrough(next || null)
                setResearchBreakthroughsToReveal(
                  researchBreakthroughsToReveal.slice(1),
                )
              }}
            />
          )}
          {showCardReveal && (
            <CardRevealErrorBoundary
              onSkip={() => {
                setShowCardReveal(false)
              }}
            >
              <Suspense
                fallback={
                  <div
                    className="p-8 text-center"
                    role="status"
                    aria-live="polite"
                  >
                    Preparing battle cards…
                  </div>
                }
              >
                <CardDrawReveal
                  cards={cardsToReveal as TcgCard[]}
                  onComplete={() => setShowCardReveal(false)}
                />
              </Suspense>
            </CardRevealErrorBoundary>
          )}
          {taskExitModalData && (
            <TaskExitDialog
              data={taskExitModalData}
              open={showTaskExitModal}
              onOpenChange={setShowTaskExitModal}
            />
          )}
          <GameResult
            success={battleState.status === 'won'}
            background={battleState.background}
            title={
              battleState.status === 'won'
                ? 'VICTORY!'
                : battleState.status === 'draw'
                  ? 'DRAW'
                  : 'DEFEAT...'
            }
            message={
              battleState.status === 'won'
                ? `You defeated ${battleState.isWildBattle ? 'the wild Pokemon' : battleState.enemyName}!`
                : battleState.status === 'draw'
                  ? `Both teams are out of Pokemon. The battle ends in a draw.`
                  : `You were defeated by ${battleState.enemyName}...`
            }
            rewardSummary={battleState.rewards}
            icon={resultIcon}
            iconAlt={battleState.enemyName}
            titleColor={
              battleState.status === 'won'
                ? 'text-game-ochre'
                : battleState.status === 'draw'
                  ? 'text-game-night-text'
                  : 'text-game-danger'
            }
            additionalContent={
              <div className="space-y-3">
                {battleState.status === 'won' && (battleState.battleCapturePokemon || battleState.alphaCapturePokemon) && !battleState.battleCaptureStartedAt && !battleState.alphaCaptureStartedAt && (
                  <div>
                    <Button size="lg" className="w-full" disabled={isCaptureStarting || isReplayLoading}
                      aria-busy={isCaptureStarting}
                      onClick={async () => {
                        setIsCaptureStarting(true)
                        try {
                          const result = await attemptBattleCapture()
                          if (result.success) {
                            const captureReturnTo = gridPuzzleReturnTo
                              ? `?returnTo=${encodeURIComponent(gridPuzzleReturnTo)}`
                              : ''
                            router.push(`/game/locations/encounter${captureReturnTo}`)
                          }
                          else toast.error(result.error || 'Could not start the capture attempt.')
                        } catch {
                          toast.error('Could not start the capture attempt. Please try again.')
                        } finally {
                          setIsCaptureStarting(false)
                        }
                      }}>
                      {(battleState.battleCapturePokemon || battleState.alphaCapturePokemon)?.isAlpha
                        ? <AlphaIcon />
                        : <MdCatchingPokemon aria-hidden="true" className="h-5 w-5" />}
                      {isCaptureStarting ? 'Starting capture…' : 'Attempt Capture'}
                    </Button>
                  </div>
                )}
                {trainerResultMessage && (
                  <div>
                    <SectionDivider>Trainer's Words</SectionDivider>
                    <div className="flex min-h-12 items-center gap-3 border-b border-game-border/75 px-2 py-2 text-left">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center text-game-battle-orange">
                        {resultIcon ? (
                          <TaskIconDisplay
                            icon={resultIcon}
                            className="h-7 w-7"
                            normalizeVisibleBounds
                            outlineVisiblePixels
                          />
                        ) : (
                          <Swords className="h-5 w-5" aria-hidden="true" />
                        )}
                      </div>
                      <p className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-game-charcoal-strong">
                        {trainerResultMessage}
                      </p>
                    </div>
                  </div>
                )}
                {battleState.pvpRatingChange && (
                  <div className="flex items-center gap-3 rounded-md border border-game-border bg-game-surface p-4 text-left shadow-sm">
                    <div className="game-icon-orb game-icon-orb-discovery flex h-12 w-12 shrink-0 items-center justify-center border-game-ochre/45 text-game-ochre">
                      <Trophy className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-black uppercase tracking-wide text-game-moss-strong">
                        Ranked PvP rating
                      </p>
                      <p className="mt-1 text-sm text-game-ink">
                        <span className="font-bold">
                          {battleState.pvpRatingChange.change >= 0 ? '+' : ''}
                          {battleState.pvpRatingChange.change} rating
                        </span>{' '}
                        · now {battleState.pvpRatingChange.after.toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
                {expeditionProgress && (
                  <div className="text-left">
                    <SectionDivider>Expedition Progress</SectionDivider>
                    <div className="flex min-h-12 items-center gap-3 border-b border-game-border/75 px-2 py-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center text-game-ochre">
                        <BattleExpeditionProgressIcon
                          icon={expeditionProgress.stepIcon}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-game-ink">
                          {expeditionProgress.expeditionName || 'Expedition'}
                        </p>
                        <p className="mt-0.5 text-xs text-game-muted">
                          Progress {expeditionProgress.currentStep}/
                          {expeditionProgress.totalSteps} · Lives remaining{' '}
                          {expeditionProgress.canFail === false
                            ? 'Unlimited'
                            : `${expeditionProgress.livesLeft}/${expeditionProgress.maxLosses}`}
                        </p>
                        {expeditionProgress.progressed ? (
                          expeditionProgress.status === 'ready_to_claim' ? (
                            <p className="mt-1 text-sm text-game-ink">
                              You completed the expedition. Your rewards are
                              ready to claim.
                            </p>
                          ) : null
                        ) : expeditionProgress.status === 'failed' ? (
                          <p className="mt-1 text-sm text-game-danger">
                            The expedition ended here.
                          </p>
                        ) : expeditionProgress.canFail === false ? (
                          <p className="mt-1 text-sm text-game-ink">
                            Try this step again to continue.
                          </p>
                        ) : (
                          <p className="mt-1 text-sm text-game-ink">
                            One life was lost.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            }
            additionalContentFrame={false}
            onReturn={async () => {
              const cleared = await clearBattleState()
              if (!cleared.success) throw new Error('Could not clear battle')
              markExpeditionReturn(expeditionProgress?.expeditionId)
              void refreshUser(true, deriveInvalidatedDomainsFromRewardSummary(
                battleState.rewards, {
                  baseDomains: ['battleResults', 'pokemon', 'inventory', 'pokedex',
                    'completedTasks', 'rivalTrainer', 'sketchedMoves'],
                  expeditionProgress,
                },
              )).catch(() => {})
              if (gridPuzzleReturnTo) {
                const outcome = battleState.status === 'won' ? 'won' : 'lost'
                const separator = gridPuzzleReturnTo.includes('?') ? '&' : '?'
                router.replace(
                  `${gridPuzzleReturnTo}${separator}outcome=${outcome}`,
                )
              } else {
                router.replace('/game/explore')
              }
            }}
            secondaryAction={
              (battleState as any).isEligibleForReplay && !isGridExploreActivity ? (
                <Button
                  size="lg"
                  type="button"
                  disabled={isReplayLoading || isCaptureStarting}
                  aria-busy={isReplayLoading}
                  onClick={async () => {
                    setIsReplayLoading(true)
                    try {
                      const { startBattle } = await import('../actions')
                      const res = await startBattle(battleState.battleId)
                      if (res?.success) {
                        router.refresh()
                      } else {
                        router.push('/game/explore')
                      }
                    } catch (e) {
                      router.push('/game/explore')
                    } finally {
                      setIsReplayLoading(false)
                    }
                  }}
                  className="game-accent-button w-full border border-game-charcoal bg-game-charcoal font-bold shadow-sm transition-colors hover:bg-game-charcoal-strong"
                >
                  {isReplayLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Starting…
                    </>
                  ) : (
                    'Play Again'
                  )}
                </Button>
              ) : undefined
            }
          />
        </div>
      )}
    </BattleProvider>
  )
}
