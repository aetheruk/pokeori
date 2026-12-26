'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useRouter } from 'next/navigation'
import { Star, Trophy, Pause, Play } from 'lucide-react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import {
  RewardResultOverlay,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { getItemSpriteUrl, getItemSpriteFilter, getItemHueRotate } from '@/data/items/utils'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { completeGame, startGame } from '@/utilities/games/client-action-recovery'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import type { PinballGameConfig, PinballPoint, PinballSettings } from '@/data/games/pinball/types'
import {
  createPinballState,
  flipperTip,
  replayPinball,
  stepPinball,
  PINBALL_HZ,
  PINBALL_TICK_MS,
  PINBALL_RADIUS,
  PINBALL_BUBBLE_RADIUS,
  PINBALL_INPUT,
  type PinballRound,
  type PinballState,
  type PinballProof,
  type PinballInput,
} from '@/utilities/research/pinball'
import styles from './pinball.module.css'

const SPRITE = (id: string) =>
  getBundledPokemonSpriteUrl({
    formId: id,
    family: 'gen-v',
    direction: 'front',
  })
const pathD = (points: PinballPoint[]) =>
  points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ')
const formName = (id: string) => getPokemonForm(id)?.name ?? 'Pokémon'

function BallMark({ x, y, r, lit = false }: PinballPoint & { r: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={r + 2}
        fill={lit ? '#fff7ca' : '#1c2e2b'}
        stroke={lit ? '#d6ff8b' : '#97835c'}
        strokeWidth="1.4"
      />
      <circle r={r} fill={lit ? '#f8f1c8' : '#d4d1bc'} />
      <path d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0 Z`} fill={lit ? '#ff715e' : '#8b514d'} />
      <path d={`M ${-r} 0 H ${r}`} stroke="#263732" strokeWidth="2" />
      <circle r={r * 0.29} fill="#ecebd5" stroke="#263732" strokeWidth="1.4" />
    </g>
  )
}

const StaticTable = memo(function StaticTable({ cfg }: { cfg: PinballSettings }) {
  const { palette: c } = cfg
  return (
    <g>
      <defs>
        <linearGradient id="pinCabinet" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#3f4c44" />
          <stop offset=".17" stopColor="#182d2b" />
          <stop offset=".78" stopColor="#101c1e" />
          <stop offset="1" stopColor="#685a3e" />
        </linearGradient>
        <linearGradient id="pinFelt" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor={c.felt} />
          <stop offset="1" stopColor={c.inlay} />
        </linearGradient>
        <radialGradient id="pinBumperCap" cx=".33" cy=".23" r=".82">
          <stop stopColor="#fffbe7" />
          <stop offset=".7" stopColor="#e4e0ba" />
          <stop offset="1" stopColor="#a3a87f" />
        </radialGradient>
        <radialGradient id="pinLamp">
          <stop stopColor="#f7ffe8" />
          <stop offset=".3" stopColor="#bdff91" />
          <stop offset="1" stopColor="#529e6244" />
        </radialGradient>
        <radialGradient id="pinBall" cx=".28" cy=".24" r=".85">
          <stop stopColor="#fff" />
          <stop offset=".28" stopColor="#d9f4f5" />
          <stop offset=".6" stopColor="#8dabb0" />
          <stop offset=".86" stopColor="#354a50" />
          <stop offset="1" stopColor="#d3e5e3" />
        </radialGradient>
        <linearGradient id="pinFlipper" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fffdf1" />
          <stop offset=".38" stopColor="#d6d9bc" />
          <stop offset="1" stopColor="#a4ad96" />
        </linearGradient>
        <pattern id="pinGrain" width="18" height="18" patternUnits="userSpaceOnUse">
          <path
            d="M0 0H18M0 18H18M0 0V18"
            fill="none"
            stroke="#d7d0a6"
            strokeWidth=".5"
            opacity=".12"
          />
          <circle cx="9" cy="9" r=".7" fill="#f4ebc3" opacity=".16" />
        </pattern>
      </defs>
      <rect width="360" height="640" rx="13" fill="url(#pinCabinet)" />
      <rect
        x="3"
        y="3"
        width="354"
        height="634"
        rx="11"
        fill="none"
        stroke="#9e8f61"
        strokeWidth="1.2"
        opacity=".65"
      />
      <path
        d="M12 640V80L34 38 80 15H246L292 38 314 80V640Z"
        fill="url(#pinFelt)"
        stroke={c.trim}
        strokeWidth="3"
      />
      <path d="M12 640V80L34 38 80 15H246L292 38 314 80V640Z" fill="url(#pinGrain)" />
      {/* Leaf inlay and the stylised Poké Ball at the centre of the playfield. */}
      <g opacity=".16" stroke={c.highlight} fill="none">
        {[
          [-1, 0],
          [1, 0],
        ].map(([side], i) => (
          <g key={i} transform={`translate(163 400) scale(${side} 1)`}>
            <path
              d="M15 60Q104 22 123-99Q60-80 15 60ZM16 57Q79-5 106-65M46 22L89 18M64-3L64-47"
              strokeWidth="1.5"
            />
            <path d="M12 80Q90 70 125 33Q69 29 12 80Z" strokeWidth="1.3" />
          </g>
        ))}
        <circle cx="163" cy="399" r="86" strokeWidth="2" />
        <circle cx="163" cy="399" r="76" strokeWidth="1" />
        <path d="M77 399H249" strokeWidth="10" />
        <circle cx="163" cy="399" r="22" strokeWidth="8" fill={c.inlay} />
      </g>
      {/* Ramp tracks are elevated, translucent rails rather than physical walls on the lower level. */}
      {cfg.ramps.map((r, i) => (
        <g key={r.id}>
          <path
            d={pathD(r.path)}
            fill="none"
            stroke="#0e211f"
            strokeWidth="13"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity=".55"
          />
          <path
            d={pathD(r.path)}
            fill="none"
            stroke={i === 0 ? '#a7d59a' : '#d8ac72'}
            strokeWidth="10"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity=".38"
          />
          <path
            d={pathD(r.path)}
            fill="none"
            stroke="#172f2d"
            strokeWidth="6"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity=".65"
          />
          <path
            d={pathD(r.path)}
            fill="none"
            stroke="#ffffdf"
            strokeWidth="1"
            strokeLinejoin="round"
            strokeDasharray="3 8"
            opacity=".48"
          />
        </g>
      ))}
      <path
        d={pathD(cfg.shooterPath)}
        stroke="#cfbb86"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity=".34"
      />
      <path
        d={pathD(cfg.shooterPath)}
        stroke="#172b2a"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={pathD(cfg.shooterPath)}
        stroke="#72958a"
        strokeWidth="1"
        strokeDasharray="6 9"
        fill="none"
        opacity=".55"
      />
      {/* Solid collision geometry matches every visible rail. */}
      {cfg.rails.map((rail, i) => (
        <g key={i}>
          <line
            x1={rail.a.x}
            y1={rail.a.y}
            x2={rail.b.x}
            y2={rail.b.y}
            stroke="#091c1a"
            strokeWidth={rail.radius * 2 + 3}
            strokeLinecap="round"
          />
          <line
            x1={rail.a.x}
            y1={rail.a.y}
            x2={rail.b.x}
            y2={rail.b.y}
            stroke={rail.kind === 'sling' ? '#f0bd78' : c.trim}
            strokeWidth={rail.radius * 2}
            strokeLinecap="round"
          />
          <line
            x1={rail.a.x}
            y1={rail.a.y}
            x2={rail.b.x}
            y2={rail.b.y}
            stroke={rail.kind === 'sling' ? '#e46552' : '#e4d5ad'}
            strokeWidth={rail.radius}
            strokeLinecap="round"
          />
          {rail.kind === 'post' && <circle cx={rail.a.x} cy={rail.a.y} r={3} fill="#e4efc9" />}
        </g>
      ))}
      <path d="M21 622H305" stroke="#0c1819" strokeWidth="18" />
      <path d="M21 617H305" stroke="#69827a" strokeWidth="1.5" strokeDasharray="3 4" />
      <path d="M327 599V621M341 599V621" stroke="#cbb787" strokeWidth="2" />
    </g>
  )
})
function Table({ cfg, state }: { cfg: PinballSettings; state: PinballState }) {
  const current = state.captured.includes(state.encounter)
    ? (cfg.evolutionPool.find((p) => p.base === state.encounter)?.evolved ?? state.encounter)
    : state.encounter
  const hot = (id: string) => state.pulses.some((p) => p.id === id)
  const activeNotice =
    state.noticeUntil > state.tick ? state.notice : state.combo > 1 ? `×${state.combo} COMBO` : ''
  return (
    <svg
      className={styles.table}
      viewBox="0 0 360 640"
      role="img"
      aria-label={cfg.name + ' pinball playfield'}
      data-pinball-table
    >
      <StaticTable cfg={cfg} />
      {cfg.lanes.map((l, i) => {
        const lit = state.lanes.includes(l.id)
        const skill =
          state.skillLane === i && (state.skillShot || state.balls.some((b) => b.mode === 'ready'))
        return (
          <g key={l.id} data-pinball-lane={i} data-lit={lit}>
            <rect
              x={l.x - l.radius}
              y={l.y - 10}
              width={l.radius * 2}
              height="20"
              rx="9"
              fill={lit ? 'url(#pinLamp)' : '#122b29'}
              stroke={skill ? '#f8ecad' : '#b4c4a1'}
              strokeWidth={skill ? 2.5 : 1.2}
            />
            <path
              d={`M${l.x - 5} ${l.y + 2}q1 -10 12 -7q-1 10 -12 7`}
              fill={lit ? '#2c7041' : skill ? '#ffe391' : '#729d78'}
            />
          </g>
        )
      })}
      {cfg.bumpers.map((b) => {
        const flash = hot('bumper-' + b.id)
        return (
          <g
            key={b.id}
            data-pinball-bumper={b.id}
            data-lit={flash}
            transform={`translate(${b.x} ${b.y})`}
          >
            <circle r={b.radius + 4} fill="#0b2727" stroke="#bdc89c" strokeWidth="1" />
            {flash && <circle r={b.radius + 9} fill={b.color} opacity=".34" />}
            <circle
              r={b.radius}
              fill={flash ? '#f5ffe6' : b.color}
              stroke="#263a33"
              strokeWidth="3"
            />
            <circle r={b.radius - 6} fill="url(#pinBumperCap)" stroke="#566150" strokeWidth="1.5" />
            {[0, 120, 240].map((angle) => (
              <circle
                key={angle}
                transform={`rotate(${angle})`}
                cy={-b.radius + 3}
                r="1.4"
                fill="#f6e4aa"
                stroke="#535f4c"
                strokeWidth=".5"
              />
            ))}
            <image
              href={SPRITE(b.formId)}
              x={-43}
              y={-43}
              width="86"
              height="86"
              className={styles.pokemon}
            />
            <path
              d={`M ${-b.radius + 5} 0 A ${b.radius - 5} ${b.radius - 5} 0 0 1 ${b.radius - 5} 0`}
              fill="none"
              stroke="#fff"
              strokeWidth="1"
              opacity=".6"
            />
          </g>
        )
      })}
      {cfg.targets.map((t) => (
        <g key={t.id} data-pinball-target={t.id} data-lit={state.targets.includes(t.id)}>
          <BallMark x={t.x} y={t.y} r={t.radius} lit={state.targets.includes(t.id)} />
          {hot('target-' + t.id) && (
            <circle
              cx={t.x}
              cy={t.y}
              r={t.radius + 8}
              stroke="#fff7c1"
              strokeWidth="2"
              fill="none"
            />
          )}
        </g>
      ))}
      {cfg.ramps.map((r) => {
        const p = r.path[0]!,
          lit = state.catchReady || state.multiball
        return (
          <g key={r.id} data-pinball-ramp={r.id} data-lit={lit}>
            <rect
              x={p.x - 19}
              y={p.y - 15}
              width="38"
              height="25"
              rx="7"
              fill={lit ? '#d9ffb4' : '#244a40'}
              stroke={lit ? '#f6fbd2' : '#c0b280'}
              strokeWidth="1.8"
            />
            <path
              d={`M${p.x - 8} ${p.y + 1}l8 -9 8 9M${p.x - 5} ${p.y + 4}l5 -5 5 5`}
              stroke={lit ? '#2c5740' : '#d6d4a1'}
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )
      })}
      {/* Small integrated backglass/mission panel, never a separate modal. */}
      <g transform="translate(163 397)" data-pinball-mission>
        <rect
          x="-62"
          y="-36"
          width="124"
          height="77"
          rx="14"
          fill="#0d2626"
          stroke={state.catchReady ? '#d9ffb4' : '#ae9d6a'}
          strokeWidth={state.catchReady ? 2.8 : 1.8}
          opacity=".96"
        />
        {state.catchReady && (
          <rect
            x="-66"
            y="-40"
            width="132"
            height="85"
            rx="17"
            fill="none"
            stroke="#c5f599"
            strokeWidth="1.4"
            opacity=".65"
          />
        )}
        <rect
          x="-58"
          y="-32"
          width="116"
          height="69"
          rx="11"
          fill="none"
          stroke="#52776a"
          strokeWidth="1"
        />
        <image
          href={SPRITE(current)}
          x="-50"
          y="-54"
          width="100"
          height="100"
          className={styles.pokemon}
        />
        <text x="0" y="24" textAnchor="middle" fontSize="10" fontWeight="800" fill="#f4f0cc">
          {formName(current).toUpperCase()}
        </text>
        <text
          x="0"
          y="35"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          letterSpacing=".7"
          fill={state.catchReady ? '#ddffac' : '#b2c2a9'}
        >
          {state.catchReady ? 'READY' : `${state.targets.length}/${cfg.targets.length}`}
        </text>
      </g>
      <g transform="translate(163 465)" opacity={state.multiball ? 1 : 0.94}>
        <text
          x="0"
          y="-7"
          textAnchor="middle"
          fontSize="9"
          fill={state.multiball ? '#e8ffc2' : '#e3d9af'}
          fontWeight="800"
          letterSpacing="1"
        >
          MULTIBALL
        </text>
        {Array.from({ length: cfg.rampLocks }, (_, i) => (
          <circle
            key={i}
            cx={(i - (cfg.rampLocks - 1) / 2) * 15}
            cy="5"
            r="5"
            fill={state.multiball || i < state.lock ? '#d5ff9c' : '#163632'}
            stroke="#a8bd8c"
            strokeWidth="1"
          />
        ))}
        <text x="0" y="23" textAnchor="middle" fontSize="10" fontWeight="800" fill="#f7ecc2">
          ×{state.multiplier} BONUS
        </text>
      </g>
      {activeNotice && (
        <g transform="translate(163 516)">
          <rect
            x="-72"
            y="-10"
            width="144"
            height="20"
            rx="6"
            fill="#0a2020"
            stroke="#537469"
            strokeWidth="1"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill={state.multiball || state.catchReady ? '#d5ffad' : '#e5dcc2'}
          >
            {activeNotice}
          </text>
        </g>
      )}
      {[cfg.flippers.left, cfg.flippers.right].map((f, i) => {
        const end = flipperTip(f, state.angles[i]!)
        const pressed = Boolean(state.input & (1 << i))
        return (
          <g
            key={i}
            data-pinball-flipper={i === 0 ? 'left' : 'right'}
            data-angle={state.angles[i]}
            data-pressed={pressed}
          >
            <line
              x1={f.x}
              y1={f.y}
              x2={end.x}
              y2={end.y}
              stroke="#182521"
              strokeWidth={f.radius * 2 + 4}
              strokeLinecap="round"
            />
            <line
              x1={f.x}
              y1={f.y}
              x2={end.x}
              y2={end.y}
              stroke={pressed ? '#f9ffe3' : 'url(#pinFlipper)'}
              strokeWidth={f.radius * 2}
              strokeLinecap="round"
            />
            <line
              x1={f.x}
              y1={f.y}
              x2={end.x}
              y2={end.y}
              stroke="#d16c55"
              strokeWidth={f.radius * 0.7}
              strokeLinecap="round"
            />
            <circle
              cx={f.x}
              cy={f.y}
              r={f.radius * 0.63}
              fill="#748d79"
              stroke="#fff3c8"
              strokeWidth="1.6"
            />
          </g>
        )
      })}
      <g transform="translate(334 595)">
        <rect
          x="-8"
          y={(state.charge / PINBALL_HZ) * 22}
          width="16"
          height="9"
          rx="3"
          fill="#e4c78c"
          stroke="#3f4e41"
        />
        <path d="M-6 10L6 15L-6 20L6 25L-6 30" fill="none" stroke="#a6bab0" strokeWidth="2" />
        {state.charge > 0 && (
          <rect
            x="-7"
            y={-25 - (state.charge / PINBALL_HZ) * 34}
            width="14"
            height={(state.charge / PINBALL_HZ) * 34}
            fill="#c5ffa4"
            opacity=".8"
            rx="2"
          />
        )}
      </g>
      {state.balls
        .filter((b) => b.mode === 'ramp')
        .map((b) => (
          <path
            key={'lit' + b.id}
            d={pathD(cfg.ramps[b.route!]!.path)}
            fill="none"
            stroke="#d9ffb4"
            strokeWidth="3"
            strokeOpacity=".7"
            strokeDasharray="4 7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      {state.bubbles.map((b) => {
        const rule = cfg.bubbles?.rewards[b.ruleIndex]
        if (!rule) return null
        const remaining = Math.max(0, (b.until - state.tick) / (b.until - b.spawnedAt))
        const radius = PINBALL_BUBBLE_RADIUS
        const filter =
          getItemSpriteFilter(rule.iconItemId) ??
          (getItemHueRotate(rule.iconItemId)
            ? `hue-rotate(${getItemHueRotate(rule.iconItemId)}deg)`
            : undefined)
        return (
          <g
            key={b.id}
            data-pinball-bubble={b.id}
            data-remaining={b.until - state.tick}
            transform={`translate(${b.x} ${b.y})`}
            pointerEvents="none"
          >
            <circle r={radius + 3} fill="#b5eafa" opacity={remaining < 0.2 ? 0.13 : 0.23} />
            <circle
              r={radius}
              fill="#e9f9ff"
              fillOpacity=".73"
              stroke="#e2faff"
              strokeWidth="1.5"
            />
            <circle
              r={radius + 1.5}
              fill="none"
              stroke="#8cddf0"
              strokeWidth="2.4"
              strokeDasharray={`${2 * Math.PI * (radius + 1.5) * remaining} ${2 * Math.PI * (radius + 1.5)}`}
              transform="rotate(-90)"
            />
            <image
              href={getItemSpriteUrl(rule.iconItemId)}
              x="-13"
              y="-13"
              width="26"
              height="26"
              style={{ filter }}
            />
            <path
              d="M-11 -5Q-11 -12 -4 -12"
              stroke="white"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
              opacity=".9"
            />
          </g>
        )
      })}
      {state.pulses
        .filter((p) => p.id.startsWith('bubble-'))
        .map((p) => {
          const age = 1 - (p.until - state.tick) / 38
          return (
            <g
              key={p.id}
              transform={`translate(${p.x} ${p.y})`}
              opacity={1 - age}
              pointerEvents="none"
            >
              <circle
                r={PINBALL_BUBBLE_RADIUS + age * 20}
                fill="none"
                stroke="#e4fcff"
                strokeWidth="2"
              />
              {Array.from({ length: 6 }, (_, i) => (
                <circle
                  key={i}
                  cx={Math.cos((i * Math.PI) / 3) * (12 + age * 25)}
                  cy={Math.sin((i * Math.PI) / 3) * (12 + age * 25)}
                  r={2.5 * (1 - age) + 0.5}
                  fill="#dcf8ff"
                />
              ))}
            </g>
          )
        })}
      {state.balls.map((ball) => (
        <g
          key={ball.id}
          data-pinball-ball={ball.id}
          data-mode={ball.mode}
          data-x={ball.x}
          data-y={ball.y}
        >
          {ball.mode === 'free' && Math.hypot(ball.vx, ball.vy) > 180 && (
            <path
              d={`M ${ball.x - ball.vx * 0.025} ${ball.y - ball.vy * 0.025} L ${ball.x} ${ball.y}`}
              stroke="#defcff"
              strokeWidth="5"
              opacity=".25"
              strokeLinecap="round"
            />
          )}
          <circle
            cx={ball.x + 2}
            cy={ball.y + 3}
            r={PINBALL_RADIUS + 1}
            fill="#000"
            opacity=".36"
          />
          <circle
            cx={ball.x}
            cy={ball.y}
            r={PINBALL_RADIUS}
            fill="url(#pinBall)"
            stroke="#273f44"
            strokeWidth=".75"
          />
          <circle cx={ball.x - 2} cy={ball.y - 2} r="1.8" fill="#fff" opacity=".9" />
        </g>
      ))}
      {state.pulses
        .filter((p) => p.points > 0)
        .map((p, i) => {
          const age = 1 - (p.until - state.tick) / 38
          return (
            <text
              key={p.id + '-' + i}
              x={p.x}
              y={p.y - 15 - age * 22}
              fontSize="11"
              fontWeight="800"
              fill="#f9ffdd"
              stroke="#12342d"
              strokeWidth="2"
              paintOrder="stroke"
              opacity={Math.max(0.15, 1 - age)}
              textAnchor="middle"
            >
              +{p.points.toLocaleString()}
            </text>
          )
        })}
      {state.balls.some((b) => b.mode !== 'ready') &&
        ((state.saveUntil > state.tick && !state.saveUsed) ||
          (state.multiball &&
            state.multiballUntil > state.tick &&
            state.multiballRestores > 0)) && (
          <text
            x="163"
            y="600"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#daffbe"
            letterSpacing="1.4"
          >
            BALL SAVE
          </text>
        )}
    </svg>
  )
}

type Actions = { start: typeof startGame; complete: typeof completeGame }
const snapshot = (s: PinballState): PinballState => ({
  ...s,
  angles: [...s.angles],
  balls: s.balls.map((b) => ({ ...b })),
  pulses: [...s.pulses],
  bubbles: [...s.bubbles],
  bubbleCollections: { ...s.bubbleCollections },
  lanes: [...s.lanes],
  targets: [...s.targets],
  captured: [...s.captured],
  evolved: [...s.evolved],
})
export function PinballGame({
  encounter,
  actions,
}: {
  encounter: PinballGameConfig
  actions?: Actions
}) {
  const router = useRouter(),
    { user, gameData, refreshUser } = useUser(),
    { playSfx } = useAudioActions()
  const start = actions?.start ?? startGame,
    finish = actions?.complete ?? completeGame
  const [state, setState] = useState<PinballState | null>(null)
  const [round, setRound] = useState<PinballRound | null>(null)
  const [busy, setBusy] = useState(true),
    [running, setRunning] = useState(false),
    [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GenericResult | null>(null),
    [localBest, setLocalBest] = useState(0)
  const [controls, setControls] = useState(0)
  const stateRef = useRef<PinballState | null>(null),
    session = useRef<{ round: PinballRound; startTime: number } | null>(null)
  const inputs = useRef<PinballInput[]>([]),
    pointers = useRef(new Map<string, number>()),
    desired = useRef(0)
  const completing = useRef(false),
    startPromise = useRef<ReturnType<typeof startGame> | null>(null)
  const invalidates = useRef<GameDataKeys[] | undefined>(undefined)
  const storageKey = `pinball:${user?.id ?? 'guest'}:${encounter.id}`
  const best = Math.max(
    localBest,
    gameData?.gameResults?.find((g) => g.gameId === encounter.id)?.highScore ?? 0,
  )
  const cfg = round?.rules ?? encounter.settings.pinball,
    timeLimit = round?.timeLimit ?? encounter.settings.timeLimit
  const save = useCallback(
    (s: PinballState) => {
      if (!session.current) return
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({
            kind: 'pinball',
            version: 1,
            startTime: session.current.startTime,
            tick: s.tick,
            inputs: inputs.current,
          } satisfies PinballProof),
        )
      } catch {}
    },
    [storageKey],
  )
  const clearControls = useCallback(() => {
    pointers.current.clear()
    desired.current = 0
    setControls(0)
  }, [])
  const initialize = useCallback(
    async (force = false) => {
      setBusy(true)
      setRunning(false)
      clearControls()
      setError(null)
      setResult(null)
      try {
        if (force) startPromise.current = start(encounter.id, true)
        else startPromise.current ??= start(encounter.id)
        const response = await startPromise.current
        const r = response.roundData as PinballRound | undefined
        if (
          !response.success ||
          r?.kind !== 'pinball' ||
          r.version !== 1 ||
          typeof response.startTime !== 'number'
        ) {
          startPromise.current = null
          setError(response.error || 'Could not start pinball.')
          return
        }
        session.current = { round: r, startTime: response.startTime }
        inputs.current = []
        completing.current = false
        let restored: PinballState | null = null
        if (!force)
          try {
            const proof = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            ) as PinballProof | null
            if (proof) {
              restored = replayPinball(r, response.startTime, proof)
              if (restored) inputs.current = proof.inputs
            }
          } catch {}
        const s = restored ?? createPinballState(r)
        stateRef.current = s
        setRound(r)
        setState(snapshot(s))
        save(s)
      } catch {
        startPromise.current = null
        setError('Could not connect to the table.')
      } finally {
        setBusy(false)
      }
    },
    [start, encounter.id, storageKey, save, clearControls],
  )
  useEffect(() => {
    void initialize()
  }, [initialize])
  const settle = useCallback(async () => {
    const s = stateRef.current,
      r = session.current
    if (!s || s.status === 'playing' || !r || completing.current) return
    completing.current = true
    setRunning(false)
    clearControls()
    setBusy(true)
    setError(null)
    save(s)
    try {
      const proof: PinballProof = {
        kind: 'pinball',
        version: 1,
        startTime: r.startTime,
        tick: s.tick,
        inputs: inputs.current,
      }
      const response = await finish(
        encounter.id,
        s.status === 'won',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        proof,
      )
      if (!response.success) {
        setError(response.error || 'Could not save the result.')
        return
      }
      invalidates.current = response.invalidates
      const finalScore = response.finalScore ?? s.score
      setLocalBest((b) => Math.max(b, finalScore))
      setResult({
        success: s.status === 'won' && response.activitySuccess !== false,
        message: `${finalScore > best ? 'New personal best! · ' : ''}Score: ${finalScore.toLocaleString()} · ${s.captured.length} caught · ${s.evolved.length} evolved${r.round.rules.bubbles ? ` · ${Object.values(s.bubbleCollections).reduce((a, b) => a + b, 0)} bubbles popped` : ''}`,
        rewards: response.summary,
        expeditionProgress: response.expeditionProgress,
      })
      playSfx(s.status === 'won' ? 'good' : 'bad')
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch {
      setError('Could not save the result.')
    } finally {
      completing.current = false
      setBusy(false)
    }
  }, [finish, encounter.id, clearControls, save, playSfx, best, storageKey])
  useEffect(() => {
    if (state && state.status !== 'playing' && !result && !busy && !error) void settle()
  }, [state, result, busy, error, settle])
  const press = useCallback(
    (key: string, mask: number) => {
      if (busy || error || stateRef.current?.status !== 'playing') return
      pointers.current.set(key, mask)
      let m = 0
      for (const p of pointers.current.values()) m |= p
      desired.current = m
      setControls(m)
      setRunning(true)
    },
    [busy, error],
  )
  const release = useCallback((key: string) => {
    pointers.current.delete(key)
    let m = 0
    for (const p of pointers.current.values()) m |= p
    desired.current = m
    setControls(m)
  }, [])
  const pause = useCallback(() => {
    setRunning(false)
    clearControls()
    if (stateRef.current) save(stateRef.current)
  }, [clearControls, save])
  useEffect(() => {
    const mapping: Record<string, number> = {
      ArrowLeft: 1,
      z: 1,
      Z: 1,
      ArrowRight: 2,
      x: 2,
      X: 2,
      ' ': 4,
    }
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key.toLowerCase() === 'p') {
        e.preventDefault()
        if (running) pause()
        else setRunning(true)
        return
      }
      if (mapping[e.key]) {
        e.preventDefault()
        press('key-' + e.code, mapping[e.key]!)
      }
    }
    const up = (e: KeyboardEvent) => {
      if (mapping[e.key]) {
        e.preventDefault()
        release('key-' + e.code)
      }
    }
    const visibility = () => {
      if (document.hidden) pause()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [press, release, pause, running])
  useEffect(() => {
    if (!running || busy || error || !round) return
    let raf = 0,
      last = performance.now(),
      acc = 0
    const frame = (now: number) => {
      acc += Math.min(100, now - last)
      last = now
      const s = stateRef.current
      if (s?.status !== 'playing') return
      const nextMask = desired.current
      const oldScore = s.score,
        oldBalls = s.ballsLeft,
        oldHits = s.hits,
        oldRamp = s.rampShots,
        oldTick = s.tick,
        oldInput = s.input
      while (acc >= PINBALL_TICK_MS && s.status === 'playing') {
        acc -= PINBALL_TICK_MS
        if (nextMask !== s.input) {
          inputs.current.push({ tick: s.tick + 1, mask: nextMask })
          if (nextMask & 3 && nextMask !== s.input) playSfx('select')
        }
        stepPinball(round, s, nextMask)
      }
      if (s.tick !== oldTick) {
        setState(snapshot(s))
        if (s.score > oldScore && (s.hits !== oldHits || s.rampShots !== oldRamp)) playSfx('good')
        if (s.ballsLeft < oldBalls) playSfx('bad')
        if (
          oldInput !== s.input ||
          Math.floor(oldTick / PINBALL_HZ) !== Math.floor(s.tick / PINBALL_HZ) ||
          s.status !== 'playing'
        )
          save(s)
      }
      if (s.status !== 'playing') {
        void settle()
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [running, busy, error, round, save, settle, playSfx])
  const startPointer = (e: ReactPointerEvent<HTMLButtonElement>, mask: number) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    press('pointer-' + e.pointerId, mask)
  }
  const endPointer = (e: ReactPointerEvent<HTMLButtonElement>) => release('pointer-' + e.pointerId)
  const close = () => {
    void refreshUser(true, invalidates.current)
    router.push('/game/explore')
  }
  const ready = Boolean(state?.balls.some((b) => b.mode === 'ready'))
  const caught = useMemo(() => (state ? [...state.captured, ...state.evolved] : []), [state])
  if (!state && busy) return <GameLoadingState fullscreen />
  return (
    <main className={styles.main}>
      <header className={styles.hud}>
        <div className={styles.chips}>
          <output className={styles.chip} aria-label="Score">
            <Star size={15} fill="currentColor" className="text-game-teal" />
            {(state?.score ?? 0).toLocaleString()}
          </output>
          <output className={styles.chip} aria-label="Balls left">
            <ItemSprite itemId="poke-ball" alt="" width={18} height={18} />
            {state?.ballsLeft ?? cfg.balls}
          </output>
          <output className={styles.best} aria-label="Best score">
            <Trophy size={14} />
            {best.toLocaleString()}
          </output>
        </div>
        <GameTimer
          size="md"
          timeLeft={Math.max(0, timeLimit - Math.floor((state?.tick ?? 0) / PINBALL_HZ))}
          totalTime={timeLimit}
        />
      </header>
      <div className={styles.boardWrap}>
        <div
          className={styles.cabinet}
          data-pinball-tick={state?.tick ?? 0}
          data-pinball-status={state?.status ?? 'loading'}
          data-pinball-score={state?.score ?? 0}
          data-pinball-multiball={Boolean(state?.multiball)}
          data-pinball-bubbles-popped={Object.values(state?.bubbleCollections ?? {}).reduce(
            (a, b) => a + b,
            0,
          )}
        >
          {state && <Table cfg={cfg} state={state} />}
        </div>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          aria-label="Left flipper"
          className={styles.flipperControl}
          data-pressed={Boolean(controls & 1)}
          onPointerDown={(e) => startPointer(e, 1)}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onLostPointerCapture={endPointer}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              press('left-button', 1)
            }
          }}
          onKeyUp={(e) => {
            if (e.key === 'Enter') release('left-button')
          }}
          disabled={busy || Boolean(error) || state?.status !== 'playing'}
        >
          <svg viewBox="0 0 64 26" aria-hidden="true">
            <path d="M10 9L51 19" stroke="currentColor" strokeWidth="11" strokeLinecap="round" />
            <circle cx="10" cy="9" r="3" fill="#c9ddcb" />
          </svg>
        </button>
        <div className={styles.middle}>
          {ready ? (
            <button
              type="button"
              aria-label="Hold to launch"
              className={styles.launch}
              data-pressed={Boolean(controls & 4)}
              onPointerDown={(e) => startPointer(e, 4)}
              onPointerUp={endPointer}
              onPointerCancel={endPointer}
              onLostPointerCapture={endPointer}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  press('launch-button', 4)
                }
              }}
              onKeyUp={(e) => {
                if (e.key === 'Enter') release('launch-button')
              }}
              disabled={busy || Boolean(error)}
            >
              <span
                className={styles.launchMeter}
                style={{
                  height: `${((state?.charge ?? 0) / PINBALL_HZ) * 100}%`,
                }}
              />
              <span>Launch</span>
            </button>
          ) : (
            <button
              type="button"
              aria-label={running ? 'Pause' : 'Resume'}
              className={styles.pause}
              onClick={() => (running ? pause() : setRunning(true))}
              disabled={busy || Boolean(error) || state?.status !== 'playing'}
            >
              {running ? <Pause size={19} /> : <Play size={19} fill="currentColor" />}
            </button>
          )}
          <div className={styles.keyHint}>{ready ? 'Hold & release' : running ? '' : 'Resume'}</div>
        </div>
        <button
          type="button"
          aria-label="Right flipper"
          className={styles.flipperControl}
          data-pressed={Boolean(controls & 2)}
          onPointerDown={(e) => startPointer(e, 2)}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onLostPointerCapture={endPointer}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              press('right-button', 2)
            }
          }}
          onKeyUp={(e) => {
            if (e.key === 'Enter') release('right-button')
          }}
          disabled={busy || Boolean(error) || state?.status !== 'playing'}
        >
          <svg viewBox="0 0 64 26" aria-hidden="true">
            <path d="M54 9L13 19" stroke="currentColor" strokeWidth="11" strokeLinecap="round" />
            <circle cx="54" cy="9" r="3" fill="#c9ddcb" />
          </svg>
        </button>
      </div>
      <span className="sr-only">
        Use left and right flippers, or Z and X. Hold and release Space to launch. Shoot all three
        targets and a loop to catch Pokémon; two ramp shots start multiball.
      </span>
      {error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <Button
            onClick={() =>
              stateRef.current?.status !== 'playing' && stateRef.current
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
          title={cfg.targetScore === undefined ? 'Run complete' : undefined}
          background={encounter.background}
          icon={encounter.icon}
          iconAlt={encounter.name}
          onClose={close}
          additionalContent={
            caught.length > 0 ? (
              <section className={styles.collection} aria-label="Table collection">
                {caught.map((id) => (
                  <div key={id}>
                    <svg viewBox="0 0 100 100" role="img" aria-label={formName(id)}>
                      <image href={SPRITE(id)} width="100" height="100" />
                    </svg>
                  </div>
                ))}
              </section>
            ) : undefined
          }
          secondaryAction={
            encounter.isEligibleForReplay ? (
              <Button className="w-full" size="lg" onClick={() => void initialize(true)}>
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
