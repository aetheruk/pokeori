'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { GridPokemonSprite } from '@/components/game/shared/GridPokemonSprite'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { getPokemonTypeIconUrlByName } from '@/utilities/pokemon/sprite-proxy'
import {
  CHESS_RULES as R,
  CHESS_FAMILY_MAP,
  CHESS_POWERS,
  chessForm,
  chessFormName,
  getGeneratedChessFamily,
  chessCanonicalForm,
} from '@/data/games/auto-chess'
import {
  newChessRun,
  recruitChess,
  rerollChess,
  chessCapacityCost,
  expandChess,
  chessBench,
  chessTeam,
  placeChess,
  sellChess,
  chessSellValue,
  chessSynergies,
  chessPreviewUnits,
  chessRoundLimit,
  chessMaxCapacity,
  chessRefreshCost,
  chessSignatureType,
  chessRole,
  chessPieceForm,
  chessEvolutionOptions,
  buyChessItem,
  canUseChessItem,
  CHESS_ITEM_COST,
  type ChessShopItem,
  fillChessTeam,
  startChess,
  tickChess,
  finishChess,
  nextChessRound,
  type ChessCombat,
  type ChessAction,
  type ChessRun,
  type ChessPiece,
} from '@/utilities/research/auto-chess'
import { cn } from '@/lib/utils'
import {
  Heart,
  RefreshCw,
  Plus,
  ArrowRight,
  FastForward,
  Info,
  Trophy,
  X,
} from 'lucide-react'
import styles from './auto-chess.module.css'

const TYPE_COLORS: Record<string, string> = {
  normal: '#a8a39a',
  fire: '#ff884b',
  water: '#5cb8fa',
  electric: '#f9d74c',
  grass: '#8ecb60',
  poison: '#b375ca',
  ground: '#d6a969',
  flying: '#bec5ff',
  psychic: '#fa83bd',
  fighting: '#e88973',
  rock: '#c6b56b',
  bug: '#b3c854',
  ghost: '#9477d7',
  steel: '#9ca9b7',
  ice: '#82dcf5',
  dragon: '#8d78e7',
  dark: '#74727d',
  fairy: '#ffb4df',
}
function Coin({ className }: { className?: string }) {
  return (
    <CurrencySprite
      currencyId="pokedollars"
      alt=""
      width={24}
      height={24}
      className={cn(styles.coin, className)}
    />
  )
}
function TypeMark({ type }: { type: string }) {
  const src = getPokemonTypeIconUrlByName(type)
  if (!src) return null
  return (
    <Image
      alt={type}
      title={type}
      className={styles.typeIcon}
      src={src}
      width={36}
      height={12}
    />
  )
}
/** Brief, readable type silhouettes rather than eighteen recoloured lasers. */
function SignatureBurst({
  type,
  x,
  y,
  color,
}: {
  type: string
  x: number
  y: number
  color: string
}) {
  const points = Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3)
  const whirl = (
    <>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M${-32 + i * 7} ${11 - i * 12} Q0 ${-24 + i * 8} ${32 - i * 3} ${-10 + i * 9}`}
          fill="none"
          stroke={color}
          strokeWidth={5 - i}
          strokeLinecap="round"
        />
      ))}
    </>
  )
  let shape: React.ReactNode
  switch (type) {
    case 'fire':
      shape = points.map((a, i) => (
        <path
          key={i}
          d="M0 -36 Q-16 -17 -10 -7 Q-9 4 0 7 Q10 4 9 -8 Q5 -20 0 -36Z"
          fill={i % 2 ? '#ffcf72' : color}
          transform={`rotate(${(a * 180) / Math.PI})`}
        />
      ))
      break
    case 'water':
      shape = (
        <>
          {points.map((a, i) => (
            <path
              key={i}
              d="M0 -38 Q-14 -16 0 -10 Q14 -16 0 -38Z"
              fill={i % 2 ? '#c6f1ff' : color}
              transform={`rotate(${(a * 180) / Math.PI})`}
            />
          ))}
          <circle r="24" stroke={color} strokeWidth="5" fill="none" />
        </>
      )
      break
    case 'electric':
      shape = points.map((a, i) => (
        <path
          key={i}
          d="M-8 -40 L6 -40 L-2 -24 L10 -24 L-8 -4 L-4 -19 L-12 -19Z"
          fill={i % 2 ? '#fff7b4' : color}
          transform={`rotate(${(a * 180) / Math.PI})`}
        />
      ))
      break
    case 'grass':
      shape = points.map((a, i) => (
        <g
          key={i}
          transform={`rotate(${(a * 180) / Math.PI}) translate(0 -25)`}
        >
          <ellipse rx="7" ry="15" fill={color} />
          <path d="M0 -11V11" stroke="#e4f7ab" strokeWidth="2" />
        </g>
      ))
      break
    case 'ice':
      shape = points.map((a, i) => (
        <path
          key={i}
          d="M0 -43 L9 -25 L0 -10 L-9 -25Z"
          fill={i % 2 ? '#e4faff' : color}
          stroke="#effdff"
          strokeWidth="1.5"
          transform={`rotate(${(a * 180) / Math.PI})`}
        />
      ))
      break
    case 'fighting':
      shape = (
        <g stroke="#ffe0bd" strokeWidth="7" strokeLinecap="round">
          <path d="M-26 -29L24 25M-30 12L29 -14" />
          <path d="M-5 -35L7 -25M-34 -6L-24 2" stroke={color} />
        </g>
      )
      break
    case 'poison':
      shape = points.map((a, i) => (
        <circle
          key={i}
          cx={Math.cos(a) * 27}
          cy={Math.sin(a) * 27}
          r={6 + (i % 3) * 3}
          fill={color}
          stroke="#e2b4f5"
          strokeWidth="2"
        />
      ))
      break
    case 'ground':
      shape = (
        <g fill="none" stroke={color} strokeWidth="5">
          <ellipse rx="32" ry="18" />
          <ellipse rx="42" ry="29" />
          <path
            d="M-8 -32L4 -10L-8 7L13 35M-40 7L-23 -4L-5 7L15 -3L37 4"
            stroke="#f0d9a7"
            strokeWidth="3"
          />
        </g>
      )
      break
    case 'flying':
      shape = whirl
      break
    case 'psychic':
      shape = (
        <g stroke={color} strokeWidth="4" fill="none">
          <ellipse rx="33" ry="14" transform="rotate(30)" />
          <ellipse rx="33" ry="14" transform="rotate(-30)" />
          <circle r="10" fill="#ffe1f8" stroke="none" />
        </g>
      )
      break
    case 'bug':
      shape = (
        <g fill={color} stroke="#eff6ba" strokeWidth="1.5">
          <path d="M-30 -27L-7 -12L-20 20L-5 5L-27 31L-18 0Z" />
          <path d="M30 -27L7 -12L20 20L5 5L27 31L18 0Z" />
        </g>
      )
      break
    case 'rock':
      shape = points.map((a, i) => (
        <path
          key={i}
          d="M-8 -10L6 -12L13 -2L7 11L-9 7L-13 -2Z"
          fill={i % 2 ? '#e3cb95' : color}
          stroke="#64523e"
          strokeWidth="2"
          transform={`translate(${Math.cos(a) * 28} ${Math.sin(a) * 28}) rotate(${i * 30})`}
        />
      ))
      break
    case 'ghost':
      shape = (
        <>
          <circle r="25" fill={color} opacity=".75" />
          <path
            d="M0 -38Q35 -12 18 14Q7 32 -15 25Q-36 12 -23 -12Q-7 -25 0 -38Z"
            fill="none"
            stroke="#ded0ff"
            strokeWidth="5"
          />
        </>
      )
      break
    case 'dragon':
      shape = (
        <>
          <circle r="27" stroke={color} strokeWidth="7" fill="#8d78e755" />
          <path
            d="M-29 -7L0 -38L29 -7L12 26L-12 26Z"
            fill="none"
            stroke="#d9d0ff"
            strokeWidth="4"
          />
        </>
      )
      break
    case 'dark':
      shape = (
        <g fill="none" strokeLinecap="round">
          <path
            d="M-32 23Q4 12 28 -31M-24 31Q12 22 35 -22"
            stroke={color}
            strokeWidth="9"
          />
          <path d="M-32 23Q4 12 28 -31" stroke="#d9d7e3" strokeWidth="3" />
        </g>
      )
      break
    case 'steel':
      shape = (
        <g fill="none" stroke={color} strokeWidth="6">
          <path d="M0 -36L29 -19V9L0 33L-29 9V-19Z" />
          <path d="M-20 0H20M0 -21V19" stroke="#e7f5ff" strokeWidth="3" />
        </g>
      )
      break
    case 'fairy':
      shape = points.map((a, i) => (
        <path
          key={i}
          d="M0 -11L3 -3L11 0L3 3L0 11L-3 3L-11 0L-3 -3Z"
          fill={i % 2 ? '#fff5cd' : color}
          transform={`translate(${Math.cos(a) * 28} ${Math.sin(a) * 28})`}
        />
      ))
      break
    default:
      shape = (
        <g stroke="#f7ebc2" strokeWidth="7" strokeLinecap="round">
          <path d="M-29 -15L10 17M-8 -25L31 7" />
          <path d="M-18 27L27 -9" stroke={color} />
        </g>
      )
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={styles.specialImpact}>{shape}</g>
    </g>
  )
}
function Figure({
  piece,
  direction = 'down',
  step = 0,
  className,
}: {
  piece: ChessPiece
  direction?: 'up' | 'down' | 'left' | 'right'
  step?: number
  className?: string
}) {
  const form = chessPieceForm(piece)
  return (
    <GridPokemonSprite
      formId={form.id}
      direction={direction}
      step={step}
      className={cn(styles.sprite, className)}
    />
  )
}
const cells = Array.from({ length: R.rows * R.columns }, (_, i) => ({
  col: i % R.columns,
  row: Math.floor(i / R.columns),
}))
const fmt = (family: string, rank: number) =>
  chessFormName(chessForm(family, rank))
const pieceName = (piece: ChessPiece) => chessFormName(chessPieceForm(piece))
const progressLabel = (piece: ChessPiece) =>
  piece.level !== undefined ? `Lv. ${piece.level}` : '★'.repeat(piece.rank)
const itemName = (item: ChessShopItem) =>
  item === 'rare-candy' ? 'Rare Candy' : 'Evolution Catalyst'
function ChessItemIcon({
  item,
  size = 26,
}: {
  item: ChessShopItem
  size?: number
}) {
  return item === 'rare-candy' ? (
    <Image
      src="/sprites/items/rare-candy.avif"
      alt=""
      width={size}
      height={size}
      className={styles.chessItemIcon}
    />
  ) : (
    <ItemSprite itemId="evolution-catalyst" alt="" width={size} height={size} />
  )
}

export function AutoChessBoard({
  initialRun,
  initialCombat,
  onAction,
  onTerminal,
  onAbandon,
  best = 0,
}: {
  initialRun?: ChessRun
  initialCombat?: ChessCombat | null
  onAction?: (action: ChessAction) => boolean
  onTerminal?: () => void
  onAbandon?: () => void
  best?: number
} = {}) {
  const [run, setRun] = useState(() => initialRun ?? newChessRun())
  const [combat, setCombat] = useState<ChessCombat | null>(
    initialCombat ?? null,
  )
  const [selected, setSelected] = useState<string | null>(null)
  const [speed, setSpeed] = useState(1)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const [inspect, setInspect] = useState<string | null>(null)
  const [synergyType, setSynergyType] = useState<string | null>(null)
  const [itemSlot, setItemSlot] = useState<number | null>(null)
  const [itemTarget, setItemTarget] = useState<string | null>(null)
  const academy = run.ruleset === 'academy' || run.ruleset === 'endless'
  const items = run.progression === 'items'
  const itemOffer =
    itemSlot === null ? null : (run.itemShop?.[itemSlot] ?? null)
  const itemPiece = run.pieces.find((p) => p.id === itemTarget)
  const endless = run.ruleset === 'endless'
  const rounds = chessRoundLimit(run)
  const team = useMemo(() => chessTeam(run), [run])
  const bench = useMemo(() => chessBench(run), [run])
  const synergy = useMemo(() => chessSynergies(team), [team])
  const selectedPiece = run.pieces.find((p) => p.id === selected)
  const preparing = run.phase === 'prepare'
  const units = useMemo(
    () => (combat && !preparing ? combat.units : chessPreviewUnits(run)),
    [combat, preparing, run],
  )
  const inspectedUnit = units.find((u) => u.id === inspect)
  const selectedUnit = units.find((u) => u.id === selected)
  useEffect(() => {
    if (run.phase !== 'battle' || !combat) return
    if (combat.result) {
      setRun((r) => finishChess(r, combat.result!))
      return
    }
    const timer = window.setTimeout(
      () => setCombat((c) => (c ? tickChess(c) : c)),
      R.tickMs / speed,
    )
    return () => window.clearTimeout(timer)
  }, [run.phase, combat, speed])
  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 2200)
    return () => window.clearTimeout(timeout)
  }, [notice])
  useEffect(() => {
    if (run.phase === 'complete') onTerminal?.()
  }, [run.phase, onTerminal])
  function record(action: ChessAction) {
    if (onAction && !onAction(action)) {
      setNotice('Run limit reached. Leave and try again.')
      return false
    }
    return true
  }
  function update(next: typeof run, error: string, action: ChessAction) {
    if (next === run) {
      setNotice(error)
      return
    }
    if (!record(action)) return
    setNotice(
      next.lastEvolution
        ? `${next.lastEvolution} evolved!`
        : action.kind === 'item'
          ? (next.lastUpgrade ?? '')
          : '',
    )
    setRun(next)
    if (selected && !next.pieces.some((p) => p.id === selected))
      setSelected(null)
  }
  function clickCell(col: number, row: number) {
    if (!preparing || row < 3) return
    const piece = team.find(
      (p) => p.position?.col === col && p.position?.row === row,
    )
    if (selected) {
      if (piece?.id === selected) {
        setSelected(null)
        return
      }
      const next = placeChess(run, selected, { col, row })
      update(next, 'Team full', {
        kind: 'place',
        id: selected,
        position: { col, row },
      })
      if (next !== run) setSelected(null)
    } else if (piece) setSelected(piece.id)
  }
  function applyItem(piece: ChessPiece, targetFormId?: string) {
    if (itemSlot === null) return
    const next = buyChessItem(run, itemSlot, piece.id, targetFormId)
    update(next, 'Cannot use this item', {
      kind: 'item',
      index: itemSlot,
      id: piece.id,
      ...(targetFormId ? { targetFormId } : {}),
    })
    if (next !== run) {
      setItemSlot(null)
      setItemTarget(null)
      setSelected(null)
    }
  }
  function chooseItemTarget(piece: ChessPiece) {
    if (itemOffer === 'rare-candy') {
      applyItem(piece)
      return
    }
    const choices = chessEvolutionOptions(piece)
    if (choices.length === 1) applyItem(piece, choices[0])
    else if (choices.length > 1) setItemTarget(piece.id)
  }
  function start() {
    const result = startChess(run)
    if (!result) {
      setNotice('Place a Pokémon on your side first')
      return
    }
    if (!record({ kind: 'battle' })) return
    setSelected(null)
    setNotice('')
    setCombat(result.combat)
    setRun(result.run)
  }
  function forward() {
    if (run.phase === 'complete' && onTerminal) {
      onTerminal()
      return
    }
    if (run.phase === 'result' && !record({ kind: 'next' })) return
    setCombat(null)
    setSelected(null)
    setNotice('')
    if (run.phase === 'complete')
      setRun(
        newChessRun(
          (run.seed + 1) >>> 0,
          false,
          run.ruleset
            ? {
                ruleset: run.ruleset,
                tutorial: false,
                ...(!endless ? { rounds } : {}),
                ...(run.rosterConfig ? { roster: run.rosterConfig } : {}),
                ...(run.progression ? { progression: run.progression } : {}),
              }
            : undefined,
        ),
      )
    else setRun(nextChessRound(run))
  }
  const showResult = run.phase === 'result' || run.phase === 'complete'
  return (
    <main
      className={cn(
        styles.shell,
        items && styles.itemMode,
        !preparing && styles.combatMode,
      )}
    >
      <header className={styles.header}>
        <div className={styles.hud}>
          <div className={styles.hudStat}>
            <Coin />
            <b>{run.coins}</b>
          </div>
          <div className={styles.hudStat}>
            <span className="sr-only">Lives:</span>
            <Heart size={19} fill="#a24a4a" color="#a24a4a" />
            <b>{run.lives}</b>
          </div>
          <div className={styles.hudStat}>
            <span className="sr-only">Deployed Pokémon:</span>
            <ItemSprite itemId="poke-ball" width={20} height={20} alt="" />
            <b>
              {team.length}/{run.capacity}
            </b>
          </div>
          {endless && (
            <div className={styles.hudStat}>
              <Trophy size={17} aria-hidden="true" />
              <span className="sr-only">Personal best:</span>
              <b>{Math.max(best, run.wins)}</b>
            </div>
          )}
        </div>
        <div
          className={styles.roundCounter}
          style={{
            background: `conic-gradient(#506c60 ${endless ? 360 : ((run.round - 1) / rounds) * 360}deg, #c2d7d1 0deg)`,
          }}
        >
          <span>
            <span className="sr-only">Round:</span>
            {run.round}
            <small>{endless ? '∞' : `/${rounds}`}</small>
          </span>
        </div>
      </header>
      <section className={styles.arenaSection}>
        {academy &&
          preparing &&
          run.round === 1 &&
          !team.length &&
          !bench.length && (
            <div className={styles.firstHint}>
              Recruit Pokémon to build your team
            </div>
          )}
        <fieldset className={styles.board} aria-label="Battlefield">
          <div className={styles.tiles}>
            {cells.map(({ col, row }) => {
              const piece = team.find(
                (p) => p.position?.col === col && p.position?.row === row,
              )
              const enemy =
                academy && preparing && row < 3
                  ? units.find(
                      (u) =>
                        u.side === 'enemy' &&
                        u.position.col === col &&
                        u.position.row === row,
                    )
                  : undefined
              const inRange =
                academy &&
                preparing &&
                selectedUnit &&
                Math.abs(selectedUnit.position.col - col) +
                  Math.abs(selectedUnit.position.row - row) <=
                  selectedUnit.range
              return (
                <button
                  key={`${col}-${row}`}
                  type="button"
                  aria-label={`Tile ${col + 1}, ${row + 1}${piece ? `: ${pieceName(piece)}` : enemy ? `: ${pieceName(enemy)} (opponent)` : ''}`}
                  disabled={!preparing || (row < 3 && !enemy)}
                  onClick={() =>
                    enemy ? setInspect(enemy.id) : clickCell(col, row)
                  }
                  className={cn(
                    styles.tile,
                    row < 3 ? styles.enemyTile : styles.playerTile,
                    preparing && row >= 3 && selected && styles.placement,
                    preparing && piece?.id === selected && styles.selectedTile,
                    inRange && styles.rangeTile,
                  )}
                />
              )
            })}
          </div>
          {units.map((unit) => {
            const strike = combat?.strikes
              .slice()
              .reverse()
              .find((s) => s.id === unit.id && !s.effect)
            const hit = combat?.strikes.find(
              (s) => s.target === unit.id && !s.effect,
            )
            const face = strike
              ? strike.to.row < strike.from.row
                ? 'up'
                : strike.to.row > strike.from.row
                  ? 'down'
                  : strike.to.col > strike.from.col
                    ? 'right'
                    : 'left'
              : unit.side === 'player'
                ? 'up'
                : 'down'
            return (
              <div
                key={unit.id}
                className={cn(
                  styles.unit,
                  unit.side === 'enemy' ? styles.enemyUnit : styles.playerUnit,
                  unit.hp <= 0 && styles.fainted,
                )}
                data-unit={unit.id}
                data-hp={unit.hp}
                style={{
                  left: `${(unit.position.col * 100) / R.columns}%`,
                  top: `${(unit.position.row * 100) / R.rows}%`,
                }}
              >
                <div className={styles.hp}>
                  <span style={{ width: `${(unit.hp / unit.maxHp) * 100}%` }} />
                </div>
                <div
                  className={cn(
                    styles.unitBody,
                    hit && styles.hit,
                    unit.shield && styles.shielded,
                    unit.dot && styles.statusAura,
                  )}
                >
                  {academy &&
                    preparing &&
                    run.lastEvolution === pieceName(unit) &&
                    unit.side === 'player' && (
                      <span
                        key={`${unit.id}-${unit.rank}`}
                        className={styles.evolutionBurst}
                      />
                    )}
                  <Figure
                    piece={unit}
                    direction={face}
                    step={preparing ? 0 : (combat?.beat ?? 0) % 4}
                  />
                </div>
                <div className={styles.unitRank}>{progressLabel(unit)}</div>
                {academy && !preparing && unit.hp > 0 && (
                  <span className={styles.chargeDots} aria-hidden="true">
                    {[0, 1, 2].map((n) => (
                      <i
                        key={n}
                        className={n < (unit.charge ?? 0) ? styles.charged : ''}
                      />
                    ))}
                  </span>
                )}
              </div>
            )
          })}
          {!preparing && combat && (
            <svg
              viewBox="0 0 600 600"
              className={styles.effects}
              aria-hidden="true"
            >
              {combat.strikes.map((s, i) => {
                const x1 = s.from.col * 100 + 50,
                  y1 = s.from.row * 100 + 50,
                  x2 = s.to.col * 100 + 50,
                  y2 = s.to.row * 100 + 50
                const color = TYPE_COLORS[s.type] ?? '#fff'
                return (
                  <g key={`${combat.beat}-${i}`} data-power={s.power}>
                    {s.effect === 'heal' || s.effect === 'shield' ? (
                      <g className={styles.specialImpact}>
                        <circle
                          cx={x2}
                          cy={y2}
                          r="33"
                          stroke={s.effect === 'heal' ? '#bcf79b' : '#bce9ff'}
                          strokeWidth="5"
                          fill="none"
                        />
                        {s.effect === 'heal' ? (
                          <path
                            d={`M${x2 - 10} ${y2}h20M${x2} ${y2 - 10}v20`}
                            stroke="#e9ffbe"
                            strokeWidth="6"
                            strokeLinecap="round"
                          />
                        ) : (
                          <path
                            d={`M${x2} ${y2 - 19}l16 8v15l-16 12l-16-12v-15z`}
                            fill="#bdeaff88"
                            stroke="#e7faff"
                            strokeWidth="3"
                          />
                        )}
                      </g>
                    ) : s.effect === 'status' ? (
                      <circle
                        cx={x2}
                        cy={y2}
                        r="22"
                        stroke={color}
                        strokeWidth="4"
                        fill="none"
                        className={styles.specialImpact}
                      />
                    ) : (
                      <>
                        <path
                          className={styles.bolt}
                          d={
                            s.type === 'electric'
                              ? `M${x1} ${y1} L${x1 * 0.7 + x2 * 0.3 + 12} ${y1 * 0.7 + y2 * 0.3 - 15} L${x1 * 0.45 + x2 * 0.55 - 13} ${y1 * 0.45 + y2 * 0.55 + 16} L${x2} ${y2}`
                              : `M${x1} ${y1} Q${(x1 + x2) / 2 + 12} ${(y1 + y2) / 2 - 24} ${x2} ${y2}`
                          }
                          stroke={color}
                          strokeWidth={s.power ? '14' : '7'}
                          strokeLinecap="round"
                          fill="none"
                        />
                        {s.type === 'grass' &&
                          [0.35, 0.55, 0.75].map((p, n) => (
                            <ellipse
                              key={p}
                              cx={x1 + (x2 - x1) * p}
                              cy={y1 + (y2 - y1) * p - 14 * (n % 2 ? 1 : -1)}
                              rx={12}
                              ry={5}
                              fill="#bae96b"
                              className={styles.particle}
                            />
                          ))}
                        {[
                          'fire',
                          'water',
                          'rock',
                          'ground',
                          'ghost',
                          'psychic',
                        ].includes(s.type) &&
                          [0.25, 0.5, 0.75].map((p, n) => (
                            <circle
                              key={p}
                              cx={x1 + (x2 - x1) * p}
                              cy={y1 + (y2 - y1) * p - 13 * (n % 2 ? 1 : -1)}
                              r={5 + n * 2}
                              fill={color}
                              className={styles.particle}
                            />
                          ))}
                        <circle
                          cx={x2}
                          cy={y2}
                          r="18"
                          fill={color}
                          opacity=".45"
                          className={styles.impact}
                        />
                        {s.power && (
                          <SignatureBurst
                            type={s.type}
                            x={x2}
                            y={y2}
                            color={color}
                          />
                        )}
                      </>
                    )}
                    <text
                      className={styles.damage}
                      x={x2}
                      y={y2 - 18}
                      textAnchor="middle"
                      fill={
                        s.effect === 'heal'
                          ? '#d6ffa9'
                          : s.effect === 'shield'
                            ? '#bce9ff'
                            : '#fff'
                      }
                      stroke="#482b24"
                      strokeWidth="2.5"
                      paintOrder="stroke"
                    >
                      {s.effect === 'heal' || s.effect === 'shield' ? '+' : ''}
                      {s.damage}
                    </text>
                    {s.power &&
                      !s.effect &&
                      !combat.strikes
                        .slice(i + 1)
                        .some(
                          (other) =>
                            other.id === s.id && !!other.power && !other.effect,
                        ) && (
                        <text
                          x={x1}
                          y={y1 - 28}
                          textAnchor="middle"
                          fill={color}
                          stroke="#24322b"
                          strokeWidth="3"
                          paintOrder="stroke"
                          className={styles.powerName}
                        >
                          {s.power}
                        </text>
                      )}
                  </g>
                )
              })}
            </svg>
          )}
          {showResult && (
            <div className={styles.resultLayer}>
              <div className={styles.resultCard}>
                <div
                  className={cn(
                    styles.resultTag,
                    run.lastResult === 'loss' && styles.loss,
                  )}
                >
                  {run.phase === 'complete'
                    ? run.lives > 0
                      ? 'Tournament complete'
                      : 'Game over'
                    : run.lastResult === 'win'
                      ? 'Victory'
                      : 'Defeat'}
                </div>
                <div className={styles.resultStats}>
                  {run.phase === 'complete' ? (
                    endless ? (
                      `${run.wins} rounds won`
                    ) : (
                      `${run.wins}/${rounds} rounds won`
                    )
                  ) : (
                    <>
                      <Coin /> +{run.lastIncome}{' '}
                      <span className={styles.muted}>
                        {run.lastResult === 'loss' ? '· −1 life' : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </fieldset>
      </section>
      <fieldset className={styles.synergyRow} aria-label="Type synergies">
        {synergy.length ? (
          synergy.slice(0, 6).map((s) => (
            <button
              type="button"
              className={cn(styles.synergy, s.tier > 0 && styles.activeSynergy)}
              key={s.type}
              onClick={() => setSynergyType(s.type)}
              title={
                s.tier
                  ? academy
                    ? `${s.type}: ${CHESS_POWERS[s.type]?.synergy ?? 'Stronger attacks'}`
                    : `${s.type}: +${s.tier * 12}% damage and HP bonus`
                  : `${s.type}: add another different family`
              }
            >
              <TypeMark type={s.type} />
              <b>
                {s.count}/{s.tier >= 2 ? 3 : 2}
              </b>
            </button>
          ))
        ) : (
          <span className={styles.emptySynergy} aria-hidden="true" />
        )}
      </fieldset>
      {preparing && (
        <div className={styles.lower}>
          <section className={styles.benchSection} aria-label="Bench">
            <div className={styles.sectionHeader}>
              <span className={styles.trayLabel}>Bench</span>
              {selectedPiece && preparing && (
                <span className={styles.selectedName}>
                  <button
                    type="button"
                    className={styles.inspectName}
                    onClick={() => setInspect(selectedPiece.id)}
                  >
                    {pieceName(selectedPiece)}
                  </button>
                  {chessPieceForm(selectedPiece).types.map((t) => (
                    <TypeMark key={t} type={t} />
                  ))}
                </span>
              )}
              {selectedPiece && preparing ? (
                <button
                  className={styles.sell}
                  aria-label="Sell selected Pokémon"
                  type="button"
                  onClick={() => {
                    update(sellChess(run, selectedPiece.id), 'Cannot sell', {
                      kind: 'sell',
                      id: selectedPiece.id,
                    })
                    setSelected(null)
                  }}
                >
                  <Coin /> +{chessSellValue(selectedPiece, run)}
                </button>
              ) : null}
              {academy &&
                !selectedPiece &&
                bench.length > 0 &&
                team.length < run.capacity && (
                  <button
                    type="button"
                    className={styles.miniButton}
                    onClick={() =>
                      update(fillChessTeam(run), 'No open slots', {
                        kind: 'deploy',
                      })
                    }
                  >
                    Auto-fill
                  </button>
                )}
              {selectedPiece && preparing && (
                <button
                  type="button"
                  className={styles.clearSelection}
                  aria-label="Deselect Pokémon"
                  onClick={() => setSelected(null)}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <div className={styles.bench}>
              {Array.from({ length: R.benchSize }, (_, i) => {
                const piece = bench[i]
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!preparing}
                    aria-label={
                      piece
                        ? `Select ${pieceName(piece)} on bench`
                        : `Empty bench slot ${i + 1}`
                    }
                    className={cn(
                      styles.benchSlot,
                      piece && styles.filledBench,
                      piece?.id === selected && styles.selectedBench,
                    )}
                    onClick={() => {
                      if (piece) {
                        setSelected(selected === piece.id ? null : piece.id)
                      } else if (selectedPiece?.position) {
                        const result = placeChess(run, selectedPiece.id, null)
                        update(result, 'Bench full', {
                          kind: 'place',
                          id: selectedPiece.id,
                          position: null,
                        })
                        if (result !== run) setSelected(null)
                      }
                    }}
                  >
                    {piece ? (
                      <>
                        <PokemonRaritySprite
                          formId={chessPieceForm(piece).id}
                          view="front"
                          normalizeVisibleBounds
                          alt=""
                          className={styles.portrait}
                          sizes="64px"
                        />
                        <span className={styles.benchRank}>
                          {progressLabel(piece)}
                        </span>
                      </>
                    ) : (
                      <span className={styles.emptySlot} aria-hidden="true">
                        <ItemSprite
                          itemId="poke-ball"
                          width={24}
                          height={24}
                          alt=""
                        />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
          <section className={styles.shopSection} aria-label="Recruit Pokémon">
            <div className={styles.sectionHeader}>
              <span className={styles.trayLabel}>Shop</span>
              <button
                type="button"
                className={styles.miniButton}
                disabled={!preparing || run.coins < chessRefreshCost(run)}
                onClick={() =>
                  update(rerollChess(run), 'Not enough coins', {
                    kind: 'reroll',
                  })
                }
                aria-label="Reroll shop"
              >
                <RefreshCw size={13} />
                {run.freeRefresh ? (
                  <span className={styles.free}>Free</span>
                ) : (
                  <>
                    <Coin />1
                  </>
                )}
              </button>
              <button
                type="button"
                className={styles.miniButton}
                disabled={
                  !preparing ||
                  run.capacity >= chessMaxCapacity(run) ||
                  run.coins < chessCapacityCost(run)
                }
                onClick={() =>
                  update(expandChess(run), 'Not enough coins', {
                    kind: 'expand',
                  })
                }
                aria-label="Increase team size"
              >
                <ItemSprite itemId="poke-ball" width={19} height={19} alt="" />
                <Plus size={12} />
                <Coin />
                {chessCapacityCost(run)}
              </button>
            </div>
            <div className={styles.shop}>
              {run.shop.map((id, i) => {
                const family = id ? CHESS_FAMILY_MAP.get(id) : undefined
                const form = id ? chessForm(id, 1) : undefined
                const owned = id
                  ? run.pieces.filter((p) => p.family === id && p.rank === 1)
                      .length
                  : 0
                return (
                  <button
                    type="button"
                    key={i}
                    title={form ? chessFormName(form) : undefined}
                    aria-label={
                      id
                        ? `Recruit ${form ? chessFormName(form) : id} slot ${i + 1}`
                        : `Sold slot ${i + 1}`
                    }
                    disabled={!preparing || !family || run.coins < family.cost}
                    className={cn(
                      styles.offer,
                      id && styles.offerFilled,
                      !items && owned === 2 && styles.upgradeOffer,
                      academy && family?.cost === 4 && styles.rareOffer,
                    )}
                    onClick={() =>
                      update(
                        recruitChess(run, i),
                        'Bench full or not enough coins',
                        { kind: 'recruit', index: i },
                      )
                    }
                  >
                    {form && family ? (
                      <>
                        <PokemonRaritySprite
                          formId={form.id}
                          view="front"
                          normalizeVisibleBounds
                          alt=""
                          sizes="64px"
                          className={styles.offerPortrait}
                        />
                        <span className={styles.offerPrice}>
                          <Coin />
                          {family.cost}
                        </span>
                        {!items && owned > 0 && (
                          <span
                            className={styles.ownedDots}
                            title={`${owned} owned`}
                          >
                            {[0, 1].map((n) => (
                              <i
                                key={n}
                                className={n < owned ? styles.filledDot : ''}
                              />
                            ))}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className={styles.sold}>—</span>
                    )}
                  </button>
                )
              })}
            </div>
            {items && (
              <fieldset className={styles.itemShop} aria-label="Upgrade items">
                {(run.itemShop ?? []).map((item, i) => (
                  <button
                    type="button"
                    key={i}
                    className={styles.itemOffer}
                    aria-label={
                      item
                        ? `Buy ${itemName(item)} slot ${i + 1}`
                        : `Sold item slot ${i + 1}`
                    }
                    disabled={
                      !item ||
                      run.coins < CHESS_ITEM_COST[item] ||
                      !run.pieces.some((p) => canUseChessItem(p, item))
                    }
                    onClick={() => {
                      setItemSlot(i)
                      setItemTarget(null)
                    }}
                  >
                    {item ? (
                      <>
                        <ChessItemIcon item={item} />
                        <span>
                          {item === 'rare-candy' ? 'Rare Candy' : 'Catalyst'}
                        </span>
                        <span className={styles.itemPrice}>
                          <Coin />
                          {CHESS_ITEM_COST[item]}
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </button>
                ))}
              </fieldset>
            )}
          </section>
        </div>
      )}
      {notice && (
        <div role="status" className={styles.toast}>
          {notice}
        </div>
      )}
      <footer className={styles.footer}>
        {preparing ? (
          <button
            type="button"
            className={styles.mainButton}
            disabled={!team.length}
            onClick={start}
          >
            Battle <ArrowRight size={19} />
          </button>
        ) : showResult ? (
          <button type="button" className={styles.mainButton} onClick={forward}>
            {run.phase === 'complete'
              ? onTerminal
                ? 'Results'
                : 'Play again'
              : 'Next round'}{' '}
            <ArrowRight size={19} />
          </button>
        ) : (
          <button
            className={styles.speed}
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            aria-label="Change battle speed"
          >
            <FastForward size={18} /> {speed}×
          </button>
        )}
        {preparing && (
          <button
            className={styles.help}
            type="button"
            aria-label="How to play"
            onClick={() => setHelp(true)}
          >
            <Info size={20} />
          </button>
        )}
      </footer>
      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className={styles.helpCard}>
          <DialogTitle>How to play</DialogTitle>
          <DialogDescription className="sr-only">
            Recruit, position and evolve Pokémon before each battle.
          </DialogDescription>
          <ol>
            <li>
              Tap a Pokémon in the shop to recruit it
              {academy ? ' and automatically fill an open team slot' : ''}.
            </li>
            <li>
              Tap a benched Pokémon, then a square on your side of the board.
            </li>
            <li>
              {items
                ? 'Use Rare Candy to level up to 5, and a Catalyst to evolve without losing levels.'
                : `Three matching Pokémon automatically evolve${academy ? '; two evolved copies combine into a three-star Pokémon' : ''}.`}{' '}
              Match different families of the same type to unlock bonuses.
            </li>
            <li>
              Press Battle and watch your team fight.{' '}
              {endless
                ? 'Keep winning as opponents get stronger.'
                : `Survive ${rounds} rounds.`}
            </li>
          </ol>
          <button
            type="button"
            className={styles.mainButton}
            onClick={() => setHelp(false)}
          >
            Got it
          </button>
          {onAbandon && (
            <button
              type="button"
              className={styles.leaveButton}
              onClick={() => {
                setHelp(false)
                onAbandon()
              }}
            >
              Leave run
            </button>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!synergyType}
        onOpenChange={(open) => {
          if (!open) setSynergyType(null)
        }}
      >
        <DialogContent className={styles.helpCard}>
          <DialogTitle>
            <TypeMark type={synergyType ?? ''} /> Type synergy
          </DialogTitle>
          <DialogDescription>
            Deploy two different families sharing this type to activate a bonus;
            three strengthens it.
            {academy &&
              synergyType &&
              ` ${CHESS_POWERS[synergyType]?.synergy ?? 'Stronger attacks'} when a Pokémon uses that type's signature move. Dual-type Pokémon prefer the stronger active synergy. All matching Pokémon also receive a small HP and attack boost.`}
          </DialogDescription>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!inspect}
        onOpenChange={(open) => {
          if (!open) setInspect(null)
        }}
      >
        <DialogContent className={cn(styles.helpCard, styles.inspectCard)}>
          {(() => {
            const piece =
              inspectedUnit ?? run.pieces.find((p) => p.id === inspect)
            if (!piece) return <DialogTitle>Pokémon</DialogTitle>
            const form = chessPieceForm(piece)
            const role = chessRole(piece)
            const signatureType =
              inspectedUnit?.signatureType ?? chessSignatureType(piece, team)
            const power = CHESS_POWERS[signatureType]
            return (
              <>
                <DialogTitle className={styles.inspectTitle}>
                  {chessFormName(form)} <span>{progressLabel(piece)}</span>
                </DialogTitle>
                <div className={styles.inspectSprite}>
                  <PokemonRaritySprite
                    formId={form.id}
                    view="front"
                    normalizeVisibleBounds
                    alt={chessFormName(form)}
                    sizes="96px"
                  />
                </div>
                <div className={styles.inspectTypes}>
                  <span className={styles.inspectRole}>
                    {role === 'guard'
                      ? 'Guard'
                      : role === 'caster'
                        ? 'Caster'
                        : 'Striker'}
                  </span>
                  {form.types.map((t) => (
                    <span key={t} className={styles.inspectTypeChip}>
                      <TypeMark type={t} />
                    </span>
                  ))}
                </div>
                <DialogDescription className={styles.inspectDescription}>
                  {role === 'guard'
                    ? 'Frontline · absorbs hits'
                    : role === 'caster'
                      ? 'Backline · 3-tile range'
                      : 'Close-range damage'}
                </DialogDescription>
                {items && chessEvolutionOptions(piece).length > 0 && (
                  <fieldset
                    className={cn(
                      styles.evolutionPath,
                      styles.nextEvolutionPath,
                    )}
                    aria-label="Next evolution"
                  >
                    {chessEvolutionOptions(piece).map((id) => (
                      <div
                        className={styles.evolutionStage}
                        key={id}
                        title={chessFormName(chessCanonicalForm(id)!)}
                      >
                        <PokemonRaritySprite
                          formId={id}
                          view="front"
                          alt={chessFormName(chessCanonicalForm(id)!)}
                          normalizeVisibleBounds
                          sizes="40px"
                        />
                        <ChessItemIcon item="evolution-catalyst" size={12} />
                      </div>
                    ))}
                  </fieldset>
                )}
                {!items &&
                  getGeneratedChessFamily(piece.family) &&
                  CHESS_FAMILY_MAP.get(piece.family)!.forms.length > 1 && (
                    <fieldset
                      className={styles.evolutionPath}
                      aria-label="Evolution path"
                    >
                      {CHESS_FAMILY_MAP.get(piece.family)!.forms.map(
                        (id, i) => (
                          <div
                            className={cn(
                              styles.evolutionStage,
                              Math.min(
                                piece.rank - 1,
                                CHESS_FAMILY_MAP.get(piece.family)!.forms
                                  .length - 1,
                              ) === i && styles.evolutionCurrent,
                            )}
                            key={id}
                          >
                            <PokemonRaritySprite
                              formId={id}
                              view="front"
                              alt={fmt(piece.family, i + 1)}
                              normalizeVisibleBounds
                              sizes="40px"
                            />
                            <small>{'★'.repeat(i + 1)}</small>
                          </div>
                        ),
                      )}
                    </fieldset>
                  )}
                {academy && power && (
                  <div className={styles.inspectAbility}>
                    <div className={styles.inspectMove} data-signature-move>
                      <ItemSprite
                        itemId={`tm-${signatureType}`}
                        alt=""
                        width={26}
                        height={26}
                      />
                      <b>{power.name}</b>
                      <span
                        className={styles.inspectMoveCharge}
                        role="img"
                        aria-label="Every third attack"
                      >
                        <i />
                        <i />
                        <i />
                      </span>
                    </div>
                    <p>{power.effect} every third attack.</p>
                  </div>
                )}
              </>
            )
          })()}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!itemOffer}
        onOpenChange={(open) => {
          if (!open) {
            setItemSlot(null)
            setItemTarget(null)
          }
        }}
      >
        <DialogContent className={cn(styles.helpCard, styles.itemDialog)}>
          {itemOffer && (
            <>
              <DialogTitle className={styles.inspectTitle}>
                <ChessItemIcon item={itemOffer} size={30} />
                {itemName(itemOffer)}
              </DialogTitle>
              <DialogDescription className={styles.inspectDescription}>
                {itemPiece
                  ? 'Choose an evolution'
                  : itemOffer === 'rare-candy'
                    ? 'Choose a Pokémon to level up'
                    : 'Choose a Pokémon to evolve'}
              </DialogDescription>
              {itemPiece ? (
                <div className={styles.itemTargetGrid}>
                  {chessEvolutionOptions(itemPiece).map((id) => {
                    const form = chessCanonicalForm(id)!
                    return (
                      <button
                        type="button"
                        className={styles.itemTarget}
                        key={id}
                        aria-label={`Evolve into ${chessFormName(form)}`}
                        onClick={() => applyItem(itemPiece, id)}
                      >
                        <PokemonRaritySprite
                          formId={id}
                          view="front"
                          normalizeVisibleBounds
                          alt=""
                          sizes="72px"
                          className={styles.itemTargetSprite}
                        />
                        <b>{chessFormName(form)}</b>
                        <span className={styles.itemTargetTypes}>
                          {form.types.map((t) => (
                            <TypeMark key={t} type={t} />
                          ))}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className={styles.itemTargetGrid}>
                  {[...team, ...bench].map((piece) => (
                    <button
                      type="button"
                      className={styles.itemTarget}
                      key={piece.id}
                      disabled={!canUseChessItem(piece, itemOffer)}
                      aria-label={`${itemOffer === 'rare-candy' ? 'Level up' : 'Evolve'} ${pieceName(piece)}`}
                      onClick={() => chooseItemTarget(piece)}
                    >
                      <PokemonRaritySprite
                        formId={chessPieceForm(piece).id}
                        view="front"
                        normalizeVisibleBounds
                        alt=""
                        sizes="72px"
                        className={styles.itemTargetSprite}
                      />
                      <b>{pieceName(piece)}</b>
                      <small>{progressLabel(piece)}</small>
                    </button>
                  ))}
                </div>
              )}
              <div className={styles.itemDialogCost}>
                <Coin />
                <b>{CHESS_ITEM_COST[itemOffer]}</b>
              </div>
              {itemPiece && (
                <button
                  type="button"
                  className={styles.leaveButton}
                  onClick={() => setItemTarget(null)}
                >
                  Back
                </button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  )
}
