import 'server-only'
import { allPokemon } from '@/data/pokemon'
import { EXISTING_RANDOM_HELD_BERRY_IDS } from '@/data/items/entries/berries'
import {
  type PvpMove,
  resolvePvpTurn,
} from '@/app/(frontend)/game/battles/pvp/resolution'
import { createInitialPowersState } from '@/data/powers'
import type { BattleEnemy, TrainerBattleItemConfig } from '@/data/types'
import type { Pokemon } from '@/payload-types'
import {
  processBattleAbilitySuppressionForState,
  processBattleAbilityTerrainSet,
  processBattleAbilityWeatherSet,
} from '@/utilities/battle/abilities'
import { initializeBattlePokemon } from '@/utilities/battle/battle-logic'
import {
  chooseEnemyBattleAction,
  type EnemyBattleAction,
  initializeEnemyAiMoveLoadouts,
  estimateInitialAiMatchupPressure,
} from '@/utilities/battle/enemy-ai'
import {
  resolveEnemyBattleEvs,
  resolveEnemyBattleIvs,
} from '@/utilities/battle/enemy-stat-rolls'
import { initializeTeamMoveUses } from '@/utilities/battle/move-uses'
import { applyBattleRarityEntryEffects } from '@/utilities/battle/rarity-effects'
import {
  applyTrainerItemIfTriggered,
  normalizeTrainerBattleItems,
} from '@/utilities/battle/trainer-items'
import type { BattlePokemon, BattleState } from '@/utilities/battle/types'
import {
  type BattleBetsSide,
  getBattleBetsFallbackWinner,
  mirrorBattleBetsBattleState,
} from '@/utilities/battle-bets'
import { ROCKET_BATTLE_MUSIC } from '@/utilities/battle/music'
import { getDualTypeEffectiveness } from '@/utilities/battle/type-chart'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { resolveEnemyBattleMoveUseLimit } from '@/utilities/skills/unlocks'
import {
  getVsSeekerTrainerHealingItemId,
  getVsSeekerTrainerLevel,
  VS_SEEKER_HELD_BERRY_CHANCE,
} from '@/utilities/vs-seeker'

const GAME_ID = 'celadon-high-stakes-battle-bets'
const MAX_BATTLE_TURNS = 100
const FEMALE_USER_ID = 'battle-bets-rocket-f'
const MALE_USER_ID = 'battle-bets-rocket-m'
const HELD_BERRY_IDS = [...EXISTING_RANDOM_HELD_BERRY_IDS]

export interface BattleBetsFixture {
  battleState: BattleState
  playerTrainerItems?: TrainerBattleItemConfig[]
  enemyTrainerItems?: TrainerBattleItemConfig[]
  playerTrainerItemLastUsedTurn?: number
  enemyTrainerItemLastUsedTurn?: number
}

interface TrainerItemRuntime {
  items?: TrainerBattleItemConfig[]
  lastUsedTurn?: number
}

interface SimulatedBattle {
  winner: BattleBetsSide
  margin: number
}

export interface BattleBetsCandidate {
  fixture: BattleBetsFixture
  femaleWins: number
  simulations: number
  attempt: number
  marginTotal?: number
  femaleBackedWins?: number
  maleBackedWins?: number
}

function pickRandom<T>(values: T[], random: () => number): T {
  return values[Math.floor(random() * values.length)]
}

function pickRandomUnique<T>(
  values: T[],
  count: number,
  random: () => number,
): T[] {
  const remaining = [...values]
  const selected: T[] = []
  while (selected.length < count && remaining.length > 0) {
    selected.push(
      remaining.splice(Math.floor(random() * remaining.length), 1)[0],
    )
  }
  return selected
}

function buildBattlePokemon(params: {
  enemy: BattleEnemy
  side: BattleBetsSide
  index: number
  random: () => number
}): BattlePokemon {
  const { enemy, random } = params
  const formId = enemy.formId || String(enemy.speciesId)
  const form = getPokemonForm(formId)
  const level = typeof enemy.level === 'number' ? enemy.level : enemy.level.min
  const ownerId = params.side === 'female' ? FEMALE_USER_ID : MALE_USER_ID
  const mockPokemon = {
    id: `enemy-${ownerId}-${params.index}-${formId}`,
    speciesId: enemy.speciesId,
    formId,
    level,
    name: form?.name || enemy.name || 'Unknown Pokémon',
    gender: 'genderless',
    user: ownerId,
    originalTrainer: ownerId,
    stats: null,
    ivs: resolveEnemyBattleIvs({
      enemy,
      level,
      isWildBattle: false,
      random,
    }),
    evs: resolveEnemyBattleEvs({
      enemy,
      level,
      isWildBattle: false,
      random,
    }),
    rarity: 'normal',
    isShadow: false,
    isRadiant: false,
    shiny: false,
    heldItemId: enemy.heldItemId,
    aiMoves: enemy.aiMoves,
  } as unknown as Pokemon

  const pokemon = initializeBattlePokemon(mockPokemon)
  pokemon.isShadow = false
  pokemon.aiMoves = enemy.aiMoves
  return pokemon
}

function createTeamConfig(params: {
  pokemonPool: BattleBetsRosterOption[]
  inventory: Record<string, number>
  random: () => number
  team?: BattleBetsRosterOption[]
}): {
  enemies: BattleEnemy[]
  trainerItems?: TrainerBattleItemConfig[]
} | null {
  const pool = params.pokemonPool
  if (pool.length < 3) return null

  const level = getVsSeekerTrainerLevel(params.inventory)
  const enemies = (params.team ?? pickRandomUnique(pool, 3, params.random)).map(
    (entry) => {
      const enemy: BattleEnemy = {
        speciesId: entry.speciesId,
        formId: entry.formId,
        level,
        isShadow: false,
      }
      if (
        HELD_BERRY_IDS.length > 0 &&
        params.random() < VS_SEEKER_HELD_BERRY_CHANCE
      ) {
        enemy.heldItemId = pickRandom(HELD_BERRY_IDS, params.random)
      }
      return enemy
    },
  )
  const healingItemId = getVsSeekerTrainerHealingItemId({
    inventory: params.inventory,
    rng: params.random,
  })

  return {
    enemies,
    trainerItems: healingItemId
      ? [{ itemId: healingItemId, quantity: 1 }]
      : undefined,
  }
}

export function createBattleBetsFixture(params: {
  pokemonPool: BattleBetsRosterOption[]
  inventory: Record<string, number>
  random?: () => number
  teams?: [BattleBetsRosterOption[], BattleBetsRosterOption[]]
  balanceRoster?: boolean
}): BattleBetsFixture | null {
  const random = params.random ?? Math.random
  const femaleConfig = createTeamConfig({
    ...params,
    random,
    team: params.teams?.[0],
  })
  const maleConfig = createTeamConfig({
    ...params,
    random,
    team: params.teams?.[1],
  })
  if (!femaleConfig || !maleConfig) return null

  const femaleTeam = femaleConfig.enemies.map((enemy, index) =>
    buildBattlePokemon({ enemy, side: 'female', index, random }),
  )
  const maleTeam = maleConfig.enemies.map((enemy, index) =>
    buildBattlePokemon({ enemy, side: 'male', index, random }),
  )
  const moveUseLimit = resolveEnemyBattleMoveUseLimit([
    ...femaleTeam.map((pokemon) => pokemon.level),
    ...maleTeam.map((pokemon) => pokemon.level),
  ])
  initializeTeamMoveUses(femaleTeam, moveUseLimit)
  initializeTeamMoveUses(maleTeam, moveUseLimit)
  if (femaleTeam[0]) femaleTeam[0].activeTurnStarted = 1
  if (maleTeam[0]) maleTeam[0].activeTurnStarted = 1

  const femalePowers = createInitialPowersState({
    movesPerBattle: moveUseLimit,
    teraUsesPerBattle: 0,
    dynamaxPerBattle: 0,
    megaEvolutionsPerBattle: 0,
    zMovesPerBattle: 0,
  })
  const malePowers = createInitialPowersState({
    movesPerBattle: moveUseLimit,
    teraUsesPerBattle: 0,
    dynamaxPerBattle: 0,
    megaEvolutionsPerBattle: 0,
    zMovesPerBattle: 0,
  })

  const battleState: BattleState = {
    playerTeam: femaleTeam,
    enemyTeam: maleTeam,
    activePlayerIndex: 0,
    activeEnemyIndex: 0,
    turn: 1,
    history: [],
    status: 'ongoing',
    battleId: GAME_ID,
    background: '/backgrounds/celadon-game-corner-arcade.avif',
    playerName: 'Rocket Grunt F',
    enemyName: 'Rocket Grunt M',
    isWildBattle: false,
    isPvp: true,
    itemsUsedThisBattle: [],
    powers: femalePowers,
    pvpPowers: {
      [FEMALE_USER_ID]: femalePowers,
      [MALE_USER_ID]: malePowers,
    },
    pvpMoveUseLimits: {
      [FEMALE_USER_ID]: moveUseLimit,
      [MALE_USER_ID]: moveUseLimit,
    },
    pvpItemUseLimits: {
      [FEMALE_USER_ID]: 0,
      [MALE_USER_ID]: 0,
    },
    config: {
      movesPerBattle: moveUseLimit,
      itemsPerBattle: 0,
      allowSwapping: true,
      maxPokemon: 3,
      music: ROCKET_BATTLE_MUSIC,
    },
    ai: { version: 1, profile: 'advanced' },
    playerTrainer: {
      name: 'Rocket Grunt F',
      icon: '/sprites/trainers/rocket-grunt-f.avif',
      banner: 'celadon-game-corner',
      title: 'Battle Champ',
    },
    enemyTrainer: {
      name: 'Rocket Grunt M',
      icon: '/sprites/trainers/rocket-grunt-m.avif',
      banner: 'celadon-game-corner',
      title: 'Battle Champ',
    },
  }

  initializeEnemyAiMoveLoadouts({
    state: battleState,
    profile: 'advanced',
    random,
  })
  initializeEnemyAiMoveLoadouts({
    state: mirrorBattleBetsBattleState(battleState),
    profile: 'advanced',
    random,
  })
  if (params.balanceRoster) {
    rebalanceFrozenRoster(battleState, random)
  }
  const initialMessages = [
    ...applyBattleRarityEntryEffects(
      battleState.playerTeam[battleState.activePlayerIndex],
      random,
      battleState,
    ),
    ...applyBattleRarityEntryEffects(
      battleState.enemyTeam[battleState.activeEnemyIndex],
      random,
      battleState,
    ),
    ...processBattleAbilitySuppressionForState(battleState),
    ...processBattleAbilityWeatherSet({
      state: battleState,
      pokemon: battleState.playerTeam[battleState.activePlayerIndex],
      ownerName: battleState.playerName,
    }),
    ...processBattleAbilityTerrainSet({
      state: battleState,
      pokemon: battleState.playerTeam[battleState.activePlayerIndex],
      ownerName: battleState.playerName,
    }),
    ...processBattleAbilityWeatherSet({
      state: battleState,
      pokemon: battleState.enemyTeam[battleState.activeEnemyIndex],
      ownerName: battleState.enemyName,
    }),
    ...processBattleAbilityTerrainSet({
      state: battleState,
      pokemon: battleState.enemyTeam[battleState.activeEnemyIndex],
      ownerName: battleState.enemyName,
    }),
  ]
  if (initialMessages.length > 0) {
    battleState.history.unshift({
      turn: 1,
      playerStance: 'tech',
      enemyStance: 'tech',
      result: 'tie',
      damageDealt: 0,
      damageTaken: 0,
      message: initialMessages.join('\n'),
    })
  }

  return {
    battleState,
    playerTrainerItems: normalizeTrainerBattleItems(femaleConfig.trainerItems),
    enemyTrainerItems: normalizeTrainerBattleItems(
      params.balanceRoster
        ? femaleConfig.trainerItems
        : maleConfig.trainerItems,
    ),
  }
}

/** Repartition the exact rolled stats, berries and move loadouts. A group
 * of six distinct forms offers ten possible 3v3 splits for almost no extra
 * cost. Score all directed pairings once and choose a competitive lead too. */
function rebalanceFrozenRoster(state: BattleState, random: () => number): void {
  const roster = [...state.playerTeam, ...state.enemyTeam]
  const pressure = roster.map((a) =>
    roster.map((b) => estimateInitialAiMatchupPressure(a, b)),
  )
  const duel = (a: number, b: number) =>
    Math.log(pressure[a][b] / pressure[b][a])
  const strength = (m: BattlePokemon) => {
    const s = m.stats
    return (
      Math.sqrt(m.maxHp * Math.cbrt(s.defense * s.specialDefense * s.speed)) *
      Math.sqrt(Math.max(s.attack, s.specialAttack, s.speed) / 200)
    )
  }
  let best: { a: number[]; b: number[]; score: number } | undefined
  const scorePair = (a: number[], b: number[]) => {
    // Still enforce unique forms within each team for small Pokédex pools.
    if (
      [a, b].some(
        (team) => new Set(team.map((i) => roster[i].formId)).size !== 3,
      )
    )
      return
    const matrix = a.map((i) => b.map((j) => duel(i, j)))
    const average = matrix.flat().reduce((s, n) => s + n, 0) / 9
    const strongestA = Math.max(...matrix.map((row) => Math.min(...row)))
    const strongestB = Math.max(
      ...b.map((_, j) => Math.min(...matrix.map((row) => -row[j]))),
    )
    const powerA = a.map((i) => strength(roster[i])).sort((x, y) => x - y)
    const powerB = b.map((i) => strength(roster[i])).sort((x, y) => x - y)
    const strengthGap = Math.abs(
      Math.log(
        powerA.reduce((s, n) => s + n, 0) / powerB.reduce((s, n) => s + n, 0),
      ),
    )
    const individualGap =
      powerA.reduce((s, n, i) => s + Math.abs(Math.log(n / powerB[i])), 0) / 3
    let leadGap = Infinity,
      ai = 0,
      bi = 0
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const gap = Math.abs(matrix[i][j])
        if (gap < leadGap) {
          leadGap = gap
          ai = i
          bi = j
        }
      }
    const score =
      Math.abs(average) +
      strengthGap * 0.6 +
      individualGap * 0.18 +
      Math.abs(Math.max(0, strongestA) - Math.max(0, strongestB)) * 0.5 +
      leadGap * 0.2
    if (!best || score < best.score)
      best = {
        a: [a[ai], ...a.filter((_, i) => i !== ai)],
        b: [b[bi], ...b.filter((_, i) => i !== bi)],
        score,
      }
  }
  for (let i = 1; i < 5; i++)
    for (let j = i + 1; j < 6; j++) {
      const indexes = new Set([0, i, j])
      scorePair(
        [0, 1, 2, 3, 4, 5].filter((k) => indexes.has(k)),
        [0, 1, 2, 3, 4, 5].filter((k) => !indexes.has(k)),
      )
    }
  if (!best) return
  const picked = best as { a: number[]; b: number[]; score: number }
  const [a, b] = random() < 0.5 ? [picked.a, picked.b] : [picked.b, picked.a]
  const assign = (indexes: number[], owner: string) =>
    indexes.map((i, index) => {
      const p = roster[i]
      p.id = `enemy-${owner}-${index}-${p.formId}`
      p.user = owner
      p.originalTrainer = owner
      p.activeTurnStarted = index === 0 ? 1 : undefined
      return p
    })
  state.playerTeam = assign(a, FEMALE_USER_ID)
  state.enemyTeam = assign(b, MALE_USER_ID)
}

export function orientFixtureForBackedSide(
  fixture: BattleBetsFixture,
  side: BattleBetsSide,
): BattleBetsFixture {
  if (side === 'female') return fixture

  return {
    battleState: mirrorBattleBetsBattleState(fixture.battleState),
    playerTrainerItems: fixture.enemyTrainerItems,
    enemyTrainerItems: fixture.playerTrainerItems,
    playerTrainerItemLastUsedTurn: fixture.enemyTrainerItemLastUsedTurn,
    enemyTrainerItemLastUsedTurn: fixture.playerTrainerItemLastUsedTurn,
  }
}

function enemyActionToPvpMove(action: EnemyBattleAction): PvpMove {
  switch (action.kind) {
    case 'move':
      return {
        stance: action.move.stance,
        attackType: action.move.attackType,
        specialMoveId: action.move.move.id,
        calledByMetronome: action.move.calledByMetronome,
      }
    case 'switch':
      return {
        stance: 'speed',
        attackType: `swap:${action.newIndex}`,
      }
    case 'item':
      return { stance: 'tech', skipAction: true }
    case 'stance':
      return { stance: action.stance }
  }
}

function chooseSideMove(params: {
  state: BattleState
  side: 'player' | 'enemy'
  trainerItemRuntime: TrainerItemRuntime
  random: () => number
}): PvpMove {
  const view =
    params.side === 'player'
      ? mirrorBattleBetsBattleState(params.state)
      : { ...params.state }
  view.trainerItems = params.trainerItemRuntime.items
  view.trainerItemLastUsedTurn = params.trainerItemRuntime.lastUsedTurn
  const item = applyTrainerItemIfTriggered(view, 'enemy-action')
  params.trainerItemRuntime.items = view.trainerItems
  params.trainerItemRuntime.lastUsedTurn = view.trainerItemLastUsedTurn
  if (item.used) {
    return {
      stance: 'tech',
      skipAction: item.skipsEnemyAction !== false,
      spectatorMessage: item.message,
    }
  }

  const enemyMon = view.enemyTeam[view.activeEnemyIndex]
  const playerMon = view.playerTeam[view.activePlayerIndex]
  return enemyActionToPvpMove(
    chooseEnemyBattleAction({
      state: view,
      enemyMon,
      playerMon,
      canUseItems: false,
      canSwitch: true,
      consumeMoveUse: false,
      random: params.random,
    }),
  )
}

function getFallbackWinner(
  state: BattleState,
  random: () => number,
): BattleBetsSide {
  return getBattleBetsFallbackWinner({
    femaleRemainingHp: state.playerTeam.reduce(
      (total, pokemon) => total + pokemon.currentHp,
      0,
    ),
    femaleMaximumHp: state.playerTeam.reduce(
      (total, pokemon) => total + pokemon.maxHp,
      0,
    ),
    maleRemainingHp: state.enemyTeam.reduce(
      (total, pokemon) => total + pokemon.currentHp,
      0,
    ),
    maleMaximumHp: state.enemyTeam.reduce(
      (total, pokemon) => total + pokemon.maxHp,
      0,
    ),
    random,
  })
}

export async function simulateBattle(
  fixture: BattleBetsFixture,
  options: { random?: () => number } = {},
): Promise<SimulatedBattle> {
  const random = options.random ?? Math.random
  let state = structuredClone(fixture.battleState)
  const playerItems: TrainerItemRuntime = {
    items: structuredClone(fixture.playerTrainerItems),
  }
  const enemyItems: TrainerItemRuntime = {
    items: structuredClone(fixture.enemyTrainerItems),
  }
  while (state.status === 'ongoing' && state.turn <= MAX_BATTLE_TURNS) {
    const playerMove = chooseSideMove({
      state,
      side: 'player',
      trainerItemRuntime: playerItems,
      random,
    })
    const enemyMove = chooseSideMove({
      state,
      side: 'enemy',
      trainerItemRuntime: enemyItems,
      random,
    })
    state = await resolvePvpTurn(state, playerMove, enemyMove, {
      persist: false,
      headless: true,
      random,
    })
  }

  const winner =
    state.status === 'won'
      ? 'female'
      : state.status === 'lost'
        ? 'male'
        : getFallbackWinner(state, random)
  const hpRatio = (team: BattlePokemon[]) =>
    team.reduce((sum, p) => sum + Math.max(0, p.currentHp), 0) /
    Math.max(
      1,
      team.reduce((sum, p) => sum + p.maxHp, 0),
    )
  return {
    winner,
    margin: Math.abs(hpRatio(state.playerTeam) - hpRatio(state.enemyTeam)),
  }
}

export async function addCandidateSimulations(params: {
  candidate: BattleBetsCandidate
  count: number
  random?: () => number
  symmetric?: boolean
}): Promise<void> {
  while (params.candidate.simulations < params.count) {
    const mirrored =
      params.symmetric === true && params.candidate.simulations % 2 === 1
    const fixture = mirrored
      ? orientFixtureForBackedSide(params.candidate.fixture, 'male')
      : params.candidate.fixture
    const result = await simulateBattle(fixture, { random: params.random })
    if ((result.winner === 'female') !== mirrored)
      params.candidate.femaleWins += 1
    if (params.symmetric && result.winner === 'female') {
      if (mirrored)
        params.candidate.maleBackedWins =
          (params.candidate.maleBackedWins ?? 0) + 1
      else
        params.candidate.femaleBackedWins =
          (params.candidate.femaleBackedWins ?? 0) + 1
    }
    params.candidate.marginTotal =
      (params.candidate.marginTotal ?? 0) + result.margin
    params.candidate.simulations += 1
  }
}

export async function resolveNextBattleBetsTurn(
  fixture: BattleBetsFixture,
  random: () => number = Math.random,
): Promise<boolean> {
  let state = fixture.battleState
  if (state.status !== 'ongoing') {
    return true
  }

  const playerItems: TrainerItemRuntime = {
    items: fixture.playerTrainerItems,
    lastUsedTurn: fixture.playerTrainerItemLastUsedTurn,
  }
  const enemyItems: TrainerItemRuntime = {
    items: fixture.enemyTrainerItems,
    lastUsedTurn: fixture.enemyTrainerItemLastUsedTurn,
  }
  const playerMove = chooseSideMove({
    state,
    side: 'player',
    trainerItemRuntime: playerItems,
    random,
  })
  const enemyMove = chooseSideMove({
    state,
    side: 'enemy',
    trainerItemRuntime: enemyItems,
    random,
  })

  state = await resolvePvpTurn(state, playerMove, enemyMove, {
    persist: false,
    random,
  })
  fixture.battleState = state
  fixture.playerTrainerItems = playerItems.items
  fixture.enemyTrainerItems = enemyItems.items
  fixture.playerTrainerItemLastUsedTurn = playerItems.lastUsedTurn
  fixture.enemyTrainerItemLastUsedTurn = enemyItems.lastUsedTurn

  if (state.status === 'won' || state.status === 'lost') return true
  if (state.status === 'draw') {
    const winner = getFallbackWinner(state, random)
    state.status = winner === 'female' ? 'won' : 'lost'
    state.history[0]!.message += `\nThe judge awards the battle to ${
      winner === 'female' ? state.playerName : state.enemyName
    }.`
    return true
  }
  if (state.turn <= MAX_BATTLE_TURNS) return false

  const winner = getFallbackWinner(state, random)
  state.status = winner === 'female' ? 'won' : 'lost'
  state.history.unshift({
    turn: Math.max(1, state.turn - 1),
    playerStance: 'tech',
    enemyStance: 'tech',
    result: winner === 'female' ? 'win' : 'loss',
    damageDealt: 0,
    damageTaken: 0,
    message: `${winner === 'female' ? state.playerName : state.enemyName} takes the judge's decision when the book calls time.`,
  })
  fixture.battleState = state
  return true
}

/** A shared roster independent of player Dex progress. Only the original
 * form of non-Legendary/non-Mythical Gen I–III species is eligible; later
 * regional, Mega and other variants cannot leak into the classic lineup. */
export interface BattleBetsRosterOption {
  speciesId: number
  formId: string
}

export function getBattleBetsRoster(
  minimumBaseStatTotal = 450,
  maximumSpeciesId = 386,
): BattleBetsRosterOption[] {
  return allPokemon.flatMap((species) => {
    if (
      species.id > maximumSpeciesId ||
      species.is_legendary ||
      species.is_mythical
    )
      return []
    const form = species.forms.find((f) => f.id === String(species.id))
    if (
      !form ||
      Object.values(form.stats).reduce((s, v) => s + v, 0) <
        minimumBaseStatTotal
    )
      return []
    return [{ speciesId: species.id, formId: form.id }]
  })
}

type SeenOption = BattleBetsRosterOption
type TeamPair = [SeenOption[], SeenOption[]]
interface ScoredTeams {
  teams: TeamPair
  score: number
}

interface MatchProfile {
  option: SeenOption
  hp: number
  attack: number
  defense: number
  tech: number
  techDefense: number
  speed: number
  power: number
  types: string[]
}

/** Cheap shortlist only: approximate effective stat ratios across all three
 * Pokeori stances, bulk and STAB/counter coverage. Actual battle odds never
 * use this heuristic. A real headless battle screens the shortlisted pairs. */
function buildMatchProfile(option: SeenOption): MatchProfile | undefined {
  const form = getPokemonForm(option.formId)
  if (!form?.stats) return undefined
  const stat = (value: number) => Math.max(1, value * 2 + 45)
  const hp = Math.max(1, form.stats.hp * 2 + 145)
  const attack = stat(form.stats.attack)
  const defense = stat(form.stats.defense)
  const tech = stat(form.stats['special-attack'])
  const techDefense = stat(form.stats['special-defense'])
  const speed = stat(form.stats.speed)
  const power =
    Math.sqrt(hp * Math.cbrt(defense * techDefense * speed)) *
    Math.sqrt(Math.max(attack, tech, speed) / 200)
  return {
    option,
    hp,
    attack,
    defense,
    tech,
    techDefense,
    speed,
    power,
    types: form.types,
  }
}

function estimatedPressure(
  attacker: MatchProfile,
  defender: MatchProfile,
): number {
  const type = Math.max(
    0.8,
    ...attacker.types.map((t) => getDualTypeEffectiveness(t, defender.types)),
  )
  // Neutral coverage is generally available to Advanced AI, so a natural
  // immunity is not assumed to shut down an entire moveset.
  const strength = Math.max(
    attacker.attack / defender.defense,
    attacker.tech / defender.techDefense,
    attacker.speed / defender.speed,
  )
  return (strength * type ** 0.65) / defender.hp
}

function duelLog(a: MatchProfile, b: MatchProfile): number {
  return Math.log(estimatedPressure(a, b) / estimatedPressure(b, a))
}

function scoreTeamPair(a: MatchProfile[], b: MatchProfile[]): number {
  const matrix = a.map((x) => b.map((y) => duelLog(x, y)))
  const mean = matrix.flat().reduce((sum, x) => sum + x, 0) / 9
  const power = (team: MatchProfile[]) =>
    team.map((x) => x.power).sort((x, y) => x - y)
  const ap = power(a),
    bp = power(b)
  const strengthGap = Math.abs(
    Math.log(ap.reduce((s, x) => s + x, 0) / bp.reduce((s, x) => s + x, 0)),
  )
  const individualGap =
    ap.reduce((s, x, i) => s + Math.abs(Math.log(x / bp[i])), 0) / 3
  // A sweeper with no answer on the opposite roster is more dangerous
  // than an ordinary type advantage against just one member.
  const strongestA = Math.max(...matrix.map((row) => Math.min(...row)))
  const strongestB = Math.max(
    ...b.map((_, j) => Math.min(...matrix.map((row) => -row[j]))),
  )
  const sweeperGap = Math.abs(Math.max(0, strongestA) - Math.max(0, strongestB))
  const leadGap = Math.abs(matrix[0][0])
  return (
    Math.abs(mean) +
    strengthGap * 0.9 +
    individualGap * 0.2 +
    sweeperGap * 0.45 +
    leadGap * 0.15
  )
}

function closestLeads(
  a: MatchProfile[],
  b: MatchProfile[],
): [MatchProfile[], MatchProfile[]] {
  let best = Infinity,
    ai = 0,
    bi = 0
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const score = Math.abs(duelLog(a[i], b[j]))
      if (score < best) {
        best = score
        ai = i
        bi = j
      }
    }
  return [
    [a[ai], ...a.filter((_, i) => i !== ai)],
    [b[bi], ...b.filter((_, i) => i !== bi)],
  ]
}

/** Random six-mon groups preserve roster variety. Partition each group into
 * more comparable sides, then rank the best partition of every group.
 * No full battle, database access or loadout generation in this stage. */
export function shortlistBattleBetsTeams(params: {
  pokemonPool: SeenOption[]
  random?: () => number
  groups?: number
}): ScoredTeams[] {
  const random = params.random ?? Math.random
  const profiles = params.pokemonPool
    .map(buildMatchProfile)
    .filter((p): p is MatchProfile => Boolean(p))
  if (profiles.length < 3) return []
  const candidates: ScoredTeams[] = []
  for (let group = 0; group < (params.groups ?? 24); group++) {
    let best: ScoredTeams | undefined
    const add = (a: MatchProfile[], b: MatchProfile[]) => {
      const [left, right] = closestLeads(a, b)
      const score = scoreTeamPair(left, right)
      if (!best || score < best.score)
        best = {
          teams: [left.map((x) => x.option), right.map((x) => x.option)],
          score,
        }
    }
    if (profiles.length >= 6) {
      const roster: MatchProfile[] = []
      if (group % 2 === 0) {
        // Three comparable pairs, across different random strength tiers.
        // This avoids a team of three early evolutions vs a single sweeper.
        while (roster.length < 6) {
          const available = profiles.filter((p) => !roster.includes(p))
          const anchor = pickRandom(available, random)
          roster.push(anchor)
          const options = pickRandomUnique(
            available.filter((p) => p !== anchor),
            24,
            random,
          )
          options.sort((a, b) => {
            const comparison = (p: MatchProfile) =>
              Math.abs(Math.log(p.power / anchor.power)) +
              Math.abs(duelLog(anchor, p)) * 0.35
            return comparison(a) - comparison(b)
          })
          roster.push(options[0])
        }
      } else roster.push(...pickRandomUnique(profiles, 6, random))
      // Complementary partitions are equivalent, so fix index 0 on one side
      // and randomise the female/male designation after ranking.
      for (let i = 1; i < 5; i++)
        for (let j = i + 1; j < 6; j++) {
          const indices = new Set([0, i, j])
          add(
            roster.filter((_, k) => indices.has(k)),
            roster.filter((_, k) => !indices.has(k)),
          )
        }
    } else {
      add(
        pickRandomUnique(profiles, 3, random),
        pickRandomUnique(profiles, 3, random),
      )
    }
    if (best) {
      const result = best as ScoredTeams
      if (random() < 0.5) result.teams.reverse()
      candidates.push(result)
    }
  }
  return candidates.sort((a, b) => a.score - b.score)
}

/** Rare fallback when the normal draw could not find a close fight:
 * construct three distinct role/type-matched pairs from the same roster. */
function drawComparableTeams(
  pool: SeenOption[],
  random: () => number,
): TeamPair | undefined {
  const remaining = pool
    .map(buildMatchProfile)
    .filter((p): p is MatchProfile => Boolean(p))
  if (remaining.length < 6) return undefined
  const teams: TeamPair = [[], []]
  for (let slot = 0; slot < 3; slot++) {
    const anchor = remaining.splice(
      Math.floor(random() * remaining.length),
      1,
    )[0]
    const score = (p: MatchProfile) => {
      const common = anchor.types.filter((type) =>
        p.types.includes(type),
      ).length
      const typeGap = 1 - common / Math.max(anchor.types.length, p.types.length)
      const roles = (a: MatchProfile) => [
        a.hp,
        a.attack,
        a.defense,
        a.tech,
        a.techDefense,
        a.speed,
      ]
      const a = roles(anchor),
        b = roles(p)
      const statGap =
        a.reduce((sum, n, i) => sum + Math.abs(Math.log(n / b[i])), 0) /
        a.length
      return (
        Math.abs(Math.log(anchor.power / p.power)) +
        statGap * 0.8 +
        typeGap * 0.6 +
        Math.abs(duelLog(anchor, p)) * 0.25
      )
    }
    const alternatives = remaining
      .map((p, index) => ({ index, score: score(p) }))
      .sort((a, b) => a.score - b.score)
    const chosen =
      alternatives[Math.floor(random() * Math.min(3, alternatives.length))]
    const rival = remaining.splice(chosen.index, 1)[0]
    const pair = random() < 0.5 ? [anchor, rival] : [rival, anchor]
    teams[0].push(pair[0].option)
    teams[1].push(pair[1].option)
  }
  return teams
}

function backedSideRates(candidate: BattleBetsCandidate) {
  const n = candidate.simulations
  return {
    female: (candidate.femaleBackedWins ?? 0) / Math.max(1, Math.ceil(n / 2)),
    male: (candidate.maleBackedWins ?? 0) / Math.max(1, Math.floor(n / 2)),
  }
}

function observedBalance(candidate: BattleBetsCandidate): number {
  const rates = backedSideRates(candidate)
  return (
    Math.abs(candidate.femaleWins / Math.max(1, candidate.simulations) - 0.5) +
    Math.abs(rates.female - 0.5) * 0.15 +
    Math.abs(rates.male - 0.5) * 0.15 +
    ((candidate.marginTotal ?? 0) / Math.max(1, candidate.simulations)) * 0.35
  )
}

function competitive(candidate: BattleBetsCandidate): boolean {
  const n = candidate.simulations
  const rates = backedSideRates(candidate)
  return (
    n >= 12 &&
    candidate.femaleWins / n >= 1 / 3 &&
    candidate.femaleWins / n <= 2 / 3 &&
    rates.female >= 1 / 6 &&
    rates.female <= 5 / 6 &&
    rates.male >= 1 / 6 &&
    rates.male <= 5 / 6
  )
}

/** Fixed-return mode does not price probabilities. Screen true battles
 * against the frozen teams, with an independent mirrored orientation every
 * other simulation. Reject mismatches early; spend the remaining budget on
 * verification of close contests instead of 200 additional price samples. */
export async function selectFixedReturnBattleBetsFixture(params: {
  pokemonPool: SeenOption[]
  inventory: Record<string, number>
  random?: () => number
  budget?: number
}): Promise<{
  selected?: BattleBetsCandidate
  simulations: number
  verified: boolean
}> {
  const random = params.random ?? Math.random
  const budget = params.budget ?? 48
  // Keep the normal search at forty and reserve a small second chance.
  let limit = Math.max(12, budget - 8)
  const shortlist = shortlistBattleBetsTeams({
    pokemonPool: params.pokemonPool,
    random,
  })
  const candidates: BattleBetsCandidate[] = []
  let simulations = 0
  const extend = async (candidate: BattleBetsCandidate, count: number) => {
    const before = candidate.simulations
    await addCandidateSimulations({
      candidate,
      count: Math.min(count, before + limit - simulations),
      random,
      symmetric: true,
    })
    simulations += candidate.simulations - before
  }
  const margin = (candidate: BattleBetsCandidate) =>
    (candidate.marginTotal ?? 0) / Math.max(1, candidate.simulations)
  const rate = (candidate: BattleBetsCandidate) =>
    candidate.femaleWins / Math.max(1, candidate.simulations)
  for (
    let attempt = 0;
    attempt < shortlist.length && simulations + 2 <= limit;
    attempt++
  ) {
    const fixture = createBattleBetsFixture({
      ...params,
      random,
      teams: shortlist[attempt].teams,
      balanceRoster: true,
    })
    if (!fixture) continue
    const candidate: BattleBetsCandidate = {
      fixture,
      femaleWins: 0,
      simulations: 0,
      attempt,
    }
    candidates.push(candidate)
    await extend(candidate, 2)
    // Opposite wins or a narrow sweep deserve a second look.
    if (
      (rate(candidate) === 0 || rate(candidate) === 1) &&
      margin(candidate) > 0.13
    )
      continue
    await extend(candidate, 6)
    if (rate(candidate) < 1 / 3 || rate(candidate) > 2 / 3) continue
    await extend(candidate, 12)
    if (competitive(candidate))
      return { selected: candidate, simulations, verified: true }
  }
  // If the budget runs out, only offer a candidate that actually showed
  // competitive evidence. Never fall back to a sweep or wildly skewed sample.
  const eligible = candidates
    .filter(
      (c) =>
        c.simulations >= 6 &&
        rate(c) >= 0.25 &&
        rate(c) <= 0.75 &&
        margin(c) < 0.32 &&
        (c.femaleBackedWins ?? 0) > 0 &&
        (c.maleBackedWins ?? 0) > 0,
    )
    .sort(
      (a, b) =>
        observedBalance(a) - observedBalance(b) ||
        b.simulations - a.simulations,
    )
  let selected = eligible[0]
  if (!selected && budget - simulations >= 6) {
    limit = budget
    const teams = drawComparableTeams(params.pokemonPool, random)
    const fixture =
      teams &&
      createBattleBetsFixture({ ...params, random, teams, balanceRoster: true })
    if (fixture) {
      const candidate: BattleBetsCandidate = {
        fixture,
        femaleWins: 0,
        simulations: 0,
        attempt: shortlist.length,
      }
      await extend(candidate, Math.min(12, budget - simulations))
      if (
        candidate.simulations >= 6 &&
        rate(candidate) >= 0.25 &&
        rate(candidate) <= 0.75 &&
        (candidate.femaleBackedWins ?? 0) > 0 &&
        (candidate.maleBackedWins ?? 0) > 0
      )
        selected = candidate
    }
  }
  return {
    selected,
    simulations,
    verified: Boolean(selected && competitive(selected)),
  }
}
