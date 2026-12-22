'use client'

import { submitDiglettTap } from '@/app/(frontend)/game/research/games/diglett-tunnel-tap'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import {
  initialDiglettRound,
  visibleDiglettSpawn,
  type DiglettRound,
  type DiglettSpawn,
} from '@/utilities/research/diglett-authority'
import type { GameDataKeys } from '@/utilities/requirements/analysis'

import { useHaptics } from '@haptics/react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useGameActions } from '@/context/UserContext'
import type { DiglettTunnelTapGameConfig } from '@/data/games/diglett-tunnel-tap'
import { useGameMusic } from '@/hooks/useGameMusic'
import { DiglettPlayfield, type TunnelImpact } from './diglett-playfield'
import {
  completeGame as completeGameActivity,
  startGame,
} from '@/utilities/games/client-action-recovery'

interface DiglettTunnelTapGameProps {
  encounter: DiglettTunnelTapGameConfig & { isEligibleForReplay?: boolean }
  initialState?: any
}

export function DiglettTunnelTapGame({
  encounter,
  initialState,
}: DiglettTunnelTapGameProps) {
  useGameMusic(encounter)
  const { playSfx } = useAudioActions()
  const { trigger: triggerHaptic } = useHaptics()
  const { refreshUser } = useGameActions()
  const completionInvalidatesRef = useRef<GameDataKeys[] | undefined>(undefined)
  const router = useRouter()
  const { cols, rows } = encounter.settings.gridSize
  const timeLimit = encounter.settings.timeLimit
  const targetScore = encounter.settings.targetScore
  const diglettScore = encounter.settings.diglettScore || 1
  const dugtrioPenalty = encounter.settings.dugtrioPenalty || 1
  const hazardPokemonId = encounter.settings.hazardPokemonId || '51'
  const maxLives = encounter.settings.maxLives || 3
  const hazardName =
    hazardPokemonId === '95'
      ? 'Onix'
      : hazardPokemonId === '51'
        ? 'Dugtrio'
        : 'hazard'

  const [gameStarted, setGameStarted] = useState(false)
  const [gameEnded, setGameEnded] = useState(false)
  const [timeLeft, setTimeLeft] = useState(timeLimit)
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(maxLives)
  const [activeMole, setActiveMole] = useState<DiglettSpawn | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [impact, setImpact] = useState<TunnelImpact | null>(null)
  const pendingSpawn = useRef<number | null>(null)
  const effectKey = useRef(0)
  const [result, setResult] = useState<any | null>(null)
  const completionRef = useRef(false)
  const [round, setRound] = useState<DiglettRound | null>(null)
  const initialStateRef = useRef(initialState)
  const startTimeRef = useRef(0)
  const busyRef = useRef(false)

  const completeGame = useCallback(
    async (success: boolean, message: string, finalScore = score) => {
      if (completionRef.current) return
      completionRef.current = true
      setGameEnded(true)
      setActiveMole(null)

      const completion = await completeGameActivity(encounter.id, success)
      completionInvalidatesRef.current = completion.invalidates
      const finalSuccess = success && completion.success
      setResult({
        success: finalSuccess,
        message: finalSuccess ? `Score: ${finalScore}` : message,
        rewards: completion.summary,
      })
      playSfx(finalSuccess ? 'good' : 'bad')
    },
    [encounter.id, playSfx, score],
  )

  useEffect(() => {
    let disposed = false
    void (async () => {
      const snapshot = initialStateRef.current
      const fresh = initialDiglettRound(snapshot, encounter.id, Date.now())
      const start = fresh
        ? snapshot
        : await recoverGameAction(
            () => startGame(encounter.id),
            'Unable to restore the tunnel.',
            (value) =>
              value.roundData?.kind === 'diglett-tunnel-tap'
                ? undefined
                : 'The saved tunnel is unavailable.',
          )
      if (disposed) return
      const restored = (fresh || start.roundData) as DiglettRound
      startTimeRef.current = start.startTime!
      setReady(Date.now() < (restored.spawns[0]?.startsAt ?? Date.now()))
      setRound(restored)
      setScore(restored.score)
      setLives(restored.lives)
      setGameStarted(true)
    })()
    return () => {
      disposed = true
    }
  }, [encounter.id])

  useEffect(() => {
    if (!round || !gameStarted || gameEnded) return
    const update = () => {
      const now = Date.now()
      setTimeLeft(
        Math.max(
          0,
          Math.min(timeLimit, Math.ceil((round.deadline - now) / 1000)),
        ),
      )
      setReady(now < (round.spawns[0]?.startsAt ?? now))
      setActiveMole(visibleDiglettSpawn(round, now, pendingSpawn.current))
      if (
        !busyRef.current &&
        (now >= round.deadline ||
          round.score >= targetScore ||
          round.lives <= 0)
      ) {
        void completeGame(
          round.score >= targetScore,
          round.lives <= 0 ? 'Too many cave-ins.' : 'The tunnel went quiet.',
          round.score,
        )
      }
    }
    update()
    const timer = window.setInterval(update, 50)
    return () => window.clearInterval(timer)
  }, [round, gameStarted, gameEnded, targetScore, completeGame, timeLimit])

  useEffect(() => {
    if (!impact) return
    const timeout = window.setTimeout(
      () =>
        setImpact((current) => (current?.key === impact.key ? null : current)),
      650,
    )
    return () => window.clearTimeout(timeout)
  }, [impact])

  const handleHoleTap = async (slot: number) => {
    if (
      gameEnded ||
      completionRef.current ||
      busyRef.current ||
      !round ||
      ready ||
      round.score >= targetScore ||
      round.lives <= 0 ||
      Date.now() >= round.deadline
    )
      return
    // The displayed target and the server clock must agree. An empty hole is
    // still a satisfying whack, but never changes the score or calls the server.
    triggerHaptic('selection')
    playSfx('select')
    const mole = visibleDiglettSpawn(round, Date.now())
    if (!mole || mole.slot !== slot || activeMole?.key !== mole.key) {
      setImpact({ slot, key: ++effectKey.current, type: 'miss' })
      return
    }
    busyRef.current = true
    pendingSpawn.current = mole.key
    setBusy(true)
    const request = {
      encounterId: encounter.id,
      startTime: startTimeRef.current,
      revision: round.revision,
      spawnKey: mole.key,
      slot,
      actionId: crypto.randomUUID(),
    }
    setActiveMole(null)
    const strikeKey = ++effectKey.current
    setImpact({ slot, key: strikeKey, type: 'strike', kind: mole.kind })
    const response = await recoverGameAction(
      () => submitDiglettTap(request),
      'Your tap could not be confirmed. Retry this same tap.',
      (value) =>
        (value.success && value.round) ||
        [
          'Time is up',
          'This Pokémon has returned underground',
          'This hole is empty',
        ].includes(value.error || '')
          ? undefined
          : value.error || 'Unable to save the tap.',
    )
    if (response.round) {
      setRound(response.round)
      setScore(response.round.score)
      setLives(response.round.lives)
      setImpact({
        slot,
        key: strikeKey,
        type: response.correct ? 'hit' : 'hazard',
        kind: mole.kind,
        points: response.correct
          ? response.round.score - round.score
          : undefined,
      })
      playSfx(response.correct ? 'good' : 'bad')
      pendingSpawn.current = null
      if (response.gameOver) {
        void completeGame(
          response.round.score >= targetScore,
          response.round.lives <= 0
            ? 'Too many cave-ins.'
            : 'The tunnel went quiet.',
          response.round.score,
        )
      } else {
        setActiveMole(visibleDiglettSpawn(response.round, Date.now()))
      }
    } else {
      setImpact({ slot, key: strikeKey, type: 'late', kind: mole.kind })
      pendingSpawn.current = null
    }
    busyRef.current = false
    setBusy(false)
  }

  return (
    <>
      <DiglettPlayfield
        cols={cols}
        rows={rows}
        background={
          encounter.settings.background ||
          encounter.background ||
          '/backgrounds/digletts-cave.avif'
        }
        hazardPokemonId={hazardPokemonId}
        hazardName={hazardName}
        score={score}
        targetScore={targetScore}
        diglettScore={diglettScore}
        hazardPenalty={dugtrioPenalty}
        lives={lives}
        maxLives={maxLives}
        timeLeft={timeLeft}
        totalTime={timeLimit}
        activeMole={activeMole}
        impact={impact}
        busy={busy}
        phase={
          gameEnded
            ? 'finished'
            : !gameStarted
              ? 'loading'
              : ready
                ? 'ready'
                : 'playing'
        }
        onHoleTap={handleHoleTap}
      />

      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.settings.background || encounter.background}
          onClose={() => {
            refreshUser(true, completionInvalidatesRef.current)
            router.push('/game/explore')
          }}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title={result.success ? 'Success' : 'Fail'}
          secondaryAction={
            initialState?.encounter?.isEligibleForReplay ||
            encounter?.isEligibleForReplay ? (
              <Button
                size="lg"
                onClick={async () => {
                  const replay = await startGame(encounter.id, true)
                  if (replay.success) router.refresh()
                  else router.push('/game/explore')
                }}
                className="w-full"
              >
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
    </>
  )
}
