import { createRewardClaim } from '../reward-claim'
import { activityCards } from '../activity-cards'
import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAudioActions } from '@/context/AudioContext'
import { useRarePokemonLossConfirmation } from '@/components/game/shared/rare-pokemon-loss-confirmation'
import { checkRequirement } from '@/utilities/requirements'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'
import {
  completeTask,
  type CompleteTaskResult,
} from '@/utilities/tasks/actions'
import { completeVoyage } from '@/utilities/voyages/actions'
import {
  abandonExpedition,
  chooseExpeditionBranch,
  claimExpeditionRewards,
  completeCurrentUserExpeditionTaskStep,
  failCurrentUserExpeditionTaskStep,
  startExpedition,
} from '@/utilities/expeditions/actions'
import { startEncounter } from '@/app/(frontend)/game/locations/encounter/actions'
import { startGame } from '@/app/(frontend)/game/games/actions'
import { prepareTcgPvp } from '@/app/(frontend)/game/research/games/tcg-battle'
import { startFieldResearch } from '@/app/(frontend)/game/field-research/actions'
import { getGameActivityRoute } from '@/utilities/games/activity-route'
import { getGameActivityRouteForId } from '../game-routes'
import {
  startBattle,
  startVsSeekerBattle,
} from '@/app/(frontend)/game/battles/actions'
import { JOHTO_SHADOW_EGG_CUTSCENE } from '@/data/johto-crystal-investigation'
import type { Task } from '@/data/tasks/types'
import { acceptEventTask } from '@/utilities/events/actions'
import { shouldUseCompletedExpeditionTaskReplay } from '@/utilities/expeditions/task-replay'
import type { RequirementData } from '@/utilities/requirements'
import type { ExploreItem } from '../types'
import { usesDirectChatExit } from '../task-result-flow'
import { ShopConfig } from '@/data/shops/types'
import { VoyageConfig } from '@/data/voyages/types'
import {
  clearExpeditionReturn,
} from '../expedition-return'

const { expeditions } = activityCards

export function useExploreActions(
  userData: RequirementData | null,
  refreshUser: (
    force?: boolean,
    invalidates?: GameDataKeys[],
  ) => Promise<RequirementData | undefined>,
) {
  const router = useRouter()
  const { playSfx, resumeMusic } = useAudioActions()
  const { confirmPermanentLoss, rarePokemonLossWarning } = useRarePokemonLossConfirmation()

  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [taskCutscene, setTaskCutscene] = useState<Task | null>(null)
  const [claim] = useState(createRewardClaim)
  const cutsceneCompletion = useRef<{ taskId: string; requestId: string } | null>(null)
  const submittingCutscene = useRef(false)

  // Modal States managed here to keep main component clean
  const [selectedItem, setSelectedItem] = useState<ExploreItem | null>(null)
  const [activeShop, setActiveShop] = useState<ShopConfig | null>(null)
  const [activeVoyage, setActiveVoyage] = useState<VoyageConfig | null>(null)
  const [voyageRewardResult, setVoyageRewardResult] = useState<any | null>(null)
  const [expeditionRewardResult, setExpeditionRewardResult] = useState<
    any | null
  >(null)
  const [isAbandonExpeditionConfirmOpen, setIsAbandonExpeditionConfirmOpen] =
    useState(false)

  // Task States
  const [completionResult, setCompletionResult] =
    useState<CompleteTaskResult | null>(null)
  const [lastCompletedTask, setLastCompletedTask] = useState<any | null>(null)
  const [isSelectionModalOpen, setIsSelectionModalOpen] = useState(false)
  const [selectedTaskForCompletion, setSelectedTaskForCompletion] = useState<
    any | null
  >(null)
  const [exitModalData, setExitModalData] = useState<any | null>(null)
  const [isExitModalOpen, setIsExitModalOpen] = useState(false)
  const [isChatExitBackdropOpen, setIsChatExitBackdropOpen] = useState(false)
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null)
  const [enterModalTask, setEnterModalTask] = useState<any | null>(null)
  const [isEnterModalOpen, setIsEnterModalOpen] = useState(false)
  const [expeditionEnterModalTaskId, setExpeditionEnterModalTaskId] = useState<
    string | null
  >(null)

  const getExpeditionLabel = (expeditionId?: string | null) =>
    expeditionId &&
    expeditions.find((entry) => entry.id === expeditionId)?.chronicle
      ? 'Chronicle'
      : 'Expedition'
  const getExpeditionPathLabel = (expeditionId?: string | null) =>
    expeditionId &&
    expeditions.find((entry) => entry.id === expeditionId)?.chronicle
      ? 'chronicle'
      : 'route'
  const [rivalSelectionTask, setRivalSelectionTask] = useState<any | null>(null)
  const [isRivalSelectionOpen, setIsRivalSelectionOpen] = useState(false)

  // Research State
  const [researchSelectionModalOpen, setResearchSelectionModalOpen] =
    useState(false)
  const [selectedResearchEncounter, setSelectedResearchEncounter] = useState<
    any | null
  >(null)

  // Selection State (New)
  const [selectedPokemonIds, setSelectedPokemonIds] = useState<string[]>([])
  const [selectedEncounterItemId, setSelectedEncounterItemId] = useState<string | null>(
    null,
  )

  // PVP State
  const [pvpConfigId, setPvpConfigId] = useState<string | null>(null)
  const [showPvpModal, setShowPvpModal] = useState(false)
  const [showQueueModal, setShowQueueModal] = useState(false)
  const [tcgPvpConfigId, setTcgPvpConfigId] = useState<string | null>(null)
  const [showTcgPvpModal, setShowTcgPvpModal] = useState(false)

  const playSelectSfx = () => playSfx('select')

  const togglePokemonSelection = (id: string, max: number) => {
    setSelectedPokemonIds((prev) => {
      if (prev.includes(id)) return prev.filter((pid) => pid !== id)
      if (prev.length >= max) return prev
      return [...prev, id]
    })
  }

  const handleCompleteVoyage = async (voyageId: string) => {
    const voyage = userData?.user.activeVoyages?.find(entry => entry.voyageId === voyageId)
    const run = JSON.stringify([userData?.user.id, 'voyage', voyageId, voyage?.endTime])
    try {
      await claim(run, async requestId => {
        setLoadingId(voyageId)
        try {
          const result = await completeVoyage(voyageId, requestId)
          if (result.success) {
            refreshUser(
              true,
              deriveInvalidatedDomainsFromRewardSummary(
                (result as any).rewards || (result as any).summary,
                { baseDomains: ['inventory', 'completedTasks'] },
              ),
            )
            setSelectedItem(null)
            setVoyageRewardResult({ ...result, voyageId })
          } else {
            toast.error(result.message || 'Failed to complete voyage')
          }
        } finally {
          setLoadingId(null)
        }
      })
    } catch {
      toast.error('Couldn’t confirm the voyage rewards. Tap the voyage to check again.')
    }
  }

  const checkResearchPokemonConsumption = (encounter: any) => {
    if (!encounter.criteria) return false
    return encounter.criteria.some(
      (c: any) => c.type === 'pokemon_owned' && c.consume,
    )
  }

  const getActiveExpeditionRun = () => {
    return (userData as any)?.activeExpedition || null
  }

  const buildTaskExploreItem = async (
    taskId: string,
    fromExpeditionTaskStep = false,
  ): Promise<ExploreItem | null> => {
    const { getTaskById } = await import('@/data/tasks')
    const taskDefinition = getTaskById(taskId)
    if (!taskDefinition) {
      return null
    }

    return {
      ...taskDefinition,
      type: 'task',
      originalData: taskDefinition,
      fromExpeditionTaskStep,
    } as ExploreItem
  }

  const reopenExpeditionPanel = useCallback(
    async (expeditionId?: string | null) => {
      const targetExpeditionId =
        expeditionId || (userData as any)?.activeExpedition?.expeditionId
      const expedition = targetExpeditionId
        ? expeditions.find((entry) => entry.id === targetExpeditionId)
        : undefined

      if (!expedition) {
        clearExpeditionReturn()
        setSelectedItem(null)
        return
      }

      clearExpeditionReturn()
      setSelectedPokemonIds([])
      setSelectedEncounterItemId(null)
      setSelectedItem({
        ...expedition,
        type: 'expedition',
        originalData: expedition,
      } as ExploreItem)
      setLoadingId(targetExpeditionId)

      try {
        await refreshUser()
      } catch (error) {
        console.error('Failed to refresh expedition progress', error)
        setSelectedItem(null)
        toast.error(
          'Progress was saved, but Explore could not refresh. Reopen the expedition to continue.',
        )
      } finally {
        setLoadingId(null)
      }
    },
    [refreshUser, userData],
  )

  const handleStartExpedition = async (expeditionId: string) => {
    const expeditionLabel = getExpeditionLabel(expeditionId)
    setLoadingId(expeditionId)
    try {
      const result = await startExpedition(expeditionId, crypto.randomUUID())
      if (!result.success) {
        toast.error(
          result.message || `Failed to start ${expeditionLabel.toLowerCase()}`,
        )
        return
      }

      refreshUser(true, ['activeExpedition', 'inventory'])
    } catch (error) {
      toast.error(`Failed to start ${expeditionLabel.toLowerCase()}`)
    } finally {
      setLoadingId(null)
    }
  }

  const handleClaimExpeditionRewards = async (expeditionId: string) => {
    const expeditionLabel = getExpeditionLabel(expeditionId)
    const run = JSON.stringify([userData?.user.id, 'expedition', expeditionId, getActiveExpeditionRun()?.startedAt])
    try {
      await claim(run, async requestId => {
        setLoadingId(expeditionId)
        try {
          const result = await claimExpeditionRewards(expeditionId, requestId)
          if (!result.success) {
            toast.error(
              result.message ||
                `Failed to claim ${expeditionLabel.toLowerCase()} rewards`,
            )
            return
          }

          const rewards = (result as any).rewards || (result as any).summary
          setExpeditionRewardResult({
            ...result,
            rewards,
            expeditionId,
          })
          refreshUser(
            true,
            deriveInvalidatedDomainsFromRewardSummary(rewards, {
              baseDomains: ['activeExpedition', 'expeditionResults'],
            }),
          )
        } finally {
          setLoadingId(null)
        }
      })
    } catch {
      toast.error('Couldn’t confirm the rewards. Tap the expedition to check again.')
    }
  }

  const handleAbandonExpedition = async () => {
    const activeRun = getActiveExpeditionRun()
    const expeditionLabel = getExpeditionLabel(activeRun?.expeditionId)
    if (!activeRun) {
      setIsAbandonExpeditionConfirmOpen(false)
      toast.error(`No active ${expeditionLabel.toLowerCase()} to abandon`)
      return
    }

    setLoadingId(activeRun.expeditionId)
    try {
      const result = await abandonExpedition(crypto.randomUUID())
      if (!result.success) {
        toast.error(
          result.message ||
            `Failed to abandon ${expeditionLabel.toLowerCase()}`,
        )
        return
      }

      refreshUser(true, ['activeExpedition', 'expeditionResults', 'inventory'])
      setIsAbandonExpeditionConfirmOpen(false)
      setSelectedItem(null)
    } catch (error) {
      toast.error(`Failed to abandon ${expeditionLabel.toLowerCase()}`)
    } finally {
      setLoadingId(null)
    }
  }

  const handleRequestAbandonExpedition = () => {
    const activeRun = getActiveExpeditionRun()
    const expeditionLabel = getExpeditionLabel(activeRun?.expeditionId)
    if (!activeRun) {
      toast.error(`No active ${expeditionLabel.toLowerCase()} to abandon`)
      return
    }

    setIsAbandonExpeditionConfirmOpen(true)
  }

  const handleStartExpeditionStep = async (expeditionId: string) => {
    const activeRun = getActiveExpeditionRun()
    const expeditionLabel = getExpeditionLabel(expeditionId)
    const expeditionLabelLower = expeditionLabel.toLowerCase()
    const pathLabel = getExpeditionPathLabel(expeditionId)

    if (!activeRun || activeRun.expeditionId !== expeditionId) {
      toast.error(`No active ${expeditionLabelLower} for this ${pathLabel}`)
      return
    }

    if (activeRun.status !== 'active') {
      toast.error(`${expeditionLabel} is not in progress`)
      return
    }

    const currentStep = activeRun.steps?.[activeRun.currentStepIndex]
    if (!currentStep) {
      toast.error(`No ${expeditionLabelLower} step available`)
      return
    }

    const currentStepType = currentStep.type || 'activity'
    if (currentStepType === 'branch_choice') {
      toast.error(`Choose a branch in the ${pathLabel} path first`)
      return
    }

    if (currentStepType === 'result_branch') {
      toast.error(`Complete the previous ${expeditionLabelLower} step first`)
      return
    }

    if (!currentStep.activityType || !currentStep.activityId) {
      toast.error(`Current ${expeditionLabelLower} step is invalid`)
      return
    }

    setLoadingId(expeditionId)

    try {
      if (currentStep.activityType === 'location') {
        const result = await startEncounter(currentStep.activityId)
        if (result.success) {
          router.push('/game/locations/encounter')
          return
        }

        toast.error(`Failed to start ${expeditionLabelLower} location step`)
        return
      }

      if (currentStep.activityType === 'battle') {
        const result = await startBattle(currentStep.activityId)
        if (result.success) {
          router.push('/game/battles/encounter')
          return
        }

        if (result.error === 'PVP_FRIENDLY') {
          setPvpConfigId(currentStep.activityId)
          setShowPvpModal(true)
        } else if (result.error === 'PVP_RANKED') {
          setPvpConfigId(currentStep.activityId)
          setShowQueueModal(true)
        } else {
          toast.error(
            result.error ||
              `Failed to start ${expeditionLabelLower} battle step`,
          )
        }

        return
      }

      if (
        currentStep.activityType === 'game' ||
        currentStep.activityType === 'field-research'
      ) {
        const result =
          currentStep.activityType === 'game'
            ? await startGame(currentStep.activityId)
            : await startFieldResearch(currentStep.activityId)
        if (result.success) {
          router.push(
            currentStep.activityType === 'game'
              ? getGameActivityRouteForId(currentStep.activityId) || '/game'
              : '/game/field-research',
          )
          return
        }

        toast.error(
          result.error ||
            `Failed to start ${expeditionLabelLower} minigame step`,
        )
        return
      }

      if (currentStep.activityType === 'task') {
        const taskExploreItem = await buildTaskExploreItem(
          currentStep.activityId,
          true,
        )
        if (!taskExploreItem) {
          toast.error(
            `Task definition not found for ${expeditionLabelLower} step`,
          )
          return
        }

        setExpeditionEnterModalTaskId(currentStep.activityId)
        setEnterModalTask(null)
        setIsEnterModalOpen(false)
        setSelectedItem(taskExploreItem)

        return
      }
    } catch (error) {
      toast.error(`Failed to start ${expeditionLabelLower} step`)
    } finally {
      setLoadingId(null)
    }
  }

  const handleChooseExpeditionBranch = async (
    expeditionId: string,
    branchNodeStepId: string,
    branchId: string,
  ) => {
    setLoadingId(expeditionId)
    try {
      const result = await chooseExpeditionBranch(
        expeditionId,
        branchNodeStepId,
        branchId,
      )
      if (!result.success) {
        toast.error(result.message || 'Failed to choose branch')
        return
      }

      refreshUser(true, ['activeExpedition'])
    } catch (error) {
      toast.error('Failed to choose branch')
    } finally {
      setLoadingId(null)
    }
  }

  const completeTaskCutscene = async () => {
    if (!taskCutscene || submittingCutscene.current) return
    const { id } = taskCutscene
    if (cutsceneCompletion.current?.taskId !== id) {
      cutsceneCompletion.current = { taskId: id, requestId: crypto.randomUUID() }
    }

    submittingCutscene.current = true
    setTaskCutscene(null)
    try {
      const result = await completeTask(id, undefined, cutsceneCompletion.current.requestId)
      if (result.success) {
        await refreshUser(
          true,
          deriveInvalidatedDomainsFromRewardSummary(result.rewards, {
            baseDomains: ['completedTasks', 'storyState'],
            requirements: taskCutscene.requirements,
            criteria: taskCutscene.criteria,
            expeditionProgress: result.expeditionProgress,
          }),
        )
        cutsceneCompletion.current = null
        setSelectedItem(null)
      } else {
        cutsceneCompletion.current = null
        toast.error(result.message || 'Could not complete the task. Try again.')
        await refreshUser(true, ['completedTasks', 'storyState'])
      }
    } catch {
      // A lost response can be retried with the same server-side idempotency key.
      toast.error('Could not save your progress. Try again.')
    } finally {
      submittingCutscene.current = false
      setCompletingTaskId(null)
    }
  }

  const loadingTask = useRef(false)
  const handleAction = async (item: any) => {
    if (!userData?.user) return

    resumeMusic()
    playSelectSfx()

    if (item.deferredTask || item.originalData.deferredActivity) {
      if (loadingTask.current) return
      loadingTask.current = true
      setLoadingId(item.id)
      try {
        item = item.deferredTask
          ? (await import('../expand-task')).expandTask(item)
          : (await import('../expand-activity')).expandActivity(item)
      } catch {
        toast.error('Could not load this activity. Please try again.')
        return
      } finally {
        loadingTask.current = false
        setLoadingId(null)
      }
    }

    // Task Logic
    if (item.type === 'task') {
      const task = item.originalData
      if (task.eventTaskState === 'accept') {
        setLoadingId(task.id)
        try { await acceptEventTask(task.id, crypto.randomUUID()); window.dispatchEvent(new Event('game-events-refresh')); toast.success('Event task accepted') }
        catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to accept task') }
        finally { setLoadingId(null) }
        return
      }
      const isExpeditionTaskFlow =
        Boolean((item as any).fromExpeditionTaskStep) ||
        expeditionEnterModalTaskId === task.id

      if (!isExpeditionTaskFlow && expeditionEnterModalTaskId) {
        setExpeditionEnterModalTaskId(null)
      }

      const existingCompletion = userData.completedTasks.find(
        (t) => t.taskId === task.id,
      )
      const isDone = !!existingCompletion
      const isDoneForModalFlow = isDone && !isExpeditionTaskFlow
      // Repeatable expedition tasks must use the normal completion path so
      // their rewards are granted on every run. Only already-completed,
      // non-repeatable tasks need the progress-only replay path.
      const isCompletedExpeditionReplay =
        shouldUseCompletedExpeditionTaskReplay({
          isExpeditionTaskFlow,
          isAlreadyCompleted: isDone,
          repeatable: task.repeatable,
        })

      if (task.rivalSelection && !isDoneForModalFlow) {
        if (isExpeditionTaskFlow) {
          setExpeditionEnterModalTaskId(task.id)
        } else {
          setExpeditionEnterModalTaskId(null)
        }
        setRivalSelectionTask(task)
        setIsRivalSelectionOpen(true)
        return
      }

      if (
        task.enterModal &&
        task.enterModal.length > 0 &&
        !isDoneForModalFlow
      ) {
        if (isExpeditionTaskFlow) {
          setExpeditionEnterModalTaskId(task.id)
        } else {
          setExpeditionEnterModalTaskId(null)
        }
        setEnterModalTask(task)
        setIsEnterModalOpen(true)
        return
      }

      if (usesDirectChatExit(task) && !isDoneForModalFlow) {
        if (isExpeditionTaskFlow) {
          setCompletingTaskId(task.id)
          try {
            const result = isCompletedExpeditionReplay
              ? await completeCurrentUserExpeditionTaskStep(task.id)
              : await completeTask(task.id, undefined, crypto.randomUUID())
            if (result.success) {
              setSelectedItem(null)
              setCompletionResult(result)
              setLastCompletedTask(task)
              await refreshUser(
                true,
                deriveInvalidatedDomainsFromRewardSummary(result.rewards, {
                  baseDomains: ['completedTasks', 'storyState', 'activeExpedition'],
                  requirements: task.requirements,
                  criteria: task.criteria,
                  expeditionProgress: result.expeditionProgress,
                }),
              )
            } else {
              toast.error(result.message || 'Failed to complete task')
            }
          } catch (e) {
            toast.error('Error completing task')
          } finally {
            setExpeditionEnterModalTaskId(null)
            setCompletingTaskId(null)
          }
          return
        }

        setCompletingTaskId(task.id)
        try {
          const result = isCompletedExpeditionReplay
            ? await completeCurrentUserExpeditionTaskStep(task.id)
            : await completeTask(task.id, undefined, crypto.randomUUID())
          if (result.success) {
            setSelectedItem(null)
            setExitModalData(task.exitModal)
            setIsChatExitBackdropOpen(true)
            setIsExitModalOpen(true)
            await refreshUser(
              true,
              deriveInvalidatedDomainsFromRewardSummary(result.rewards, {
                baseDomains: ['completedTasks', 'storyState'],
                requirements: task.requirements,
                criteria: task.criteria,
                expeditionProgress: result.expeditionProgress,
              }),
            )
          } else toast.error(result.message || 'Failed to complete task')
        } catch (e) {
          toast.error('Error completing task')
        } finally {
          if (isExpeditionTaskFlow) {
            setExpeditionEnterModalTaskId(null)
          }
          setCompletingTaskId(null)
        }
        return
      }

      if (isDoneForModalFlow && !task.repeatable && task.exitModal) {
        setExitModalData(task.exitModal)
        if (task.chat) setIsChatExitBackdropOpen(true)
        setIsExitModalOpen(true)
        if (isExpeditionTaskFlow) {
          setExpeditionEnterModalTaskId(null)
        }
        return
      }

      if (
        !isCompletedExpeditionReplay &&
        task.criteria &&
        task.criteria.length > 0 &&
        !task.criteria.every((c: any) =>
          checkRequirement(userData, c, {
            category: task.category,
            subCategory: task.subCategory,
          }),
        )
      ) {
        toast.error('Criteria not met')
        return
      }

      const needsSelection = task.criteria?.some(
        (c: any) => c.type === 'pokemon_owned' && c.consume,
      )

      if (needsSelection && !isCompletedExpeditionReplay) {
        // Now handled inline in GameInfoModal via ExploreModalContent and ActionButton
        // We just keep the selectedItem open.
        return
      }

      if (task.cutscene === JOHTO_SHADOW_EGG_CUTSCENE.id && !isExpeditionTaskFlow) {
        if (isDone || completingTaskId || submittingCutscene.current) return
        setCompletingTaskId(task.id)
        setTaskCutscene(task)
        return
      }

      setCompletingTaskId(task.id)
      try {
        const result = isCompletedExpeditionReplay
          ? await completeCurrentUserExpeditionTaskStep(task.id)
          : await completeTask(task.id, undefined, crypto.randomUUID())
        if (result.success) {
          if (isExpeditionTaskFlow) {
            setSelectedItem(null)
          } else {
            setSelectedItem(null)
          }
          if (!isExpeditionTaskFlow && usesDirectChatExit(task)) {
            setExitModalData(task.exitModal)
            setIsChatExitBackdropOpen(true)
            setIsExitModalOpen(true)
          } else {
            setCompletionResult(result)
            setLastCompletedTask(task) // Store task object
          }
          await refreshUser(
            true,
            deriveInvalidatedDomainsFromRewardSummary(result.rewards, {
              baseDomains: isExpeditionTaskFlow
                ? ['completedTasks', 'storyState', 'activeExpedition']
                : ['completedTasks', 'storyState'],
              requirements: task.requirements,
              criteria: task.criteria,
              expeditionProgress: result.expeditionProgress,
            }),
          )
        } else {
          toast.error(result.message || 'Failed to complete task')
        }
      } catch (e) {
        toast.error('Error completing task')
      } finally {
        if (isExpeditionTaskFlow) {
          setExpeditionEnterModalTaskId(null)
        }
        setCompletingTaskId(null)
      }
      return
    }

    // Voyage Logic
    if (item.type === 'voyage') {
      const voyage = item.originalData

      // Check if voyage is active and finished
      const userAny = userData.user as any
      const activeVoyages = (userAny.activeVoyages || []) as {
        voyageId: string
        endTime: string
      }[]

      const activeVoyage = activeVoyages.find((v) => v.voyageId === voyage.id)

      if (activeVoyage) {
        const endTime = new Date(activeVoyage.endTime).getTime()
        const now = Date.now()

        if (now >= endTime) {
          // It's finished, claim immediately
          handleCompleteVoyage(voyage.id)
          return
        }
      }

      setActiveVoyage(voyage)
      return
    }

    // Expedition Logic
    if (item.type === 'expedition') {
      const activeRun = getActiveExpeditionRun()

      if (activeRun) {
        if (activeRun.expeditionId !== item.id) {
          toast.error(
            `You already have an active ${getExpeditionLabel(
              activeRun.expeditionId,
            ).toLowerCase()}`,
          )
          return
        }

        if (activeRun.status === 'ready_to_claim') {
          await handleClaimExpeditionRewards(item.id)
          return
        }

        await handleStartExpeditionStep(item.id)
        return
      }

      await handleStartExpedition(item.id)
      return
    }

    // Shop Logic
    if (item.type === 'shop') {
      setActiveShop(item.originalData)
      return
    }

    if (item.type === 'vs-seeker') {
      setLoadingId(item.id)
      try {
        const result = await startVsSeekerBattle(
          item.vsSeekerLevel,
          item.vsSeekerDifficulty,
        )
        if (result.success) {
          router.push(result.redirect || '/game/battles/encounter')
        } else {
          toast.error(result.error || 'Failed to start VS Seeker battle')
          setLoadingId(null)
        }
      } catch {
        toast.error('Error starting VS Seeker battle')
        setLoadingId(null)
      }
      return
    }

    // Check Requirements
    if (
      item.requirements &&
      !item.requirements.every((r: any) =>
        checkRequirement(userData, r, {
          category: item.category,
          subCategory: item.subCategory,
        }),
      )
    ) {
      toast.error('Requirements not met')
      return
    }
    if (
      item.criteria &&
      !item.criteria.every((c: any) =>
        checkRequirement(userData, c, {
          category: item.category,
          subCategory: item.subCategory,
        }),
      )
    ) {
      toast.error('Criteria not met')
      return
    }

    setLoadingId(item.id)

    switch (item.type) {
      case 'location':
        try {
          const result = await startEncounter(
            item.id,
            undefined,
            item.selectedEncounterItemId
              ? { encounterItemId: item.selectedEncounterItemId }
              : undefined,
          )
          if (result.success) {
            router.push(result.roamingSnap ? getGameActivityRouteForId(result.roamingSnap) || '/game/explore' : '/game/locations/encounter')
          } else {
            toast.error('Failed to start encounter')
            setLoadingId(null)
          }
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : 'An error occurred',
          )
          setLoadingId(null)
        }
        break

      case 'game':
        try {
          const encounter = item.originalData
          if (encounter.gameType==='ring-battle' && encounter.settings?.ringBattle?.rosterSelection) {
            setSelectedPokemonIds([])
            setSelectedItem(item)
            setLoadingId(null)
            return
          }
          if (checkResearchPokemonConsumption(encounter)) {
            // Now handled inline in GameInfoModal
            return
          }
          if (
            encounter.gameType === 'tcg-battle' &&
            encounter.settings?.battleMode === 'pvp'
          ) {
            const result = await prepareTcgPvp(item.id)
            if (!result.success) {
              toast.error(result.error || 'Unable to prepare TCG PVP')
              setLoadingId(null)
              return
            }
            if ('matchId' in result && result.matchId) {
              router.push('/game/games/tcg-battle')
              return
            }
            setTcgPvpConfigId(item.id)
            setShowTcgPvpModal(true)
            setLoadingId(null)
            return
          }
          const result = await startGame(item.id)
          if (result.success) {
            router.push(
              getGameActivityRouteForId(item.id) ||
                getGameActivityRoute(item.originalData.gameType),
            )
          } else {
            toast.error(result.error || 'Failed to start encounter')
            setLoadingId(null)
          }
        } catch (e) {
          toast.error('An error occurred')
          setLoadingId(null)
        }
        break

      case 'field-research':
        try {
          const result = await startFieldResearch(item.id)
          if (result.success) {
            router.push('/game/field-research')
          } else {
            toast.error(result.error || 'Failed to start Field Research')
            setLoadingId(null)
          }
        } catch (e) {
          toast.error('An error occurred')
          setLoadingId(null)
        }
        break

      case 'battle':
        try {
          const result = await startBattle(
            item.id,
            undefined,
            item.selectedEncounterItemId
              ? { encounterItemId: item.selectedEncounterItemId }
              : undefined,
          )
          if (result.success) {
            router.push('/game/battles/encounter')
          } else {
            if (result.error === 'PVP_FRIENDLY') {
              setPvpConfigId(item.id)
              setShowPvpModal(true)
            } else if (result.error === 'PVP_RANKED') {
              setPvpConfigId(item.id)
              setShowQueueModal(true)
            } else {
              toast.error(result.error || 'Failed to start battle')
            }
            setLoadingId(null)
          }
        } catch (e) {
          toast.error('Error starting battle')
          setLoadingId(null)
        }
        break

      default:
        if (process.env.NODE_ENV === 'development')
          console.warn('Unknown item type:', item?.type)
        setLoadingId(null)
    }
  }

  const handleEnterModalFail = async () => {
    const failedTaskId = expeditionEnterModalTaskId

    setIsEnterModalOpen(false)
    setEnterModalTask(null)

    if (!failedTaskId) {
      setSelectedItem(null)
      return
    }

    const activeRun = getActiveExpeditionRun()
    const expeditionId = activeRun?.expeditionId
    const expeditionLabel = getExpeditionLabel(expeditionId)
    const expeditionLabelLower = expeditionLabel.toLowerCase()
    setExpeditionEnterModalTaskId(null)

    if (expeditionId) {
      setLoadingId(expeditionId)
    }

    try {
      const result = await failCurrentUserExpeditionTaskStep(failedTaskId)
      if (!result.success) {
        toast.error(
          result.message ||
            `Failed to record ${expeditionLabelLower} step failure`,
        )
        return
      }

      const { getTaskById } = await import('@/data/tasks')
      const task = getTaskById(failedTaskId)
      setLastCompletedTask(task || null)
      setCompletionResult({
        success: false,
        message:
          result.expedition?.canFail === false
            ? `${expeditionLabel} step can be retried.`
            : `${expeditionLabel} step failed.`,
        expeditionProgress: result.expedition,
      })
      await refreshUser(true, ['activeExpedition', 'expeditionResults'])
    } catch (error) {
      toast.error(`Failed to record ${expeditionLabelLower} step failure`)
    } finally {
      setLoadingId(null)
      setSelectedItem(null)
    }
  }

  const handleResearchSelectionSuccess = async (
    selectedPokemonIds: string[],
  ) => {
    if (!selectedResearchEncounter) return
    setLoadingId(selectedResearchEncounter.id)

    try {
      const result = await startGame(
        selectedResearchEncounter.id,
        false,
        selectedPokemonIds,
      )
      if (result.success) {
        router.push(
          getGameActivityRouteForId(selectedResearchEncounter.id) ||
            getGameActivityRoute(selectedResearchEncounter.gameType),
        )
      } else {
        toast.error(result.error || 'Failed to start encounter')
        setLoadingId(null)
        setResearchSelectionModalOpen(false)
      }
    } catch (e) {
      toast.error('An error occurred')
      setLoadingId(null)
      setResearchSelectionModalOpen(false)
    }
  }

  const handleConfirmTaskWithSelection = async (
    task: any,
    totalRequired: number,
    confirmed = false,
  ) => {
    if (selectedPokemonIds.length !== totalRequired) {
      toast.error(`Please select exactly ${totalRequired} Pokemon.`)
      return
    }
    if (!confirmed) {
      confirmPermanentLoss(selectedPokemonIds, userData?.pokemon || [], () => {
        void handleConfirmTaskWithSelection(task, totalRequired, true)
      })
      return
    }

    const shouldClearExpeditionContext = expeditionEnterModalTaskId === task.id

    setCompletingTaskId(task.id)
    try {
      const result = await completeTask(task.id, selectedPokemonIds, crypto.randomUUID())
      if (result.success) {
        if (shouldClearExpeditionContext) {
          setSelectedItem(null)
        } else {
          setSelectedItem(null)
        }
        if (!shouldClearExpeditionContext && usesDirectChatExit(task)) {
          setExitModalData(task.exitModal)
          setIsChatExitBackdropOpen(true)
          setIsExitModalOpen(true)
        } else {
          setCompletionResult(result)
          setLastCompletedTask(task)
        }
        setSelectedTaskForCompletion(null)
        setIsSelectionModalOpen(false)
        await refreshUser(
          true,
          deriveInvalidatedDomainsFromRewardSummary(result.rewards, {
            baseDomains: shouldClearExpeditionContext
              ? ['completedTasks', 'storyState', 'pokemon', 'activeExpedition']
              : ['completedTasks', 'storyState', 'pokemon'],
            requirements: task.requirements,
            criteria: task.criteria,
            expeditionProgress: result.expeditionProgress,
          }),
        )
        setSelectedPokemonIds([])
      } else {
        toast.error(result.message || 'Failed to complete task')
      }
    } catch (e) {
      toast.error('Error completing task')
    } finally {
      if (shouldClearExpeditionContext) {
        setExpeditionEnterModalTaskId(null)
      }
      setCompletingTaskId(null)
    }
  }

  const handleConfirmEncounterWithSelection = async (
    encounter: any,
    totalRequired: number,
    type?: string,
    confirmed = false,
    explicitSelection?: string[],
  ) => {
    const choice=explicitSelection??selectedPokemonIds
    if (choice.length !== totalRequired) {
      toast.error(`Please select exactly ${totalRequired} Pokemon.`)
      return
    }
    const ringSelection=encounter.gameType==='ring-battle'?encounter.settings?.ringBattle?.rosterSelection:undefined
    if (!confirmed && (!ringSelection || ringSelection.consume)) {
      confirmPermanentLoss(choice, userData?.pokemon || [], () => {
        void handleConfirmEncounterWithSelection(encounter, totalRequired, type, true, choice)
      })
      return
    }

    setLoadingId(encounter.id)
    try {
      let result: any
      let redirectPath = ''

      if (type === 'location') {
        result = await startEncounter(
          encounter.id,
          choice,
          encounter.selectedEncounterItemId
            ? { encounterItemId: encounter.selectedEncounterItemId }
            : undefined,
        )
        redirectPath = result.roamingSnap
          ? getGameActivityRouteForId(result.roamingSnap) || '/game/explore'
          : '/game/locations/encounter'
      } else if (type === 'battle') {
        result = await startBattle(
          encounter.id,
          choice,
          encounter.selectedEncounterItemId
            ? { encounterItemId: encounter.selectedEncounterItemId }
            : undefined,
        )
        redirectPath = '/game/battles/encounter'
      } else if (type === 'field-research') {
        result = await startFieldResearch(encounter.id, false, undefined, choice)
        redirectPath = '/game/field-research'
      } else {
        result = await startGame(encounter.id, Boolean(ringSelection && !ringSelection.consume), choice)
        redirectPath =
          getGameActivityRouteForId(encounter.id) ||
          getGameActivityRoute(encounter.gameType)
      }

      if (result.success) {
        if (encounter.gameType === 'tower-defence' || ringSelection?.consume) void refreshUser(true, ['pokemon']).catch(() => {})
        router.push(redirectPath)
      } else {
        if (
          type === 'battle' &&
          (result.error === 'PVP_FRIENDLY' || result.error === 'PVP_RANKED')
        ) {
          if (result.error === 'PVP_FRIENDLY') {
            setPvpConfigId(encounter.id)
            setShowPvpModal(true)
          } else {
            setPvpConfigId(encounter.id)
            setShowQueueModal(true)
          }
        } else {
          toast.error(result.error || 'Failed to start encounter')
        }
      }
    } catch (error) {
      toast.error(
        type === 'location' && error instanceof Error
          ? error.message
          : 'An error occurred',
      )
    } finally {
      setLoadingId(null)
    }
  }

  return {
    rarePokemonLossWarning,
    loadingId,
    setLoadingId,
    selectedItem,
    setSelectedItem: (item: ExploreItem | null) => {
      setSelectedItem(item)
      if (!item) {
        setExpeditionEnterModalTaskId(null)
        setRivalSelectionTask(null)
        setIsRivalSelectionOpen(false)
      }
      if (item) {
        setSelectedPokemonIds([])
        setSelectedEncounterItemId(null)
      }
    },
    activeShop,
    setActiveShop,
    activeVoyage,
    setActiveVoyage,
    voyageRewardResult,
    setVoyageRewardResult,
    expeditionRewardResult,
    setExpeditionRewardResult,
    isAbandonExpeditionConfirmOpen,
    setIsAbandonExpeditionConfirmOpen,
    completionResult,
    setCompletionResult,
    lastCompletedTask,
    setLastCompletedTask,
    isSelectionModalOpen,
    setIsSelectionModalOpen,
    selectedTaskForCompletion,
    setSelectedTaskForCompletion,
    selectedPokemonIds,
    setSelectedPokemonIds,
    selectedEncounterItemId,
    setSelectedEncounterItemId,
    togglePokemonSelection,
    handleConfirmTaskWithSelection,
    handleConfirmEncounterWithSelection,
    reopenExpeditionPanel,
    exitModalData,
    setExitModalData,
    isExitModalOpen,
    setIsExitModalOpen,
    isChatExitBackdropOpen,
    setIsChatExitBackdropOpen,
    completingTaskId,
    setCompletingTaskId,
    taskCutscene,
    completeTaskCutscene,
    enterModalTask,
    setEnterModalTask,
    isEnterModalOpen,
    setIsEnterModalOpen,
    expeditionEnterModalTaskId,
    setExpeditionEnterModalTaskId,
    rivalSelectionTask,
    setRivalSelectionTask,
    isRivalSelectionOpen,
    setIsRivalSelectionOpen,
    researchSelectionModalOpen,
    setResearchSelectionModalOpen,
    selectedResearchEncounter,
    setSelectedResearchEncounter,
    pvpConfigId,
    setPvpConfigId,
    showPvpModal,
    setShowPvpModal,
    showQueueModal,
    setShowQueueModal,
    tcgPvpConfigId,
    setTcgPvpConfigId,
    showTcgPvpModal,
    setShowTcgPvpModal,
    handleAction,
    handleCompleteVoyage,
    handleAbandonExpedition,
    handleRequestAbandonExpedition,
    handleClaimExpeditionRewards,
    handleChooseExpeditionBranch,
    handleStartExpeditionStep,
    handleEnterModalFail,
    handleResearchSelectionSuccess,
    playSelectSfx,
  }
}
