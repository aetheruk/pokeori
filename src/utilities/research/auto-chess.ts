import {
  CHESS_FAMILIES,
  CHESS_FAMILY_MAP,
  CHESS_RULES as R,
  CHESS_WAVES,
  ACADEMY_FAMILIES,
  CHESS_POWERS,
  generateChessRoster,
  getGeneratedChessFamily,
  generatedChessRole,
  generatedChessFamilyStats,
  generatedItemChessStats,
  chessCanonicalForm,
  chessEvolutionTargets,
  chessFormName,
  validChessRoster,
  validChessRosterSnapshot,
  chessForm,
  type ChessRole,
  type ChessRuleset,
  type AutoChessSettings,
  type ChessRosterConfig,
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
  /** In item progression rank tracks catalyst steps, not combat power. */
  level?: number
  formId?: string
  position: ChessPosition | null
}
export interface ChessRun {
  ruleset?: ChessRuleset
  matchSeed?: number
  rounds?: number
  maxCapacity?: number
  difficulty?: number
  freeRefresh?: boolean
  roster?: string[]
  rosterConfig?: ChessRosterConfig
  progression?: 'merge' | 'items'
  itemShop?: (ChessShopItem | null)[]
  lastUpgrade?: string | null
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
  charge?: number
  shield?: number
  dot?: { damage: number; ticks: number; type: string }
  synergy?: number
  signatureType?: string
  combo?: number
}
export interface ChessStrike {
  from: ChessPosition
  to: ChessPosition
  type: string
  damage: number
  id: string
  target: string
  power?: string
  effect?: 'heal' | 'shield' | 'status'
}
export interface ChessCombat {
  academy?: true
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
export const CHESS_V2_MAX_ROUNDS = 100
const isAcademy = (run: ChessRun) => !!run.ruleset && run.ruleset !== 'classic'
export const chessRoundLimit = (run: ChessRun) => run.rounds ?? R.rounds
export const chessMaxCapacity = (run: ChessRun) =>
  isAcademy(run) ? (run.maxCapacity ?? 6) : R.maxCapacity
export const chessRefreshCost = (run: ChessRun) =>
  run.freeRefresh ? 0 : R.rerollCost
export type ChessShopItem = 'rare-candy' | 'evolution-catalyst'
export const CHESS_ITEM_COST: Record<ChessShopItem, number> = {
  'rare-candy': 2,
  'evolution-catalyst': 2,
}
export const CHESS_MAX_LEVEL = 5
export function chessPieceForm(
  piece: Pick<ChessPiece, 'family' | 'rank' | 'formId'>,
) {
  return (
    (piece.formId ? chessCanonicalForm(piece.formId) : undefined) ??
    chessForm(piece.family, piece.rank)
  )
}
export const chessEvolutionOptions = (piece: ChessPiece) =>
  piece.rank >= 3 ? [] : chessEvolutionTargets(chessPieceForm(piece).id)
export function canUseChessItem(piece: ChessPiece, item: ChessShopItem) {
  return (
    piece.level !== undefined &&
    (item === 'rare-candy'
      ? piece.level < CHESS_MAX_LEVEL
      : chessEvolutionOptions(piece).length > 0)
  )
}

function academyShop(
  seed: number,
  round: number,
  pieces: ChessPiece[],
  roster?: string[],
  progression?: AutoChessSettings['progression'],
) {
  const shop: string[] = []
  const catalogue = roster
    ? roster.map((id) => CHESS_FAMILY_MAP.get(id)!)
    : ACADEMY_FAMILIES
  const eligible = catalogue.filter(
    (f) => f.cost <= (round >= 4 ? 4 : round >= 2 ? 3 : 2),
  )
  const available = eligible.length
    ? eligible
    : catalogue.filter(
        (f) => f.cost === Math.min(...catalogue.map((x) => x.cost)),
      )
  const nextRoll = () => {
    const [next, value] = roll(seed)
    seed = next
    return value
  }
  if (progression === 'items') {
    // One item is always a Candy, the other rotates with generous catalyst
    // availability; no matching recruits are needed. Show varied recruits
    // and affordable roles early even when the pool is all canonical forms.
    for (let i = 0; i < R.shopSize; i++) {
      const unique = available.filter((f) => !shop.includes(f.id))
      let pool = unique.length ? unique : available
      if (round === 1) {
        const role =
          i === 0
            ? 'guard'
            : i === 1
              ? 'striker'
              : i === 2
                ? 'caster'
                : undefined
        const preferred = role
          ? pool.filter((f) => f.role === role)
          : i === 3
            ? pool.filter(
                (f) => chessEvolutionTargets(chessForm(f.id, 1).id).length > 0,
              )
            : []
        if (preferred.length) pool = preferred
      }
      const weighted = pool.flatMap((f) =>
        Array.from({ length: 5 - f.cost }, () => f.id),
      )
      shop.push(weighted[Math.floor(nextRoll() * weighted.length)]!)
    }
    const eligibleEvolution = pieces.some((p) =>
      canUseChessItem(p, 'evolution-catalyst'),
    )
    const catalystChance = round === 1 || eligibleEvolution ? 0.8 : 0.4
    const secondary: ChessShopItem =
      nextRoll() < catalystChance ? 'evolution-catalyst' : 'rare-candy'
    return {
      seed,
      shop,
      itemShop: ['rare-candy', secondary] as ChessShopItem[],
    }
  }
  // One curated slot offers a copy of an unfinished family. The other four
  // remain random, so pursuing upgrades is viable without eliminating choice.
  const owned = available.filter((f) => {
    const matches = pieces.filter((p) => p.family === f.id)
    return matches.some((p) => p.rank < 3) && !matches.some((p) => p.rank === 3)
  })
  const pairs = owned.filter(
    (f) => pieces.filter((p) => p.family === f.id && p.rank === 1).length === 2,
  )
  const focus = pairs.length ? pairs : owned
  for (let i = 0; i < R.shopSize; i++) {
    const value = nextRoll()
    const pool = i === 1 && focus.length ? focus : available
    // Rarity is a price/power tradeoff; expensive units are not the bulk of offers.
    const weighted = pool.flatMap((f) =>
      Array.from({ length: 5 - f.cost }, () => f.id),
    )
    shop.push(weighted[Math.floor(value * weighted.length)]!)
  }
  return { seed, shop }
}

export function newChessRun(
  seed = 41923,
  tutorial = true,
  settings?: AutoChessSettings,
  frozenRoster?: string[],
): ChessRun {
  if (settings && settings.ruleset !== 'classic') {
    const matchSeed = seed >>> 0 || 1
    const roster = settings.roster
      ? (frozenRoster ?? generateChessRoster(matchSeed, settings.roster))
      : undefined
    const draft = academyShop(matchSeed, 1, [], roster, settings.progression)
    const teachingShop = () => {
      if (!roster)
        return ['charmander', 'squirtle', 'charmander', 'vulpix', 'charmander']
      const choices = roster
        .map((id) => CHESS_FAMILY_MAP.get(id)!)
        .filter((f) => f.cost <= 2)
      const available = choices.length
        ? choices
        : roster.map((id) => CHESS_FAMILY_MAP.get(id)!)
      const main =
        available.find((f) => f.id === draft.shop[0]) ?? available[0]!
      const guard =
        available.find((f) => f.role === 'guard' && f.id !== main.id) ??
        available.find((f) => f.id !== main.id) ??
        main
      const caster =
        available.find(
          (f) => f.role === 'caster' && f.id !== main.id && f.id !== guard.id,
        ) ??
        available.find((f) => f.id !== main.id && f.id !== guard.id) ??
        main
      return [main.id, guard.id, main.id, caster.id, main.id]
    }
    const initial =
      tutorial && settings.progression !== 'items'
        ? {
            seed: matchSeed,
            shop: teachingShop(),
          }
        : draft
    return {
      ...initial,
      ...(settings.progression === 'items'
        ? {
            progression: 'items' as const,
            itemShop: tutorial
              ? (['rare-candy', 'evolution-catalyst'] as ChessShopItem[])
              : draft.itemShop,
            lastUpgrade: null,
          }
        : {}),
      ruleset: settings.ruleset,
      matchSeed,
      rounds:
        settings.ruleset === 'endless'
          ? CHESS_V2_MAX_ROUNDS
          : (settings.rounds ?? R.rounds),
      maxCapacity: settings.maxCapacity ?? 6,
      difficulty: settings.difficulty ?? 1,
      freeRefresh: true,
      ...(roster ? { roster, rosterConfig: settings.roster } : {}),
      round: 1,
      coins: settings.startingCoins ?? 14,
      lives: settings.startingLives ?? 3,
      capacity: settings.initialCapacity ?? 3,
      pieces: [],
      serial: 0,
      wins: 0,
      lastEvolution: null,
      phase: 'prepare',
      lastResult: null,
      lastIncome: 0,
    }
  }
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

function evolvePieces(
  input: ChessPiece[],
  academy = false,
): {
  pieces: ChessPiece[]
  lastEvolution: string | null
} {
  let pieces = [...input]
  let lastEvolution: string | null = null
  for (let rank = 1; rank < 3; rank++) {
    const families = [...new Set(pieces.map((p) => p.family))].map(
      (id) => CHESS_FAMILY_MAP.get(id)!,
    )
    for (const family of families) {
      for (;;) {
        const matches = pieces
          .filter((piece) => piece.family === family.id && piece.rank === rank)
          .sort((a, b) => Number(!!b.position) - Number(!!a.position))
        const required = academy && rank === 2 ? 2 : 3
        if (matches.length < required) break
        const [keep, ...remove] = matches.slice(0, required)
        const removeIds = new Set(remove.map((p) => p.id))
        pieces = pieces
          .filter((p) => !removeIds.has(p.id))
          .map((p) => (p.id === keep!.id ? { ...p, rank: rank + 1 } : p))
        lastEvolution = chessFormName(chessForm(family.id, rank + 1))
      }
    }
  }
  return { pieces, lastEvolution }
}
export function recruitChess(run: ChessRun, index: number): ChessRun {
  const family = CHESS_FAMILY_MAP.get(run.shop[index] ?? '')
  if (run.phase !== 'prepare' || !family || run.coins < family.cost) return run
  const piece: ChessPiece = {
    id: `p${run.serial}`,
    family: family.id,
    rank: 1,
    position: null,
    ...(run.progression === 'items'
      ? { level: 1, formId: chessForm(family.id, 1).id }
      : {}),
  }
  const pieces = [...run.pieces, piece]
  const evolved =
    run.progression === 'items'
      ? { pieces, lastEvolution: null }
      : evolvePieces(pieces, isAcademy(run))
  if (isAcademy(run)) {
    const recruited = evolved.pieces.find((p) => p.id === `p${run.serial}`)
    if (
      recruited &&
      !recruited.position &&
      evolved.pieces.filter((p) => p.position).length < run.capacity
    ) {
      recruited.position = deploymentPosition(evolved.pieces, recruited)
    }
  }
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
  const cost = chessRefreshCost(run)
  if (run.phase !== 'prepare' || run.coins < cost) return run
  return {
    ...run,
    ...(isAcademy(run)
      ? {
          ...academyShop(
            run.seed,
            run.round,
            run.pieces,
            run.roster,
            run.progression,
          ),
          freeRefresh: false,
        }
      : shopFor(run.seed)),
    coins: run.coins - cost,
    lastEvolution: null,
  }
}
export function chessCapacityCost(run: ChessRun) {
  if (isAcademy(run)) return Math.max(2, 4 + (run.capacity - 3) * 3)
  return run.capacity === 3 ? 5 : 8
}
export function expandChess(run: ChessRun): ChessRun {
  const cost = chessCapacityCost(run)
  if (
    run.phase !== 'prepare' ||
    run.capacity >= chessMaxCapacity(run) ||
    run.coins < cost
  )
    return run
  const next: ChessRun = {
    ...run,
    capacity: run.capacity + 1,
    coins: run.coins - cost,
    lastEvolution: null,
  }
  return isAcademy(run) ? fillChessTeam(next) : next
}

function deploymentPosition(
  pieces: ChessPiece[],
  piece: ChessPiece,
): ChessPosition {
  const role = chessRole(piece)
  const rows =
    role === 'caster' ? [5, 4, 3] : role === 'guard' ? [3, 4, 5] : [4, 3, 5]
  for (const row of rows)
    for (const col of [2, 3, 1, 4, 0, 5]) {
      const pos = { col, row }
      if (!pieces.some((p) => p.position && same(p.position, pos))) return pos
    }
  throw new Error('No free deployment tile')
}

/** Fill open places, never move or replace a manually positioned unit. */
export function fillChessTeam(run: ChessRun): ChessRun {
  if (
    !isAcademy(run) ||
    run.phase !== 'prepare' ||
    chessTeam(run).length >= run.capacity ||
    !chessBench(run).length
  )
    return run
  const pieces = run.pieces.map((p) => ({ ...p }))
  let deployed = chessTeam(run).length
  for (const piece of pieces
    .filter((p) => !p.position)
    .sort((a, b) => b.rank - a.rank || b.family.localeCompare(a.family))) {
    if (deployed >= run.capacity) break
    piece.position = deploymentPosition(pieces, piece)
    deployed++
  }
  return { ...run, pieces, lastEvolution: null }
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
export function chessSellValue(piece: ChessPiece, run?: ChessRun) {
  if (piece.level !== undefined)
    return Math.max(1, CHESS_FAMILY_MAP.get(piece.family)!.cost - 1)
  return Math.max(
    1,
    CHESS_FAMILY_MAP.get(piece.family)!.cost *
      (run && isAcademy(run) && piece.rank === 3 ? 6 : 3 ** (piece.rank - 1)) -
      1,
  )
}
/** Purchase and apply one temporary shop item, atomically in a single verified
 * decision. No client Pokémon data, Box item consumption or duplicate merges. */
export function buyChessItem(
  run: ChessRun,
  index: number,
  id: string,
  targetFormId?: string,
): ChessRun {
  const item = run.itemShop?.[index]
  const piece = run.pieces.find((p) => p.id === id)
  if (
    run.progression !== 'items' ||
    run.phase !== 'prepare' ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 2 ||
    !item ||
    !piece ||
    !canUseChessItem(piece, item) ||
    run.coins < CHESS_ITEM_COST[item]
  )
    return run
  if (item === 'rare-candy' && targetFormId !== undefined) return run
  if (
    item === 'evolution-catalyst' &&
    (!targetFormId || !chessEvolutionOptions(piece).includes(targetFormId))
  )
    return run
  const next: ChessPiece =
    item === 'rare-candy'
      ? { ...piece, level: piece.level! + 1 }
      : { ...piece, rank: piece.rank + 1, formId: targetFormId }
  return {
    ...run,
    coins: run.coins - CHESS_ITEM_COST[item],
    itemShop: run.itemShop!.map((offer, i) => (i === index ? null : offer)),
    pieces: run.pieces.map((p) => (p.id === id ? next : p)),
    lastEvolution:
      item === 'evolution-catalyst'
        ? chessFormName(chessPieceForm(next))
        : null,
    lastUpgrade:
      item === 'rare-candy'
        ? `${chessFormName(chessPieceForm(next))} reached Lv. ${next.level}!`
        : null,
  }
}
export function sellChess(run: ChessRun, id: string): ChessRun {
  const piece = run.pieces.find((p) => p.id === id)
  if (run.phase !== 'prepare' || !piece) return run
  return {
    ...run,
    coins: run.coins + chessSellValue(piece, run),
    pieces: run.pieces.filter((p) => p.id !== id),
    lastEvolution: null,
  }
}
export function chessSynergies(team: ChessPiece[]) {
  const counts = new Map<string, Set<string>>()
  for (const unit of team)
    for (const type of chessPieceForm(unit).types.map((t) => t.toLowerCase())) {
      const families = counts.get(type) ?? new Set<string>()
      families.add(getGeneratedChessFamily(unit.family)?.lineage ?? unit.family)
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
export function chessSignatureType(piece: ChessPiece, team: ChessPiece[] = []) {
  const types = chessPieceForm(piece).types.map((t) => t.toLowerCase())
  const preferred: Record<string, string> = {
    pidgey: 'flying',
    zubat: 'flying',
    weedle: 'poison',
    lapras: 'ice',
    sneasel: 'ice',
    magnemite: 'steel',
  }
  const fallback = types.includes(preferred[piece.family] ?? '')
    ? preferred[piece.family]!
    : types[0]!
  const tiers = chessSynergies(team)
  const tier = (type: string) => tiers.find((s) => s.type === type)?.tier ?? 0
  return [...types].sort(
    (a, b) =>
      tier(b) - tier(a) || Number(b === fallback) - Number(a === fallback),
  )[0]!
}
export function chessUnit(
  piece: ChessPiece,
  side: ChessUnit['side'],
  tier = 0,
): ChessUnit {
  const form = chessPieceForm(piece)
  const family = CHESS_FAMILY_MAP.get(piece.family)!
  const generated = getGeneratedChessFamily(piece.family)
  if (generated) {
    const profile =
      piece.level !== undefined
        ? generatedItemChessStats(form, piece.level)
        : generatedChessFamilyStats(generated, piece.rank)
    const maxHp = Math.round(profile.maxHp * (1 + tier * 0.075))
    return {
      ...piece,
      position: piece.position!,
      side,
      ...profile,
      hp: maxHp,
      maxHp,
      damage: Math.round(profile.damage * (1 + tier * 0.12)),
      types: form.types.map((t) => t.toLowerCase()),
      cooldown: 1,
    }
  }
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
export function chessRole(
  piece: Pick<ChessPiece, 'family' | 'rank' | 'formId'>,
): ChessRole {
  return getGeneratedChessFamily(piece.family)
    ? generatedChessRole(chessPieceForm(piece))
    : CHESS_FAMILY_MAP.get(piece.family)!.role
}
const ACADEMY_WAVES = [
  ['weedle', 'rattata'],
  ['sandshrew', 'pidgey', 'hoppip'],
  ['wooper', 'mareep', 'paras'],
  ['geodude', 'vulpix', 'squirtle', 'zubat'],
  ['marill', 'houndour', 'bellsprout', 'magnemite'],
  ['onix', 'sneasel', 'poliwag', 'abra', 'cyndaquil'],
  ['scyther', 'slowpoke', 'clefairy', 'rhyhorn', 'gastly'],
  ['larvitar', 'lapras', 'dratini', 'growlithe', 'chansey'],
]
const ACADEMY_RANKS = [
  [1, 1],
  [1, 1, 1],
  [1, 1, 1],
  [2, 1, 1, 1],
  [2, 2, 1, 1],
  [2, 2, 1, 1, 1],
  [2, 2, 2, 1, 1],
  [3, 2, 2, 2, 1],
]
export function chessEnemyPieces(round: number, run?: ChessRun): ChessPiece[] {
  if (run && isAcademy(run)) {
    const level = Math.min(round, 8) - 1
    let seed =
      ((run.matchSeed ?? 41923) ^ Math.imul(round, 2654435761)) >>> 0 || 1
    const rnd = () => {
      const [next, v] = roll(seed)
      seed = next
      return v
    }
    // First rounds are fixed and teach roles. Later rounds mix equivalent-cost
    // roles and types from the catalogue, independently of shop refreshes.
    const families = [...ACADEMY_WAVES[level]!]
    const ranks = [...ACADEMY_RANKS[level]!]
    if (run.roster) {
      const roster = run.roster.map((id) => CHESS_FAMILY_MAP.get(id)!)
      const maxCost = round >= 4 ? 4 : round >= 2 ? 3 : 2
      const eligible = roster.filter((f) => f.cost <= maxCost)
      const available = eligible.length ? eligible : roster
      const chosen: string[] = []
      for (let i = 0; i < families.length; i++) {
        const base = CHESS_FAMILY_MAP.get(families[i]!)!
        const candidates = available.filter((f) => !chosen.includes(f.id))
        const pool = candidates.length ? candidates : available
        // Match the authored wave's role and cost profile where possible. All
        // opponents remain in the exact same encounter pool as the shop.
        if (run.progression === 'items') {
          // Full catalogue pools are large: choose uniformly among the best
          // matching role/price group rather than sorting 1,420 entries.
          let best = Infinity,
            matches: string[] = []
          for (const f of pool) {
            const score =
              Math.abs(f.cost - base.cost) * 2 +
              Number(
                chessRole({ family: f.id, rank: ranks[i]! }) !== base.role,
              ) *
                2
            if (score < best) {
              best = score
              matches = []
            }
            if (score === best) matches.push(f.id)
          }
          families[i] = matches[Math.floor(rnd() * matches.length)]!
          chosen.push(families[i]!)
          continue
        }
        const scored = pool
          .map((f) => ({
            id: f.id,
            score:
              Math.abs(f.cost - base.cost) * 2 +
              Number(
                chessRole({ family: f.id, rank: ranks[i]! }) !== base.role,
              ) *
                2 +
              rnd(),
          }))
          .sort((a, b) => a.score - b.score)
        families[i] = scored[0]!.id
        chosen.push(families[i]!)
      }
    } else if (round >= 3)
      for (let i = 0; i < families.length; i++) {
        if (rnd() < (round > 8 ? 0.85 : 0.4)) {
          const base = CHESS_FAMILY_MAP.get(families[i]!)!
          const choices = ACADEMY_FAMILIES.filter(
            (f) =>
              f.role === base.role &&
              f.cost === base.cost &&
              !families.includes(f.id),
          )
          if (choices.length)
            families[i] = choices[Math.floor(rnd() * choices.length)]!.id
        }
      }
    if (round >= 10 && run.roster) {
      const pool = run.roster.filter((id) => !families.includes(id))
      const available = pool.length ? pool : run.roster
      families.push(available[Math.floor(rnd() * available.length)]!)
      ranks.push(2)
    } else if (round >= 10) {
      families.push(
        ACADEMY_FAMILIES.filter((f) => f.cost >= 2)[
          Math.floor(rnd() * ACADEMY_FAMILIES.filter((f) => f.cost >= 2).length)
        ]!.id,
      )
      ranks.push(2)
    }
    const mirror = rnd() < 0.5
    const pieces: ChessPiece[] = []
    for (let i = 0; i < families.length; i++) {
      const family = families[i]!
      const rank = Math.min(
        3,
        ranks[i]! + Math.floor(Math.max(0, round - 8) / 5),
      )
      const role = chessRole({ family, rank })
      const rows =
        role === 'caster' ? [0, 1, 2] : role === 'guard' ? [2, 1, 0] : [1, 2, 0]
      let position: ChessPosition | undefined
      for (const row of rows) {
        const col = (mirror ? [3, 2, 4, 1, 5, 0] : [2, 3, 1, 4, 0, 5]).find(
          (col) =>
            !pieces.some(
              (p) =>
                p.position && p.position.col === col && p.position.row === row,
            ),
        )
        if (col !== undefined) {
          position = { row, col }
          break
        }
      }
      pieces.push({
        id: `e${i}`,
        family,
        rank,
        position: position!,
        ...(run.progression === 'items'
          ? {
              level: Math.min(
                5,
                rank * 2 - 1 + (rank === 1 && round >= 4 ? 1 : 0),
              ),
              formId: chessForm(family, rank).id,
            }
          : {}),
      })
    }
    return pieces
  }
  return (CHESS_WAVES[round - 1] ?? []).map((e, n) => ({
    id: `e${n}`,
    family: e.family,
    rank: e.rank,
    position: { row: e.row, col: e.col },
  }))
}
function makeUnits(
  pieces: ChessPiece[],
  side: ChessUnit['side'],
  run?: ChessRun,
) {
  const synergy = chessSynergies(pieces)
  return pieces.map((p) => {
    const tier = Math.max(
      0,
      ...synergy
        .filter((s) =>
          chessPieceForm(p).types.some((t) => t.toLowerCase() === s.type),
        )
        .map((s) => s.tier),
    )
    const unit = chessUnit(p, side, tier)
    if (!run || !isAcademy(run)) return unit
    const scale =
      side === 'enemy'
        ? (run.progression === 'items'
            ? [0.65, 0.74, 0.86, 1, 1.12, 1.2, 1.27, 1.35]
            : [
                0.65,
                0.74,
                0.86,
                1.0,
                1.08,
                1.12,
                1.17,
                run.roster ? 1.15 : 1.22,
              ])[Math.min(run.round, 8) - 1]! *
          (1 + Math.max(0, run.round - 8) * 0.14) *
          (run.difficulty ?? 1)
        : 1
    const generated = !!getGeneratedChessFamily(p.family)
    // Give inexpensive Pokémon a meaningful rank upgrade and soften expensive
    // raw BST advantages. Guards hold the front, casters prefer the back.
    const hp = Math.max(
      1,
      Math.round(
        unit.maxHp *
          scale *
          (generated
            ? 1
            : (1 + (p.rank - 1) * 0.12) *
              (unit.role === 'guard'
                ? 1.14
                : unit.role === 'caster'
                  ? 0.94
                  : 1)),
      ),
    )
    const signatureType = chessSignatureType(p, pieces)
    return {
      ...unit,
      hp,
      maxHp: hp,
      damage: Math.max(
        1,
        Math.round(
          unit.damage * scale * (generated ? 1 : 1 + (p.rank - 1) * 0.12),
        ),
      ),
      defence: unit.defence * (unit.role === 'guard' && !generated ? 1.18 : 1),
      charge: 0,
      shield: 0,
      signatureType,
      synergy: synergy.find((s) => s.type === signatureType)?.tier ?? 0,
      combo: 0,
    }
  })
}
export function chessPreviewUnits(run: ChessRun) {
  return [
    ...makeUnits(chessTeam(run), 'player', run),
    ...makeUnits(chessEnemyPieces(run.round, run), 'enemy', run),
  ]
}
export function startChess(
  run: ChessRun,
): { run: ChessRun; combat: ChessCombat } | null {
  if (
    run.phase !== 'prepare' ||
    !chessTeam(run).length ||
    run.round > chessRoundLimit(run)
  )
    return null
  return {
    run: { ...run, phase: 'battle', lastEvolution: null },
    combat: {
      beat: 0,
      strikes: [],
      result: null,
      ...(isAcademy(run) ? { academy: true as const } : {}),
      units: chessPreviewUnits(run),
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
  const healing = new Map<string, number>()
  const shields = new Map<string, number>()
  const stuns = new Map<string, number>()
  const dots = new Map<string, NonNullable<ChessUnit['dot']>>()
  const add = (map: Map<string, number>, id: string, value: number) =>
    map.set(id, (map.get(id) ?? 0) + value)
  if (combat.academy)
    for (const unit of alive) {
      if (unit.dot) {
        add(pending, unit.id, unit.dot.damage)
        strikes.push({
          id: unit.id,
          target: unit.id,
          from: unit.position,
          to: unit.position,
          type: unit.dot.type,
          damage: unit.dot.damage,
          effect: 'status',
        })
        unit.dot =
          unit.dot.ticks > 1
            ? { ...unit.dot, ticks: unit.dot.ticks - 1 }
            : undefined
      }
    }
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
      let damage = Math.max(
        1,
        Math.round(
          (unit.damage * attack.multiplier * 180) / (180 + target.defence),
        ),
      )
      let power: string | undefined
      if (combat.academy) {
        unit.charge = (unit.charge ?? 0) + 1
        const primary = unit.signatureType ?? unit.types[0]!
        // Every third connected attack unleashes a type-specific signature.
        // Status, heal, shield and damage events resolve simultaneously.
        if (primary === 'bug') {
          unit.combo = Math.min(4, (unit.combo ?? 0) + 1)
          damage = Math.round(damage * (1 + unit.combo * 0.045))
        }
        if (unit.charge >= 3) {
          unit.charge = 0
          power = CHESS_POWERS[primary]?.name
          const tier = unit.synergy ?? 0
          const amp = 1 + tier * 0.25
          const typedDamage = (foe: ChessUnit, ratio: number, pierce = 0) =>
            Math.max(
              1,
              Math.round(
                (unit.damage *
                  Math.max(
                    0.35,
                    Math.min(2, getDualTypeEffectiveness(primary, foe.types)),
                  ) *
                  ratio *
                  180) /
                  (180 + foe.defence * (1 - pierce)),
              ),
            )
          const event = (
            to: ChessUnit,
            amount: number,
            effect?: ChessStrike['effect'],
          ) => {
            strikes.push({
              id: unit.id,
              target: to.id,
              from: { ...unit.position },
              to: { ...to.position },
              type: primary,
              damage: amount,
              effect,
              power,
            })
          }
          const extra = (foe: ChessUnit, ratio: number) => {
            const amount = typedDamage(foe, ratio * amp)
            add(pending, foe.id, amount)
            event(foe, amount)
          }
          const weakest = alive
            .filter((u) => u.side === unit.side)
            .sort(
              (a, b) =>
                a.hp / a.maxHp - b.hp / b.maxHp || a.id.localeCompare(b.id),
            )
          const heal = (ally: ChessUnit, ratio: number) => {
            const amount = Math.round(ally.maxHp * ratio * amp)
            add(healing, ally.id, amount)
            event(ally, amount, 'heal')
          }
          const shield = (ally: ChessUnit, ratio: number) => {
            const amount = Math.round(ally.maxHp * ratio * amp)
            add(shields, ally.id, amount)
            event(ally, amount, 'shield')
          }
          switch (primary) {
            case 'fire':
            case 'poison': {
              const status = {
                damage: Math.max(1, Math.round(typedDamage(target, 0.2))),
                ticks: 3 + tier,
                type: primary,
              }
              const previous = dots.get(target.id) ?? target.dot
              if (
                !previous ||
                previous.damage * previous.ticks <= status.damage * status.ticks
              )
                dots.set(target.id, status)
              damage += typedDamage(target, 0.25)
              break
            }
            case 'water':
            case 'ground':
              for (const foe of rivals.filter(
                (f) =>
                  f.id !== target.id &&
                  distance(f.position, target.position) <= 2,
              ))
                extra(foe, 0.55)
              damage += typedDamage(target, 0.4)
              break
            case 'electric': {
              const next = rivals
                .filter((f) => f.id !== target.id)
                .sort(
                  (a, b) =>
                    distance(a.position, target.position) -
                      distance(b.position, target.position) ||
                    a.id.localeCompare(b.id),
                )[0]
              if (next) extra(next, 0.8)
              damage += typedDamage(target, 0.45)
              break
            }
            case 'grass':
              heal(weakest[0]!, 0.16)
              damage += typedDamage(target, 0.35)
              break
            case 'fairy':
              for (const ally of weakest.slice(0, 3)) heal(ally, 0.1)
              break
            case 'steel':
              shield(weakest[0]!, 0.26)
              damage += typedDamage(target, 0.25)
              break
            case 'rock':
              shield(unit, 0.19)
              stuns.set(
                target.id,
                Math.max(stuns.get(target.id) ?? 0, 2 + tier),
              )
              break
            case 'ice':
              stuns.set(
                target.id,
                Math.max(stuns.get(target.id) ?? 0, 3 + tier),
              )
              damage += typedDamage(target, 0.35)
              break
            case 'fighting':
              damage +=
                typedDamage(target, 0.8 * amp, 0.9) +
                Math.min(target.shield ?? 0, unit.damage)
              break
            case 'psychic':
              damage += typedDamage(target, 0.85 * amp, 0.8)
              break
            case 'ghost':
            case 'dark':
              damage += typedDamage(
                target,
                (target.hp / target.maxHp < 0.5 ? 1.35 : 0.65) * amp,
              )
              break
            case 'flying':
              damage += typedDamage(target, 0.6 * amp)
              break
            case 'bug':
              damage += typedDamage(
                target,
                (0.55 + (unit.combo ?? 0) * 0.12) * amp,
              )
              break
            case 'dragon':
              damage += typedDamage(target, 1.15 * amp)
              break
            default:
              damage += typedDamage(target, 0.85 * amp)
              break
          }
        }
      }
      pending.set(target.id, (pending.get(target.id) ?? 0) + damage)
      strikes.push({
        from: { ...unit.position },
        to: { ...target.position },
        type: power ? (unit.signatureType ?? unit.types[0]!) : attack.type,
        damage,
        id: unit.id,
        target: target.id,
        ...(power ? { power } : {}),
      })
      unit.cooldown = Math.max(2, 5 - Math.floor(unit.speed / 40))
      if (power && (unit.signatureType ?? unit.types[0]) === 'flying')
        unit.cooldown = Math.max(1, unit.cooldown - 1 - (unit.synergy ?? 0))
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
  for (const unit of units) {
    if (!combat.academy) {
      unit.hp = Math.max(0, unit.hp - (pending.get(unit.id) ?? 0))
      continue
    }
    if (unit.hp <= 0) continue
    const damage = pending.get(unit.id) ?? 0
    const shield = Math.min(
      Math.round(unit.maxHp * 0.45),
      (unit.shield ?? 0) + (shields.get(unit.id) ?? 0),
    )
    unit.shield = Math.max(0, shield - damage)
    unit.hp = Math.max(0, unit.hp - Math.max(0, damage - shield))
    if (unit.hp > 0)
      unit.hp = Math.min(unit.maxHp, unit.hp + (healing.get(unit.id) ?? 0))
    if (dots.has(unit.id)) unit.dot = dots.get(unit.id)
    unit.cooldown += stuns.get(unit.id) ?? 0
  }
  const beat = combat.beat + 1
  const player = units.filter((u) => u.side === 'player' && u.hp > 0),
    enemy = units.filter((u) => u.side === 'enemy' && u.hp > 0)
  const result =
    player.length && !enemy.length
      ? 'win'
      : !player.length || beat >= R.maxBeats
        ? 'loss'
        : null
  return {
    units,
    beat,
    strikes,
    result,
    ...(combat.academy ? { academy: true as const } : {}),
  }
}
export function finishChess(run: ChessRun, result: 'win' | 'loss'): ChessRun {
  if (run.phase !== 'battle') return run
  const lives = run.lives - (result === 'loss' ? 1 : 0)
  const income =
    (isAcademy(run) ? 7 + (result === 'loss' ? 2 : 0) : R.roundCoins) +
    (result === 'win' ? R.victoryCoins : 0) +
    Math.min(2, Math.floor(run.coins / 5))
  return {
    ...run,
    phase:
      lives <= 0 || run.round === chessRoundLimit(run) ? 'complete' : 'result',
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
    ...(isAcademy(run)
      ? {
          ...academyShop(
            run.seed,
            run.round + 1,
            run.pieces,
            run.roster,
            run.progression,
          ),
          freeRefresh: true,
        }
      : shopFor(run.seed)),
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
  version: 1 | 2
  seed: number
  tutorial: boolean
  rules?: AutoChessSettings
  roster?: string[]
}
export type ChessAction =
  | { kind: 'recruit'; index: number }
  | { kind: 'reroll' | 'expand' | 'battle' | 'next' | 'deploy' }
  | { kind: 'place'; id: string; position: ChessPosition | null }
  | { kind: 'sell'; id: string }
  | { kind: 'item'; index: number; id: string; targetFormId?: string }
export interface ChessProof {
  kind: 'auto-chess'
  version: 1 | 2
  startTime: number
  actions: ChessAction[]
  abandoned?: true
}
export const CHESS_MAX_ACTIONS = 1024
export function chessActionLimit(round: ChessRound) {
  return round.version === 2 ? 4096 : CHESS_MAX_ACTIONS
}
function validAcademyRules(
  rules: AutoChessSettings | undefined,
  tutorial: boolean,
) {
  if (
    !rules ||
    (rules.ruleset !== 'academy' && rules.ruleset !== 'endless') ||
    rules.tutorial !== tutorial
  )
    return false
  const int = (n: number | undefined, min: number, max: number) =>
    n === undefined || (Number.isInteger(n) && n >= min && n <= max)
  return (
    int(rules.rounds, 1, 30) &&
    int(rules.startingCoins, 4, 30) &&
    int(rules.startingLives, 1, 5) &&
    int(rules.initialCapacity, 1, 6) &&
    int(rules.maxCapacity, 1, 6) &&
    (rules.initialCapacity ?? 3) <= (rules.maxCapacity ?? 6) &&
    validChessRoster(rules.roster) &&
    (rules.progression === undefined ||
      rules.progression === 'merge' ||
      rules.progression === 'items') &&
    (rules.progression !== 'items' || !!rules.roster) &&
    (rules.roster?.mode !== 'all' || rules.progression === 'items') &&
    (rules.difficulty === undefined ||
      (Number.isFinite(rules.difficulty) &&
        rules.difficulty >= 0.5 &&
        rules.difficulty <= 2))
  )
}
export function createChessRound(
  seed: number,
  tutorial: boolean,
  settings?: AutoChessSettings,
): ChessRound {
  const matchSeed = tutorial && !settings?.roster ? 41923 : seed >>> 0 || 1
  return {
    kind: 'auto-chess',
    version: settings && settings.ruleset !== 'classic' ? 2 : 1,
    seed: matchSeed,
    tutorial,
    ...(settings && settings.ruleset !== 'classic'
      ? {
          rules: {
            ...settings,
            tutorial,
            ...(settings.roster
              ? { roster: structuredClone(settings.roster) }
              : {}),
          },
        }
      : {}),
    ...(settings?.roster && settings.ruleset !== 'classic'
      ? { roster: generateChessRoster(matchSeed, settings.roster) }
      : {}),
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
    (round.version !== 1 && round.version !== 2) ||
    (round.version === 2 && !validAcademyRules(round.rules, round.tutorial)) ||
    (round.version === 2 &&
      round.rules?.roster &&
      !validChessRosterSnapshot(round.rules.roster, round.roster)) ||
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
    p.version !== round.version ||
    p.startTime !== startTime ||
    !Array.isArray(p.actions) ||
    p.actions.length > chessActionLimit(round) ||
    (p.abandoned !== undefined && p.abandoned !== true)
  )
    return null
  let run = newChessRun(
    round.seed,
    round.tutorial,
    round.version === 2 ? round.rules : undefined,
    round.version === 2 ? round.roster : undefined,
  )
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
      case 'deploy':
        next = fillChessTeam(run)
        break
      case 'sell':
        if (typeof action.id !== 'string' || !/^p\d{1,4}$/.test(action.id))
          return null
        next = sellChess(run, action.id)
        break
      case 'item':
        if (
          typeof action.id !== 'string' ||
          !/^p\d{1,4}$/.test(action.id) ||
          !Number.isInteger(action.index) ||
          action.index < 0 ||
          action.index > 1 ||
          (action.targetFormId !== undefined &&
            (typeof action.targetFormId !== 'string' ||
              action.targetFormId.length > 60))
        )
          return null
        next = buyChessItem(run, action.index, action.id, action.targetFormId)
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
