'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import {
  RewardResultOverlay,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'
import { GridPokemonSprite } from '@/components/game/shared/GridPokemonSprite'
import { Button } from '@/components/ui/button'
import { useUser } from '@/context/UserContext'
import {
  completeGame,
  startGame,
} from '@/utilities/games/client-action-recovery'
import type { RingBattleGameConfig } from '@/data/games/ring-battle/types'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  aimDistance,
  chooseRingCpu,
  createRingState,
  replayRing,
  ringTypeMultiplier,
  ringArenaRatio,
  ringArenaVertices,
  shotFromDrag,
  simulateRingTurn,
  validRingShot,
  RING_HZ,
  type RingBody,
  type RingFrame,
  type RingImpact,
  type RingProof,
  type RingRound,
  type RingShot,
  type RingState,
} from '@/utilities/research/ring-battle'
import styles from './ring-battle.module.css'

const colors: Record<string, string> = {
  normal: '#b7b39d',
  fire: '#f87838',
  water: '#4e9cdd',
  electric: '#f5ce48',
  grass: '#7ab85e',
  ice: '#6dccdd',
  fighting: '#bd624b',
  poison: '#ad72c4',
  ground: '#d5b469',
  flying: '#a4b9e3',
  psychic: '#eb7aa3',
  bug: '#a3b948',
  rock: '#a99551',
  ghost: '#8273a9',
  dragon: '#7b77d7',
  dark: '#78655f',
  steel: '#a5b7bc',
  fairy: '#e79dbb',
}
const surfaces = {
  stone: '/games/grid-tiles/basic-cave/floor/common.png',
  grass: '/games/grid-tiles/grass/floor/common.png',
  wood: '/games/grid-tiles/wooden-interior/floor/common.png',
}
type Actions = { start: typeof startGame; complete: typeof completeGame }
const position = (b: { x: number; y: number }) => ({
  left: `${b.x / 3.6}%`,
  top: `${b.y / 3.6}%`,
})
const typeIds: Record<string, number> = {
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
function Sprite({ b, moving = false }: { b: RingBody; moving?: boolean }) {
  return (
    <GridPokemonSprite
      {...b}
      alt={b.name}
      direction={
        moving
          ? Math.abs(b.vx) > Math.abs(b.vy)
            ? b.vx > 0
              ? 'right'
              : 'left'
            : b.vy > 0
              ? 'down'
              : 'up'
          : b.side === 0
            ? 'up'
            : 'down'
      }
      className={styles.sprite}
    />
  )
}
export function RingBattleGame({
  encounter,
  actions,
}: {
  encounter: RingBattleGameConfig
  actions?: Actions
}) {
  const router = useRouter(),
    { user, refreshUser } = useUser()
  const start = actions?.start ?? startGame,
    finish = actions?.complete ?? completeGame
  const [round, setRound] = useState<RingRound | null>(null),
    [state, setState] = useState<RingState | null>(null),
    [frame, setFrame] = useState<RingFrame | null>(null)
  const [selected, setSelected] = useState('0:0'),
    [attackType, setAttackType] = useState(''),
    [aim, setAim] = useState<RingShot | null>(null)
  const [launched, setLaunched] = useState<RingShot[]>([])
  const [busy, setBusy] = useState(true),
    [playing, setPlaying] = useState(false),
    [error, setError] = useState<string | null>(null),
    [result, setResult] = useState<GenericResult | null>(null)
  const [leaveConfirm, setLeaveConfirm] = useState(false)
  const abandoned = useRef(false)
  const [effects, setEffects] = useState<(RingImpact & { id: number })[]>([])
  const session = useRef<{ round: RingRound; startTime: number } | null>(null),
    shots = useRef<RingShot[]>([]),
    animation = useRef(0),
    effectId = useRef(0),
    settling = useRef(false),
    launching = useRef(false)
  const board = useRef<HTMLDivElement>(null),
    drag = useRef<{
      pointer: number
      id: string
      type: string
      x: number
      y: number
    } | null>(null)
  const cachedStart = useRef<ReturnType<typeof startGame> | null>(null),
    invalidates = useRef<GameDataKeys[] | undefined>(undefined)
  const storageKey = `ring-battle:${user?.id ?? 'guest'}:${encounter.id}`
  const save = useCallback(() => {
    if (session.current)
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            kind: 'ring-battle',
            version: 1,
            startTime: session.current.startTime,
            shots: shots.current,
            ...(abandoned.current ? { abandoned: true as const } : {}),
          } satisfies RingProof),
        )
      } catch {}
  }, [storageKey])
  const initialize = useCallback(
    async (force = false) => {
      cancelAnimationFrame(animation.current)
      launching.current = false
      setPlaying(false)
      setFrame(null)
      setLaunched([])
      setAim(null)
      setEffects([])
      setError(null)
      setResult(null)
      setLeaveConfirm(false)
      abandoned.current = false
      setBusy(true)
      try {
        if (force)
          cachedStart.current = start(
            encounter.id,
            true,
            session.current?.round.selectedPokemonIds,
          )
        else cachedStart.current ??= start(encounter.id)
        const response = await cachedStart.current,
          r = response.roundData as RingRound
        if (
          !response.success ||
          r?.kind !== 'ring-battle' ||
          r.version !== 1 ||
          typeof response.startTime !== 'number'
        )
          throw new Error(response.error || 'Could not start the match.')
        session.current = { round: r, startTime: response.startTime }
        shots.current = []
        let s = createRingState(r)
        if (!force)
          try {
            const p = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            ) as RingProof
            const restored = replayRing(r, response.startTime, p)
            if (restored) {
              s = restored
              shots.current = p.shots
              abandoned.current = p.abandoned === true
            }
          } catch {}
        setRound(r)
        setState(s)
        const first = s.bodies.find((b) => !b.out && b.side === 0)
        setSelected(first?.id ?? '')
        setAttackType(first?.types[0] ?? '')
        save()
      } catch (e) {
        cachedStart.current = null
        setError(e instanceof Error ? e.message : 'Could not start the match.')
      } finally {
        setBusy(false)
      }
    },
    [start, encounter.id, save, storageKey],
  )
  useEffect(() => {
    void initialize()
    return () => cancelAnimationFrame(animation.current)
  }, [initialize])
  const settle = useCallback(async () => {
    if (
      !state ||
      state.status === 'playing' ||
      !session.current ||
      settling.current
    )
      return
    settling.current = true
    setBusy(true)
    setError(null)
    try {
      const proof: RingProof = {
        kind: 'ring-battle',
        version: 1,
        startTime: session.current.startTime,
        shots: shots.current,
        ...(abandoned.current ? { abandoned: true as const } : {}),
      }
      const response = await finish(
        encounter.id,
        state.status === 'won',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        proof,
      )
      if (!response.success)
        throw new Error(response.error || 'Could not save the match.')
      invalidates.current = response.invalidates
      setResult({
        success: state.status === 'won' && response.activitySuccess !== false,
        message: `${state.status === 'draw' ? 'Draw · ' : ''}${state.bodies.filter((b) => b.out && b.side === 1).length} knocked out · ${shots.current.length} launches`,
        rewards: response.summary,
        expeditionProgress: response.expeditionProgress,
      })
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the match.')
    } finally {
      settling.current = false
      setBusy(false)
    }
  }, [state, finish, encounter.id, storageKey])
  useEffect(() => {
    if (
      state &&
      state.status !== 'playing' &&
      !result &&
      !busy &&
      !error &&
      !playing
    )
      void settle()
  }, [state, result, busy, error, playing, settle])
  // CPU commits solely from the settled board, before the player can submit a shot.
  const cpu = useMemo(
    () =>
      round && state?.status === 'playing' ? chooseRingCpu(round, state) : null,
    [round, state],
  )
  const launch = useCallback(
    (shot: RingShot) => {
      if (
        launching.current ||
        busy ||
        !round ||
        !state ||
        !cpu ||
        !validRingShot(state, shot, 0) ||
        state.status !== 'playing'
      )
        return
      launching.current = true
      setPlaying(true)
      setLaunched([shot, cpu])
      setAim(null)
      const next = simulateRingTurn(round, state, shot, cpu, true)
      shots.current.push(shot)
      save()
      let cursor = 0,
        started = 0
      const play = (now: number) => {
        if (!started) started = now
        const target = Math.floor(((now - started) * RING_HZ) / 1000)
        const added: (RingImpact & { id: number })[] = []
        while (
          cursor < next.frames.length &&
          next.frames[cursor]!.tick <= target
        ) {
          const f = next.frames[cursor++]!
          setFrame(f)
          for (const impact of f.impacts)
            added.push({ ...impact, id: effectId.current++ })
        }
        if (added.length) setEffects((old) => [...old, ...added].slice(-16))
        if (cursor < next.frames.length) {
          animation.current = requestAnimationFrame(play)
          return
        }
        setFrame(null)
        setState(next.state)
        setPlaying(false)
        setLaunched([])
        launching.current = false
        const chosen =
          next.state.bodies.find((b) => b.id === selected && !b.out) ??
          next.state.bodies.find((b) => b.side === 0 && !b.out)
        setSelected(chosen?.id ?? '')
        setAttackType(
          chosen?.types.includes(attackType)
            ? attackType
            : (chosen?.types[0] ?? ''),
        )
      }
      animation.current = requestAnimationFrame(play)
    },
    [round, state, cpu, busy, save, selected, attackType],
  )
  const current = state?.bodies.find((b) => b.id === selected && !b.out)
  const coordinate = (e: PointerEvent) => {
    const rect = board.current!.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * 360) / rect.width,
      y: ((e.clientY - rect.top) * 360) / rect.height,
    }
  }
  const startDrag = (e: PointerEvent, b: RingBody) => {
    if (
      playing ||
      busy ||
      state?.status !== 'playing' ||
      b.side !== 0 ||
      b.out ||
      drag.current
    )
      return
    e.preventDefault()
    const p = coordinate(e),
      type =
        b.id === selected && b.types.includes(attackType)
          ? attackType
          : b.types[0]!
    setSelected(b.id)
    setAttackType(type)
    drag.current = { pointer: e.pointerId, id: b.id, type, ...p }
    board.current?.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const p = coordinate(e)
    if (Math.hypot(p.x - d.x, p.y - d.y) > 4)
      setAim(shotFromDrag(d.id, d.type, p.x - d.x, p.y - d.y))
    else setAim(null)
  }
  const release = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    drag.current = null
    const p = coordinate(e)
    setAim(null)
    if (Math.hypot(p.x - d.x, p.y - d.y) >= 8)
      launch(shotFromDrag(d.id, d.type, p.x - d.x, p.y - d.y))
  }
  const close = () => {
    void refreshUser(true, invalidates.current)
    router.push('/game/explore')
  }
  const visible = frame?.bodies ?? state?.bodies ?? []
  const aimingBody = state?.bodies.find((b) => b.id === aim?.id)
  const aimEnd =
    aim && aimingBody && round
      ? {
          x:
            aimingBody.x +
            Math.cos((aim.angle * Math.PI) / 180) *
              aimDistance(round.rules, aimingBody, aim),
          y:
            aimingBody.y +
            Math.sin((aim.angle * Math.PI) / 180) *
              aimDistance(round.rules, aimingBody, aim),
        }
      : null
  const risk =
    aimEnd && state
      ? Array.from({length:33},(_,i)=>i/32).some(t=>ringArenaRatio(round?.rules.arenaShape,aimingBody!.x+(aimEnd.x-aimingBody!.x)*t,aimingBody!.y+(aimEnd.y-aimingBody!.y)*t,state.radius)>1)
      : false
  const target =
    aim && aimingBody && aimEnd && state
      ? state.bodies
          .filter((b) => !b.out && b.id !== aimingBody.id)
          .map((b) => {
            const dx = aimEnd.x - aimingBody.x,
              dy = aimEnd.y - aimingBody.y,
              d = Math.hypot(dx, dy)
            const along =
              ((b.x - aimingBody.x) * dx + (b.y - aimingBody.y) * dy) /
              Math.max(d, 0.001)
            const across =
              Math.abs((b.x - aimingBody.x) * dy - (b.y - aimingBody.y) * dx) /
              Math.max(d, 0.001)
            return { b, along, across, d }
          })
          .filter(
            (x) =>
              x.along > 0 &&
              x.along <= x.d + x.b.radius &&
              x.across < aimingBody.radius + x.b.radius,
          )
          .sort((a, b) => a.along - b.along)[0]?.b
      : null
  const effect =
    target && aim && round && target.side === 1
      ? ringTypeMultiplier(aim.type, target.types, round.rules.typeInfluence)
      : 1
  const keyboard = (e: React.KeyboardEvent, b: RingBody) => {
    if (playing || busy || b.side !== 0 || b.out) return
    const angles: Record<string, number> = {
      ArrowRight: 0,
      ArrowDown: 90,
      ArrowLeft: 180,
      ArrowUp: 270,
    }
    if (e.key in angles) {
      e.preventDefault()
      setSelected(b.id)
      setAim({
        id: b.id,
        type: b.id === selected ? attackType : b.types[0]!,
        angle: angles[e.key]!,
        power: aim?.power ?? 60,
      })
    } else if (e.key === '+' || e.key === '-') {
      e.preventDefault()
      if (aim)
        setAim({
          ...aim,
          power: Math.max(
            10,
            Math.min(100, aim.power + (e.key === '+' ? 10 : -10)),
          ),
        })
    } else if (e.key === 'Enter' && aim?.id === b.id) {
      e.preventDefault()
      launch(aim)
    }
  }
  if (!state && busy) return <GameLoadingState fullscreen />
  return (
    <main className={styles.main}>
      <header className={styles.hud}>
        <section className={styles.chip} aria-label="Your team">
          {visible
            .filter((b) => b.side === 0)
            .map((b) => (
              <span className={b.out ? styles.eliminated : ''} key={b.id}>
                <Sprite b={b} />
              </span>
            ))}
        </section>
        <div className={styles.turn} role="status" aria-label="Round">
          {state?.turn ?? 1}
        </div>
        <section
          className={`${styles.chip} ${styles.enemyChip}`}
          aria-label="Opponent team"
        >
          {visible
            .filter((b) => b.side === 1)
            .map((b) => (
              <span className={b.out ? styles.eliminated : ''} key={b.id}>
                <Sprite b={b} />
              </span>
            ))}
        </section>
      </header>
      <div className={styles.field}>
        <div
          ref={board}
          className={styles.board}
          onPointerDown={(e) => {
            if (
              !drag.current &&
              current &&
              !(e.target as HTMLElement).closest('[data-ring-id]')
            )
              startDrag(e, current)
          }}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={() => {
            drag.current = null
            setAim(null)
          }}
          onLostPointerCapture={() => {
            drag.current = null
            setAim(null)
          }}
          data-ring-playing={playing}
          data-ring-turn={state?.turn}
          data-ring-radius={state?.radius}
        >
          <div className={styles.ground} />
          {round?.rules.arenaShape && round.rules.arenaShape!=='circle' ? <svg className={styles.arenaShape} viewBox="0 0 360 360" aria-hidden="true">
            <defs><pattern id="rumble-surface" patternUnits="userSpaceOnUse" width="64" height="64"><image href={surfaces[round.rules.surface]} width="64" height="64"/></pattern></defs>
            {state&&state.radius<round.rules.arenaRadius&&<polygon points={ringArenaVertices(round.rules.arenaShape,round.rules.arenaRadius).map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#ece1b1" strokeOpacity=".4" strokeDasharray="4 4"/>}
            <polygon points={ringArenaVertices(round.rules.arenaShape,state?.radius??148).map(p=>`${p.x},${p.y}`).join(' ')} fill="url(#rumble-surface)" stroke="#493629" strokeWidth="10" strokeLinejoin="round"/>
            <polygon points={ringArenaVertices(round.rules.arenaShape,state?.radius??148).map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#c4a670" strokeWidth="4" strokeLinejoin="round"/>
            <circle cx="180" cy="180" r="26" fill="none" stroke="#ead5a5" strokeWidth="2" opacity=".7"/>
            <path d="M154 180H206" stroke="#ead5a5" strokeWidth="2" opacity=".7"/><circle cx="180" cy="180" r="6" fill="#c6a46a" stroke="#ead5a5" strokeWidth="2"/>
          </svg> : <>
          <div
            className={styles.ring}
            style={{
              width: `${(state?.radius ?? 148) / 1.8}%`,
              height: `${(state?.radius ?? 148) / 1.8}%`,
              backgroundImage: `url(${surfaces[round?.rules.surface ?? 'stone']})`,
            }}
          >
            <div className={styles.inlay}>
              <div />
            </div>
          </div>
          {state && state.radius < (round?.rules.arenaRadius ?? 148) && (
            <div
              className={styles.oldRing}
              style={{
                width: `${(round?.rules.arenaRadius ?? 148) / 1.8}%`,
                height: `${(round?.rules.arenaRadius ?? 148) / 1.8}%`,
              }}
            />
          )}
          </>}
          {aim && aimingBody && aimEnd && (
            <svg
              className={styles.guide}
              viewBox="0 0 360 360"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="ring-tip"
                  markerWidth="5"
                  markerHeight="5"
                  refX="4"
                  refY="2.5"
                  orient="auto"
                >
                  <path d="M0 0L5 2.5 0 5Z" fill={risk ? '#fbad75' : '#fff'} />
                </marker>
              </defs>
              <path
                d={`M ${aimingBody.x} ${aimingBody.y} L ${aimEnd.x} ${aimEnd.y}`}
                stroke={risk ? '#fbad75' : 'white'}
                strokeWidth="2.5"
                strokeDasharray="3 6"
                strokeLinecap="round"
                markerEnd="url(#ring-tip)"
              />
              <path
                d={`M ${aimingBody.x} ${aimingBody.y} l ${-Math.cos((aim.angle * Math.PI) / 180) * aim.power * 0.72} ${-Math.sin((aim.angle * Math.PI) / 180) * aim.power * 0.72}`}
                stroke={colors[aim.type] ?? 'white'}
                strokeWidth="4"
                strokeLinecap="round"
                opacity=".8"
              />
            </svg>
          )}
          {playing && (
            <svg
              className={styles.trails}
              viewBox="0 0 360 360"
              aria-hidden="true"
            >
              {visible
                .filter((b) => !b.out && Math.hypot(b.vx, b.vy) > 28)
                .map((b) => {
                  const type = launched.find((sh) => sh.id === b.id)?.type
                  return (
                    <g key={b.id}>
                      <path
                        d={`M${b.x} ${b.y} L${b.x - b.vx * 0.12} ${b.y - b.vy * 0.12}`}
                        stroke={type ? colors[type] : '#eed8a6'}
                        strokeWidth="6"
                        opacity=".6"
                        strokeLinecap="round"
                      />
                      <path
                        d={`M${b.x - b.vx * 0.1} ${b.y - b.vy * 0.1} L${b.x - b.vx * 0.19} ${b.y - b.vy * 0.19}`}
                        stroke="#f5e7c9"
                        strokeWidth="2.5"
                        strokeDasharray="2 4"
                        opacity=".65"
                        strokeLinecap="round"
                      />
                    </g>
                  )
                })}
            </svg>
          )}
          {target && effect !== 1 && (
            <span
              className={styles.advantage}
              style={{
                ...position(target),
                background: effect > 1 ? '#316b4e' : '#8f5d41',
              }}
            >
              {effect.toFixed(2)}×
            </span>
          )}
          {visible
            .filter((b) => !b.out)
            .map((b) => (
              <button
                type="button"
                key={b.id}
                aria-label={`${b.name}, ${b.side === 0 ? 'your team' : 'opponent'}`}
                tabIndex={b.side === 0 ? 0 : -1}
                data-ring-id={b.id}
                className={`${styles.piece} ${b.side === 0 ? styles.friendly : styles.enemy} ${selected === b.id && !playing ? styles.selected : ''} ${playing && Math.hypot(b.vx, b.vy) > 30 ? styles.sliding : ''}`}
                style={{
                  ...position(b),
                  width: `${b.radius / 1.55}%`,
                  height: `${b.radius / 1.55}%`,
                }}
                onPointerDown={(e) => startDrag(e, b)}
                onKeyDown={(e) => keyboard(e, b)}
                onClick={() => {
                  if (!playing && b.side === 0) {
                    setSelected(b.id)
                    if (!b.types.includes(attackType))
                      setAttackType(b.types[0]!)
                  }
                }}
              >
                <span className={styles.base} />
                <Sprite b={b} moving={playing} />
              </button>
            ))}
          {effects.map((e) => (
            <span
              key={e.id}
              className={e.ringOut ? styles.outEffect : styles.impact}
              style={{
                ...position(e),
                color: e.type ? colors[e.type] : '#fff5d4',
              }}
              onAnimationEnd={() =>
                setEffects((old) => old.filter((x) => x.id !== e.id))
              }
            >
              {e.ringOut
                ? 'OUT'
                : e.effectiveness > 1.01
                  ? '✦'
                  : e.effectiveness < 0.99
                    ? '·'
                    : '✧'}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.controls}>
        {current && (
          <>
            <div className={styles.selection}>
              <strong>{current.name}{current.stars&&<span role="img" className={styles.rarityStars} aria-label={`${current.stars} stars`}> {'★'.repeat(current.stars)}</span>}</strong>
              <div>
                {current.types.map((t) => (
                  <button
                    key={t}
                    disabled={playing || busy}
                    aria-pressed={attackType === t}
                    onClick={() => {
                      setAttackType(t)
                      if (aim) setAim({ ...aim, type: t })
                    }}
                    className={styles.type}
                    style={{ '--type': colors[t] } as React.CSSProperties}
                  >
                    <Image
                      src={`/sprites/types/default/${typeIds[t]}.avif`}
                      width={100}
                      height={20}
                      alt={t}
                      unoptimized
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="Launch power"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={aim?.power ?? 0}
              className={styles.power}
            >
              <span
                style={{
                  width: `${aim?.power ?? 0}%`,
                  background: risk ? '#c66b43' : '#318a7e',
                }}
              />
            </div>
          </>
        )}
        {round?.rules.rosterSelection?.consume &&
          state?.status === 'playing' && (
            <Button
              variant="ghost"
              size="sm"
              disabled={playing || busy}
              onClick={() => setLeaveConfirm(true)}
            >
              Leave
            </Button>
          )}
        {aim && !drag.current && (
          <Button onClick={() => launch(aim)}>Launch</Button>
        )}
      </div>
      {leaveConfirm && (
        <div
          className={styles.error}
          role="alertdialog"
          aria-label={round?.rules.rosterSelection?.figures ? "Leave Pokémon Rumble?" : "Leave Ring Battle?"}
        >
          <strong>Leave {round?.rules.rosterSelection?.figures ? "Pokémon Rumble" : "Ring Battle"}?</strong>
          <p>Your selected Pokémon will not be returned.</p>
          <Button variant="outline" onClick={() => setLeaveConfirm(false)}>
            Keep playing
          </Button>
          <Button
            onClick={() => {
              if (!state || playing || busy) return
              abandoned.current = true
              save()
              setLeaveConfirm(false)
              setState({ ...state, status: 'lost' })
            }}
          >
            Leave
          </Button>
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <Button
            onClick={() =>
              state && state.status !== 'playing'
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
          title={state?.status === 'draw' ? 'Draw' : undefined}
          background={encounter.background}
          icon={encounter.icon}
          iconAlt={encounter.name}
          onClose={close}
          secondaryAction={
            encounter.isEligibleForReplay &&
            !round?.rules.rosterSelection?.consume ? (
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
      {busy && state && <GameLoadingState overlay />}
    </main>
  )
}
