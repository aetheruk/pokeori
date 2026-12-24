'use client'
import {
  ArrowDown,
  Check,
  ChevronsUp,
  DoorOpen,
  Eye,
  Flag,
  Heart,
  Play,
  X,
  Zap,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { completeGame } from '@/app/(frontend)/game/games/actions'
import {
  checkpointDefence,
  type DefenceCheckpointResult,
} from '@/app/(frontend)/game/research/games/tower-defence'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { useGameActions } from '@/context/UserContext'
import { type GameItem, getGridTilePalette } from '@/data/games'
import { getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import type { DefencePoint } from '@/data/games/tower-defence/types'
import { usePageVisibility } from '@/hooks/usePageVisibility'
import { ACTIVITY_STARTED_EVENT } from '@/utilities/games/update-safety'
import { getPokemonImageUrl } from '@/utilities/pokemon/image-url'
import {
  applyDefenceAction,
  canPlaceDefender,
  DEFENCE_ROLE_LABELS,
  DEFENCE_ROLES,
  DEFENCE_TICK_MS,
  type DefenceAction,
  type DefenceProof,
  type DefenceRound,
  type DefenceType,
  getDefenceEnemyPosition,
  getDefenceRange,
  getDefenceUpgradeCost,
  stepDefenceRound,
} from '@/utilities/research/tower-defence'
import styles from './tower-defence.module.css'

const typeId: Record<DefenceType, number> = {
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
const typeColor: Record<DefenceType, string> = {
  normal: '#e5e5e5',
  fighting: '#e16e67',
  flying: '#b5dcff',
  poison: '#d79cff',
  ground: '#e5bc82',
  rock: '#d8ba85',
  bug: '#b9e36a',
  ghost: '#c6a2f1',
  steel: '#dde5ea',
  fire: '#ff8b5a',
  water: '#85d9ff',
  grass: '#8eefa8',
  electric: '#ffe065',
  psychic: '#f9a4cc',
  ice: '#bcf4ff',
  dragon: '#c7bbff',
  dark: '#b9a3a3',
  fairy: '#ffbfea',
}
type Actions = {
  checkpoint: (proof: DefenceProof) => Promise<DefenceCheckpointResult>
  complete: typeof completeGame
}
const defaultActions: Actions = {
  checkpoint: checkpointDefence,
  complete: completeGame,
}
const pointKey = (p: DefencePoint) => `${p.x}:${p.y}`
function Sprite({
  formId,
  female,
  shiny,
  tick = 0,
  direction = 'down',
}: {
  formId: string
  female?: boolean
  shiny?: boolean
  tick?: number
  direction?: 'up' | 'down' | 'left' | 'right'
}) {
  const sheet = getOverworldSpriteSheet(formId, { female, shiny })
  if (!sheet)
    return (
      <Image
        width={64}
        height={64}
        unoptimized
        className={styles.fallbackSprite}
        src={getPokemonImageUrl(formId, 'sprite', shiny, female)}
        alt=""
        draggable={false}
      />
    )
  return (
    <span
      className={styles.sprite}
      aria-hidden
      style={{
        backgroundImage: `url("${sheet.src}")`,
        backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
        backgroundPosition: `${((Math.floor(tick / 2) % sheet.columns) * 100) / (sheet.columns - 1)}% ${(sheet.directionRows[direction] * 100) / (sheet.rows - 1)}%`,
      }}
    />
  )
}
function TypeBadge({ type }: { type: DefenceType }) {
  return (
    <Image
      width={200}
      height={40}
      unoptimized
      className={styles.typeBadge}
      src={`/sprites/types/default/${typeId[type]}.avif`}
      alt={type}
      draggable={false}
    />
  )
}
function Chip({ children }: { children: React.ReactNode }) {
  return <span className={styles.chip}>{children}</span>
}
export function TowerDefenceGame({
  encounter,
  initialState,
  actions = defaultActions,
}: {
  encounter: GameItem
  initialState?: { roundData?: DefenceRound }
  actions?: Actions
}) {
  const router = useRouter(),
    visible = usePageVisibility()
  const { refreshUser } = useGameActions()
  const initial =
    initialState?.roundData?.kind === 'tower-defence'
      ? initialState.roundData
      : null
  const [round, setRound] = useState(initial)
  const roundRef = useRef(initial),
    ackRef = useRef(initial),
    events = useRef<DefenceAction[]>([]),
    busy = useRef(false)
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [selected, setSelected] = useState<number | null>(null)
  const [selectedType, setSelectedType] = useState<DefenceType>('normal'),
    [tile, setTile] = useState<DefencePoint | null>(null)
  const [speed, setSpeed] = useState(1),
    [leaveConfirm, setLeaveConfirm] = useState(false),
    [result, setResult] = useState<any>(null)
  const [settlementPending, setSettlementPending] = useState(false)
  const terminal = useRef(false),
    disposed = useRef(false)
  const publish = useCallback((next: DefenceRound) => {
    roundRef.current = next
    setRound(next)
  }, [])
  const finish = useCallback(
    async (saved: DefenceRound) => {
      if (terminal.current) return
      terminal.current = true
      setSettlementPending(true)
      setError('')
      try {
        const won = saved.simulation.status === 'won'
        const response = await actions.complete(encounter.id, won)
        if (!response.success)
          throw new Error(response.error || 'Could not save the result.')
        if (disposed.current) return
        setResult({
          success: won && response.activitySuccess !== false,
          rewards: response.summary,
          message: `${saved.simulation.kills} enemies defeated · ${won ? saved.waves.length : saved.simulation.wave}/${saved.waves.length} waves cleared`,
          background: encounter.background,
        })
      } catch (e) {
        terminal.current = false
        if (!disposed.current)
          setError(
            e instanceof Error ? e.message : 'Could not save the result.',
          )
      } finally {
        if (!disposed.current) setSettlementPending(false)
      }
    },
    [actions, encounter.id, encounter.background],
  )
  const save = useCallback(async () => {
    const current = roundRef.current,
      ack = ackRef.current
    if (!current || !ack || busy.current || disposed.current) return
    if (
      current.simulation.tick === ack.simulation.tick &&
      !events.current.length
    ) {
      if (
        current.simulation.status === 'won' ||
        current.simulation.status === 'lost'
      )
        void finish(current)
      return
    }
    busy.current = true
    setSaving(true)
    setError('')
    const proof: DefenceProof = {
      kind: 'tower-defence',
      sessionId: ack.sessionId,
      revision: ack.revision,
      targetTick: current.simulation.tick,
      actions: structuredClone(events.current),
    }
    try {
      const response = await actions.checkpoint(proof)
      if (!response.success) throw new Error(response.error)
      if (disposed.current) return
      ackRef.current = response.roundData
      events.current = []
      publish(response.roundData)
      if (
        response.roundData.simulation.status === 'won' ||
        response.roundData.simulation.status === 'lost'
      )
        void finish(response.roundData)
    } catch (e) {
      if (!disposed.current)
        setError(
          e instanceof Error
            ? e.message
            : 'Connection lost. Retry saving your round.',
        )
    } finally {
      busy.current = false
      if (!disposed.current) setSaving(false)
    }
  }, [actions, publish, finish])
  useEffect(() => {
    disposed.current = false
    if (roundRef.current)
      window.dispatchEvent(new Event(ACTIVITY_STARTED_EVENT))
    if (
      roundRef.current?.simulation.status === 'won' ||
      roundRef.current?.simulation.status === 'lost'
    )
      void save()
    return () => {
      disposed.current = true
    }
  }, [save])
  useEffect(() => {
    if (
      !visible ||
      round?.simulation.status !== 'playing' ||
      error ||
      leaveConfirm ||
      result
    )
      return
    const interval = window.setInterval(() => {
      if (
        busy.current ||
        !roundRef.current ||
        roundRef.current.simulation.status !== 'playing'
      )
        return
      const next = stepDefenceRound(roundRef.current)
      publish(next)
      if (
        next.simulation.status !== 'playing' ||
        next.simulation.tick - (ackRef.current?.simulation.tick || 0) >= 50
      )
        void save()
    }, DEFENCE_TICK_MS / speed)
    return () => window.clearInterval(interval)
  }, [
    visible,
    round?.simulation.status,
    error,
    leaveConfirm,
    result,
    speed,
    publish,
    save,
  ])
  const dispatch = (
    input:
      | Omit<Extract<DefenceAction, { kind: 'place' }>, 'tick'>
      | Omit<Extract<DefenceAction, { kind: 'upgrade' }>, 'tick'>
      | { kind: 'wave' | 'abandon' },
  ) => {
    if (!roundRef.current || busy.current || error || settlementPending) return
    const action = {
      ...input,
      tick: roundRef.current.simulation.tick,
    } as DefenceAction
    const next = applyDefenceAction(roundRef.current, action)
    if (!next) return
    events.current.push(action)
    publish(next)
    setTile(null)
    setSelected(null)
    setLeaveConfirm(false)
    void save()
  }
  const close = () => {
    if (actions === defaultActions)
      void refreshUser(true, [
        'pokemon',
        'gameResults',
        'inventory',
        'currency',
      ]).catch(() => {})
    router.push('/game/explore')
  }
  if (!round)
    return (
      <div className={styles.root}>
        <p>No active defence round.</p>
        <button onClick={close}>Return to Explore</button>
      </div>
    )
  const s = round.simulation,
    settings = round.settings,
    palette = getGridTilePalette(settings.tilePaletteId),
    n = settings.gridSize
  const available = selected !== null ? round.roster[selected] : null,
    placed =
      selected !== null
        ? s.placements.find((p) => p.slot === selected)
        : undefined
  const select = (slot: number) => {
    setSelected(slot)
    setTile(null)
    setSelectedType(
      s.placements.find((p) => p.slot === slot)?.type ||
        round.roster[slot]!.types[0]!,
    )
  }
  const preview = placed || tile
  const range = available
    ? getDefenceRange(
        available,
        placed?.level || 1,
        placed?.type || selectedType,
      )
    : 0
  const route = new Set(settings.path.map(pointKey)),
    blocked = new Set(settings.blockers.map(pointKey)),
    goal = settings.path.at(-1)!
  const wave = round.waves[Math.min(s.wave, round.waves.length - 1)]!
  const remaining = new Map<string, number>()
  for (const e of [
    ...wave.slice(s.status === 'planning' ? 0 : s.spawnIndex),
    ...s.enemies,
  ])
    remaining.set(e.formId, (remaining.get(e.formId) || 0) + 1)
  const canDeploy =
    available &&
    selected !== null &&
    !placed &&
    tile &&
    canPlaceDefender(round, tile) &&
    s.energy >= available.cost
  const upgradeCost =
    available && placed ? getDefenceUpgradeCost(available, placed.level) : 0
  const ended = s.status === 'won' || s.status === 'lost'
  const inputDisabled = saving || !!error || settlementPending || ended
  return (
    <div className={styles.root}>
      <header className={styles.hud}>
        <Chip>
          <Flag size={16} />
          <output aria-label="Wave">
            {s.wave + 1} / {round.waves.length}
          </output>
        </Chip>
        <Chip>
          <Heart size={16} fill="currentColor" />
          <output aria-label="Hearts">
            {s.lives} / {settings.lives}
          </output>
        </Chip>
        <Chip>
          <Zap size={16} className={styles.energyIcon} />
          <output aria-label="Energy">{s.energy}</output>
        </Chip>
        <button
          className={styles.leave}
          aria-label="Leave defence"
          disabled={inputDisabled}
          onClick={() => setLeaveConfirm(true)}
        >
          <DoorOpen size={17} />
        </button>
      </header>
      <main className={styles.main}>
        <div className={styles.arena}>
          <section
            className={styles.wavePreview}
            aria-label={
              s.status === 'planning' ? 'Next wave' : 'Remaining enemies'
            }
          >
            {!ended && (
              <>
                <span
                  className={styles.waveMarker}
                  title={
                    s.status === 'planning' ? 'Next wave' : 'Remaining enemies'
                  }
                >
                  {s.status === 'planning' ? (
                    <Eye size={17} />
                  ) : (
                    <Flag size={17} />
                  )}
                </span>
                <div className={styles.waveEnemies}>
                  {[...remaining].map(([id, count]) => (
                    <span className={styles.waveEnemy} key={id}>
                      <Sprite formId={id} />×{count}
                    </span>
                  ))}
                </div>
              </>
            )}
            {s.status === 'playing' && (
              <button
                className={styles.speed}
                onClick={() => setSpeed((v) => (v === 1 ? 2 : 1))}
                aria-label="Change wave speed"
              >
                {speed}×
              </button>
            )}
            {(saving || settlementPending) && (
              <span
                className={styles.saving}
                role="status"
                aria-label="Saving…"
              >
                <span className={styles.savingDot} />
                <span className="sr-only">Saving…</span>
              </span>
            )}
          </section>
          <section
            aria-label="Defence playfield"
            className={styles.board}
            style={{
              gridTemplateColumns: `repeat(${n},1fr)`,
              gridTemplateRows: `repeat(${n},1fr)`,
            }}
          >
            {Array.from({ length: n * n }, (_, i) => {
              const x = i % n,
                y = Math.floor(i / n),
                p = { x, y },
                k = pointKey(p),
                path = route.has(k),
                block = blocked.has(k),
                placement = s.placements.find((q) => pointKey(q) === k)
              const highlight =
                  !!preview &&
                  Math.hypot(preview.x - x, preview.y - y) <= range,
                chosen = !!preview && pointKey(preview) === k
              const floor =
                y === 0 && block
                  ? palette.walls?.back?.src || palette.floor.common.src
                  : palette.floor.common.src
              return (
                <button
                  key={k}
                  aria-label={
                    placement
                      ? `Inspect ${round.roster[placement.slot]!.name} at ${x}, ${y}`
                      : path
                        ? `Path ${x}, ${y}`
                        : block
                          ? `Blocked ${x}, ${y}`
                          : `Tile ${x}, ${y}`
                  }
                  disabled={
                    inputDisabled ||
                    (!placement &&
                      (path || block || selected === null || !!placed))
                  }
                  className={`${styles.cell} ${path ? styles.path : ''} ${highlight ? styles.range : ''} ${chosen ? styles.chosen : ''}`}
                  style={
                    path
                      ? { backgroundColor: settings.pathColor }
                      : { backgroundImage: `url("${floor}")` }
                  }
                  onClick={() =>
                    placement ? select(placement.slot) : setTile(p)
                  }
                >
                  {block && y !== 0 && palette.floor.blockers?.small && (
                    <Image
                      width={64}
                      height={64}
                      unoptimized
                      className={styles.blocker}
                      src={palette.floor.blockers.small.src}
                      alt=""
                    />
                  )}
                  {path && pointKey(settings.path[0]!) === k && (
                    <span aria-hidden className={styles.pathArrow}>
                      {settings.path[1]!.x > x
                        ? '→'
                        : settings.path[1]!.x < x
                          ? '←'
                          : settings.path[1]!.y > y
                            ? '↓'
                            : '↑'}
                    </span>
                  )}
                  {pointKey(goal) === k && (
                    <span className={styles.goal}>
                      <Image
                        width={64}
                        height={64}
                        unoptimized
                        src={settings.goal.sprite}
                        alt={settings.goal.label}
                      />
                      {settings.goal.overlaySprite && (
                        <Image
                          width={100}
                          height={100}
                          unoptimized
                          src={settings.goal.overlaySprite}
                          alt=""
                        />
                      )}
                    </span>
                  )}
                  {placement && (
                    <>
                      <span className={styles.stand} />
                      <span className={styles.unit}>
                        <Sprite
                          {...round.roster[placement.slot]!}
                          tick={s.status === 'playing' ? s.tick : 0}
                        />
                      </span>
                      <span className={styles.rank}>{placement.level}</span>
                    </>
                  )}
                  {!placement && available && chosen && !placed && (
                    <>
                      <span className={`${styles.stand} ${styles.preview}`} />
                      <span className={`${styles.unit} ${styles.preview}`}>
                        <Sprite {...available} />
                      </span>
                    </>
                  )}
                </button>
              )
            })}
            {s.enemies.map((e) => {
              const p = getDefenceEnemyPosition(settings.path, e.progress),
                next =
                  settings.path[
                    Math.min(
                      settings.path.length - 1,
                      Math.floor(e.progress / 100) + 1,
                    )
                  ]!
              const direction =
                next.x > p.x
                  ? 'right'
                  : next.x < p.x
                    ? 'left'
                    : next.y < p.y
                      ? 'up'
                      : 'down'
              return (
                <div
                  key={e.id}
                  className={`${styles.enemy} ${e.boss ? styles.boss : ''}`}
                  style={{
                    left: `${((p.x + 0.5) * 100) / n}%`,
                    top: `${((p.y + 0.5) * 100) / n}%`,
                    width: `${100 / n}%`,
                    height: `${100 / n}%`,
                  }}
                >
                  <Sprite
                    formId={e.formId}
                    tick={s.tick}
                    direction={direction}
                  />
                  <span className={styles.health}>
                    <span
                      style={{
                        width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%`,
                      }}
                    />
                  </span>
                </div>
              )
            })}
            <svg
              aria-hidden
              className={styles.effects}
              viewBox={`0 0 ${n * 100} ${n * 100}`}
            >
              {s.hits.map((h, i) => {
                const x = (h.target.x + 0.5) * 100,
                  y = (h.target.y + 0.5) * 100
                return (
                  <g key={i}>
                    <line
                      x1={(h.from.x + 0.5) * 100}
                      y1={(h.from.y + 0.5) * 100}
                      x2={x}
                      y2={y}
                      stroke={typeColor[h.type]}
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                    <circle cx={x} cy={y} r="12" fill={typeColor[h.type]} />
                    <text
                      x={x + 14}
                      y={y - 15}
                      fontSize="24"
                      fill="white"
                      stroke="#222"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {h.damage}
                    </text>
                  </g>
                )
              })}
            </svg>
          </section>
        </div>
        <div className={styles.controlDock}>
          <div className={styles.detailSlot}>
            {available && !ended && (
              <div className={styles.detail} aria-live="polite">
                <div className={styles.detailHead}>
                  <strong>{available.name}</strong>
                  <span className={styles.detailNotice}>
                    {placed
                      ? `Lv. ${placed.level}`
                      : tile
                        ? ''
                        : 'Choose a tile'}{' '}
                  </span>
                  <button
                    className={styles.dismiss}
                    aria-label="Clear selected Pokémon"
                    onClick={() => {
                      setSelected(null)
                      setTile(null)
                    }}
                  >
                    <X size={17} />
                  </button>
                </div>
                <div
                  className={styles.typeOptions}
                  title={`Range ${range.toFixed(1)} tiles`}
                >
                  {(placed ? [placed.type] : available.types).map((type) => (
                    <button
                      key={type}
                      aria-pressed={type === (placed?.type || selectedType)}
                      disabled={!!placed || inputDisabled}
                      onClick={() => setSelectedType(type)}
                    >
                      <TypeBadge type={type} />
                      <span>
                        {DEFENCE_ROLES[type] === 'dot'
                          ? type === 'fire'
                            ? 'Burn'
                            : type === 'poison'
                              ? 'Poison'
                              : 'Hex'
                          : DEFENCE_ROLE_LABELS[DEFENCE_ROLES[type]]}
                      </span>
                    </button>
                  ))}
                  {placed && placed.level < settings.maxUpgradeLevel && (
                    <button
                      className={styles.upgrade}
                      aria-label={`Upgrade ${available.name} for ${upgradeCost} energy`}
                      disabled={inputDisabled || s.energy < upgradeCost}
                      onClick={() =>
                        dispatch({ kind: 'upgrade', slot: placed.slot })
                      }
                    >
                      <ChevronsUp size={16} />
                      <Zap size={13} />
                      {upgradeCost}
                    </button>
                  )}
                  {placed && placed.level === settings.maxUpgradeLevel && (
                    <span className={styles.maxed}>MAX</span>
                  )}
                </div>
              </div>
            )}
          </div>
          <div
            className={styles.roster}
            style={{
              gridTemplateColumns: `repeat(${round.roster.length},minmax(0,1fr))`,
            }}
          >
            {round.roster.map((d, i) => {
              const p = s.placements.find((p) => p.slot === i)
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Select ${d.name}, ${p ? `level ${p.level}` : `${d.cost} energy`}`}
                  aria-pressed={selected === i}
                  data-deployed={!!p}
                  onClick={() => {
                    if (selected === i) {
                      setSelected(null)
                      setTile(null)
                    } else select(i)
                  }}
                  disabled={inputDisabled}
                >
                  <span className={styles.rosterSprite}>
                    <Sprite {...d} />
                  </span>
                  {p ? (
                    <>
                      <Check size={12} className={styles.check} />
                      <span>
                        <ChevronsUp size={12} />
                        {p.level}
                      </span>
                    </>
                  ) : (
                    <span>
                      <Zap size={11} />
                      {d.cost}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {error && (
            <div className={styles.error} role="alert">
              {error} <button onClick={() => void save()}>Retry save</button>
              <button onClick={() => router.push('/game/explore')}>
                Return to Explore
              </button>
            </div>
          )}
          <div className={styles.actions}>
            {available && selected !== null && !placed && tile ? (
              <>
                <button
                  className={styles.secondary}
                  aria-label="Cancel placement"
                  onClick={() => setTile(null)}
                >
                  <X size={18} />
                </button>
                <button
                  aria-label={`Place Pokémon for ${available.cost} energy`}
                  disabled={inputDisabled || !canDeploy}
                  onClick={() =>
                    dispatch({
                      kind: 'place',
                      slot: selected,
                      x: tile.x,
                      y: tile.y,
                      type: selectedType,
                    })
                  }
                >
                  <ArrowDown size={17} /> Deploy <Zap size={15} />
                  {available.cost}
                </button>
              </>
            ) : s.status === 'planning' ? (
              <button
                aria-label="Start wave"
                disabled={inputDisabled || !s.placements.length}
                onClick={() => dispatch({ kind: 'wave' })}
              >
                <Play size={17} fill="currentColor" /> Start wave
              </button>
            ) : null}
          </div>
        </div>
      </main>
      {leaveConfirm && (
        <div className={styles.backdrop}>
          <div
            role="alertdialog"
            aria-label="Leave defence?"
            className={styles.confirm}
          >
            <b>Leave defence?</b>
            <p>
              This ends the run.
              {settings.loanedFormIds
                ? ''
                : ' Your selected Pokémon will not be returned.'}
            </p>
            <div>
              <button onClick={() => setLeaveConfirm(false)}>
                Keep playing
              </button>
              <button onClick={() => dispatch({ kind: 'abandon' })}>
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
      {result && (
        <RewardResultOverlay
          result={result}
          icon={encounter.icon}
          title={result.success ? 'Defence complete' : 'Defence ended'}
          onClose={close}
        />
      )}
    </div>
  )
}
