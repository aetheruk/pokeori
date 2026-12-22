import { Heart, MapIcon } from 'lucide-react'
import nextDynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'
import { GameResult } from '@/components/game/ResearchResult'
import { markExpeditionReturn } from '@/components/game/features/explore/expedition-return'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { SectionDivider } from '@/components/ui/section-divider'
import type { TaskExitModal, TaskIcon } from '@/data/tasks'
import type { TcgCard } from '@/data/tcg/types'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { getGameActivityRoute } from '@/utilities/games/activity-domain'
import { startGame } from '@/utilities/games/client-action-recovery'
import { startEncounterReplay } from '@/utilities/games/encounter-replay'
import { isGridExploreReturnPath } from '@/utilities/games/grid-explore-return'
import { startEncounter } from '../actions'

const LevelUpModal = nextDynamic(
  () =>
    import('@/components/game/level-up-modal').then((mod) => mod.LevelUpModal),
  {
    loading: () => (
      <div className="game-paper-background fixed inset-0 z-50 flex items-center justify-center bg-game-canvas">
        <LoadingSpinner size="lg" />
      </div>
    ),
    ssr: false,
  },
)

const CardDrawReveal = nextDynamic(
  () =>
    import('@/components/tcg/CardDrawReveal').then((mod) => mod.CardDrawReveal),
  {
    loading: () => (
      <div className="game-paper-background fixed inset-0 z-50 flex items-center justify-center bg-game-canvas">
        <LoadingSpinner size="lg" />
      </div>
    ),
    ssr: false,
  },
)

import { ResearchLevelUpModal } from '@/app/(frontend)/game/pokedex/_components/ResearchLevelUpModal'

interface EncounterResultsProps {
  captureResult: {
    success: boolean
    caught: boolean
    pokemonName?: string
    resultMessage?: string
    rewards?: RewardSummary
    messages?: string[]
    failMessage?: string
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
      stepIcon?: TaskIcon
    }
  } | null
  encounter: any
  locationName: string
  background?: string
  refreshUser: ReturnType<typeof import('@/context/UserContext').useUser>['refreshUser']
  taskExitModalData?: TaskExitModal | null
  showTaskExitModal: boolean
  setShowTaskExitModal: (show: boolean) => void
  setTaskExitModalData: (data: TaskExitModal | null) => void
  showLevelUpModal: boolean
  setShowLevelUpModal: (show: boolean) => void
  currentResearchBreakthrough: any | null
  setCurrentResearchBreakthrough: (data: any | null) => void
  researchBreakthroughsToReveal: any[]
  setResearchBreakthroughsToReveal: (data: any[]) => void
  showCardReveal: boolean
  setShowCardReveal: (show: boolean) => void
  cardsToReveal: TcgCard[]
  setCardsToReveal: (cards: TcgCard[]) => void
  setPhase: (phase: 'quiz' | 'capture' | 'result') => void
  onReplayStart: () => void
  onReplay: () => void
  returnPath?: string | null
}

export function EncounterResults({
  captureResult,
  encounter,
  locationName,
  background,
  refreshUser,
  taskExitModalData,
  showTaskExitModal,
  setShowTaskExitModal,
  setTaskExitModalData,
  showLevelUpModal,
  setShowLevelUpModal,
  currentResearchBreakthrough,
  setCurrentResearchBreakthrough,
  researchBreakthroughsToReveal,
  setResearchBreakthroughsToReveal,
  showCardReveal,
  setShowCardReveal,
  cardsToReveal,
  setCardsToReveal,
  setPhase,
  onReplayStart,
  onReplay,
  returnPath,
}: EncounterResultsProps) {
  const router = useRouter()
  const [replayLoading, setReplayLoading] = useState(false)

  if (!captureResult) return null

  const isGridExploreActivity = isGridExploreReturnPath(returnPath)
  const expeditionProgress = captureResult.expeditionProgress
  const capturePokemonFormId =
    captureResult.formId ||
    captureResult.pokemonId?.toString() ||
    encounter.pokemonId.toString()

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
                You completed the expedition. Your rewards are ready to claim.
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
            <p className="mt-1 text-sm text-game-ink">One life was lost.</p>
          )}
        </div>
      </div>
    </div>
  ) : null

  const messagesContent =
    captureResult.messages && captureResult.messages.length > 0 ? (
      <div>
        <SectionDivider>Capture Notes</SectionDivider>
        <div className="flex min-h-12 items-center gap-3 border-b border-game-border/75 px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center">
            <TaskIconDisplay
              icon={{ type: 'pokemon', id: capturePokemonFormId }}
              className="h-7 w-7"
              normalizeVisibleBounds
              outlineVisiblePixels
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            {captureResult.messages.map((msg, i) => (
              <p
                key={i}
                className="text-sm font-medium leading-relaxed text-game-charcoal-strong"
              >
                {msg}
              </p>
            ))}
          </div>
        </div>
      </div>
    ) : null

  return (
    <>
      {captureResult.rewards?.levelUp && (
        <LevelUpModal
          open={showLevelUpModal}
          onOpenChange={setShowLevelUpModal}
          newLevel={captureResult.rewards.levelUp.newLevel}
          skillId={captureResult.rewards.levelUp.skillId || 'catching'}
          onClose={() => {
            setShowLevelUpModal(false)
          }}
        />
      )}
      {currentResearchBreakthrough && (
        <ResearchLevelUpModal
          open={!!currentResearchBreakthrough}
          onOpenChange={(open) => {
            if (!open) {
              const next = researchBreakthroughsToReveal[0]
              const remaining = researchBreakthroughsToReveal.slice(1)
              setCurrentResearchBreakthrough(next || null)
              setResearchBreakthroughsToReveal(remaining)
              if (!next && captureResult.rewards?.levelUp) {
                setShowLevelUpModal(true)
              }
            }
          }}
          formId={currentResearchBreakthrough.formId}
          pokemonName={currentResearchBreakthrough.pokemonName}
          newLevel={currentResearchBreakthrough.newLevel}
          skillXpGranted={currentResearchBreakthrough.skillXpGranted}
          onClose={() => {
            const next = researchBreakthroughsToReveal[0]
            const remaining = researchBreakthroughsToReveal.slice(1)
            setCurrentResearchBreakthrough(next || null)
            setResearchBreakthroughsToReveal(remaining)
            if (!next && captureResult.rewards?.levelUp) {
              setShowLevelUpModal(true)
            }
          }}
        />
      )}
      {showCardReveal && cardsToReveal.length > 0 && (
        <CardDrawReveal
          cards={cardsToReveal}
          onComplete={() => {
            setShowCardReveal(false)
            setCardsToReveal([])
            if (taskExitModalData) {
              setShowTaskExitModal(true)
              return
            }
            if (
              captureResult.rewards?.researchBreakthroughs &&
              captureResult.rewards.researchBreakthroughs.length > 0
            ) {
              return
            }
            if (captureResult.rewards?.levelUp) {
              setShowLevelUpModal(true)
              return
            }
            setPhase('result')
          }}
        />
      )}
      {taskExitModalData && (
        <TaskExitDialog
          open={showTaskExitModal}
          onOpenChange={(open) => {
            setShowTaskExitModal(open)
            if (!open) {
              setTaskExitModalData(null)
              if (captureResult.rewards?.levelUp) {
                setShowLevelUpModal(true)
              }
            }
          }}
          data={taskExitModalData}
        />
      )}
      <GameResult
        success={captureResult.caught}
        background={
          background ||
          encounter?.background ||
          encounter?.locationSnapshot?.background
        }
        title={captureResult.caught ? 'Caught!' : 'Escaped'}
        message={
          captureResult.resultMessage ||
          (captureResult.caught
            ? `You caught ${encounter.isShiny ? 'Shiny ' : ''}${captureResult.pokemonName || encounter.pokemonName}!`
            : captureResult.failMessage ||
              (captureResult as any).message ||
              'The wild Pokemon fled.')
        }
        rewardSummary={captureResult.rewards}
        icon={{ type: 'pokemon', id: capturePokemonFormId }}
        iconAlt={locationName}
        sectionTitle="Encounter Result"
        titleColor={
          captureResult.caught ? 'text-game-moss-strong' : 'text-game-muted'
        }
        returnText="Continue"
        onReturn={() => {
          markExpeditionReturn(expeditionProgress?.expeditionId)
          void refreshUser(true, deriveInvalidatedDomainsFromRewardSummary(
            captureResult.rewards, {
              baseDomains: ['locationEncounterResults', 'inventory', 'pokedex',
                'completedTasks', ...(captureResult.caught ? ['pokemon', 'abilityDex'] as const : [])],
              expeditionProgress,
            },
          )).catch(() => {})
          if (returnPath && !encounter.locationId?.startsWith('fishing:')) {
            const separator = returnPath.includes('?') ? '&' : '?'
            const outcome =
              encounter.gridAdventureReturnOutcome ||
              (captureResult.caught ? 'won' : 'lost')
            router.push(
              `${returnPath}${separator}outcome=${outcome}`,
            )
          } else {
            router.push('/game/explore')
          }
        }}
        secondaryAction={
          encounter.isEligibleForReplay && !isGridExploreActivity ? (
            <Button
              size="lg"
              type="button"
              disabled={replayLoading}
              aria-busy={replayLoading}
              onClick={async () => {
                setReplayLoading(true)
                onReplayStart()
                try {
                  const target = await startEncounterReplay(encounter, startEncounter, startGame)
                  if (target === 'rock-smash') {
                    router.push(getGameActivityRoute('rock-smash'))
                  } else if (target === 'roaming-snap') {
                    router.push(getGameActivityRoute('snap'))
                  } else if (target === 'location') {
                    onReplay()
                  } else {
                    setReplayLoading(false)
                    router.push('/game/explore')
                  }
                } catch (e) {
                  setReplayLoading(false)
                  router.push('/game/explore')
                }
              }}
              variant="outline"
              className="w-full font-bold"
            >
              Play Again
            </Button>
          ) : undefined
        }
        additionalContent={
          expeditionUpdateContent || messagesContent ? (
            <div className={expeditionUpdateContent ? 'space-y-3' : undefined}>
              {expeditionUpdateContent}
              {messagesContent}
            </div>
          ) : undefined
        }
        additionalContentFrame={false}
      />
    </>
  )
}
