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
  chessForm,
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
  chessEnemyPieces,
  chessUnit,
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
  const form = chessForm(piece.family, piece.rank)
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
const fmt = (family: string, rank: number) => chessForm(family, rank).name

export function AutoChessBoard({
  initialRun,
  initialCombat,
  onAction,
  onTerminal,
  onAbandon,
}: {
  initialRun?: ChessRun
  initialCombat?: ChessCombat | null
  onAction?: (action: ChessAction) => boolean
  onTerminal?: () => void
  onAbandon?: () => void
} = {}) {
  const [run, setRun] = useState(() => initialRun ?? newChessRun())
  const [combat, setCombat] = useState<ChessCombat | null>(
    initialCombat ?? null,
  )
  const [selected, setSelected] = useState<string | null>(null)
  const [speed, setSpeed] = useState(1)
  const [notice, setNotice] = useState('')
  const [help, setHelp] = useState(false)
  const team = useMemo(() => chessTeam(run), [run])
  const bench = useMemo(() => chessBench(run), [run])
  const synergy = useMemo(() => chessSynergies(team), [team])
  const selectedPiece = run.pieces.find((p) => p.id === selected)
  const preparing = run.phase === 'prepare'
  const units = useMemo(
    () =>
      combat && !preparing
        ? combat.units
        : [
            ...team.map((p) => chessUnit(p, 'player')),
            ...chessEnemyPieces(run.round).map((p) => chessUnit(p, 'enemy')),
          ],
    [combat, preparing, team, run.round],
  )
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
    setNotice(next.lastEvolution ? `${next.lastEvolution} evolved!` : '')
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
      setRun(newChessRun((run.seed + 1) >>> 0, false))
    else setRun(nextChessRound(run))
  }
  const showResult = run.phase === 'result' || run.phase === 'complete'
  return (
    <main className={cn(styles.shell, !preparing && styles.combatMode)}>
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
        </div>
        <div
          className={styles.roundCounter}
          style={{
            background: `conic-gradient(#506c60 ${((run.round - 1) / R.rounds) * 360}deg, #c2d7d1 0deg)`,
          }}
        >
          <span>
            <span className="sr-only">Round:</span>
            {run.round}
            <small>/{R.rounds}</small>
          </span>
        </div>
      </header>
      <section className={styles.arenaSection}>
        <fieldset className={styles.board} aria-label="Battlefield">
          <div className={styles.tiles}>
            {cells.map(({ col, row }) => {
              const piece = team.find(
                (p) => p.position?.col === col && p.position?.row === row,
              )
              return (
                <button
                  key={`${col}-${row}`}
                  type="button"
                  aria-label={`Tile ${col + 1}, ${row + 1}${piece ? `: ${fmt(piece.family, piece.rank)}` : ''}`}
                  disabled={!preparing || row < 3}
                  onClick={() => clickCell(col, row)}
                  className={cn(
                    styles.tile,
                    row < 3 ? styles.enemyTile : styles.playerTile,
                    preparing && row >= 3 && selected && styles.placement,
                    preparing && piece?.id === selected && styles.selectedTile,
                  )}
                />
              )
            })}
          </div>
          {units.map((unit) => {
            const strike = combat?.strikes.find((s) => s.id === unit.id)
            const hit = combat?.strikes.find((s) => s.target === unit.id)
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
                <div className={cn(styles.unitBody, hit && styles.hit)}>
                  <Figure
                    piece={unit}
                    direction={face}
                    step={preparing ? 0 : (combat?.beat ?? 0) % 4}
                  />
                </div>
                <div className={styles.unitRank}>{'★'.repeat(unit.rank)}</div>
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
                  <g key={`${combat.beat}-${i}`}>
                    <path
                      className={styles.bolt}
                      d={
                        s.type === 'electric'
                          ? `M${x1} ${y1} L${x1 * 0.7 + x2 * 0.3 + 12} ${y1 * 0.7 + y2 * 0.3 - 15} L${x1 * 0.45 + x2 * 0.55 - 13} ${y1 * 0.45 + y2 * 0.55 + 16} L${x2} ${y2}`
                          : `M${x1} ${y1} Q${(x1 + x2) / 2 + 12} ${(y1 + y2) / 2 - 24} ${x2} ${y2}`
                      }
                      stroke={color}
                      strokeWidth="10"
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
                    <text
                      className={styles.damage}
                      x={x2}
                      y={y2 - 18}
                      textAnchor="middle"
                      fill="#fff"
                      stroke="#482b24"
                      strokeWidth="2.5"
                      paintOrder="stroke"
                    >
                      {s.damage}
                    </text>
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
                    <>
                      {run.wins}/{R.rounds} rounds won
                    </>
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
            <div
              className={cn(styles.synergy, s.tier > 0 && styles.activeSynergy)}
              key={s.type}
              title={
                s.tier
                  ? `${s.type}: +${s.tier * 12}% damage and HP bonus`
                  : `${s.type}: add another different family`
              }
            >
              <TypeMark type={s.type} />
              <b>
                {s.count}/{s.tier >= 2 ? 3 : 2}
              </b>
            </div>
          ))
        ) : (
          <span className={styles.emptySynergy} aria-hidden="true" />
        )}
      </fieldset>
      <div
        className={cn(styles.lower, !preparing && styles.lowerHidden)}
        inert={!preparing}
      >
        <section className={styles.benchSection} aria-label="Bench">
          <div className={styles.sectionHeader}>
            <span className={styles.trayLabel}>Bench</span>
            {selectedPiece && preparing && (
              <span className={styles.selectedName}>
                {fmt(selectedPiece.family, selectedPiece.rank)}
                {chessForm(selectedPiece.family, selectedPiece.rank).types.map(
                  (t) => (
                    <TypeMark key={t} type={t} />
                  ),
                )}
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
                <Coin /> +{chessSellValue(selectedPiece)}
              </button>
            ) : null}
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
                      ? `Select ${fmt(piece.family, piece.rank)} on bench`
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
                        formId={chessForm(piece.family, piece.rank).id}
                        view="front"
                        normalizeVisibleBounds
                        alt=""
                        className={styles.portrait}
                        sizes="64px"
                      />
                      <span className={styles.benchRank}>
                        {'★'.repeat(piece.rank)}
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
              disabled={!preparing || run.coins < R.rerollCost}
              onClick={() =>
                update(rerollChess(run), 'Not enough coins', { kind: 'reroll' })
              }
              aria-label="Reroll shop"
            >
              <RefreshCw size={13} />
              <Coin />1
            </button>
            <button
              type="button"
              className={styles.miniButton}
              disabled={
                !preparing ||
                run.capacity >= R.maxCapacity ||
                run.coins < chessCapacityCost(run)
              }
              onClick={() =>
                update(expandChess(run), 'Not enough coins', { kind: 'expand' })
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
                  title={form?.name}
                  aria-label={
                    id
                      ? `Recruit ${form?.name} slot ${i + 1}`
                      : `Sold slot ${i + 1}`
                  }
                  disabled={!preparing || !family || run.coins < family.cost}
                  className={cn(
                    styles.offer,
                    id && styles.offerFilled,
                    owned === 2 && styles.upgradeOffer,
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
                      <div className={styles.offerTypes}>
                        {form.types.map((t) => (
                          <TypeMark key={t} type={t} />
                        ))}
                      </div>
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
                      {owned > 0 && (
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
        </section>
      </div>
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
            <li>Tap a Pokémon in the shop to recruit it.</li>
            <li>
              Tap a benched Pokémon, then a square on your side of the board.
            </li>
            <li>
              Three matching Pokémon automatically evolve. Match types to unlock
              bonuses.
            </li>
            <li>
              Press Battle and watch your team fight. Survive eight rounds.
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
    </main>
  )
}
