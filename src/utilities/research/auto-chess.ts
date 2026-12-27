import {
  CHESS_FAMILIES,
  CHESS_FAMILY_MAP,
  CHESS_RULES as R,
  CHESS_WAVES,
  chessForm,
  type ChessRole,
} from '@/data/games/auto-chess'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'

export interface ChessPosition {
  col: number
  row: number
}
export interface ChessPiece {
  id: string
  family: string
  rank: number
  position: ChessPosition | null
}
export interface ChessRun {
  seed: number
  round: number
  coins: number
  lives: number
  capacity: number
  pieces: ChessPiece[]
  shop: (string | null)[]
  serial: number
  wins: number
  lastEvolution: string | null
  phase: 'prepare' | 'battle' | 'result' | 'complete'
  lastResult: 'win' | 'loss' | null
  lastIncome: number
}
export interface ChessUnit extends ChessPiece {
  position: ChessPosition
  side: 'player' | 'enemy'
  hp: number
  maxHp: number
  damage: number
  defence: number
  speed: number
  range: number
  role: ChessRole
  types: string[]
  cooldown: number
}
export interface ChessStrike {
  from: ChessPosition
  to: ChessPosition
  type: string
  damage: number
  id: string
  target: string
}
export interface ChessCombat {
  units: ChessUnit[]
  beat: number
  strikes: ChessStrike[]
  result: 'win' | 'loss' | null
}

function roll(seed: number): [number, number] {
  let next = seed | 0
  next ^= next << 13
  next ^= next >>> 17
  next ^= next << 5
  return [next >>> 0, (next >>> 0) / 4294967296]
}
function shopFor(seed: number): { seed: number; shop: string[] } {
  const shop: string[] = []
  for (let i = 0; i < R.shopSize; i++) {
    const [next, value] = roll(seed)
    seed = next
    shop.push(CHESS_FAMILIES[Math.floor(value * CHESS_FAMILIES.length)]!.id)
  }
  return { seed, shop }
}
export function newChessRun(seed = 41923, tutorial = true): ChessRun {
  // A first shop deliberately shows a duplicate, teaching the evolution mechanic.
  const initial = tutorial
    ? {
        seed: seed >>> 0 || 1,
        shop: ['charmander', 'squirtle', 'geodude', 'charmander', 'oddish'],
      }
    : shopFor(seed >>> 0 || 1)
  return {
    ...initial,
    round: 1,
    coins: R.startingCoins,
    lives: R.startingLives,
    capacity: R.initialCapacity,
    pieces: [],
    serial: 0,
    wins: 0,
    lastEvolution: null,
    phase: 'prepare',
    lastResult: null,
    lastIncome: 0,
  }
}
export function chessBench(run: ChessRun) {
  return run.pieces.filter((piece) => !piece.position)
}
export function chessTeam(run: ChessRun) {
  return run.pieces.filter((piece) => piece.position)
}
const same = (a: ChessPosition, b: ChessPosition) =>
  a.col === b.col && a.row === b.row
const distance = (a: ChessPosition, b: ChessPosition) =>
  Math.abs(a.col - b.col) + Math.abs(a.row - b.row)
const bounds = (p: ChessPosition) =>
  p.col >= 0 && p.col < R.columns && p.row >= 0 && p.row < R.rows
const validPlayer = (p: ChessPosition) =>
  bounds(p) &&
  p.row >= R.rows - R.playerRows &&
  Number.isInteger(p.row) &&
  Number.isInteger(p.col)

function evolvePieces(input: ChessPiece[]): {
  pieces: ChessPiece[]
  lastEvolution: string | null
} {
  let pieces = [...input]
  let lastEvolution: string | null = null
  for (let rank = 1; rank < 3; rank++) {
    for (const family of CHESS_FAMILIES) {
      for (;;) {
        const matches = pieces
          .filter((piece) => piece.family === family.id && piece.rank === rank)
          .sort((a, b) => Number(!!b.position) - Number(!!a.position))
        if (matches.length < 3) break
        const [keep, ...remove] = matches.slice(0, 3)
        const removeIds = new Set(remove.map((p) => p.id))
        pieces = pieces
          .filter((p) => !removeIds.has(p.id))
          .map((p) => (p.id === keep!.id ? { ...p, rank: rank + 1 } : p))
        lastEvolution = chessForm(family.id, rank + 1).name
      }
    }
  }
  return { pieces, lastEvolution }
}
export function recruitChess(run: ChessRun, index: number): ChessRun {
  const family = CHESS_FAMILY_MAP.get(run.shop[index] ?? '')
  if (run.phase !== 'prepare' || !family || run.coins < family.cost) return run
  const evolved = evolvePieces([
    ...run.pieces,
    { id: `p${run.serial}`, family: family.id, rank: 1, position: null },
  ])
  if (evolved.pieces.filter((p) => !p.position).length > R.benchSize) return run
  return {
    ...run,
    ...evolved,
    serial: run.serial + 1,
    coins: run.coins - family.cost,
    shop: run.shop.map((entry, i) => (i === index ? null : entry)),
  }
}
export function rerollChess(run: ChessRun): ChessRun {
  if (run.phase !== 'prepare' || run.coins < R.rerollCost) return run
  return {
    ...run,
    ...shopFor(run.seed),
    coins: run.coins - R.rerollCost,
    lastEvolution: null,
  }
}
export function chessCapacityCost(run: ChessRun) {
  return run.capacity === 3 ? 5 : 8
}
export function expandChess(run: ChessRun): ChessRun {
  const cost = chessCapacityCost(run)
  if (
    run.phase !== 'prepare' ||
    run.capacity >= R.maxCapacity ||
    run.coins < cost
  )
    return run
  return {
    ...run,
    capacity: run.capacity + 1,
    coins: run.coins - cost,
    lastEvolution: null,
  }
}
export function placeChess(
  run: ChessRun,
  id: string,
  position: ChessPosition | null,
): ChessRun {
  const piece = run.pieces.find((p) => p.id === id)
  if (run.phase !== 'prepare' || !piece || (position && !validPlayer(position)))
    return run
  if (!position && !piece.position) return run
  const target = position
    ? run.pieces.find(
        (p) => p.id !== id && p.position && same(p.position, position),
      )
    : undefined
  if (
    position &&
    !target &&
    !piece.position &&
    chessTeam(run).length >= run.capacity
  )
    return run
  if (!position && chessBench(run).length >= R.benchSize) return run
  return {
    ...run,
    lastEvolution: null,
    pieces: run.pieces.map((p) =>
      p.id === id
        ? { ...p, position }
        : p.id === target?.id
          ? { ...p, position: piece.position }
          : p,
    ),
  }
}
export function chessSellValue(piece: ChessPiece) {
  return Math.max(
    1,
    CHESS_FAMILY_MAP.get(piece.family)!.cost * 3 ** (piece.rank - 1) - 1,
  )
}
export function sellChess(run: ChessRun, id: string): ChessRun {
  const piece = run.pieces.find((p) => p.id === id)
  if (run.phase !== 'prepare' || !piece) return run
  return {
    ...run,
    coins: run.coins + chessSellValue(piece),
    pieces: run.pieces.filter((p) => p.id !== id),
    lastEvolution: null,
  }
}
export function chessSynergies(team: ChessPiece[]) {
  const counts = new Map<string, Set<string>>()
  for (const unit of team)
    for (const type of chessForm(unit.family, unit.rank).types.map((t) =>
      t.toLowerCase(),
    )) {
      const families = counts.get(type) ?? new Set<string>()
      families.add(unit.family)
      counts.set(type, families)
    }
  return [...counts]
    .map(([type, families]) => ({
      type,
      count: families.size,
      tier: families.size >= 3 ? 2 : families.size >= 2 ? 1 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
}
export function chessUnit(
  piece: ChessPiece,
  side: ChessUnit['side'],
  tier = 0,
): ChessUnit {
  const form = chessForm(piece.family, piece.rank)
  const family = CHESS_FAMILY_MAP.get(piece.family)!
  const s = form.stats
  const maxHp = Math.round(
    (48 + s.hp * 0.95 + piece.rank * 11) *
      (family.role === 'guard' ? 1.2 : 1) *
      (1 + tier * 0.075),
  )
  return {
    ...piece,
    position: piece.position!,
    side,
    maxHp,
    hp: maxHp,
    role: family.role,
    types: form.types.map((t) => t.toLowerCase()),
    range: family.role === 'caster' ? 3 : 1,
    damage: Math.round(
      (13 + Math.max(s.attack, s['special-attack']) * 0.22 + piece.rank * 4) *
        (1 + tier * 0.12),
    ),
    defence: (s.defense + s['special-defense']) / 2,
    speed: s.speed,
    cooldown: 1,
  }
}
export function chessEnemyPieces(round: number): ChessPiece[] {
  return (CHESS_WAVES[round - 1] ?? []).map((e, n) => ({
    id: `e${n}`,
    family: e.family,
    rank: e.rank,
    position: { row: e.row, col: e.col },
  }))
}
function makeUnits(pieces: ChessPiece[], side: ChessUnit['side']) {
  const synergy = chessSynergies(pieces)
  return pieces.map((p) =>
    chessUnit(
      p,
      side,
      Math.max(
        0,
        ...synergy
          .filter((s) =>
            chessForm(p.family, p.rank).types.some(
              (t) => t.toLowerCase() === s.type,
            ),
          )
          .map((s) => s.tier),
      ),
    ),
  )
}
export function startChess(
  run: ChessRun,
): { run: ChessRun; combat: ChessCombat } | null {
  if (run.phase !== 'prepare' || !chessTeam(run).length || run.round > R.rounds)
    return null
  return {
    run: { ...run, phase: 'battle', lastEvolution: null },
    combat: {
      beat: 0,
      strikes: [],
      result: null,
      units: [
        ...makeUnits(chessTeam(run), 'player'),
        ...makeUnits(chessEnemyPieces(run.round), 'enemy'),
      ],
    },
  }
}
export function chessAttack(
  attacker: Pick<ChessUnit, 'types'>,
  defender: Pick<ChessUnit, 'types'>,
) {
  const choices = attacker.types.map((type) => ({
    type,
    multiplier: getDualTypeEffectiveness(type, defender.types),
  }))
  const best = choices.sort((a, b) => b.multiplier - a.multiplier)[0]!
  // So an automatic team never stalemates on a single immune type.
  return {
    type: best.type,
    multiplier: Math.max(0.35, Math.min(2, best.multiplier)),
  }
}
function nextStep(
  unit: ChessUnit,
  targets: ChessUnit[],
  occupied: Set<string>,
): ChessPosition | undefined {
  const key = (p: ChessPosition) => `${p.col},${p.row}`
  const visited = new Set([key(unit.position)])
  const queue: { p: ChessPosition; first?: ChessPosition }[] = [
    { p: unit.position },
  ]
  const dirs =
    unit.side === 'player'
      ? [
          [0, -1],
          [-1, 0],
          [1, 0],
          [0, 1],
        ]
      : [
          [0, 1],
          [1, 0],
          [-1, 0],
          [0, -1],
        ]
  for (let i = 0; i < queue.length; i++) {
    const { p, first } = queue[i]!
    if (
      first &&
      targets.some((target) => distance(p, target.position) <= unit.range)
    )
      return first
    for (const [dx, dy] of dirs) {
      const next = { col: p.col + dx!, row: p.row + dy! }
      const k = key(next)
      if (!bounds(next) || visited.has(k) || occupied.has(k)) continue
      visited.add(k)
      queue.push({ p: next, first: first ?? next })
    }
  }
  return undefined
}
export function tickChess(combat: ChessCombat): ChessCombat {
  if (combat.result) return combat
  const units = combat.units.map((u) => ({
    ...u,
    position: { ...u.position },
    cooldown: Math.max(0, u.cooldown - 1),
  }))
  const strikes: ChessStrike[] = []
  const alive = units.filter((u) => u.hp > 0)
  const pending = new Map<string, number>()
  const posKey = (p: ChessPosition) => `${p.col},${p.row}`
  const occupied = new Set(alive.map((u) => posKey(u.position)))
  for (const unit of [...alive].sort(
    (a, b) => b.speed - a.speed || a.id.localeCompare(b.id),
  )) {
    const rivals = alive.filter((t) => t.side !== unit.side)
    if (!rivals.length) continue
    const inRange = rivals
      .filter((t) => distance(unit.position, t.position) <= unit.range)
      .sort(
        (a, b) =>
          distance(unit.position, a.position) -
            distance(unit.position, b.position) ||
          chessAttack(unit, b).multiplier - chessAttack(unit, a).multiplier ||
          a.hp - b.hp ||
          a.id.localeCompare(b.id),
      )
    const target = inRange[0]
    if (target && unit.cooldown === 0) {
      const attack = chessAttack(unit, target)
      const damage = Math.max(
        1,
        Math.round(
          (unit.damage * attack.multiplier * 180) / (180 + target.defence),
        ),
      )
      pending.set(target.id, (pending.get(target.id) ?? 0) + damage)
      strikes.push({
        from: { ...unit.position },
        to: { ...target.position },
        type: attack.type,
        damage,
        id: unit.id,
        target: target.id,
      })
      unit.cooldown = Math.max(2, 5 - Math.floor(unit.speed / 40))
    } else if (!target && unit.cooldown === 0) {
      const next = nextStep(unit, rivals, occupied)
      if (next) {
        occupied.delete(posKey(unit.position))
        unit.position = next
        occupied.add(posKey(next))
        unit.cooldown = 1
      }
    }
  }
  for (const unit of units)
    unit.hp = Math.max(0, unit.hp - (pending.get(unit.id) ?? 0))
  const beat = combat.beat + 1
  const player = units.filter((u) => u.side === 'player' && u.hp > 0),
    enemy = units.filter((u) => u.side === 'enemy' && u.hp > 0)
  const result =
    player.length && !enemy.length
      ? 'win'
      : !player.length || beat >= R.maxBeats
        ? 'loss'
        : null
  return { units, beat, strikes, result }
}
export function finishChess(run: ChessRun, result: 'win' | 'loss'): ChessRun {
  if (run.phase !== 'battle') return run
  const lives = run.lives - (result === 'loss' ? 1 : 0)
  const income =
    R.roundCoins +
    (result === 'win' ? R.victoryCoins : 0) +
    Math.min(2, Math.floor(run.coins / 5))
  return {
    ...run,
    phase: lives <= 0 || run.round === R.rounds ? 'complete' : 'result',
    lives,
    wins: run.wins + (result === 'win' ? 1 : 0),
    lastResult: result,
    coins: run.coins + income,
    lastIncome: income,
  }
}
export function nextChessRound(run: ChessRun): ChessRun {
  if (run.phase !== 'result') return run
  return {
    ...run,
    ...shopFor(run.seed),
    phase: 'prepare',
    round: run.round + 1,
    lastResult: null,
    lastIncome: 0,
    lastEvolution: null,
  }
}

/** An entry seed and a bounded sequence of player decisions are sufficient to
 * reconstruct the full match; client HP, coins, win flags and damage are never
 * authoritative. The ruleset is versioned rather than time-dependent. */
export interface ChessRound {
  kind: 'auto-chess'
  version: 1
  seed: number
  tutorial: boolean
}
export type ChessAction =
  | { kind: 'recruit'; index: number }
  | { kind: 'reroll' | 'expand' | 'battle' | 'next' }
  | { kind: 'place'; id: string; position: ChessPosition | null }
  | { kind: 'sell'; id: string }
export interface ChessProof {
  kind: 'auto-chess'
  version: 1
  startTime: number
  actions: ChessAction[]
  abandoned?: true
}
export const CHESS_MAX_ACTIONS = 1024
export function createChessRound(seed: number, tutorial: boolean): ChessRound {
  return {
    kind: 'auto-chess',
    version: 1,
    seed: tutorial ? 41923 : seed >>> 0 || 1,
    tutorial,
  }
}
export function replayChess(
  round: ChessRound,
  startTime: number,
  input: unknown,
): {
  run: ChessRun
  combat: ChessCombat | null
  abandoned: boolean
  proof: ChessProof
} | null {
  if (
    round?.kind !== 'auto-chess' ||
    round.version !== 1 ||
    !Number.isInteger(round.seed) ||
    round.seed < 1 ||
    round.seed > 0xffffffff ||
    typeof round.tutorial !== 'boolean' ||
    !input ||
    typeof input !== 'object'
  )
    return null
  const p = input as Partial<ChessProof>
  if (
    p.kind !== 'auto-chess' ||
    p.version !== 1 ||
    p.startTime !== startTime ||
    !Array.isArray(p.actions) ||
    p.actions.length > CHESS_MAX_ACTIONS ||
    (p.abandoned !== undefined && p.abandoned !== true)
  )
    return null
  let run = newChessRun(round.seed, round.tutorial)
  let combat: ChessCombat | null = null
  for (const action of p.actions) {
    if (!action || typeof action !== 'object' || run.phase === 'complete')
      return null
    let next: ChessRun
    switch (action.kind) {
      case 'recruit':
        if (
          !Number.isInteger(action.index) ||
          action.index < 0 ||
          action.index >= R.shopSize
        )
          return null
        next = recruitChess(run, action.index)
        break
      case 'reroll':
        next = rerollChess(run)
        break
      case 'expand':
        next = expandChess(run)
        break
      case 'sell':
        if (typeof action.id !== 'string' || !/^p\d{1,4}$/.test(action.id))
          return null
        next = sellChess(run, action.id)
        break
      case 'place':
        if (
          typeof action.id !== 'string' ||
          !/^p\d{1,4}$/.test(action.id) ||
          (action.position !== null &&
            (!action.position ||
              typeof action.position !== 'object' ||
              !validPlayer(action.position)))
        )
          return null
        next = placeChess(run, action.id, action.position)
        break
      case 'battle': {
        const started = startChess(run)
        if (!started) return null
        combat = started.combat
        for (let i = 0; i < R.maxBeats && !combat.result; i++)
          combat = tickChess(combat)
        if (!combat.result) return null
        next = finishChess(started.run, combat.result)
        break
      }
      case 'next':
        next = nextChessRound(run)
        combat = null
        break
      default:
        return null
    }
    if (next === run) return null
    run = next
  }
  if (p.abandoned === true && run.phase === 'complete') return null
  return {
    run,
    combat,
    abandoned: p.abandoned === true,
    proof: p as ChessProof,
  }
}
export function getVerifiedChessResult(
  round: ChessRound,
  startTime: number,
  input: unknown,
  success: boolean,
) {
  const replay = replayChess(round, startTime, input)
  if (!replay || (!replay.abandoned && replay.run.phase !== 'complete'))
    return null
  const won =
    !replay.abandoned && replay.run.phase === 'complete' && replay.run.lives > 0
  if (success !== won) return null
  return {
    status: won ? ('won' as const) : ('lost' as const),
    score: replay.run.wins,
    round: replay.run.round,
  }
}
