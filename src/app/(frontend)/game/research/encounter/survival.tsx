'use client'

import {
  ArrowUp,
  CirclePlus,
  Dice5,
  Gift,
  Sparkles,
  GitMerge,
  Bolt,
  Crosshair,
  Check,
  Heart,
  Magnet,
  Target,
  LockKeyhole,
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
  memo,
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
import { ItemSprite } from '@/components/ui/item-sprite'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { getGridTilePalette } from '@/data/games/grid-tiles'
import { GridPokemonSprite } from '@/components/game/shared/GridPokemonSprite'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { AlphaParticles } from '@/components/game/shared/alpha-particles'
import type { SurvivalGameConfig, SurvivalSettings } from '@/data/games/survival/types'
import {
  meadowSurvivalSettings,
  meadowEndlessSurvivalSettings,
  SURVIVAL_TEST_ID,
  SURVIVAL_ENDLESS_TEST_ID,
} from '@/data/games/survival'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { TCG_ENERGY_SYMBOLS } from '@/utilities/tcg/energy-symbols'
import {
  completeGame,
  startGame,
} from '@/utilities/games/client-action-recovery'
import type { GameDataKeys } from '@/utilities/requirements/analysis'
import {
  createSurvivalState,
  getSurvivalEvolutionPaths,
  getSurvivalOrbitPositions,
  getSurvivalWave,
  getSurvivalWaveStyle,
  previewSurvivalRerolls,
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
  type SurvivalArenaMarker,
  type SurvivalState,
  type SurvivalUpgrade,
} from '@/utilities/research/survival'
import {
  SURVIVAL_EVOLUTIONS,
  SURVIVAL_V4_EVOLUTIONS,
  type EvolutionPattern,
} from '@/utilities/research/survival-evolution'
import { V3_UPGRADES } from '@/utilities/research/survival-upgrades'
import { SURVIVAL_BOSSES } from '@/utilities/research/survival-bosses'
import { survivalArenaLineClear, survivalTerrainMap } from '@/utilities/research/survival-arena'
import { V4_UPGRADES, getV4UpgradeDescription, getSurvivalBuildSummary } from '@/utilities/research/survival-v4-builds'
import type { DefenceType } from '@/utilities/research/tower-defence'
import {
  DefenceAttackEffects,
  ElementArt,
  ELEMENT_COLOURS,
  retainDefenceVisualHits,
  type DefenceVisualHit,
} from './defence-attack-effects'
import { SnakeJoystick } from './snake-joystick'
import { MazeTerrain } from './maze-terrain'
import { SurvivalCrowd, survivalDirection } from './survival-crowd'
import styles from './survival.module.css'
import { cn } from '@/lib/utils'

import { retainSurvivalFeedback, type SurvivalVisualFeedback } from '@/utilities/research/survival-presentation'
const upgradeIcons: Partial<Record<SurvivalUpgrade, typeof Swords>> = {
  power: Swords,
  haste: Zap,
  reach: Crosshair,
  speed: Wind,
  vitality: Heart,
  magnet: Magnet,
  echo: Bolt,
  guard: Shield,
  affinity: ArrowUp,
  might: Swords,
  fortitude: Shield,
  recovery: Heart,
  'evolve-a': Sparkles,
  'evolve-b': Sparkles,
  'evolve-c': Sparkles,
  'evolve-d': Sparkles,
  'mastery-focus': Sparkles,
  'mastery-hybrid': GitMerge,
  critical: Crosshair,
  ricochet: Bolt,
  persistence: Wind,
  expansion: Crosshair,
  momentum: Wind,
  shell: Shield,
  regrowth: Heart,
  scavenger: Magnet,
  duelist: Swords,
  affliction: Sparkles,
}

/** Haptics are a small enhancement, not a gameplay input. Never block a tick
 * or assume support (notably absent in most iOS browser configurations). */
function survivalHaptic(duration: number) {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) return
  try {
    navigator.vibrate(duration)
  } catch {}
}

/** Draw the exact collision area. Ring centers remain safe, and line hazards
 * use a capsule (rounded ends) matching the distance-to-segment hit test. */
function HazardArt({ marker, arenaDiagonal }: { marker: SurvivalArenaMarker; arenaDiagonal?: number }) {
  const radius = marker.radius
  const ring = marker.shape === 'ring' && marker.innerRadius !== undefined
  const line = marker.shape === 'line' && marker.end !== undefined
  const inner = ring ? Math.min(radius, Math.max(0, marker.innerRadius!)) : 0
  const arenaWide = Boolean(ring && arenaDiagonal && radius >= arenaDiagonal)
  const endX = line ? marker.end!.x - marker.x : 0
  const endY = line ? marker.end!.y - marker.y : 0
  const length = Math.hypot(endX, endY)
  const nx = length ? -endY / length * radius : radius
  const ny = length ? endX / length * radius : 0
  const capsuleOutline = `M${nx} ${ny} L${endX+nx} ${endY+ny} A${radius} ${radius} 0 0 0 ${endX-nx} ${endY-ny} L${-nx} ${-ny} A${radius} ${radius} 0 0 0 ${nx} ${ny}Z`
  const color = marker.impacted ? ELEMENT_COLOURS[marker.type] : '#f17439'
  const ringPath = `M-${radius} 0 a${radius} ${radius} 0 1 0 ${2 * radius} 0 a${radius} ${radius} 0 1 0 -${2 * radius} 0 M-${inner} 0 a${inner} ${inner} 0 1 0 ${2 * inner} 0 a${inner} ${inner} 0 1 0 -${2 * inner} 0`
  const artPoints = line
    ? [.18, .5, .82].map((n) => ({ x: endX * n, y: endY * n }))
    : ring
      ? Array.from({ length: 4 }, (_, i) => ({
          x: Math.cos(i * Math.PI / 2) * (inner + radius) / 2,
          y: Math.sin(i * Math.PI / 2) * (inner + radius) / 2,
        }))
      : [{ x: 0, y: 0 }]
  return (
    <g
      data-survival-hazard={marker.impacted ? 'impact' : 'warning'}
      data-survival-hazard-shape={marker.shape ?? 'circle'}
      data-survival-hazard-label={marker.label}
      data-survival-safe-zone={arenaWide || undefined}
      transform={`translate(${marker.x} ${marker.y})`}
      className={marker.impacted ? styles.hazardImpact : styles.hazardWarning}
    >
      {line ? (
        <>
          <line x1="0" y1="0" x2={endX} y2={endY} stroke={color}
            strokeWidth={radius * 2} strokeLinecap="round" opacity={marker.impacted ? .56 : .38} />
          {!marker.impacted && (
            <>
              {length > 0 && <path d={capsuleOutline} stroke="#d34c26" fill="none"
                strokeWidth="5" strokeDasharray="14 10" />}
              <line x1="0" y1="0" x2={endX} y2={endY} stroke="#fff1c4"
                strokeWidth="5" strokeDasharray="14 12" strokeLinecap="round" />
            </>
          )}
        </>
      ) : ring ? (
        <>
          <path d={ringPath} fill={color} fillRule="evenodd" opacity={marker.impacted ? .52 : .38} />
          {arenaWide && <circle r={inner} fill="#65e4af" fillOpacity=".13" stroke="#9effd4" strokeWidth="5" />}
          {!marker.impacted && [inner, radius].map((r, i) => (
            <circle key={i} r={r} stroke={i ? '#d34c26' : arenaWide ? '#9effd4' : '#ffe9ac'}
              strokeWidth="5" strokeDasharray="14 10" fill="none" />
          ))}
        </>
      ) : (
        <>
          <circle r={radius} fill={color} opacity={marker.impacted ? .52 : .38} />
          {!marker.impacted && (
            <>
              <circle r={Math.max(0, radius - 3.5)} stroke="#d34c26" strokeWidth="7"
                strokeDasharray="14 10" fill="none" />
              <circle r={radius * .75} stroke="#ffe9ac" strokeWidth="3" fill="none" opacity=".9" />
              <path d="M-13 0 H13 M0 -13 V13" stroke="#fff1c4" strokeWidth="5" strokeLinecap="round" />
            </>
          )}
        </>
      )}
      {marker.impacted && artPoints.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${line || ring ? 1.2 : 2.1})`}>
          <ElementArt type={marker.type} />
        </g>
      ))}
    </g>
  )
}
// Feedback entries are immutable after creation; preserve their animation
// nodes for their lifetime without reconciling hundreds of static particles.
const FeedbackArt = memo(function FeedbackArt({feedback: f, cols}: {feedback: SurvivalVisualFeedback; cols: number}) {
    const color = ELEMENT_COLOURS[f.type]
    if (f.kind === 'critical' || f.kind === 'hurt' || f.kind === 'synergy' || f.kind === 'boss-warning')
      return (
        <g
          key={f.key}
          data-survival-feedback={f.kind}
          transform={`translate(${Math.max(54, Math.min(cols * 100 - 54, f.x))} ${Math.max(64, f.y) - 32})`}
        >
          {f.kind !== 'hurt' && (
            <circle r={f.kind === 'boss-warning' ? 45 : 32}
              stroke={f.kind === 'critical' ? '#fff1aa' : color} strokeWidth="5"
              fill="none" className={styles.burstRing} />
          )}
          <text className={styles.combatPop}
            fill={f.kind === 'hurt' ? '#ff947e' : f.kind === 'critical' ? '#ffe477' : '#e4f9ff'}
            stroke="#273330" strokeWidth="3" fontSize="26" fontWeight="900" paintOrder="stroke" textAnchor="middle"
          >
            {f.kind === 'critical' ? `✦ ${f.amount}` : f.kind === 'hurt' ? `−${f.amount}` : f.kind === 'synergy' ? 'Synergy!' : '!'}
          </text>
        </g>
      )
    if (f.kind === 'defeat' || f.kind === 'evolve')
      return (
        <g
          key={f.key}
          data-survival-feedback={f.kind}
          transform={`translate(${f.x} ${f.y})`}
        >
          <g
            className={styles.burst}
            transform={`scale(${f.boss ? 2 : f.kind === 'evolve' ? 1.8 : 1})`}
          >
            <circle
              r={f.boss ? 34 : 24}
              stroke={color}
              strokeWidth="4"
              fill="none"
              className={styles.burstRing}
            />
            {f.kind === 'evolve' && (
              <>
                <circle r={42} stroke="#fffbe0" strokeWidth="3" fill="none" className={styles.evolutionBurst}/>
                <circle r={55} stroke={color} strokeWidth="3" fill="none" strokeDasharray="6 8" className={styles.burstRing}/>
              </>
            )}
            {Array.from({ length: f.boss ? 9 : 6 }, (_, i) => (
              <g
                key={i}
                transform={`rotate(${(i * 360) / (f.boss ? 9 : 6)})`}
              >
                <path
                  d="M10 0 L16 -4 L21 0 L16 4Z"
                  fill={color}
                  stroke="#fff7dc"
                  strokeWidth="1.2"
                  className={styles.burstParticle}
                />
              </g>
            ))}
          </g>
        </g>
      )
    const to = f.to ?? f
    const distance = Math.hypot(to.x - f.x, to.y - f.y)
    const angle = (Math.atan2(to.y - f.y, to.x - f.x) * 180) / Math.PI
    return (
      <g key={f.key} data-survival-feedback={f.kind}>
        <g transform={`translate(${f.x} ${f.y}) rotate(${angle})`}>
          <line
            x1="0"
            y1="0"
            x2={distance}
            y2="0"
            stroke={f.kind === 'heal' ? '#e6ffd1' : '#fff5b0'}
            strokeWidth="3"
            className={styles.pickupTrail}
          />
          <g
            className={styles.pickupFlight}
            style={
              { '--pickup-distance': `${distance}px` } as CSSProperties
            }
          >
            <circle
              r="7"
              fill={f.kind === 'heal' ? '#a9f97b' : '#fff3a1'}
              stroke="white"
              strokeWidth="2"
            />
          </g>
        </g>
        <g transform={`translate(${to.x} ${to.y - 32})`}>
          <text
            className={styles.pickupText}
            fill={f.kind === 'heal' ? '#b9ffa1' : '#fff3a1'}
            stroke="#273330"
            strokeWidth="2.5"
            fontSize="23"
            fontWeight="800"
            paintOrder="stroke"
            textAnchor="middle"
          >
            +{f.amount}
          </text>
        </g>
      </g>
    )
})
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
/** A tiny preview of the actual attack geometry, not two identical type icons. */
function EvolutionIcon({
  type,
  pattern,
}: {
  type: DefenceType
  pattern: EvolutionPattern
}) {
  const color = ELEMENT_COLOURS[type]
  return (
    <svg viewBox="-52 -46 104 92" width="36" height="34" aria-hidden>
      {pattern === 'volley' ? (
        [-24, 0, 24].map((y, i) => (
          <g
            key={i}
            transform={`translate(${i === 1 ? 10 : -10} ${y}) scale(.55)`}
          >
            <ElementArt type={type} />
          </g>
        ))
      ) : pattern === 'orbit' ? (
        <>
          <circle
            r="33"
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeDasharray="8 6"
          />
          {[0, 120, 240].map((a) => (
            <g key={a} transform={`rotate(${a}) translate(31 0) scale(.45)`}>
              <ElementArt type={type} />
            </g>
          ))}
        </>
      ) : pattern === 'trail' ? (
        [-28, 0, 28].map((x, i) => (
          <g
            key={i}
            transform={`translate(${x} ${i * 10 - 10}) scale(${0.45 + i * 0.13})`}
            opacity={0.5 + i * 0.25}
          >
            <ElementArt type={type} />
          </g>
        ))
      ) : pattern === 'pierce' ? (
        <>
          <path
            d="M-44 0 H42"
            stroke={color}
            strokeWidth="15"
            strokeLinecap="round"
          />
          <g transform="translate(13) scale(.82)">
            <ElementArt type={type} />
          </g>
        </>
      ) : pattern === 'ward' ? (
        <>
          <path
            d="M0 -39 38 -24 30 17 0 41 -30 17 -38 -24Z"
            fill={color}
            opacity=".5"
            stroke="#447a6b"
            strokeWidth="4"
          />
          <g transform="scale(.65)">
            <ElementArt type={type} />
          </g>
        </>
      ) : pattern === 'execute' ? (
        <>
          <path
            d="M-38 -30H-20 M-38 -30V-12 M38 30H20 M38 30V12"
            stroke="#a83c39"
            strokeWidth="5"
            fill="none"
          />
          <ElementArt type={type} />
        </>
      ) : (
        <>
          <circle r="40" fill={color} opacity=".26" />
          <circle
            r="36"
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeDasharray={pattern === 'pull' ? '6 9' : '0'}
          />
          <g transform="scale(.85)">
            <ElementArt type={type} />
          </g>
        </>
      )}
    </svg>
  )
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
const SurvivalSprite = memo(GridPokemonSprite)

function ObjectiveChip({ objective }: { objective: NonNullable<SurvivalState['objective']> }) {
  if (objective.kind === 'hunt') return (
    <output className={styles.objectiveChip} aria-label="Hunt objective" data-survival-objective="hunt">
      {objective.defeated ? <Check size={15} /> : <Target size={15} />}
      <span>Alpha {SURVIVAL_BOSSES[objective.bossId].name}</span>
      <b>{objective.defeated ? '1/1' : '0/1'}</b>
    </output>
  )
  if (objective.kind === 'containment') return (
    <output className={styles.objectiveChip} aria-label="Containment objective" data-survival-objective="containment">
      <Sparkles size={15} className={styles.riftIcon} />
      <span>Seal rifts</span>
      <b>{objective.rifts.filter(rift => rift.sealed).length}/{objective.rifts.length}</b>
    </output>
  )
  return (
    <output className={styles.objectiveChip} aria-label="Defend objective" data-survival-objective="defend">
      <Shield size={15} />
      <span>Protect {objective.label}</span>
      <b className={objective.hp / objective.maxHp < .35 ? styles.objectiveDanger : undefined}>{objective.hp}/{objective.maxHp}</b>
    </output>
  )
}

/** The radius is the simulation's actual charge area, not decorative art. */
function RiftArt({ objective, player, settings }: {
  objective: Extract<NonNullable<SurvivalState['objective']>, { kind: 'containment' }>
  player: SurvivalPoint
  settings: SurvivalSettings
}) {
  const { cols, rows } = settings
  // Match the engine's nearest reachable-rift selection if charge rings overlap.
  let activeIndex = -1, best = Infinity
  objective.rifts.forEach((rift, i) => {
    const distance = (player.x - rift.x) ** 2 + (player.y - rift.y) ** 2
    if (!rift.sealed && distance <= objective.radius ** 2 && distance < best && survivalArenaLineClear(settings, player, rift)) {
      activeIndex = i
      best = distance
    }
  })
  return (
    <svg className={styles.objectivePlane} viewBox={`0 0 ${cols * 100} ${rows * 100}`} aria-hidden>
      {objective.rifts.map((rift, i) => {
        const active = i === activeIndex
        const progress = Math.min(1, Math.max(0, rift.progress / objective.chargeTicks))
        const r = objective.radius - 5
        const color = rift.sealed ? '#afffd5' : active ? '#e5bdff' : '#bd8ce7'
        return (
          <g key={i} transform={`translate(${rift.x} ${rift.y})`} data-survival-rift={i} data-rift-sealed={rift.sealed} data-rift-progress={rift.progress} data-rift-active={active}>
            <circle r={objective.radius} fill={rift.sealed ? '#36dca82a' : '#63319c40'} stroke={color} strokeDasharray={rift.sealed ? undefined : '8 9'} strokeWidth="3" />
            <circle r={r} fill="none" stroke="#23183299" strokeWidth="8" />
            <circle r={r} fill="none" stroke={color} strokeWidth="8" pathLength="1" strokeDasharray={`${progress} 1`} strokeLinecap="round" transform="rotate(-90)" />
            {rift.sealed ? <path d="M -20 2 L -6 16 L 23 -17" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /> : (
              <g className={active ? styles.riftCharging : styles.riftSwirl}>
                <ellipse rx="28" ry="42" fill="#291342" stroke="#d5a6ff" strokeWidth="5" transform="rotate(24)" />
                <ellipse rx="13" ry="31" fill="#8765ce" stroke="#efd5ff" strokeWidth="2.5" transform="rotate(24)" />
                <path d="M-19 20 L16 -13 M-9 29 L27 -4 M-25 9 L11 -27" fill="none" stroke="#f3d9ff" strokeWidth="3" strokeLinecap="round" opacity=".85" />
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function BuildRecap({ summary, level, baseMove, player }: {
  summary: ReturnType<typeof getSurvivalBuildSummary>
  level: number
  baseMove: string
  player: SurvivalRound['player']
}) {
  const synergies = summary.other.filter(perk => {
    const def = V3_UPGRADES[perk.id as keyof typeof V3_UPGRADES]
    return def && def.rarity === 'synergy'
  })
  const regular = summary.other.filter(perk => !synergies.some(synergy => synergy.id === perk.id))
  return (
    <section className={styles.buildRecap} aria-label="Final Survival build" data-survival-build-summary>
      <div className={styles.recapHeading} data-survival-recap-heading>
        <div className={styles.recapPortrait} data-survival-recap-player={player.formId}>
          {player.isAlpha && <AlphaParticles className="inset-0" />}
          <PokemonRaritySprite
            formId={player.formId}
            view="front"
            shiny={player.shiny}
            female={player.female}
            rarity={player.rarity}
            alt={player.name}
            className="h-full w-full"
            normalizeVisibleBounds
            sizes="128px"
          />
        </div>
        <b>Lv. {level}</b>
      </div>
      <div className={styles.recapMoves}>
        <div className={styles.recapAttack} data-survival-recap-primary>
          <ItemSprite itemId={`tm-${player.types[0]}`} alt="" width={22} height={22} className={styles.recapTm} />
          <span>{summary.primary.length ? summary.primary.map(path => path.name).join(' + ') : baseMove}</span>
        </div>
        {summary.auxiliary.map(move => (
          <div className={styles.recapMove} key={move.id} data-survival-recap-auxiliary={move.type}>
            <ItemSprite itemId={`tm-${move.type}`} alt="" width={22} height={22} className={styles.recapTm} />
            <span>{move.name}</span><b>{move.rank}/{move.maxRank}</b>
          </div>
        ))}
      </div>
      {(summary.transformations.length > 0 || synergies.length > 0) && (
        <div className={styles.recapTransformations}>{[...summary.transformations, ...synergies.map(perk => ({ ...perk, description: V3_UPGRADES[perk.id as keyof typeof V3_UPGRADES].description }))].map(perk => (
          <div key={perk.id}><span><b>{perk.name}</b><small>{perk.description}</small></span></div>
        ))}</div>
      )}
      {regular.length > 0 && (
        <div className={styles.recapPerks}>{regular.map(perk => <span key={perk.id}>{perk.name} <b>×{perk.rank}</b></span>)}</div>
      )}
    </section>
  )
}
type Actions = { start: typeof startGame; complete: typeof completeGame }
interface Props {
  encounter: SurvivalGameConfig
  actions?: Actions
}

function rulesFor(
  encounterId: string,
  authored: SurvivalSettings,
  round?: SurvivalRound | null,
): SurvivalSettings {
  if (round?.rules) return round.rules
  // In-flight v2 sessions have no rules snapshot on their round. Keep the
  // original timing/stat/spawn rules rather than replaying against V3.
  if (round && authored.v3) {
    if (encounterId === SURVIVAL_TEST_ID) return meadowSurvivalSettings
    if (encounterId === SURVIVAL_ENDLESS_TEST_ID) return meadowEndlessSurvivalSettings
  }
  return authored
}

export function SurvivalGame({ encounter, actions }: Props) {
  const { survival: authoredSettings, timeLimit } = encounter.settings
  const [round, setRound] = useState<SurvivalRound | null>(null)
  const settings = rulesFor(encounter.id, authoredSettings, round)
  const terrainMap = useMemo(
    () => survivalTerrainMap(settings),
    [settings],
  )
  const { user, gameData, refreshUser } = useUser()
  const router = useRouter()
  const { playSfx } = useAudioActions()
  const start = actions?.start ?? startGame,
    finish = actions?.complete ?? completeGame
  const [state, setState] = useState<SurvivalState | null>(null)
  // Stay in batched rendering for the rest of a crowded run; avoid switching
  // layers back and forth as a wave crosses the threshold.
  const [dense, setDense] = useState(false)
  const denseRef = useRef(false)
  const stateRef = useRef<SurvivalState | null>(null)
  const session = useRef<{ round: SurvivalRound; startTime: number } | null>(
    null,
  )
  const desired = useRef<SurvivalMove>('idle')
  const pendingUpgrade = useRef<SurvivalUpgrade | undefined>(undefined)
  const rerollCountRef = useRef(0)
  const [rerollCount, setRerollCount] = useState(0)
  const inputs = useRef<SurvivalInput[]>([])
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GenericResult | null>(null)
  const [visualHits, setVisualHits] = useState<DefenceVisualHit[]>([])
  const [visualFeedback, setVisualFeedback] = useState<SurvivalVisualFeedback[]>([])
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
            // Local presentation only. The submitted proof contains rerolls
            // solely on the input tick which accepts a card.
            draftRerolls: snapshot.status === 'upgrade' ? rerollCountRef.current : 0,
          } satisfies SurvivalProof & { draftRerolls: number }),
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
      setVisualFeedback([])
      setDense(false)
      denseRef.current = false
      rerollCountRef.current = 0
      setRerollCount(0)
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
        const activeRules = rulesFor(encounter.id, authoredSettings, r)
        inputs.current = []
        let restored: SurvivalState | null = null
        if (!force) {
          try {
            const proof = JSON.parse(
              sessionStorage.getItem(storageKey) || 'null',
            ) as (SurvivalProof & { draftRerolls?: number }) | null
            if (proof) {
              restored = replaySurvival(
                activeRules,
                timeLimit,
                r,
                response.startTime,
                proof,
              )
              if (restored) {
                inputs.current = proof.inputs
                const count = proof.draftRerolls ?? 0
                if (count > 0 && previewSurvivalRerolls(activeRules, r, restored, count)) {
                  rerollCountRef.current = count
                  setRerollCount(count)
                }
              }
            }
          } catch {}
        }
        completing.current = false
        desired.current = 'idle'
        pendingUpgrade.current = undefined
        const snapshot = restored ?? createSurvivalState(activeRules, r)
        stateRef.current = snapshot
        setRound(r)
        setState(snapshot)
        denseRef.current = snapshot.enemies.length + snapshot.drops.length >= 24
        setDense(denseRef.current)
        save(snapshot)
      } catch {
        startPromise.current = null
        setError('Could not connect to Survival.')
      } finally {
        setBusy(false)
      }
    },
    [encounter.id, start, storageKey, authoredSettings, timeLimit, save],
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
      playSfx(won || settings.endless ? 'good' : 'bad')
      try {
        sessionStorage.removeItem(storageKey)
      } catch {}
    } catch {
      setError('Could not save your run.')
    } finally {
      completing.current = false
      setBusy(false)
    }
  }, [encounter.id, finish, best, playSfx, storageKey, settings.endless])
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
        ...(upgrade && rerollCountRef.current ? { rerolls: rerollCountRef.current } : {}),
      }
      const updated = stepSurvival(
        settings,
        timeLimit,
        active.round,
        current,
        event,
      )
      if (!updated) {
        // A stale or invalid preview must not leave the game stuck in a
        // running state with no pending input. Return to the original draft.
        if (upgrade) {
          rerollCountRef.current = 0
          setRerollCount(0)
          setRunning(false)
          save(current)
        }
        return
      }
      if (event.move !== undefined || event.upgrade !== undefined)
        inputs.current.push(event)
      if (upgrade) {
        rerollCountRef.current = 0
        setRerollCount(0)
      }
      stateRef.current = updated
      setState(updated)
      const crowded = denseRef.current || updated.enemies.length + updated.drops.length >= 24
      if (crowded && !denseRef.current) {
        denseRef.current = true
        setDense(true)
      }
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
        ).filter(hit => hit.tick > updated.tick - 6).slice(-(crowded ? 24 : 72)),
      )
      setVisualFeedback((old) => retainSurvivalFeedback(old, updated.feedback, updated.tick, crowded))
      if (updated.hp < current.hp) {
        playSfx('bad')
        survivalHaptic(20)
      } else if (updated.feedback.some((f) => f.kind === 'boss-warning')) {
        survivalHaptic(30)
      } else if (updated.feedback.some((f) => f.kind === 'evolve' || f.kind === 'synergy')) {
        survivalHaptic(16)
      }
      if (updated.energy > current.energy) playSfx('select')
      if (updated.kills > current.kills) playSfx('good')
      if (updated.status === 'upgrade') {
        setRunning(false)
        if (current.status !== 'upgrade') {
          playSfx('good')
          survivalHaptic(12)
        }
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
  const reroll = () => {
    const original = stateRef.current
    const active = session.current
    if (pendingUpgrade.current || original?.status !== 'upgrade' || !active) return
    const count = rerollCountRef.current + 1
    if (!previewSurvivalRerolls(settings, active.round, original, count)) return
    rerollCountRef.current = count
    setRerollCount(count)
    save(original)
    playSfx('select')
  }
  const choose = (choice: SurvivalUpgrade) => {
    const original = stateRef.current
    const active = session.current
    if (
      pendingUpgrade.current ||
      original?.status !== 'upgrade' ||
      !active
    )
      return
    const preview = rerollCountRef.current
      ? previewSurvivalRerolls(settings, active.round, original, rerollCountRef.current)
      : original
    if (!preview?.choices.includes(choice)) return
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
  // Positions are relative to the actor's own tile-sized box. Transform
  // interpolation avoids layout on every animation frame (especially WebKit).
  const movingAt = (p: SurvivalPoint, scale = 1) => ({
    width: `${(scale * 100) / cols}%`,
    height: `${(scale * 100) / rows}%`,
    transform: `translate(${p.x / scale - 50}%, ${p.y / scale - 50}%)`,
  })
  const activeType = round.player.types[0]
  const paths = getSurvivalEvolutionPaths(state, activeType)
  const buildSummary = state.v4 ? getSurvivalBuildSummary(activeType, state.ranks, true) : undefined
  const evolutionChoices = state.v4 ? SURVIVAL_V4_EVOLUTIONS[activeType] : SURVIVAL_EVOLUTIONS[activeType]
  const draft = rerollCount
    ? previewSurvivalRerolls(settings, round, state, rerollCount) ?? state
    : state
  const evolving = draft.choices.some((c) => c.startsWith('evolve-'))
  const mastering = draft.choices.some((c) => c.startsWith('mastery-'))
  const synergyNames = (Object.entries(SURVIVAL_UPGRADES) as [SurvivalUpgrade, (typeof SURVIVAL_UPGRADES)[SurvivalUpgrade]][])
    .filter(([id, perk]) => state.ranks[id] > 0 && 'rarity' in perk && perk.rarity === 'synergy')
    .map(([, perk]) => perk.name)
  const synergyHint = (choice: SurvivalUpgrade) => {
    if (!settings.v3) return undefined
    return Object.entries(V3_UPGRADES)
      .filter(([id, perk]) => {
        if (!('prerequisites' in perk) || !Object.hasOwn(perk.prerequisites, choice) ||
            state.ranks[id as SurvivalUpgrade] > 0) return false
        const types = 'types' in perk ? perk.types as readonly string[] : undefined
        const patterns = 'patterns' in perk ? perk.patterns as readonly string[] : undefined
        return (!types && !patterns) || types?.includes(activeType) ||
          patterns?.some((pattern) => paths.some((path) => path.pattern === pattern))
      })
      .flatMap(([, perk]) => {
        if (!('prerequisites' in perk)) return []
        const requirements = Object.entries(perk.prerequisites)
        const needed = requirements.reduce((n, [, rank]) => n + rank, 0)
        const invested = requirements.reduce((n, [id, rank]) =>
          n + Math.min(rank, state.ranks[id as SurvivalUpgrade] + Number(id === choice)), 0)
        return [{ name: perk.name, needed, invested }]
      })
      .sort((a, b) => (a.needed - a.invested) - (b.needed - b.invested))[0]
  }
  const wave = getSurvivalWave(settings, state.tick)
  const waveStyle = getSurvivalWaveStyle(settings, wave)
  const waveIntro = settings.endless && settings.v3 && wave > 1 && waveStyle !== 'balanced' &&
    (state.tick - 1) % (settings.endless.waveSeconds * 10) < 24
  const labelledHazard = state.arenaMarkers.find((marker) => marker.kind === 'hazard' && marker.label &&
    !state.enemies.some((e) => e.boss && e.bossMove === marker.label))
  const secondaryType = state.ranks.affinity ? round.player.types[1] : undefined
  return (
    <main className={cn(styles.main, state.v4 && styles.v4Main)}>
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
          {settings.endless ? (
            <output aria-label="Elapsed time and wave" className={styles.chip}>
              <span>{Math.floor(state.tick / 600)}:{String(Math.floor(state.tick / 10) % 60).padStart(2, '0')}</span>
              <span>·</span>
              <span>Wave {wave}</span>
            </output>
          ) : <GameTimer
            timeLeft={Math.max(0, timeLimit - Math.floor(state.tick / 10))}
            totalTime={timeLimit}
          />}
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
        {state.objective && <div className={styles.objectiveRow}><ObjectiveChip objective={state.objective}/></div>}
      </div>
      <section
        aria-label="Survival arena"
        className={cn(
          styles.arena,
          state.tick > 0 &&
            state.invulnerableUntil === state.tick + 7 &&
            styles.damageFlash,
        )}
        data-survival-tick={state.tick}
        data-survival-status={state.status}
        data-survival-enemy-count={state.enemies.length}
        data-survival-drop-count={state.drops.length}
        data-survival-dense={dense}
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
        {state.objective?.kind === 'containment' && <RiftArt objective={state.objective} player={state.player} settings={settings} />}
        {state.objective?.kind === 'defend' && (() => {
          const target = state.objective
          return (
            <div className={cn(styles.eventMarker, styles.defendTarget, state.tick > 0 && target.invulnerableUntil >= state.tick && styles.defendHit)}
              style={at(target, 1.4)} data-survival-defend-target data-defend-hp={target.hp}>
              <span className={styles.defendHalo}/>
              {target.appearance ? (
                <SurvivalSprite {...target.appearance} direction="down" className={styles.defendSprite} />
              ) : (
                <svg viewBox="0 0 64 64" className={styles.defendSprite} aria-hidden>
                  <path d="M12 50 32 60 53 50V24L32 14 12 24Z" fill="#39464d" stroke="#1e2b34" strokeWidth="2" />
                  <path d="m12 24 20 10 21-10-21-10Z" fill="#b3c1c7" stroke="#53666e" strokeWidth="2" />
                  <path d="M20 32V48L30 53V37Z" fill="#5b898f" stroke="#c6d4d0" strokeWidth="1.6" />
                  <path d="M42 27V43L48 40V24Z" fill="#92f0d6" stroke="#1f5b5b" />
                  <path d="M32 15V6" stroke="#b0b9bd" strokeWidth="4" strokeLinecap="round"/><circle cx="32" cy="5" r="4" fill="#a5ffcf" stroke="#3c7463" strokeWidth="2"/>
                </svg>
              )}
              <span className={styles.defendLabel}><Shield size={11}/>{target.label}</span>
              <span className={styles.defendHealth}><i style={{ width: `${Math.max(0, target.hp / target.maxHp) * 100}%` }} /></span>
            </div>
          )
        })()}
        {state.enemies.filter((e) => e.boss).length > 0 && (
          <div className={styles.bossHud}>
            {state.enemies
              .filter((e) => e.boss)
              .map((boss) => (
                <div
                  key={boss.id}
                  className={cn(
                    styles.bossHudItem,
                    boss.phase === 2 && styles.bossEnraged,
                  )}
                >
                  <div className={styles.bossTitle}>
                    <span>
                      Alpha {getPokemonForm(boss.formId)?.name ?? 'Pokémon'}
                    </span>
                    {boss.phase === 2 && <small>Enraged</small>}
                  </div>
                  {!!boss.bossShieldHp && boss.bossShieldHp > 0 && (
                    <div className={styles.bossShield} data-survival-boss-shield={boss.bossShieldHp}><Shield size={11}/> Shield · {boss.bossShieldHp}</div>
                  )}
                  {(boss.bossWeakUntil ?? 0) > state.tick && (
                    <div className={styles.bossWeak} data-survival-boss-weak><Crosshair size={11}/> Exposed · {Math.ceil(((boss.bossWeakUntil ?? 0) - state.tick) / 10)}s</div>
                  )}
                  <div
                    className={styles.bossTrack}
                    role="progressbar"
                    aria-label="Alpha boss health"
                    aria-valuemin={0}
                    aria-valuemax={boss.maxHp}
                    aria-valuenow={Math.max(0, boss.hp)}
                  >
                    <i
                      style={{
                        width: `${Math.max(0, boss.hp / boss.maxHp) * 100}%`,
                      }}
                    />
                    <b />
                  </div>
                  {boss.bossMove && (
                    <span className={styles.bossMove} data-survival-boss-move>{boss.bossMove}</span>
                  )}
                </div>
              ))}
          </div>
        )}
        <svg
          className={styles.evolutionEffects}
          aria-hidden
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
        >
          {state.zones.map((zone) => (
            <g
              key={zone.id}
              data-survival-zone={zone.pattern}
              transform={`translate(${zone.x} ${zone.y})`}
            >
              <circle
                r={zone.radius}
                fill={ELEMENT_COLOURS[zone.type]}
                opacity=".19"
              />
              <circle
                r={zone.radius * 0.94}
                fill="none"
                stroke={ELEMENT_COLOURS[zone.type]}
                strokeWidth="3"
                strokeDasharray="9 8"
                opacity=".7"
              />
              <g
                opacity=".8"
                transform={`scale(${Math.min(1.6, zone.radius / 50)})`}
              >
                <ElementArt type={zone.type} />
              </g>
            </g>
          ))}
          {state.pulses.map((pulse) => (
            <g
              key={pulse.id}
              data-survival-pulse={pulse.pattern}
              className={styles.evolutionPulse}
            >
              {pulse.target ? (
                <line
                  x1={pulse.x}
                  y1={pulse.y}
                  x2={pulse.target.x}
                  y2={pulse.target.y}
                  stroke={ELEMENT_COLOURS[pulse.type]}
                  strokeWidth={pulse.radius}
                  strokeLinecap="round"
                  opacity=".45"
                />
              ) : (
                <g transform={`translate(${pulse.x} ${pulse.y})`}>
                  <circle
                    r={pulse.radius}
                    fill={ELEMENT_COLOURS[pulse.type]}
                    opacity=".22"
                  />
                  <circle
                    r={pulse.radius * 0.9}
                    stroke={ELEMENT_COLOURS[pulse.type]}
                    strokeWidth="6"
                    fill="none"
                    opacity=".8"
                  />
                </g>
              )}
            </g>
          ))}
          {getSurvivalOrbitPositions(state, activeType).map((p, i) => (
            <g
              key={i}
              data-survival-orbit
              transform={`translate(${p.x} ${p.y}) rotate(${state.tick * 12 + i * 100}) scale(.85)`}
            >
              <ElementArt type={activeType} />
            </g>
          ))}
          {state.wardUntil >= state.tick && state.tick > 0 && (
            <circle
              cx={state.player.x}
              cy={state.player.y}
              r="54"
              stroke={ELEMENT_COLOURS[activeType]}
              strokeWidth="5"
              fill="none"
              opacity=".9"
            />
          )}
          {state.v4 && state.ranks['prism-shield'] > 0 && state.tick >= (state.v4ShieldReadyTick ?? 0) && (
            <g transform={`translate(${state.player.x} ${state.player.y})`} data-survival-prism-shield>
              <path d="M0 -58 45 -33 45 31 0 58 -45 31 -45 -33Z" stroke="#a9efff" fill="#c6f0ff26" strokeWidth="4" strokeLinejoin="round"/>
              <path d="M0 -58 0 58 M-45 -33 45 31 M45 -33 -45 31" stroke="#e4fbff" strokeWidth="1.5" opacity=".7"/>
            </g>
          )}
        </svg>
        {state.v4 && state.zones.filter(zone => zone.summonFormId).map(zone => (
          <span key={zone.id} data-survival-summon={zone.summonFormId} className={styles.summon} style={at(zone, .92)}>
            <SurvivalSprite formId={zone.summonFormId!} direction="down" step={Math.floor(state.tick / 3)} className={styles.sprite} />
          </span>
        ))}
        <svg
          className={styles.hazardLayer}
          aria-hidden
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
        >
          {state.arenaMarkers
            .filter((marker) => marker.kind === 'hazard')
            .map((marker) => (
              <HazardArt key={marker.id} marker={marker} arenaDiagonal={state.v4 ? Math.hypot(cols * 100, rows * 100) : undefined} />
            ))}
        </svg>
        {(waveIntro || labelledHazard?.label) && (
          <div className={styles.eventLabel} data-survival-wave-style={waveStyle}>
            {waveIntro ? `${waveStyle[0].toUpperCase()}${waveStyle.slice(1)} wave` : labelledHazard?.label}
          </div>
        )}
        {state.arenaMarkers
          .filter((marker) => marker.kind !== 'hazard')
          .map((marker) => {
            const locked = marker.guardIds.some((id) =>
              state.enemies.some((e) => e.id === id && e.hp > 0),
            )
            return (
              <div
                key={marker.id}
                data-survival-event={marker.kind}
                data-event-locked={locked}
                className={cn(
                  styles.eventMarker,
                  marker.until - state.tick < 25 && styles.expiring,
                  marker.kind === 'cache' && styles.cacheMarker,
                )}
                style={at(marker, marker.kind === 'cache' ? 1.3 : 0.95)}
              >
                <span className={styles.eventGlow} />
                <Image
                  width={64}
                  height={64}
                  unoptimized
                  src={
                    marker.kind === 'berry'
                      ? '/sprites/items/berries/sitrus.avif'
                      : '/games/grid-tiles/wooden-interior/floor/blockers/small.png'
                  }
                  alt=""
                />
                <span className={styles.eventBadge}>
                  {marker.kind === 'berry' ? (
                    <>
                      <Heart size={12} fill="currentColor" />
                      {marker.heal}
                    </>
                  ) : (
                    <>
                      {locked ? (
                        <LockKeyhole size={12} />
                      ) : (
                        <Image
                          width={13}
                          height={13}
                          src={TCG_ENERGY_SYMBOLS.Colorless}
                          alt=""
                          unoptimized
                        />
                      )}
                      {marker.energy}
                    </>
                  )}
                </span>
              </div>
            )
          })}
        <SurvivalCrowd key={`crowd-${round.seed}`} dense={dense} batchShadow={Boolean(state.v4)} cols={cols} rows={rows}
          tick={state.tick} running={running} player={state.player} enemies={state.enemies} drops={state.drops}
          renderDrop={(drop) => (
          <div
            key={drop.id}
            className={styles.drop}
            style={movingAt(drop, drop.heal ? 0.52 : 0.4)}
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
        )}
          renderEnemy={(e) => (
          <div
            key={e.id}
            className={cn(
              styles.actor,
              e.boss && styles.boss,
              (e.bossWeakUntil ?? 0) > state.tick && styles.exposedBoss,
              e.phase === 2 && styles.enraged,
              e.hitTick === state.tick && styles.hit,
              e.windupUntil > state.tick && styles.windup,
              e.behavior === 'roll' && e.dashUntil >= state.tick && styles.rolling,
              (e.phasedUntil ?? 0) > state.tick && styles.phased,
            )}
            style={movingAt(e, e.boss ? 1.65 : 1.05)}
            data-survival-enemy={e.formId}
            data-survival-behavior={e.behavior}
          >
            {(e.bossShieldHp ?? 0) > 0 && <span className={styles.bossShieldHalo} />}
            {(e.bossWeakUntil ?? 0) > state.tick && <span className={styles.bossWeakMarker}><Crosshair size={16} /></span>}
            {e.windupUntil > state.tick && (
              <span className={cn(styles.warning, e.behavior === 'explode' && styles.explosionWarning)} />
            )}
            {e.behavior === 'support' && (
              <>
                <span className={styles.supportAura}/>
                <span className={cn(styles.enemyBadge, styles.supportBadge)}><CirclePlus size={10}/></span>
              </>
            )}
            {e.behavior === 'flee' && (
              <span className={cn(styles.enemyBadge, styles.bonusBadge)}
                title={e.escapeTick && e.escapeTick > state.tick ? `Escapes in ${Math.ceil((e.escapeTick-state.tick)/10)}s` : 'Bonus Pokémon'}>
                <Gift size={10}/>
                {e.escapeTick && e.escapeTick > state.tick && e.escapeTick-state.tick <= 30 && (
                  <b className={styles.bonusCountdown}>{Math.ceil((e.escapeTick-state.tick)/10)}</b>
                )}
              </span>
            )}
            <SurvivalSprite
              formId={e.formId}
              rarity={e.rarity}
              female={e.female}
              isAlpha={e.isAlpha ?? e.boss}
              direction={survivalDirection(e, state.player)}
              step={Math.floor(state.tick / 2)}
              className={styles.sprite}
            />
            {(e.boss || e.hp < e.maxHp) && (
              <div className={styles.enemyHealth}>
                <span
                  style={{ width: `${Math.max(0, e.hp / e.maxHp) * 100}%` }}
                />
              </div>
            )}
          </div>
        )} />
        <svg
          className={styles.telegraph}
          aria-hidden
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
        >
          {state.enemies
            .filter((e) => e.windupUntil > state.tick && ['charge', 'roll', 'ranged'].includes(e.behavior))
            .map((e) => (
              <line
                key={e.id}
                x1={e.x}
                y1={e.y}
                x2={e.behavior === 'charge' || e.behavior === 'roll' ? e.x + e.aim.x * 0.22 : e.aim.x}
                y2={e.behavior === 'charge' || e.behavior === 'roll' ? e.y + e.aim.y * 0.22 : e.aim.y}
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
            style={movingAt(shot, 0.45)}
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
          style={movingAt(state.player, 1.25)}
          data-survival-player={round.player.formId}
        >
          <SurvivalSprite
            formId={round.player.formId}
            direction={state.facing}
            step={state.move === 'idle' ? 0 : Math.floor(state.tick / 2)}
            shiny={round.player.shiny}
            female={round.player.female}
            rarity={round.player.rarity}
            isAlpha={round.player.isAlpha}
            className={styles.sprite}
          />
          <div className={styles.playerHealth}>
            <span style={{ width: `${(state.hp / state.maxHp) * 100}%` }} />
          </div>
        </div>
        <svg
          className={styles.feedbackPlane}
          viewBox={`0 0 ${cols * 100} ${rows * 100}`}
          aria-hidden
        >
          {visualFeedback.map(f => <FeedbackArt key={f.key} feedback={f} cols={cols} />)}
        </svg>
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
            <div className={cn(styles.upgradePanel, evolving && draft.choices.length > 3 && styles.fourPaths)}>
              <div className={styles.upgradeTitle}>
                <Image
                  width={26}
                  height={26}
                  unoptimized
                  src={TCG_ENERGY_SYMBOLS.Colorless}
                  alt=""
                />{' '}
                {evolving
                  ? 'Attack evolution'
                  : mastering
                    ? 'Attack mastery'
                    : `Level ${state.level + 1}`}
              </div>
              {draft.choices.map((choice) => {
                const Icon = upgradeIcons[choice] ?? Sparkles,
                  upgrade = SURVIVAL_UPGRADES[choice]
                const rarity = 'rarity' in upgrade ? upgrade.rarity : undefined
                const hint = rarity !== 'synergy' ? synergyHint(choice) : undefined
                const evolutionIndex = ['evolve-a', 'evolve-b', 'evolve-c', 'evolve-d'].indexOf(choice)
                const special = evolutionIndex >= 0 ? evolutionChoices[evolutionIndex] : undefined
                const ownedPathIndex = state.ranks['evolve-a'] ? 0 : state.ranks['evolve-b'] ? 1 : state.ranks['evolve-c'] ? 2 : state.ranks['evolve-d'] ? 3 : 1
                const other = evolutionChoices[ownedPathIndex ^ 1]
                const v4Upgrade = Object.hasOwn(V4_UPGRADES, choice) ? V4_UPGRADES[choice as keyof typeof V4_UPGRADES] : undefined
                return (
                  <button
                    key={choice}
                    type="button"
                    className={cn(styles.upgrade, rarity === 'rare' && styles.rareUpgrade, rarity === 'synergy' && styles.synergyUpgrade)}
                    onClick={() => choose(choice)}
                    data-upgrade={choice}
                    data-upgrade-rarity={rarity ?? 'common'}
                  >
                    <span className={styles.upgradeIcon}>
                      {special ? (
                        <EvolutionIcon
                          type={activeType}
                          pattern={special.pattern}
                        />
                      ) : v4Upgrade && 'type' in v4Upgrade && 'pattern' in v4Upgrade ? (
                        <EvolutionIcon type={v4Upgrade.type} pattern={v4Upgrade.pattern} />
                      ) : (
                        <Icon size={23} />
                      )}
                    </span>
                    <span className={styles.upgradeDetails}>
                      <strong>{special?.name ?? upgrade.name} {rarity && rarity !== 'common' && <span className={styles.rarityBadge}>{rarity === 'synergy' ? 'Synergy' : 'Rare'}</span>}</strong>
                      <small>
                        {choice === 'affinity' && round.player.types[1]
                          ? SURVIVAL_SKILLS[round.player.types[1]]
                          : (special?.description ??
                            (choice === 'mastery-hybrid'
                              ? `Also unlock ${other?.name ?? 'the alternate attack'}`
                              : choice === 'mastery-focus'
                                ? `Strengthen ${paths[0]?.name ?? 'your attack'}`
                                : v4Upgrade
                                  ? getV4UpgradeDescription(choice, (state.ranks[choice] ?? 0) + 1) ?? upgrade.description
                                  : upgrade.description))}
                      </small>
                      {hint && <small className={styles.synergyHint}>↗ {hint.name} · {hint.invested}/{hint.needed}</small>}
                    </span>
                    {!evolving && !mastering && upgrade.max > 1 && (
                      <span className={styles.rank}>
                        {state.ranks[choice] + 1}/{upgrade.max}
                      </span>
                    )}
                  </button>
                )
              })}
              {!evolving && !mastering && ((state.rerollsRemaining ?? 0) > 0 || rerollCount > 0) && (
                <button type="button" className={styles.reroll}
                  onClick={reroll}
                  disabled={(draft.rerollsRemaining ?? 0) <= 0}
                  aria-label={`Reroll upgrades, ${draft.rerollsRemaining ?? 0} available`}
                >
                  <Dice5 size={17}/><span>Reroll</span><b>{draft.rerollsRemaining ?? 0}</b>
                </button>
              )}
              {synergyNames.length > 0 && (
                <div className={styles.ownedSynergy} title={`Active synergies: ${synergyNames.join(', ')}`}>
                  <Sparkles size={12} aria-hidden/><span><span className="sr-only">Active synergies: </span>{synergyNames.join(' · ')}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
      <div className={styles.controlArea}>
        <div className={styles.playerInfo}>
          <strong>{round.player.name}</strong>
          {paths.length > 0 && (
            <span className={styles.evolutionName} data-survival-evolution>
              {paths.map((p) => p.name).join(' + ')}
            </span>
          )}
          <div className={styles.skillRow}>
            <TypeBadge type={activeType} />
            {secondaryType && <TypeBadge type={secondaryType} />}
          </div>
          {buildSummary && <fieldset className={styles.auxiliaryRow}><legend className="sr-only">Auxiliary moves</legend>
            {Array.from({ length: settings.v4?.auxiliarySlots ?? 3 }, (_, i) => {
              const move = buildSummary.auxiliary[i]
              return move ? (
                <span className={styles.auxiliaryChip} key={move.id} role="img" aria-label={`${move.name} · Rank ${move.rank}/${move.maxRank}`} title={`${move.name} · Rank ${move.rank}/${move.maxRank}`} data-survival-auxiliary={move.id} data-auxiliary-rank={move.rank}>
                  <EvolutionIcon type={move.type} pattern={move.pattern}/><b>{move.rank}</b>
                </span>
              ) : <span className={styles.auxiliaryEmpty} key={`slot-${i}`} role="img" aria-label={state.level < [2,5,8,13][i] ? `Slot unlocks at level ${[2,5,8,13][i]}` : 'Empty auxiliary slot'}>{state.level < [2,5,8,13][i] ? <LockKeyhole size={13}/> : <span>+</span>}</span>
            })}
          </fieldset>}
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
          title={settings.endless ? 'Run complete' : undefined}
          background={encounter.background}
          onClose={close}
          icon={encounter.icon}
          iconAlt={encounter.name}
          additionalContent={buildSummary && <BuildRecap summary={buildSummary} level={state.level} baseMove={SURVIVAL_SKILLS[activeType]} player={round.player} />}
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
