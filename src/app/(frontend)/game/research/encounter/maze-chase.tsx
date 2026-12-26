'use client'

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Heart, LockKeyhole, Trophy } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { GridPlayerSprite } from '@/components/game/shared/grid-player-sprite'
import {
  RewardResultOverlay,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import {
  getGridTilePalette,
  resolveGridObstacleSources,
  resolveGridPerimeterWallTile,
} from '@/data/games/grid-tiles'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import type { MazeChaseGameConfig, MazeDirection, MazePoint } from '@/data/games/maze-chase/types'
import {
  createMazeState,
  getMazeVisibleCollectibles,
  mazePosition,
  MAZE_TICK_MS,
  replayMaze,
  stepMaze,
  type MazeInput,
  type MazeProof,
  type MazeRound,
  type MazeState,
} from '@/utilities/research/maze-chase'
import { completeGame, startGame } from '@/utilities/games/client-action-recovery'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import { cn } from '@/lib/utils'
import styles from './maze-chase.module.css'

const directions = [
  { d: 'up', Icon: ArrowUp },
  { d: 'left', Icon: ArrowLeft },
  { d: 'down', Icon: ArrowDown },
  { d: 'right', Icon: ArrowRight },
] as const
const keys: Record<string, MazeDirection> = {
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
}
type Actions = { start: typeof startGame; complete: typeof completeGame }
interface Props {
  encounter: MazeChaseGameConfig
  actions?: Actions
  initialState?: unknown
}

export function MazeChaseGame({ encounter, actions }: Props) {
  const { mazeChase: settings, timeLimit } = encounter.settings
  const { user, gameData, refreshUser } = useUser()
  const endless = settings.objective === 'endless'
  const targetScore = settings.endless?.targetScore
  const [localBest, setLocalBest] = useState(0)
  const bestScore = Math.max(localBest, gameData?.gameResults?.find((r) => r.gameId === encounter.id)?.highScore ?? 0)
  const router = useRouter()
  const { playSfx } = useAudioActions()
  const start = actions?.start ?? startGame
  const finish = actions?.complete ?? completeGame
  const [state, setState] = useState<MazeState | null>(null)
  const stateRef = useRef<MazeState | null>(null)
  const roundRef = useRef<{ round: MazeRound; startTime: number } | null>(null)
  const inputs = useRef<MazeInput[]>([])
  const pending = useRef<MazeDirection | undefined>(undefined)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<GenericResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const completing = useRef(false)
  const invalidates = useRef<GameDataKeys[] | undefined>(undefined)
  const startPromise = useRef<ReturnType<typeof startGame> | null>(null)
  const storageKey = `maze-chase:${user?.id ?? 'guest'}:${encounter.id}`
  const save = useCallback(
    (snapshot: MazeState) => {
      if (!roundRef.current) return
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            kind: 'maze-chase',
            version: 1,
            startTime: roundRef.current.startTime,
            tick: snapshot.tick,
            inputs: inputs.current,
          } satisfies MazeProof),
        )
      } catch {}
    },
    [storageKey],
  )
  const initialize = useCallback(
    async (force = false) => {
      setBusy(true)
      setError(null)
      setRunning(false)
      setResult(null)
      try {
        if (force) startPromise.current = start(encounter.id, true)
        else startPromise.current ??= start(encounter.id)
        const response = await startPromise.current
        const round = response.roundData as MazeRound | undefined
        if (
          !response.success ||
          !round ||
          round.kind !== 'maze-chase' ||
          round.version !== 1 ||
          typeof response.startTime !== 'number'
        ) {
          startPromise.current = null
          setError(response.error || 'Could not start the maze.')
          return
        }
        roundRef.current = { round, startTime: response.startTime }
        let restored: MazeState | null = null
        inputs.current = []
        if (!force) {
          try {
            const saved = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            ) as MazeProof | null
            if (saved) {
              restored = replayMaze(settings, timeLimit, round, response.startTime, saved)
              if (restored) inputs.current = saved.inputs
            }
          } catch {}
        }
        pending.current = undefined
        completing.current = false
        const snapshot = restored ?? createMazeState(settings, round.seed)
        stateRef.current = snapshot
        setState(snapshot)
        save(snapshot)
        // Restored rounds retain the exact deterministic progress and wait for input.
      } catch {
        startPromise.current = null
        setError('Could not connect to the maze.')
      } finally {
        setBusy(false)
      }
    },
    [encounter.id, save, settings, start, storageKey, timeLimit],
  )
  useEffect(() => {
    void initialize()
  }, [initialize])
  const settle = useCallback(async () => {
    const snapshot = stateRef.current,
      session = roundRef.current
    if (!snapshot || snapshot.status === 'playing' || !session || completing.current) return
    completing.current = true
    setRunning(false)
    setBusy(true)
    setError(null)
    const success = snapshot.status === 'won'
    const proof: MazeProof = {
      kind: 'maze-chase',
      version: 1,
      startTime: session.startTime,
      tick: snapshot.tick,
      inputs: [...inputs.current],
    }
    try {
      const completion = await finish(
        encounter.id,
        success,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        proof,
      )
      if (!completion.success) {
        setError(completion.error || 'Could not save this maze result.')
        return
      }
      invalidates.current = completion.invalidates
      const won = success && completion.activitySuccess !== false
      const finalScore = completion.finalScore ?? snapshot.score
      const newRecord = endless && finalScore > bestScore
      if (endless) setLocalBest((best) => Math.max(best, finalScore))
      setResult({
        success: won || (endless && targetScore === undefined && finalScore > 0),
        message: endless
          ? `${newRecord ? 'New personal best! ' : ''}Score: ${finalScore.toLocaleString()}`
          : won ? 'Maze cleared!' : 'The chase is over.',
        rewards: completion.summary,
        expeditionProgress: completion.expeditionProgress,
      })
      playSfx(won ? 'good' : 'bad')
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch {
      setError('Could not save this maze result.')
    } finally {
      setBusy(false)
      completing.current = false
    }
  }, [encounter.id, finish, playSfx, storageKey, endless, targetScore, bestScore])
  useEffect(() => {
    if (state && state.status !== 'playing' && !result && !busy && !error) void settle()
  }, [state, result, busy, error, settle])
  const steer = useCallback(
    (direction: MazeDirection) => {
      if (stateRef.current?.status !== 'playing' || busy || error) return
      pending.current = direction
      setRunning(true)
    },
    [busy, error],
  )
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const direction = keys[event.key]
      if (direction) {
        event.preventDefault()
        steer(direction)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [steer])
  useEffect(() => {
    if (!running || busy || error) return
    let request = 0,
      last = performance.now(),
      acc = 0
    function frame(now: number) {
      const elapsed = now - last
      last = now
      if (document.hidden) {
        acc = 0
        request = requestAnimationFrame(frame)
        return
      }
      acc += Math.min(elapsed, 250)
      while (acc >= MAZE_TICK_MS) {
        acc -= MAZE_TICK_MS
        const previous = stateRef.current
        if (!previous || previous.status !== 'playing') return
        const dir = pending.current
        pending.current = undefined
        if (dir && dir !== previous.desired)
          inputs.current.push({ tick: previous.tick + 1, direction: dir })
        const updated = stepMaze(settings, timeLimit, previous, dir)
        stateRef.current = updated
        setState(updated)
        save(updated)
        if (updated.score > previous.score) playSfx('good')
        if (updated.lives < previous.lives) playSfx('bad')
        if (updated.usedPowerUps.length > previous.usedPowerUps.length) playSfx('select')
        if (updated.status !== 'playing') {
          setRunning(false)
          void settle()
          return
        }
      }
      request = requestAnimationFrame(frame)
    }
    request = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(request)
  }, [running, busy, error, settings, timeLimit, save, playSfx, settle])
  const close = () => {
    void refreshUser(true, invalidates.current)
    router.push('/game/explore')
  }
  const palette = getGridTilePalette(settings.tilePaletteId)
  const cols = settings.map[0].length,
    rows = settings.map.length
  const blocked = (x: number, y: number) => settings.map[y]?.[x] === '#'
  const at = (p: MazePoint) => ({
    left: `${((p.x + 0.5) / cols) * 100}%`,
    top: `${((p.y + 0.5) / rows) * 100}%`,
    width: `${100 / cols}%`,
    height: `${100 / rows}%`,
  })
  const exitOpen = Boolean(state && state.collected.length >= settings.requiredCollectibles)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  if (!state && busy) return <GameLoadingState fullscreen />
  return (
    <main className={styles.main}>
      <header className={styles.hud}>
        <div className={styles.chips}>
          <output className={styles.chip} aria-label={endless ? 'Score' : 'Gems collected'}>
            <Image unoptimized src={settings.hudSprite} alt="" width={22} height={22} />
            <span>
              {endless ? `${state?.score ?? 0}${targetScore === undefined ? '' : ` / ${targetScore}`}` : `${state?.collected.length ?? 0} / ${settings.requiredCollectibles}`}
            </span>
          </output>
          <output className={styles.chip} aria-label="Lives">
            <Heart size={16} fill="currentColor" className="text-game-teal" />
            {state?.lives ?? settings.lives}
          </output>
        </div>
        {endless ? (
          <output className={styles.chip} aria-label="Best score">
            <Trophy size={17} className="text-game-ochre" />
            {bestScore.toLocaleString()}
          </output>
        ) : (
          <GameTimer
            timeLeft={Math.max(0, timeLimit - Math.floor(((state?.tick ?? 0) * MAZE_TICK_MS) / 1000))}
            totalTime={timeLimit}
          />
        )}
      </header>
      <section
        aria-label="Maze board"
        className={styles.board}
        data-maze-tick={state?.tick ?? 0}
        data-maze-status={state?.status ?? 'loading'}
        style={
          {
            '--maze-ratio': cols / rows,
            aspectRatio: `${cols} / ${rows}`,
            backgroundImage: `url('${palette.floor.common.src}')`,
            backgroundSize: `${100 / cols}% ${100 / rows}%`,
            gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`,
            gridTemplateRows: `repeat(${rows},minmax(0,1fr))`,
          } as CSSProperties
        }
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!swipe.current) return
          const dx = e.clientX - swipe.current.x,
            dy = e.clientY - swipe.current.y
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
          steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
          swipe.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={() => {
          swipe.current = null
        }}
        onPointerCancel={() => {
          swipe.current = null
        }}
      >
        {settings.map.flatMap((row, y) =>
          [...row].map((cell, x) => {
            const edge = x === 0 || y === 0 || x === cols - 1 || y === rows - 1
            const wall = resolveGridPerimeterWallTile(settings.tilePaletteId, x, y, cols, rows, blocked)
            return (
              <div
                key={`${x},${y}`}
                className={styles.tile}
                style={{
                  backgroundImage: `url('${palette.floor.common.src}')`,
                }}
              >
                {wall && (
                  <div
                    data-grid-wall-kind={wall.kind}
                    className={styles.wall}
                    style={{ backgroundImage: `url('${wall.src}')`, transform: `rotate(${wall.rotation}deg)` }}
                  />
                )}
                {cell === '#' && !edge && (
                  <div
                    className={styles.rock}
                    style={{
                      backgroundImage: `url('${resolveGridObstacleSources(settings.tilePaletteId).large}')`,
                    }}
                  />
                )}
              </div>
            )
          }),
        )}
        {state && (
          <>
            {settings.exit && (
              <div
                data-maze-exit={exitOpen ? 'open' : 'locked'}
                className={cn(styles.token, styles.exit, !exitOpen && styles.locked)}
                style={at(settings.exit)}
              >
                <Image
                  unoptimized
                  width={64}
                  height={64}
                  src={palette.floor.markers?.goal?.src ?? palette.floor.common.src}
                  alt="Exit"
                />
                {!exitOpen && <LockKeyhole className={styles.lock} size={13} />}
              </div>
            )}
            {settings.tunnels
              ?.flatMap((t) => [t.a, t.b])
              .map((p, i) => (
                <div key={i} className={styles.token} style={at(p)}>
                  <Image
                    unoptimized
                    width={64}
                    height={64}
                    src={palette.floor.markers?.teleporter?.src ?? palette.floor.common.src}
                    alt="Tunnel"
                  />
                </div>
              ))}
            {getMazeVisibleCollectibles(settings, state).map((p) => (
              <div key={p.id} data-maze-gem={`${p.x},${p.y}`} className={cn(styles.token, styles.gem)} style={at(p)}>
                <Image unoptimized width={64} height={64} src={p.sprite} alt="" />
              </div>
            ))}
            {settings.powerUps.map(
              (p, i) =>
                !state.usedPowerUps.includes(i) && (
                  <div key={i} className={cn(styles.token, styles.power)} style={at(p)}>
                    <Image unoptimized width={64} height={64} src={p.sprite} alt={p.effect} />
                  </div>
                ),
            )}
            {state.enemies.map((enemy, i) => {
              const config = settings.enemies[i]
              const appearance = getGridOverworldSpriteAppearance(
                config.spriteId ?? config.formId,
                enemy.direction,
                Math.floor(state.tick / 2),
                { shiny: config.shiny, female: config.female },
              )
              return (
                <div
                  key={i}
                  className={cn(
                    styles.token,
                    styles.actor,
                    state.tick <= state.repelUntil && state.repelUntil > 0 && styles.repelled,
                    state.tick <= state.freezeUntil && state.freezeUntil > 0 && styles.frozen,
                  )}
                  style={at(mazePosition(enemy))}
                  data-maze-enemy={i}
                >
                  {appearance ? (
                    <span
                      className={styles.enemySprite}
                      style={{
                        backgroundImage: `url('${appearance.src}')`,
                        backgroundPosition: appearance.backgroundPosition,
                        backgroundSize: appearance.backgroundSize,
                      }}
                    />
                  ) : (
                    <Image
                      unoptimized
                      width={64}
                      height={64}
                      src={getPokemonImageUrl(config.formId, 'sprite', config.shiny, config.female)}
                      alt=""
                    />
                  )}
                </div>
              )
            })}
            <div
              className={cn(
                styles.token,
                styles.actor,
                styles.player,
                state.tick < state.graceUntil && styles.grace,
              )}
              data-maze-player={`${state.player.to.x},${state.player.to.y}`}
              data-maze-at-node={state.player.duration === 0 ? 'true' : 'false'}
              style={at(mazePosition(state.player))}
            >
              <GridPlayerSprite
                gender={user?.trainerGender}
                iconId={user?.icon}
                facing={state.player.direction}
                step={Math.floor(state.tick / 2)}
              />
            </div>
          </>
        )}
      </section>
      <fieldset className={styles.controls} aria-label="Direction controls">
        {directions.map(({ d, Icon }) => (
          <button
            key={d}
            type="button"
            aria-label={d}
            data-direction={d}
            className={cn(styles.direction, state?.desired === d && running && styles.active)}
            disabled={busy || Boolean(error) || state?.status !== 'playing'}
            onPointerDown={(e) => {
              e.preventDefault()
              steer(d)
            }}
            onClick={(e) => {
              if (e.detail === 0) steer(d)
            }}
          >
            <Icon size={24} />
          </button>
        ))}
      </fieldset>
      {error && (
        <div role="alert" className={styles.error}>
          <p>{error}</p>
          <Button
            onClick={() =>
              stateRef.current?.status && stateRef.current.status !== 'playing'
                ? void settle()
                : void initialize()
            }
          >
            Retry
          </Button>
          <Button variant="outline" onClick={close}>
            Return
          </Button>
        </div>
      )}
      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          onClose={close}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title={endless && targetScore === undefined ? 'Run complete' : result.success ? 'Success' : 'Fail'}
          secondaryAction={
            encounter.isEligibleForReplay ? (
              <Button size="lg" className="w-full" onClick={() => void initialize(true)}>
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
      {busy && state && <GameLoadingState overlay />}
    </main>
  )
}
