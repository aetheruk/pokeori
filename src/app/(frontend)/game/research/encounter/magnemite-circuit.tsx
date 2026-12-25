'use client'

import type { GameDataKeys } from '@/utilities/requirements/analysis'

import { BatteryCharging, LockKeyhole, RotateCw, TriangleAlert, Zap } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useGameActions } from '@/context/UserContext'
import type {
  MagnemiteCircuitGameConfig,
  MagnemiteCircuitPosition,
  MagnemiteCircuitTile,
} from '@/data/games/magnemite-circuit'
import { circuitConnections, circuitKey, evaluateCircuit, rotateCircuitTile } from '@/utilities/research/magnemite-circuit'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import {
  completeGame as completeGameActivity,
  startGame,
} from '@/utilities/games/client-action-recovery'

interface MagnemiteCircuitGameProps {
  encounter: MagnemiteCircuitGameConfig & { isEligibleForReplay?: boolean }
  initialState?: any
  actions?: { start: typeof startGame; complete: typeof completeGameActivity }
}

function isSamePosition(
  a: MagnemiteCircuitPosition,
  b: MagnemiteCircuitPosition,
) {
  return a.x === b.x && a.y === b.y
}

function getTargetSprite(
  target: { formId?: string; sprite?: string } | undefined,
) {
  if (!target) return null
  if (target.formId) return getPokemonImageUrl(target.formId, 'home')
  return target.sprite || null
}

export function MagnemiteCircuitGame({
  encounter,
  initialState,
  actions,
}: MagnemiteCircuitGameProps) {
  useGameMusic(encounter)
  const { playSfx } = useAudioActions()
  const { refreshUser } = useGameActions()
  const completionInvalidatesRef = useRef<GameDataKeys[] | undefined>(undefined)
  const router = useRouter()
  const { cols, rows } = encounter.settings.gridSize
  const timeLimit = encounter.settings.timeLimit || 75
  const maxRotations = encounter.settings.maxRotations
  const themeColour = encounter.settings.themeColour || '#facc15'
  const charge = encounter.settings.charge
  const startAction = actions?.start ?? startGame
  const completeAction = actions?.complete ?? completeGameActivity

  const [tiles, setTiles] = useState<MagnemiteCircuitTile[]>(
    encounter.settings.tiles,
  )
  const tilesRef = useRef(tiles)
  const [rotations, setRotations] = useState(0)
  const [timeLeft, setTimeLeft] = useState(timeLimit)
  const [gameStarted, setGameStarted] = useState(false)
  const [gameEnded, setGameEnded] = useState(false)
  const [result, setResult] = useState<any | null>(null)
  const completionRef = useRef(false)
  const moveProofRef = useRef<string[]>([])

  const tilesByKey = useMemo(
    () => new Map(tiles.map((tile) => [circuitKey(tile), tile])),
    [tiles],
  )
  const evaluation = useMemo(() => evaluateCircuit(encounter.settings, tiles), [encounter.settings, tiles])
  const poweredTargetCount = evaluation.satisfied.size
  const allTargetsPowered = evaluation.solved

  const completeGame = useCallback(
    async (success: boolean, message: string) => {
      if (completionRef.current) return
      completionRef.current = true
      setGameEnded(true)

      const completion = await completeAction(encounter.id, success, undefined, undefined, undefined, undefined, undefined, {
        kind: 'magnemite-circuit', moves: [...moveProofRef.current],
      })
      completionInvalidatesRef.current = completion.invalidates
      const finalSuccess = success && completion.success
      setResult({
        success: finalSuccess,
        message: finalSuccess ? 'Circuit restored.' : message,
        rewards: completion.summary,
      })
      playSfx(finalSuccess ? 'good' : 'bad')
    },
    [completeAction, encounter.id, playSfx],
  )

  const initGame = useCallback(async () => {
    const start = await startAction(encounter.id)
    if (!start.success) {
      setResult({
        success: false,
        message: start.error || 'Could not start Magnemite Circuit.',
      })
      return
    }

    completionRef.current = false
    moveProofRef.current = []
    tilesRef.current = encounter.settings.tiles
    setTiles(encounter.settings.tiles)
    setRotations(0)
    setGameStarted(true)
    setGameEnded(false)
    setResult(null)
    setTimeLeft(
      start.restored && start.expiry
        ? Math.max(0, Math.floor((start.expiry - Date.now()) / 1000))
        : timeLimit,
    )
  }, [encounter.id, encounter.settings.tiles, startAction, timeLimit])

  useEffect(() => {
    if (!gameStarted) {
      void initGame()
    }
  }, [gameStarted, initGame])

  useEffect(() => {
    if (!gameStarted || gameEnded || timeLeft <= 0) return

    const timer = window.setInterval(() => {
      setTimeLeft((current) => {
        if (current <= 1) {
          void completeGame(false, 'The charge faded.')
          return 0
        }
        return current - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [completeGame, gameEnded, gameStarted, timeLeft])

  useEffect(() => {
    if (!gameStarted || gameEnded) return
    if (evaluation.hazardKey) void completeGame(false, 'A hazard received charge!')
    else if (allTargetsPowered) void completeGame(true, 'Circuit restored.')
    else if (timeLeft <= 0) void completeGame(false, 'The charge faded.')
  }, [allTargetsPowered, completeGame, evaluation.hazardKey, gameEnded, gameStarted, timeLeft])

  const rotateTile = useCallback(
    (tileKey: string) => {
      if (!gameStarted || gameEnded || completionRef.current) return
      const nextTiles = rotateCircuitTile(tilesRef.current, tileKey)
      if (!nextTiles) return
      moveProofRef.current.push(tileKey)
      const nextRotations = moveProofRef.current.length
      tilesRef.current = nextTiles
      const nextEvaluation = evaluateCircuit(encounter.settings, nextTiles)

      setRotations(nextRotations)
      setTiles(nextTiles)
      playSfx('select')

      if (nextEvaluation.hazardKey) {
        void completeGame(false, 'A hazard received charge!')
      } else if (nextEvaluation.solved) {
        void completeGame(true, 'Circuit restored.')
      } else if (maxRotations && nextRotations >= maxRotations) {
        void completeGame(false, 'The circuit locked up.')
      }
    },
    [completeGame, encounter.settings, gameEnded, gameStarted, maxRotations, playSfx],
  )

  const cells = Array.from({ length: rows * cols }, (_, index) => ({
    x: index % cols,
    y: Math.floor(index / cols),
  }))

  return (
    <div className="relative min-h-dvh overflow-hidden game-night bg-game-night-canvas text-game-night-ink">
      <div className="absolute inset-0">
        <Image
          src={
            encounter.settings.background ||
            encounter.background ||
            '/backgrounds/gym-electric.avif'
          }
          alt=""
          fill
          className="object-cover opacity-40"
          priority
        />
        <div className="absolute inset-0 bg-[#081014]/65" />
      </div>

      <main className="relative z-10 flex min-h-dvh flex-col">
        <div className="pointer-events-none absolute left-4 top-4 z-50 flex flex-row gap-2">
          <div className="flex items-center gap-2 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm">
            <Zap className="h-3 w-3 text-game-ochre" />
            <span>
              {poweredTargetCount} / {encounter.settings.targets.length}
            </span>
          </div>
          <div
            className={cn(
              'flex items-center gap-2 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm transition-colors',
              maxRotations && rotations >= maxRotations * 0.9
                ? 'border-red-500/50 bg-red-500/70'
                : '',
            )}
          >
            <RotateCw
              className={cn(
                'h-3 w-3',
                maxRotations && rotations > maxRotations * 0.9
                  ? 'text-game-cream'
                  : 'text-game-ochre',
              )}
            />
            <span>
              {rotations}
              {maxRotations && (
                <span className="text-game-muted"> / {maxRotations}</span>
              )}
            </span>
          </div>
        </div>

        <div className="absolute right-4 top-4 z-50">
          <GameTimer timeLeft={timeLeft} totalTime={timeLimit} />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-3 pt-20 pb-6">
          {charge && (
            <section className="flex w-full max-w-[560px] flex-wrap items-center justify-center gap-2" aria-label="Live charge networks">
              {evaluation.networks.map((network, index) => (
                <output key={index}
                  className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums',
                    network.state === 'balanced' ? 'border-emerald-400/70 bg-emerald-950/75 text-emerald-200'
                      : network.state === 'hazard' || network.state === 'surplus' ? 'border-orange-400/60 bg-orange-950/75 text-orange-200'
                      : 'border-yellow-400/50 bg-yellow-950/75 text-yellow-200')}
                  aria-label={`Network ${index + 1}: ${network.supply} supplied, ${network.demand + network.absorbed} needed, ${network.state}`}>
                  <Zap className="h-3 w-3" />
                  <span>{network.supply} / {network.demand + network.absorbed}</span>
                </output>
              ))}
            </section>
          )}
          <section
            aria-label="Circuit board"
            className="grid max-w-[94vw] rounded-xl border border-[#f1cf7a]/20 bg-[#081014]/85 p-1.5 shadow-2xl"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
              width: 'min(94vw, 560px)',
              aspectRatio: `${cols} / ${rows}`,
              gap: 2,
            }}
          >
            {cells.map((cell) => {
              const key = circuitKey(cell)
              const tile = tilesByKey.get(key)
              const network = evaluation.byKey.get(key)
              const powered = Boolean(network)
              const generator = charge?.sources.find((entry) => isSamePosition(entry, cell))
              const source = !!generator || (!charge && isSamePosition(cell, encounter.settings.source))
              const target = encounter.settings.targets.find((entry) => isSamePosition(entry, cell))
              const absorber = charge?.absorbers.find((entry) => isSamePosition(entry, cell))
              const hazard = charge?.hazards.find((entry) => isSamePosition(entry, cell))
              const device = generator || target || absorber || hazard
              const sprite = source ? getTargetSprite(generator) || getPokemonImageUrl('81', 'home') : getTargetSprite(device)
              const satisfied = evaluation.satisfied.has(key)
              const colour = network?.state === 'hazard' ? '#f87171'
                : network?.state === 'surplus' ? '#fb923c'
                : network?.state === 'balanced' && charge ? '#6ee7b7'
                : powered ? themeColour : '#647883'
              const badge = source && generator ? `+${generator.charge}`
                : target?.charge ? `−${target.charge}` : absorber ? `−${absorber.charge}` : null
              const label = hazard ? 'Hazard' : source ? 'Generator' : target ? 'Target' : absorber ? 'Absorber' : 'Wire'
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!tile || tile.locked || !gameStarted || gameEnded}
                  onClick={() => rotateTile(key)}
                  className={cn(
                    'relative aspect-square min-w-0 overflow-hidden rounded border transition-colors',
                    tile ? 'border-[#40545c] bg-[#172733]' : 'border-transparent bg-[#0d1820]/40',
                    tile && !tile.locked && 'active:bg-[#f9f9f9]/20',
                    powered && 'bg-[#26373a]',
                    satisfied && 'border-emerald-300 bg-emerald-950/80',
                    hazard && 'border-red-500/80 bg-red-950/75',
                    hazard && powered && 'motion-safe:animate-pulse bg-red-600',
                    absorber && 'border-violet-500/70',
                    source && 'border-sky-500/70',
                  )}
                  style={{ color: colour }}
                  aria-label={tile ? `${label} ${key}${badge ? ` ${badge}` : ''}${tile.locked ? ', locked' : ', rotate'}${network ? `, ${network.state}` : ', disconnected'}` : `Empty tile ${key}`}
                  data-circuit-cell={key}
                  data-network-state={network?.state ?? 'disconnected'}
                >
                  {tile && (
                    <div className="absolute inset-0">
                      {circuitConnections(tile).map((direction) => (
                        <div key={direction}
                          className={cn('absolute bg-current rounded-sm',
                            direction === 'up' && 'left-1/2 top-0 h-1/2 w-[16%] -translate-x-1/2',
                            direction === 'down' && 'bottom-0 left-1/2 h-1/2 w-[16%] -translate-x-1/2',
                            direction === 'left' && 'left-0 top-1/2 h-[16%] w-1/2 -translate-y-1/2',
                            direction === 'right' && 'right-0 top-1/2 h-[16%] w-1/2 -translate-y-1/2')}
                          style={powered ? { boxShadow: '0 0 6px currentColor' } : undefined}
                        />
                      ))}
                      <div className="absolute left-1/2 top-1/2 h-[25%] w-[25%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
                    </div>
                  )}
                  {sprite && (
                    <Image src={sprite} alt="" width={42} height={42}
                      className={cn('absolute inset-0 z-10 m-auto h-[76%] w-[76%] object-contain',
                        target && !satisfied && 'opacity-75',
                        powered && 'drop-shadow-[0_0_4px_currentColor]')}
                    />
                  )}
                  {target && !sprite && <Zap className="absolute inset-0 m-auto h-1/2 w-1/2" />}
                  {badge && (
                    <span className={cn('absolute bottom-0 right-0 z-20 rounded-tl bg-black/85 px-[2px] text-[clamp(9px,2.5vw,12px)] leading-tight font-bold tabular-nums',
                      source ? 'text-sky-200' : absorber ? 'text-violet-200' : 'text-white')}>
                      {badge}
                    </span>
                  )}
                  {hazard && <TriangleAlert className="absolute right-0 top-0 z-20 h-[35%] w-[35%] rounded-bl bg-red-950 text-red-200" />}
                  {tile?.locked && !device && !source && <LockKeyhole className="absolute top-0.5 right-0.5 h-2 w-2 text-white/45" />}
                </button>
              )
            })}
          </section>
          {charge && (
            <section className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] font-medium text-white/80" aria-label="Circuit legend">
              <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-sky-300" /> Supply</span>
              <span className="flex items-center gap-1"><span className="text-emerald-300">−</span> Target</span>
              <span className="flex items-center gap-1"><BatteryCharging className="h-3 w-3 text-violet-300" /> Absorb</span>
              <span className="flex items-center gap-1"><TriangleAlert className="h-3 w-3 text-red-300" /> Avoid</span>
              <span className="basis-full text-center text-white/65">Match supply to demand. Never power a hazard.</span>
            </section>
          )}
        </div>
      </main>

      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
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
                  const replay = await startAction(encounter.id, true)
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
    </div>
  )
}
