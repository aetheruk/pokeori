'use client'

import {
  ArrowUp,
  Bolt,
  Crosshair,
  Heart,
  Magnet,
  Pause,
  Play,
  Shield,
  Swords,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import {
  RewardResultOverlay,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getGridTilePalette } from '@/data/games/grid-tiles'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import type { SurvivalGameConfig } from '@/data/games/survival/types'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import { TCG_ENERGY_SYMBOLS } from '@/utilities/tcg/energy-symbols'
import {
  completeGame,
  startGame,
} from '@/utilities/games/client-action-recovery'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  createSurvivalState,
  replaySurvival,
  stepSurvival,
  SURVIVAL_MOVES,
  SURVIVAL_TICK_MS,
  SURVIVAL_SKILLS,
  SURVIVAL_UPGRADES,
  type SurvivalInput,
  type SurvivalMove,
  type SurvivalPoint,
  type SurvivalProof,
  type SurvivalRound,
  type SurvivalState,
  type SurvivalUpgrade,
} from '@/utilities/research/survival'
import type { DefenceType } from '@/utilities/research/tower-defence'
import {
  DefenceAttackEffects,
  ElementArt,
  retainDefenceVisualHits,
  type DefenceVisualHit,
} from './defence-attack-effects'
import { SnakeJoystick } from './snake-joystick'
import { MazeTerrain } from './maze-terrain'
import styles from './survival.module.css'
import { cn } from '@/lib/utils'

const upgradeIcons = {
  power: Swords,
  haste: Zap,
  reach: Crosshair,
  speed: Wind,
  vitality: Heart,
  magnet: Magnet,
  echo: Bolt,
  guard: Shield,
  affinity: ArrowUp,
}
const keys: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
}
const angleMoves: SurvivalMove[] = [
  'right',
  'down-right',
  'down',
  'down-left',
  'left',
  'up-left',
  'up',
  'up-right',
]
const typeIds: Record<DefenceType, number> = {
  normal: 1,
  fighting: 2,
  flying: 3,
  poison: 4,
  ground: 5,
  rock: 6,
  bug: 7,
  ghost: 8,
  steel: 9,
  fire: 10,
  water: 11,
  grass: 12,
  electric: 13,
  psychic: 14,
  ice: 15,
  dragon: 16,
  dark: 17,
  fairy: 18,
}
function TypeBadge({ type }: { type: DefenceType }) {
  return (
    <Image
      unoptimized
      src={`/sprites/types/default/${typeIds[type]}.avif`}
      width={60}
      height={12}
      alt={type}
      className={styles.typeBadge}
    />
  )
}
function directionFor(
  from: SurvivalPoint,
  to: SurvivalPoint,
): 'up' | 'down' | 'left' | 'right' {
  const dx = to.x - from.x,
    dy = to.y - from.y
  return Math.abs(dx) > Math.abs(dy)
    ? dx < 0
      ? 'left'
      : 'right'
    : dy < 0
      ? 'up'
      : 'down'
}
function Sprite({
  formId,
  facing,
  tick,
  female,
  shiny,
}: {
  formId: string
  facing: 'up' | 'down' | 'left' | 'right'
  tick: number
  female?: boolean
  shiny?: boolean
}) {
  const appearance = getGridOverworldSpriteAppearance(
    formId,
    facing,
    Math.floor(tick / 2),
    { female, shiny },
  )
  return appearance ? (
    <span
      className={styles.sprite}
      style={{
        backgroundImage: `url('${appearance.src}')`,
        backgroundSize: appearance.backgroundSize,
        backgroundPosition: appearance.backgroundPosition,
      }}
    />
  ) : (
    <Image
      alt=""
      draggable={false}
      unoptimized
      width={64}
      height={64}
      src={getPokemonImageUrl(formId, 'sprite', shiny, female)}
      className={styles.fallbackSprite}
    />
  )
}
type Actions = { start: typeof startGame; complete: typeof completeGame }
interface Props {
  encounter: SurvivalGameConfig
  actions?: Actions
}

export function SurvivalGame({ encounter, actions }: Props) {
  const { survival: settings, timeLimit } = encounter.settings
  const terrainMap = useMemo(
    () =>
      Array.from({ length: settings.rows }, () => '.'.repeat(settings.cols)),
    [settings.cols, settings.rows],
  )
  const { user, gameData, refreshUser } = useUser()
  const router = useRouter()
  const { playSfx } = useAudioActions()
  const start = actions?.start ?? startGame,
    finish = actions?.complete ?? completeGame
  const [round, setRound] = useState<SurvivalRound | null>(null)
  const [state, setState] = useState<SurvivalState | null>(null)
  const stateRef = useRef<SurvivalState | null>(null)
  const session = useRef<{ round: SurvivalRound; startTime: number } | null>(
    null,
  )
  const desired = useRef<SurvivalMove>('idle')
  const pendingUpgrade = useRef<SurvivalUpgrade | undefined>(undefined)
  const inputs = useRef<SurvivalInput[]>([])
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GenericResult | null>(null)
  const [visualHits, setVisualHits] = useState<DefenceVisualHit[]>([])
  const [localBest, setLocalBest] = useState(0)
  const best = Math.max(
    localBest,
    gameData?.gameResults?.find((r) => r.gameId === encounter.id)?.highScore ??
      0,
  )
  const completing = useRef(false)
  const startPromise = useRef<ReturnType<typeof startGame> | null>(null)
  const invalidates = useRef<GameDataKeys[] | undefined>(undefined)
  const storageKey = `survival:${user?.id ?? 'guest'}:${encounter.id}`
  const save = useCallback(
    (snapshot: SurvivalState) => {
      if (!session.current) return
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            kind: 'survival',
            version: 1,
            startTime: session.current.startTime,
            tick: snapshot.tick,
            inputs: inputs.current,
          } satisfies SurvivalProof),
        )
      } catch {}
    },
    [storageKey],
  )
  const initialize = useCallback(
    async (force = false) => {
      setRunning(false)
      setBusy(true)
      setError(null)
      setResult(null)
      setVisualHits([])
      try {
        if (force) startPromise.current = start(encounter.id, true)
        else startPromise.current ??= start(encounter.id)
        const response = await startPromise.current
        const r = response.roundData as SurvivalRound | undefined
        if (
          !response.success ||
          r?.kind !== 'survival' ||
          r.version !== 1 ||
          typeof response.startTime !== 'number'
        ) {
          startPromise.current = null
          setError(response.error || 'Could not start Survival.')
          return
        }
        session.current = { round: r, startTime: response.startTime }
        inputs.current = []
        let restored: SurvivalState | null = null
        if (!force) {
          try {
            const proof = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            ) as SurvivalProof | null
            if (proof) {
              restored = replaySurvival(
                settings,
                timeLimit,
                r,
                response.startTime,
                proof,
              )
              if (restored) inputs.current = proof.inputs
            }
          } catch {}
        }
        completing.current = false
        desired.current = 'idle'
        pendingUpgrade.current = undefined
        const snapshot = restored ?? createSurvivalState(settings, r)
        stateRef.current = snapshot
        setRound(r)
        setState(snapshot)
        save(snapshot)
      } catch {
        startPromise.current = null
        setError('Could not connect to Survival.')
      } finally {
        setBusy(false)
      }
    },
    [encounter.id, start, storageKey, settings, timeLimit, save],
  )
  useEffect(() => {
    void initialize()
  }, [initialize])
  const settle = useCallback(async () => {
    const current = stateRef.current,
      active = session.current
    if (
      !current ||
      !active ||
      !['won', 'lost'].includes(current.status) ||
      completing.current
    )
      return
    completing.current = true
    setRunning(false)
    setBusy(true)
    setError(null)
    const won = current.status === 'won'
    try {
      const proof: SurvivalProof = {
        kind: 'survival',
        version: 1,
        startTime: active.startTime,
        tick: current.tick,
        inputs: [...inputs.current],
      }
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
      if (!response.success) {
        setError(response.error || 'Could not save your run.')
        return
      }
      const score = response.finalScore ?? current.score
      setLocalBest((b) => Math.max(b, score))
      invalidates.current = response.invalidates
      setResult({
        success: won && response.activitySuccess !== false,
        message: `${score > best ? 'New personal best! · ' : ''}${current.kills} defeated · Score: ${score.toLocaleString()}`,
        rewards: response.summary,
        expeditionProgress: response.expeditionProgress,
      })
      playSfx(won ? 'good' : 'bad')
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch {
      setError('Could not save your run.')
    } finally {
      completing.current = false
      setBusy(false)
    }
  }, [encounter.id, finish, best, playSfx, storageKey])
  useEffect(() => {
    if (
      state &&
      ['won', 'lost'].includes(state.status) &&
      !busy &&
      !error &&
      !result
    )
      void settle()
  }, [state, busy, error, result, settle])
  const advance = useCallback(
    (upgrade?: SurvivalUpgrade) => {
      const current = stateRef.current,
        active = session.current
      if (!current || !active) return
      const move = desired.current
      const event: SurvivalInput = {
        tick: current.tick + 1,
        ...(move !== current.move ? { move } : {}),
        ...(upgrade ? { upgrade } : {}),
      }
      const updated = stepSurvival(
        settings,
        timeLimit,
        active.round,
        current,
        event,
      )
      if (!updated) return
      if (event.move !== undefined || event.upgrade !== undefined)
        inputs.current.push(event)
      stateRef.current = updated
      setState(updated)
      setVisualHits((old) =>
        retainDefenceVisualHits(
          old,
          updated.hits.map((hit) => ({
            ...hit,
            from: { x: hit.from.x / 100 - 0.5, y: hit.from.y / 100 - 0.5 },
            target: {
              x: hit.target.x / 100 - 0.5,
              y: hit.target.y / 100 - 0.5,
            },
          })),
          updated.tick,
        ),
      )
      if (updated.hp < current.hp) playSfx('bad')
      if (updated.energy > current.energy) playSfx('select')
      if (updated.kills > current.kills) playSfx('good')
      if (updated.status === 'upgrade') {
        setRunning(false)
        if (current.status !== 'upgrade') playSfx('good')
      }
      if (
        updated.status !== 'playing' ||
        updated.tick % 5 === 0 ||
        event.move !== undefined ||
        upgrade
      )
        save(updated)
      if (updated.status === 'won' || updated.status === 'lost') {
        setRunning(false)
        void settle()
      }
    },
    [settings, timeLimit, playSfx, save, settle],
  )
  useEffect(() => {
    if (!running || busy || error) return
    let frameId = 0,
      last = performance.now(),
      acc = 0
    function frame(now: number) {
      const elapsed = now - last
      last = now
      if (document.hidden) {
        acc = 0
        frameId = requestAnimationFrame(frame)
        return
      }
      acc += Math.min(elapsed, 250)
      while (acc >= SURVIVAL_TICK_MS) {
        acc -= SURVIVAL_TICK_MS
        if (stateRef.current?.status === 'upgrade') {
          const choice = pendingUpgrade.current
          if (!choice) return
          pendingUpgrade.current = undefined
          advance(choice)
        } else if (stateRef.current?.status === 'playing') advance()
        else return
      }
      frameId = requestAnimationFrame(frame)
    }
    frameId = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(frameId)
  }, [running, busy, error, advance])
  const steer = useCallback((move: SurvivalMove) => {
    if (stateRef.current?.status !== 'playing') return
    desired.current = move
    if (move !== 'idle') setRunning(true)
  }, [])
  const joystick = useCallback(
    (heading: number) => steer(angleMoves[Math.round(heading / 45) % 8]),
    [steer],
  )
  const release = useCallback(() => {
    desired.current = 'idle'
  }, [])
  useEffect(() => {
    const held = new Set<string>()
    function update() {
      const vector = [
        (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
        (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0),
      ]
      const [x, y] = vector
      const move =
        [
          y < 0 ? 'up' : y > 0 ? 'down' : '',
          x < 0 ? 'left' : x > 0 ? 'right' : '',
        ]
          .filter(Boolean)
          .join('-') || 'idle'
      if (SURVIVAL_MOVES.includes(move as SurvivalMove))
        steer(move as SurvivalMove)
    }
    function down(e: KeyboardEvent) {
      if (keys[e.key]) {
        e.preventDefault()
        held.add(keys[e.key])
        update()
      }
    }
    function up(e: KeyboardEvent) {
      if (keys[e.key]) {
        e.preventDefault()
        held.delete(keys[e.key])
        update()
      }
    }
    function stop() {
      held.clear()
      release()
    }
    function visibility() {
      if (document.hidden) {
        stop()
        if (stateRef.current) save(stateRef.current)
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [steer, release, save])
  const choose = (choice: SurvivalUpgrade) => {
    if (
      pendingUpgrade.current ||
      stateRef.current?.status !== 'upgrade' ||
      !stateRef.current.choices.includes(choice)
    )
      return
    desired.current = 'idle'
    pendingUpgrade.current = choice
    setRunning(true)
  }
  const pause = () => {
    desired.current = 'idle'
    setRunning(false)
    if (stateRef.current) save(stateRef.current)
  }
  const close = () => {
    void refreshUser(true, invalidates.current)
    router.push('/game/explore')
  }
  if (!round || !state)
    return error ? (
      <main className={styles.main}>
        <p role="alert">{error}</p>
        <Button onClick={() => void initialize()}>Retry</Button>
        <Button onClick={close} variant="outline">
          Return
        </Button>
      </main>
    ) : (
      <GameLoadingState fullscreen />
    )
  const { cols, rows } = settings
  const palette = getGridTilePalette(settings.tilePaletteId)
  const at = (p: SurvivalPoint, scale = 1) => ({
    left: `${p.x / cols}%`,
    top: `${p.y / rows}%`,
    width: `${(scale * 100) / cols}%`,
    height: `${(scale * 100) / rows}%`,
  })
  const activeType = round.player.types[0]
  const secondaryType = state.ranks.affinity ? round.player.types[1] : undefined
  return (
    <main className={styles.main}>
      <div className={styles.top}>
        <header className={styles.hud}>
          <div className={styles.chips}>
            <output aria-label="Health" className={styles.chip}>
              <Heart
                size={16}
                fill="currentColor"
                className="text-game-danger"
              />
              {state.hp}/{state.maxHp}
            </output>
            <output aria-label="Defeated" className={styles.chip}>
              <Swords size={16} className="text-game-teal" />
              {state.kills}
            </output>
          </div>
          <GameTimer
            timeLeft={Math.max(0, timeLimit - Math.floor(state.tick / 10))}
            totalTime={timeLimit}
          />
        </header>
        <div className={styles.progress}>
          <span className={styles.level}>Lv. {state.level}</span>
          <div
            className={styles.energyTrack}
            role="progressbar"
            aria-label="Upgrade energy"
            aria-valuemin={0}
            aria-valuemax={state.nextEnergy}
            aria-valuenow={Math.min(state.energy, state.nextEnergy)}
          >
            <span
              style={{
                width: `${state.level >= settings.maxLevel ? 100 : Math.min(100, (state.energy / state.nextEnergy) * 100)}%`,
              }}
            />
          </div>
          <Image
            unoptimized
            width={19}
            height={19}
            src={TCG_ENERGY_SYMBOLS.Colorless}
            alt="Energy"
          />
          <output className={styles.best} aria-label="Score and best score">
            <span>{state.score.toLocaleString()}</span>
            <span className={styles.bestDivider} />
            <Trophy size={14} />
            {best.toLocaleString()}
          </output>
        </div>
      </div>
      <section
        aria-label="Survival arena"
        className={styles.arena}
        data-survival-tick={state.tick}
        data-survival-status={state.status}
        style={
          {
            '--arena-ratio': cols / rows,
            aspectRatio: `${cols}/${rows}`,
            backgroundImage: `url('${palette.floor.common.src}')`,
            backgroundSize: `${100 / cols}% ${100 / rows}%`,
            gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`,
            gridTemplateRows: `repeat(${rows},minmax(0,1fr))`,
          } as CSSProperties
        }
      >
        <MazeTerrain
          key={round.seed}
          paletteId={settings.tilePaletteId}
          map={terrainMap}
          floorSeed={String(round.seed)}
        />
        {state.drops.map((drop) => (
          <div
            key={drop.id}
            className={styles.drop}
            style={at(drop, drop.heal ? 0.52 : 0.4)}
            data-survival-drop
          >
            <Image
              unoptimized
              width={32}
              height={32}
              src={
                drop.heal
                  ? '/sprites/items/berries/oran.avif'
                  : TCG_ENERGY_SYMBOLS.Colorless
              }
              alt=""
            />
          </div>
        ))}
        {state.enemies.map((e) => (
          <div
            key={e.id}
            className={cn(
              styles.actor,
              e.boss && styles.boss,
              e.hitTick === state.tick && styles.hit,
              e.windupUntil > state.tick && styles.windup,
            )}
            style={at(e, e.boss ? 1.65 : 1.05)}
            data-survival-enemy={e.formId}
          >
            {e.windupUntil > state.tick && <span className={styles.warning} />}
            <Sprite
              formId={e.formId}
              facing={directionFor(e, state.player)}
              tick={state.tick}
            />
            {(e.boss || e.hp < e.maxHp) && (
              <div className={styles.enemyHealth}>
                <span
                  style={{ width: `${Math.max(0, e.hp / e.maxHp) * 100}%` }}
                />
              </div>
            )}
          </div>
        ))}
        <svg
          className={styles.telegraph}
          aria-hidden
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
        >
          {state.enemies
            .filter((e) => e.windupUntil > state.tick)
            .map((e) => (
              <line
                key={e.id}
                x1={e.x}
                y1={e.y}
                x2={e.behavior === 'charge' ? e.x + e.aim.x * 0.22 : e.aim.x}
                y2={e.behavior === 'charge' ? e.y + e.aim.y * 0.22 : e.aim.y}
                stroke="#f4a14f"
                strokeWidth="5"
                strokeDasharray="9 9"
                strokeLinecap="round"
                opacity=".8"
              />
            ))}
        </svg>
        {state.shots.map((shot) => (
          <span
            key={shot.id}
            className={styles.shot}
            style={at(shot, 0.45)}
            data-survival-shot
          >
            <svg
              viewBox="-45 -35 90 70"
              aria-hidden
              style={{
                transform: `rotate(${(Math.atan2(shot.dy, shot.dx) * 180) / Math.PI}deg)`,
              }}
            >
              <ElementArt type={shot.type} />
            </svg>
          </span>
        ))}
        <div
          className={cn(
            styles.actor,
            styles.player,
            state.invulnerableUntil >= state.tick &&
              state.tick > 0 &&
              styles.invulnerable,
          )}
          style={at(state.player, 1.25)}
          data-survival-player={round.player.formId}
        >
          <Sprite
            formId={round.player.formId}
            facing={state.facing}
            tick={state.move === 'idle' ? 0 : state.tick}
            shiny={round.player.shiny}
            female={round.player.female}
          />
          <div className={styles.playerHealth}>
            <span style={{ width: `${(state.hp / state.maxHp) * 100}%` }} />
          </div>
        </div>
        <DefenceAttackEffects hits={visualHits} size={cols} rows={rows} />
        {state.status === 'playing' && !running && !busy && !error && (
          <div className={styles.ready}>
            <button
              type="button"
              className={styles.start}
              onClick={() => setRunning(true)}
            >
              <Play size={18} fill="currentColor" />
              {state.tick ? 'Resume' : 'Start'}
            </button>
          </div>
        )}
        {state.status === 'upgrade' && !busy && !error && (
          <div
            className={styles.upgradeOverlay}
            role="dialog"
            aria-label="Choose upgrade"
          >
            <div className={styles.upgradePanel}>
              <div className={styles.upgradeTitle}>
                <Image
                  width={26}
                  height={26}
                  unoptimized
                  src={TCG_ENERGY_SYMBOLS.Colorless}
                  alt=""
                />{' '}
                Level {state.level + 1}
              </div>
              {state.choices.map((choice) => {
                const Icon = upgradeIcons[choice],
                  upgrade = SURVIVAL_UPGRADES[choice]
                return (
                  <button
                    key={choice}
                    type="button"
                    className={styles.upgrade}
                    onClick={() => choose(choice)}
                    data-upgrade={choice}
                  >
                    <span className={styles.upgradeIcon}>
                      <Icon size={23} />
                    </span>
                    <span>
                      <strong>{upgrade.name}</strong>
                      <small>
                        {choice === 'affinity' && round.player.types[1]
                          ? SURVIVAL_SKILLS[round.player.types[1]]
                          : upgrade.description}
                      </small>
                    </span>
                    <span className={styles.rank}>
                      {state.ranks[choice] + 1}/{upgrade.max}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
      <div className={styles.controlArea}>
        <div className={styles.playerInfo}>
          <strong>{round.player.name}</strong>
          <div className={styles.skillRow}>
            <TypeBadge type={activeType} />
            {secondaryType && <TypeBadge type={secondaryType} />}
          </div>
        </div>
        <div className={styles.joystickRow}>
          <SnakeJoystick
            disabled={busy || Boolean(error) || state.status !== 'playing'}
            onDirection={joystick}
            onRelease={release}
          />
          {running && state.status === 'playing' && (
            <button
              type="button"
              aria-label="Pause"
              className={styles.pause}
              onClick={pause}
            >
              <Pause size={22} />
            </button>
          )}
        </div>
        <span className="sr-only" id="snake-controls">
          Move with the joystick or arrow keys. Attacks are automatic.
        </span>
      </div>
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <Button
            onClick={() =>
              ['won', 'lost'].includes(state.status)
                ? void settle()
                : void initialize()
            }
          >
            Retry
          </Button>
          <Button onClick={close} variant="outline">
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
          secondaryAction={
            encounter.isEligibleForReplay ? (
              <Button
                size="lg"
                className="w-full"
                onClick={() => void initialize(true)}
              >
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
      {busy && <GameLoadingState overlay />}
    </main>
  )
}
