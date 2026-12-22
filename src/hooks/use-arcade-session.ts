'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { initialArcadeRound } from '@/utilities/games/arcade-start'
import { ACTIVITY_STARTED_EVENT } from '@/utilities/games/update-safety'
import { useRouter } from 'next/navigation'
import { checkpointArcade } from '@/app/(frontend)/game/research/games/arcade'
import { useAudioActions } from '@/context/AudioContext'
import { useGameActions } from '@/context/UserContext'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import {
  completeGame,
  getGameState,
  startGame,
} from '@/utilities/games/client-action-recovery'
import {
  ARCADE_TICK_RATE,
  MAX_ARCADE_CHECKPOINT_INPUTS,
  MAX_ARCADE_CHECKPOINT_TICKS,
  type ArcadeGameType,
  type ArcadeInput,
  type ArcadeProof,
  type ArcadeRound,
  type ArcadeSimulation,
  stepArcadeSimulation,
  normalizeArcadeRound,
} from '@/utilities/research/arcade-authority'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { normalizeArcadeInput } from '@/utilities/research/arcade-inputs'

/** Predict locally using the same fixed-step engine the server verifies. Only
 * acknowledged checkpoints survive a reload; a failed save pauses this run. */
const defaultActions = {
  start: startGame,
  checkpoint: checkpointArcade,
  complete: completeGame,
}

export interface ArcadeRenderFrame {
  previous: ArcadeSimulation
  current: ArcadeSimulation
  alpha: number
}

export function useArcadeSession(
  gameType: ArcadeGameType,
  encounter: { id: string; settings: any; background?: string },
  actions = defaultActions,
  controls?: {
    initialState?: Parameters<typeof initialArcadeRound>[0]
    paused?: boolean
    inputForTick?: (
      simulation: ArcadeSimulation,
    ) => Array<Omit<ArcadeInput, 'tick'>>
    publishEveryTicks?: number
  },
) {
  const router = useRouter()
  const { playSfx } = useAudioActions()
  const { refreshUser } = useGameActions()
  const [simulation, setSimulation] = useState<ArcadeSimulation | null>(null)
  const [countdown, setCountdown] = useState(3)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<any | null>(null)
  const roundRef = useRef<ArcadeRound | null>(null)
  const renderFrameRef = useRef<ArcadeRenderFrame | null>(null)
  const inputsRef = useRef<ArcadeInput[]>([])
  const checkpointTickRef = useRef(0)
  const busyRef = useRef(false)
  const countdownRef = useRef(3)
  const invalidatesRef = useRef<GameDataKeys[] | undefined>(undefined)
  const playSfxRef = useRef(playSfx)
  playSfxRef.current = playSfx
  const controlsRef = useRef(controls)
  controlsRef.current = controls
  const abandonRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    let disposed = false
    let frameId = 0
    let lastTime = 0
    let accumulator = 0
    let readyAt = 0
    let completionStarted = false
    let checkpointPaused = false
    let settings = encounter.settings

    const proof = (): ArcadeProof => {
      const round = roundRef.current!
      return {
        kind: 'arcade',
        sessionId: round.sessionId,
        revision: round.revision,
        targetTick: round.simulation.tick,
        inputs: structuredClone(
          inputsRef.current.filter(
            (input) => input.tick <= round.simulation.tick,
          ),
        ),
      }
    }

    const save = async (finished: boolean) => {
      if (busyRef.current || !roundRef.current) return
      busyRef.current = true
      setSaving(true)
      const request = proof()
      const current = roundRef.current.simulation
      if (finished) {
        completionStarted = true
        const lowestMilestone = Math.min(
          ...(settings.endless?.milestones || []).map(
            (milestone: { score: number }) => milestone.score,
          ),
        )
        const passed =
          current.status === 'won' ||
          (settings.endless?.enabled && current.score >= lowestMilestone)
        const completion = await actions.complete(
          encounter.id,
          Boolean(passed),
          Math.max(0, Math.floor(current.score)),
          undefined,
          current.collectedRewards,
          undefined,
          undefined,
          request,
        )
        if (disposed) return
        invalidatesRef.current = completion.invalidates
        setResult({
          success: Boolean(passed) && completion.success,
          message: `Final score: ${Math.floor(current.score)}`,
          background:
            encounter.background ||
            encounter.settings.scene?.backdrop ||
            settings.scene?.backdrop,
          rewards: completion.summary,
        })
        playSfxRef.current(passed && completion.success ? 'good' : 'bad')
      } else {
        let restoreOnRetry = false
        const response = await recoverGameAction(
          async () => {
            if (restoreOnRetry) {
              const state = await getGameState()
              const saved = state?.roundData as ArcadeRound | undefined
              if (
                state?.encounterId === encounter.id &&
                state.expiry > Date.now() &&
                saved?.kind === 'arcade' &&
                saved.version === 1 &&
                saved.gameType === gameType &&
                saved.sessionId === request.sessionId
              ) {
                return {
                  success: true as const,
                  roundData: saved,
                  restored: true,
                }
              }
              return {
                success: false as const,
                error:
                  'The saved run is no longer available. Return to Explore.',
              }
            }
            const checkpoint = await actions.checkpoint(request)
            if (
              !checkpoint.success &&
              checkpoint.error === 'Invalid arcade checkpoint'
            ) {
              restoreOnRetry = true
              return {
                success: false as const,
                error:
                  'The latest checkpoint could not be verified. Retry to resume from the last saved point.',
              }
            }
            return checkpoint
          },
          'Progress could not be saved. Retry to continue this same run.',
          (response) => (response.success ? undefined : response.error),
          {
            onFailure: () => {
              checkpointPaused = true
            },
            onRetry: () => {
              if (!restoreOnRetry) checkpointPaused = false
            },
          },
        )
        if (disposed || !response.success) return
        const acknowledged = normalizeArcadeRound(gameType, encounter.settings, response.roundData)
        if ('restored' in response && response.restored) {
          roundRef.current = acknowledged
          settings = acknowledged.settings
          checkpointTickRef.current = acknowledged.simulation.tick
          inputsRef.current = []
          readyAt = performance.now() + 3000
          countdownRef.current = 3
          setCountdown(3)
          lastTime = 0
          accumulator = 0
          renderFrameRef.current = {
            previous: acknowledged.simulation,
            current: acknowledged.simulation,
            alpha: 1,
          }
          setSimulation(acknowledged.simulation)
          checkpointPaused = false
          busyRef.current = false
          setSaving(false)
          return
        }
        const localRound = roundRef.current
        const localSimulation = localRound?.simulation
        const hasUnacknowledgedPlay = Boolean(
          localSimulation &&
            localSimulation.tick > acknowledged.simulation.tick,
        )
        roundRef.current =
          hasUnacknowledgedPlay && localSimulation
            ? { ...acknowledged, simulation: localSimulation }
            : acknowledged
        checkpointTickRef.current = acknowledged.simulation.tick
        inputsRef.current = inputsRef.current.filter(
          (input) => input.tick > acknowledged.simulation.tick,
        )
        if (!hasUnacknowledgedPlay) {
          renderFrameRef.current = {
            previous: acknowledged.simulation,
            current: acknowledged.simulation,
            alpha: 1,
          }
          setSimulation(acknowledged.simulation)
        }
        checkpointPaused = false
      }
      busyRef.current = false
      setSaving(false)
    }

    const frame = (now: number) => {
      if (disposed) return
      frameId = requestAnimationFrame(frame)
      const round = roundRef.current
      if (!round) return
      const remaining = Math.max(0, Math.ceil((readyAt - now) / 1000))
      if (remaining !== countdownRef.current) {
        countdownRef.current = remaining
        setCountdown(remaining)
      }
      const checkpointWindowFull =
        busyRef.current &&
        (round.simulation.tick - checkpointTickRef.current >=
          MAX_ARCADE_CHECKPOINT_TICKS ||
          inputsRef.current.length >= MAX_ARCADE_CHECKPOINT_INPUTS)
      if (
        remaining ||
        checkpointPaused ||
        checkpointWindowFull ||
        completionStarted ||
        controlsRef.current?.paused ||
        document.visibilityState === 'hidden'
      ) {
        lastTime = 0
        accumulator = 0
        if (renderFrameRef.current) renderFrameRef.current.alpha = 1
        return
      }
      if (round.simulation.status === 'encounter') return
      if (round.simulation.status !== 'playing') {
        void save(true)
        return
      }
      if (!lastTime) {
        lastTime = now
        return
      }
      accumulator += Math.min(250, now - lastTime)
      lastTime = now
      const previous = round.simulation
      let next = previous
      let interpolationStart = previous
      const tickMs = 1000 / ARCADE_TICK_RATE
      while (accumulator >= tickMs && next.status === 'playing') {
        const tick = next.tick + 1
        let queuedInputs = inputsRef.current
        for (const input of controlsRef.current?.inputForTick?.(next) || []) {
          queuedInputs = queuedInputs.filter(
            (queued) => queued.tick !== tick || queued.kind !== input.kind,
          )
          queuedInputs.push(normalizeArcadeInput({ ...input, tick }))
        }
        // The pending request still owns its inputs. Stop local prediction
        // before a delayed response can leave more inputs than the server accepts.
        if (
          busyRef.current &&
          queuedInputs.length > MAX_ARCADE_CHECKPOINT_INPUTS
        ) {
          lastTime = 0
          accumulator = 0
          break
        }
        inputsRef.current = queuedInputs
        interpolationStart = next
        next = stepArcadeSimulation(
          gameType,
          settings,
          next,
          inputsRef.current.filter((input) => input.tick === next.tick + 1),
        )
        accumulator -= tickMs
        // Stop at a checkpoint boundary even when one animation frame catches
        // up several simulation ticks. Do not overfill high-frequency controls.
        if (
          next.tick - checkpointTickRef.current >= 300 ||
          inputsRef.current.filter((input) => input.tick <= next.tick).length >=
            250
        )
          break
      }
      const alpha = Math.max(0, Math.min(1, accumulator / tickMs))
      if (next === previous) {
        if (renderFrameRef.current?.current === previous) {
          renderFrameRef.current.alpha = alpha
        }
        return
      }
      round.simulation = next
      renderFrameRef.current = {
        previous: interpolationStart,
        current: next,
        alpha,
      }
      const publishEveryTicks = Math.max(
        1,
        Math.floor(controlsRef.current?.publishEveryTicks || 1),
      )
      if (next.status !== 'playing' || next.tick % publishEveryTicks === 0) {
        setSimulation(next)
      }
      if (next.status === 'encounter') void save(false)
      else if (next.status !== 'playing') void save(true)
      else if (
        next.tick - checkpointTickRef.current >= 300 ||
        inputsRef.current.length >= 250
      )
        void save(false)
    }
    const visibility = () => {
      cancelAnimationFrame(frameId)
      lastTime = 0
      accumulator = 0
      if (!disposed && !document.hidden && roundRef.current) frameId = requestAnimationFrame(frame)
    }
    roundRef.current = null
    document.addEventListener('visibilitychange', visibility)
    abandonRef.current = () => save(true)

    void (async () => {
      const setupStarted = performance.now()
      const initial = actions === defaultActions
        ? initialArcadeRound(controlsRef.current?.initialState, encounter.id, gameType, Date.now())
        : null
      if (initial) window.dispatchEvent(new Event(ACTIVITY_STARTED_EVENT))
      const response = initial ? { roundData: initial } : await recoverGameAction(
        () => actions.start(encounter.id),
        'Unable to restore this run.',
        (response) =>
          response.roundData?.kind === 'arcade' &&
          response.roundData.gameType === gameType
            ? undefined
            : 'The saved run is unavailable. Retry or return to Explore.',
      )
      if (disposed) return
      const round = normalizeArcadeRound(gameType, encounter.settings, response.roundData as ArcadeRound)
      settings = round.settings
      roundRef.current = round
      checkpointTickRef.current = round.simulation.tick
      inputsRef.current = []
      busyRef.current = false
      countdownRef.current = 3
      readyAt = performance.now() + 3000
      setCountdown(3)
      renderFrameRef.current = {
        previous: round.simulation,
        current: round.simulation,
        alpha: 1,
      }
      setSimulation(round.simulation)
      window.dispatchEvent(new CustomEvent('pokeori:arcade-setup', { detail: performance.now() - setupStarted }))
      visibility()
    })()

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', visibility)
      cancelAnimationFrame(frameId)
    }
  }, [encounter.id, encounter.settings, gameType, actions])

  const sendInput = useCallback((kind: ArcadeInput['kind'], value?: number) => {
    const round = roundRef.current
    if (!round || countdownRef.current || round.simulation.status !== 'playing')
      return
    if (
      (kind === 'paddle' || kind === 'steer' || kind === 'heading') &&
      !Number.isFinite(value)
    )
      return
    const tick = round.simulation.tick + 1
    // Pointer motion can deliver multiple targets before one simulation frame.
    if (kind === 'steer' || kind === 'heading' || kind === 'paddle')
      inputsRef.current = inputsRef.current.filter(
        (input) => input.tick !== tick || input.kind !== kind,
      )
    else if (
      inputsRef.current.some(
        (input) => input.tick === tick && input.kind === kind,
      )
    )
      return
    if (inputsRef.current.length >= MAX_ARCADE_CHECKPOINT_INPUTS) return
    inputsRef.current.push(
      normalizeArcadeInput({
        tick,
        kind,
        ...(value === undefined ? {} : { value }),
      }),
    )
  }, [])

  const close = () => {
    void refreshUser(true, invalidatesRef.current)
    router.push('/game/explore')
  }
  const replay = async () => {
    await actions.start(encounter.id, true)
    router.refresh()
  }
  return {
    simulation,
    renderFrameRef,
    countdown,
    saving,
    result,
    sendInput,
    close,
    replay,
    abandon: () => abandonRef.current(),
    sessionId: roundRef.current?.sessionId,
    sessionSettings: roundRef.current?.settings,
    timeLeft: Math.max(
      0,
      (roundRef.current?.settings.timeLimit ||
        encounter.settings.timeLimit ||
        0) - Math.floor((simulation?.tick || 0) / ARCADE_TICK_RATE),
    ),
  }
}
