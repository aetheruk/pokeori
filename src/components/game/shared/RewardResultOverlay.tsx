'use client'

import { GameLoadingState } from '@/components/game/shared/GameLoadingState'

import { MapIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useAudioActions } from '@/context/AudioContext'

const CardDrawReveal = lazy(() =>
  import('@/components/tcg/CardDrawReveal').then((module) => ({
    default: module.CardDrawReveal,
  })),
)

import { ResearchLevelUpModal } from '@/app/(frontend)/game/pokedex/_components/ResearchLevelUpModal'
import { LevelUpModal } from '@/components/game/level-up-modal'
import { GameResult } from '@/components/game/ResearchResult'
import { markExpeditionReturn } from '@/components/game/features/explore/expedition-return'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { SectionDivider } from '@/components/ui/section-divider'
import type { TaskExitModal, TaskIcon } from '@/data/tasks'
import type { CompleteTaskResult } from '@/utilities/tasks/actions'
import type {
  GuildExperienceReward,
  GuildRankUpReward,
  SkillExperienceReward,
  RewardSummary,
} from '@/utilities/rewards/reward-logic'

// We can define a generic result interface that covers tasks, battles, etc.
// But mostly they will differ slightly.
// For now, let's accept a shape that matches CompleteTaskResult mostly, or extend it.
export interface GenericResult {
  success: boolean
  /** Server-verified game outcome when completion succeeded but the activity was lost. */
  activitySuccess?: boolean
  message?: string
  /** Optional scenic artwork supplied by the activity that produced the result. */
  background?: string
  expeditionProgress?: {
    expeditionId: string
    expeditionName: string
    isChronicle?: boolean
    currentStep: number
    totalSteps: number
    losses: number
    maxLosses: number
    livesLeft: number
    canFail?: boolean
    status: 'active' | 'ready_to_claim' | 'failed'
    progressed: boolean
    stepIcon?: TaskIcon
  }
  summary?: GenericResult['rewards']
  rewards?: {
    xp: Record<string, number>
    items: any[]
    pokemon: any[]
    currency: any[]
    cards: any[]
    notices?: { id: string; title: string; message?: string; icon?: TaskIcon }[]
    levelUp?: any
    tasksCompleted?: any[]
    taskExitModals?: TaskExitModal[]
    banners?: any[]
    icons?: any[]
    titles?: any[]
    upgrades?: any[]
    researchBreakthroughs?: {
      formId: string
      pokemonName: string
      newLevel: number
      skillXpGranted: number
    }[]
    companionEvs?: RewardSummary['companionEvs']
    skillExperience?: SkillExperienceReward[]
    guildExperience?: GuildExperienceReward[]
    guildRankUps?: GuildRankUpReward[]
  }
  exitModal?: TaskExitModal
}

export type RewardResultStep =
  | 'idle'
  | 'level-up'
  | 'cards'
  | 'research-breakthrough'
  | 'summary'
  | 'exit-modal'

export function getRewardResultInitialStep(
  result: GenericResult | null,
): RewardResultStep {
  if (!result) return 'idle'

  const rewardSummary = result.rewards || result.summary
  if (rewardSummary?.levelUp) return 'level-up'

  const validCards =
    rewardSummary?.cards?.filter((card: any) => !card.discarded) || []
  if (validCards.length > 0) return 'cards'

  if (
    rewardSummary?.researchBreakthroughs &&
    rewardSummary.researchBreakthroughs.length > 0
  ) {
    return 'research-breakthrough'
  }

  return 'summary'
}

interface RewardResultOverlayProps {
  result: GenericResult | null
  onClose: () => void
  /** Scenic artwork for the result hero; the shared renderer falls back to the Lab. */
  background?: string
  icon?: TaskIcon | React.ReactNode
  iconAlt?: string // label for the icon
  title?: string
  message?: string | React.ReactNode
  /** Optional container to portal into. Useful if inside a Drawer/Dialog that traps focus. */
  container?: HTMLElement | null
  /** Optional secondary action button */
  secondaryAction?: React.ReactNode
  /** Optional run/encounter-specific information in the scrollable result body. */
  additionalContent?: React.ReactNode
  /** Show a follow-up choice after the normal result steps, before leaving the activity. */
  onFollowUp?: () => void
}

export function getRewardResultExitModalQueue(
  result: GenericResult | null,
): TaskExitModal[] {
  if (!result) return []

  const rewardSummary = result.rewards || result.summary
  return [
    ...(result.exitModal ? [result.exitModal] : []),
    ...(rewardSummary?.taskExitModals || []),
  ]
}

export function getRewardResultFirstStep(
  result: GenericResult | null,
): RewardResultStep {
  if (getRewardResultExitModalQueue(result).length > 0) return 'exit-modal'
  return getRewardResultInitialStep(result)
}

export function shouldShowRewardResultSecondaryAction(
  result: GenericResult | null,
): boolean {
  return getRewardResultExitModalQueue(result).length === 0
}

export function RewardResultOverlay({
  result,
  onClose,
  background,
  icon,
  iconAlt,
  title,
  message,
  container,
  secondaryAction,
  additionalContent,
  onFollowUp,
}: RewardResultOverlayProps) {
  const { playSfx } = useAudioActions()
  const gridActivityReturn = useGridActivityReturn()
  const lastPlayedResultRef = useRef<GenericResult | null>(null)
  const dismissedResultRef = useRef<GenericResult | null>(null)

  // State for sequential flow
  const [currentStep, setCurrentStep] = useState<RewardResultStep>(() =>
    getRewardResultInitialStep(result),
  )

  const [levelUpData, setLevelUpData] = useState<any | null>(null)
  const [rewardCards, setRewardCards] = useState<any[]>([])
  const [researchBreakthroughs, setResearchBreakthroughs] = useState<any[]>([])
  const [currentBreakthrough, setCurrentBreakthrough] = useState<any | null>(
    null,
  )
  const [exitModalData, setExitModalData] = useState<TaskExitModal | null>(null)
  const [exitModalQueue, setExitModalQueue] = useState<TaskExitModal[]>([])
  // The overlay stays mounted while result is null. Use the incoming result's
  // first step immediately so the explore screen cannot flash before the
  // initialization effect updates currentStep.
  const visibleStep = result
    ? currentStep === 'idle'
      ? dismissedResultRef.current === result
        ? 'idle'
        : getRewardResultFirstStep(result)
      : currentStep
    : 'idle'

  useEffect(() => {
    if (!result) {
      lastPlayedResultRef.current = null
      dismissedResultRef.current = null
      return
    }
    if (lastPlayedResultRef.current === result) return

    lastPlayedResultRef.current = result
    playSfx('flower_pickup')
  }, [playSfx, result])

  // Initialize the flow when a new result comes in
  useEffect(() => {
    if (!result) {
      setCurrentStep('idle')
      setExitModalData(null)
      setExitModalQueue([])
      return
    }

    const rewardSummary = result.rewards || result.summary

    // Prepare data
    if (rewardSummary?.levelUp) {
      setLevelUpData(rewardSummary.levelUp)
    }

    if (rewardSummary?.cards && rewardSummary.cards.length > 0) {
      const validCards = rewardSummary.cards.filter((c: any) => !c.discarded)
      const cards = validCards.map((c: any) => ({
        id: c.id,
        name: c.name,
        images: c.images,
        rarity: c.rarity || 'Common',
        supertype: 'Pokémon',
        subtypes: [],
        nationalPokedexNumbers: [],
        isNew: c.isNew,
      }))
      setRewardCards(cards)
    } else {
      setRewardCards([])
    }

    if (
      rewardSummary?.researchBreakthroughs &&
      rewardSummary.researchBreakthroughs.length > 0
    ) {
      setResearchBreakthroughs(rewardSummary.researchBreakthroughs)
    } else {
      setResearchBreakthroughs([])
    }

    const exitModals = getRewardResultExitModalQueue(result)
    setExitModalData(exitModals[0] || null)
    setExitModalQueue(exitModals.slice(1))

    const initialStep = getRewardResultInitialStep(result)
    if (initialStep === 'research-breakthrough') {
      const breakthroughs = rewardSummary?.researchBreakthroughs || []
      setCurrentBreakthrough(breakthroughs[0])
      setResearchBreakthroughs(breakthroughs.slice(1))
    }
    setCurrentStep(getRewardResultFirstStep(result))
  }, [result])

  // --- Step Handlers ---

  const handleLevelUpClose = () => {
    // Level Up -> Cards (if any) -> Summary
    if (rewardCards.length > 0) {
      setCurrentStep('cards')
    } else {
      setCurrentStep('summary')
    }
  }

  const handleCardRevealComplete = () => {
    // Cards -> Research Breakthrough (if any) -> Summary
    if (researchBreakthroughs.length > 0 || currentBreakthrough) {
      if (!currentBreakthrough && researchBreakthroughs.length > 0) {
        setCurrentBreakthrough(researchBreakthroughs[0])
        setResearchBreakthroughs(researchBreakthroughs.slice(1))
      }
      setCurrentStep('research-breakthrough')
    } else {
      setCurrentStep('summary')
    }
  }

  const handleResearchBreakthroughClose = () => {
    if (researchBreakthroughs.length > 0) {
      setCurrentBreakthrough(researchBreakthroughs[0])
      setResearchBreakthroughs(researchBreakthroughs.slice(1))
    } else {
      setCurrentBreakthrough(null)
      setCurrentStep('summary')
    }
  }

  const handleSummaryReturn = () => {
    // Summary -> Close. Exit dialogue is shown before the reward sequence.
    if (exitModalData) {
      setCurrentStep('exit-modal')
    } else {
      handleFinalClose()
    }
  }

  const handleExitModalClose = (open: boolean) => {
    if (!open) {
      if (exitModalQueue.length > 0) {
        const [nextModal, ...remainingModals] = exitModalQueue
        setExitModalData(nextModal)
        setExitModalQueue(remainingModals)
        return
      }
      setExitModalData(null)
      setCurrentStep(getRewardResultInitialStep(result))
    }
  }

  const handleFinalClose = () => {
    const rewardSummary = result?.rewards || result?.summary
    const expeditionProgress =
      result?.expeditionProgress || (rewardSummary as any)?.expeditionProgress
    markExpeditionReturn(expeditionProgress?.expeditionId)
    // Keep idle from falling back to the first reward step while the parent
    // clears this result.
    dismissedResultRef.current = result
    setCurrentStep('idle')
    setExitModalData(null)
    setExitModalQueue([])
    if (onFollowUp) {
      onFollowUp()
    } else if (gridActivityReturn) {
      gridActivityReturn.returnFromActivity(
        result?.activitySuccess ?? result?.success === true,
      )
    } else {
      onClose()
    }
  }

  if (!result) return null

  const rewardSummary = result.rewards || result.summary
  const showSecondaryAction =
    !gridActivityReturn && shouldShowRewardResultSecondaryAction(result)
  const expeditionProgress =
    result.expeditionProgress || (rewardSummary as any)?.expeditionProgress
  const expeditionLabel = expeditionProgress?.isChronicle
    ? 'Chronicle'
    : 'Expedition'
  const expeditionStepLabel = expeditionProgress?.isChronicle
    ? 'Chronicle step'
    : 'Expedition step'

  const expeditionUpdateContent = expeditionProgress ? (
    <div className="text-left">
      <SectionDivider>Expedition Progress</SectionDivider>
      <div className="flex min-h-12 items-center gap-3 border-b border-game-border/75 px-2 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center text-game-ochre">
          {expeditionProgress.stepIcon ? (
            <TaskIconDisplay
              icon={expeditionProgress.stepIcon}
              className="h-7 w-7"
              normalizeVisibleBounds
              outlineVisiblePixels
            />
          ) : (
            <MapIcon className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-game-ink">
            {expeditionProgress.expeditionName || expeditionLabel}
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
                You completed the {expeditionLabel.toLowerCase()}. Your rewards
                are ready to claim.
              </p>
            ) : null
          ) : expeditionProgress.status === 'failed' ? (
            <p className="mt-1 text-sm text-game-danger">
              The {expeditionLabel.toLowerCase()} ended here.
            </p>
          ) : expeditionProgress.canFail === false ? (
            <p className="mt-1 text-sm text-game-ink">
              Try the {expeditionStepLabel.toLowerCase()} again to continue.
            </p>
          ) : (
            <p className="mt-1 text-sm text-game-ink">One life was lost.</p>
          )}
        </div>
      </div>
    </div>
  ) : undefined

  return (
    <>
      {/* Keep Explore covered for the exit dialogue and complete reward sequence. */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[49] bg-game-surface"
      />

      {/* Card rewards use the same full-screen reveal surface as booster packs. */}
      {visibleStep === 'cards' && (
        <Suspense
          fallback={<GameLoadingState label="Preparing cards" fullscreen overlay />}
        >
          <CardDrawReveal
            cards={rewardCards}
            onComplete={handleCardRevealComplete}
          />
        </Suspense>
      )}

      {/* Summary remains a dialog so it can preserve the result-flow focus trap. */}

      <Dialog
        open={visibleStep === 'summary'}
        // The result flow is deliberately closed by its action buttons. A
        // parent Drawer/Dialog teardown must not dismiss it mid-transition.
        onOpenChange={() => undefined}
      >
        <DialogContent
          showCloseButton={false}
          container={container}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          className="!inset-0 !h-[100dvh] !max-h-none !w-screen !max-w-none !translate-x-0 !translate-y-0 m-0 flex flex-col gap-0 overflow-hidden rounded-none border-0 bg-game-surface p-0 shadow-none focus:outline-none sm:p-0"
        >
          <DialogTitle className="sr-only">Reward Result</DialogTitle>
          <div className="flex-1 w-full h-full flex flex-col overflow-hidden relative">
            {visibleStep === 'summary' && (
              <GameResult
                embedded
                success={result.success}
                background={background || result.background}
                title={title || (result.success ? 'COMPLETED!' : 'FAILED')}
                message={
                  message ||
                  result.message ||
                  (result.success
                    ? 'Action completed successfully.'
                    : 'Action failed.')
                }
                rewardSummary={rewardSummary as any}
                icon={icon}
                iconAlt={iconAlt || 'Icon'}
                sectionTitle="Result"
                titleColor={
                  result.success ? 'text-game-moss-strong' : 'text-game-danger'
                }
                additionalContent={additionalContent ? <>{expeditionUpdateContent}{additionalContent}</> : expeditionUpdateContent}
                additionalContentFrame={false}
                returnText="Continue"
                onReturn={handleSummaryReturn}
                secondaryAction={
                  showSecondaryAction ? secondaryAction : undefined
                }
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 1. Level Up Modal (Self-managed Portal) */}
      {visibleStep === 'level-up' && levelUpData && (
        <LevelUpModal
          open={true}
          onOpenChange={(open) => {
            if (!open) handleLevelUpClose()
          }}
          newLevel={levelUpData.newLevel}
          skillId={levelUpData.skillId || 'general'}
          onClose={handleLevelUpClose}
        />
      )}

      {/* 2. Task Exit Dialog (Self-managed Portal) */}
      <TaskExitDialog
        data={exitModalData}
        open={visibleStep === 'exit-modal'}
        onOpenChange={handleExitModalClose}
      />

      {/* 4. Research Breakthrough Modal (Self-managed Portal) */}
      {visibleStep === 'research-breakthrough' && currentBreakthrough && (
        <ResearchLevelUpModal
          open={true}
          onOpenChange={(open) => {
            if (!open) handleResearchBreakthroughClose()
          }}
          formId={currentBreakthrough.formId}
          pokemonName={currentBreakthrough.pokemonName}
          newLevel={currentBreakthrough.newLevel}
          skillXpGranted={currentBreakthrough.skillXpGranted}
          onClose={handleResearchBreakthroughClose}
        />
      )}
    </>
  )
}
