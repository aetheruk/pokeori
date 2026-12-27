'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/context/UserContext'
import { Button } from '@/components/ui/button'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import {
  RewardResultOverlay,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'
import {
  startGame,
  completeGame,
} from '@/utilities/games/client-action-recovery'
import type { GameItem } from '@/data/games'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  chessActionLimit,
  chessRoundLimit,
  replayChess,
  type ChessRound,
  type ChessProof,
  type ChessAction,
} from '@/utilities/research/auto-chess'
import { AutoChessBoard } from './auto-chess-board'
import styles from './auto-chess.module.css'

type Actions = { start: typeof startGame; complete: typeof completeGame }
type Session = { round: ChessRound; proof: ChessProof }
type Restored = NonNullable<ReturnType<typeof replayChess>>

export function AutoChessGame({
  encounter,
  actions,
}: {
  encounter: GameItem
  actions?: Actions
}) {
  const router = useRouter()
  const { user, refreshUser, gameData } = useUser()
  const start = actions?.start ?? startGame
  const finish = actions?.complete ?? completeGame
  const storageKey = `auto-chess:${user?.id ?? 'guest'}:${encounter.id}`
  const session = useRef<Session | null>(null)
  const cachedStart = useRef<ReturnType<typeof startGame> | null>(null)
  const busyRef = useRef(false)
  const settledRef = useRef(false)
  const invalidates = useRef<GameDataKeys[] | undefined>(undefined)
  const [loaded, setLoaded] = useState<{ state: Restored; key: number } | null>(
    null,
  )
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GenericResult | null>(null)
  const [localBest, setLocalBest] = useState(0)
  const best = Math.max(
    localBest,
    gameData?.gameResults?.find((g) => g.gameId === encounter.id)?.highScore ??
      0,
  )

  const save = useCallback(() => {
    try {
      if (session.current)
        sessionStorage.setItem(
          storageKey,
          JSON.stringify(session.current.proof),
        )
    } catch {}
  }, [storageKey])

  const initialize = useCallback(
    async (force = false) => {
      setBusy(true)
      setError(null)
      setResult(null)
      settledRef.current = false
      try {
        if (force) cachedStart.current = start(encounter.id, true)
        else cachedStart.current ??= start(encounter.id)
        const response = await cachedStart.current
        const round = response.roundData as ChessRound | undefined
        if (
          !response.success ||
          round?.kind !== 'auto-chess' ||
          (round.version !== 1 && round.version !== 2) ||
          typeof response.startTime !== 'number'
        )
          throw new Error(response.error || 'Could not start Auto Chess.')
        let proof: ChessProof = {
          kind: 'auto-chess',
          version: round.version,
          startTime: response.startTime,
          actions: [],
        }
        let state: Restored | null = null
        if (!force) {
          try {
            const saved = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            )
            state = replayChess(round, response.startTime, saved)
            if (state) proof = state.proof
          } catch {}
        }
        state ??= replayChess(round, response.startTime, proof)
        if (!state) throw new Error('Could not restore Auto Chess.')
        session.current = { round, proof }
        setLoaded((prior) => ({ state: state!, key: (prior?.key ?? 0) + 1 }))
        save()
      } catch (e) {
        cachedStart.current = null
        setError(e instanceof Error ? e.message : 'Could not start Auto Chess.')
      } finally {
        setBusy(false)
      }
    },
    [start, encounter.id, storageKey, save],
  )

  useEffect(() => {
    void initialize()
  }, [initialize])
  const record = useCallback(
    (action: ChessAction) => {
      if (
        !session.current ||
        busyRef.current ||
        settledRef.current ||
        session.current.proof.abandoned ||
        session.current.proof.actions.length >=
          chessActionLimit(session.current.round)
      )
        return false
      session.current.proof.actions.push(action)
      save()
      return true
    },
    [save],
  )

  const settle = useCallback(async () => {
    if (!session.current || busyRef.current || settledRef.current) return
    const { round, proof } = session.current
    const replay = replayChess(round, proof.startTime, proof)
    if (!replay || (!replay.abandoned && replay.run.phase !== 'complete'))
      return
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      const won =
        !replay.abandoned &&
        replay.run.lives > 0 &&
        replay.run.phase === 'complete'
      const response = await finish(
        encounter.id,
        won,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        proof,
      )
      if (!response.success)
        throw new Error(response.error || 'Could not save the match.')
      settledRef.current = true
      invalidates.current = response.invalidates
      const record = replay.run.wins > best
      setLocalBest((prior) => Math.max(prior, replay.run.wins))
      setResult({
        success: won && response.activitySuccess !== false,
        message:
          replay.run.ruleset === 'endless'
            ? `${record ? 'New personal best! · ' : ''}${replay.run.wins} rounds won · Round ${replay.run.round}`
            : `${replay.run.wins}/${chessRoundLimit(replay.run)} rounds won`,
        rewards: response.summary,
        expeditionProgress: response.expeditionProgress,
      })
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the match.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [encounter.id, finish, storageKey, best])
  const terminal = useCallback(() => {
    void settle()
  }, [settle])
  useEffect(() => {
    if (loaded?.state.abandoned && !busy && !error && !result) void settle()
  }, [loaded, busy, error, result, settle])
  const abandon = useCallback(() => {
    if (!session.current || busyRef.current || settledRef.current) return
    session.current.proof.abandoned = true
    save()
    void settle()
  }, [save, settle])
  const close = () => {
    void refreshUser(true, invalidates.current)
    router.push('/game/explore')
  }
  if (!loaded && busy) return <GameLoadingState fullscreen />
  return (
    <>
      {loaded && (
        <AutoChessBoard
          key={loaded.key}
          initialRun={loaded.state.run}
          initialCombat={loaded.state.combat}
          onAction={record}
          onTerminal={terminal}
          onAbandon={abandon}
          best={best}
        />
      )}
      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          icon={encounter.icon}
          iconAlt={encounter.name}
          onClose={close}
          secondaryAction={
            encounter.isEligibleForReplay ? (
              <Button
                className="w-full"
                size="lg"
                onClick={() => void initialize(true)}
              >
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
      {error && (
        <div className={styles.settleError} role="alert">
          <div>
            <p>{error}</p>
            <Button
              onClick={() => {
                if (
                  loaded &&
                  session.current &&
                  (session.current.proof.abandoned ||
                    replayChess(
                      session.current.round,
                      session.current.proof.startTime,
                      session.current.proof,
                    )?.run.phase === 'complete')
                )
                  void settle()
                else void initialize()
              }}
            >
              Retry
            </Button>
            <Button variant="outline" onClick={close}>
              Return
            </Button>
          </div>
        </div>
      )}
      {busy && loaded && <GameLoadingState overlay />}
    </>
  )
}
