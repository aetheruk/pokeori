// Main games index - exports all game types and configs

// Shared types
export * from './shared'
export * from './grid-tiles'
import { SpriteConfig, ParallaxLayer } from './shared'

// Silhouette game (whos-that-pokemon)
export * from './silhouette/types'
export { silhouetteEntries as silhouetteGames } from './silhouette'

// Identify game (quick-identify)
export * from './identify/types'
export { identifyEntries as identifyGames } from './identify'

// Snap game (pokemon-snap)
export * from './snap/types'
export { snapEntries as snapGames } from './snap'

// Cry game (cry-recognition)
export * from './cry/types'
export { cryEntries as cryGames } from './cry'

// Compare game (research-compare)
export * from './compare/types'
export { compareEntries as compareGames } from './compare'

// Shared Grid Puzzle game and its authored rulesets
export * from './grid-puzzle'
export * from './rock-push/types'

// Run game (endless runner)
export * from './run/types'
export { runGames } from './run'

// Flap game (flappy bird)
export type { FlapGameConfig } from './flap/types'
export { basicEntries as flapGames } from './flap'

// Surf game (portrait obstacle course)
export type {
  SurfGameConfig,
  SurfGameSettings,
  SurfObstacleConfig,
} from './surf/types'
export { surfGames } from './surf'

// Slot game (slot-machine)
export type { SlotGameConfig, SlotGameSettings, SlotSymbol, SlotPayline } from './slots/types'
export { slotGames } from './slots'

// Pachinko game
export type { PachinkoGameConfig } from './pachinko/types'
export { pachinkoGames } from './pachinko'

export type { CoinPusherGameConfig, CoinPusherSettings } from './coin-pusher/types'
export { coinPusherGames } from './coin-pusher'

// UFO Catcher game
export type {
  UfoCatcherGameConfig,
  UfoCatcherPlacedPrize,
  UfoCatcherPrizeTier,
  UfoCatcherPublicAttempt,
  UfoCatcherSettings,
} from './ufo-catcher/types'
export { ufoCatcherGames } from './ufo-catcher'

// Prize Wheel game
export type { PrizeWheelGameConfig } from './prize-wheel/types'
export { chanseyEntries as prizeWheelGames } from './prize-wheel'

// Fishing game
export type {
  FishingGameConfig,
  FishingKeepNetRequirement,
  GlobalFishingItemEntry,
  RodType,
  FishingRodConfig,
} from './fishing/types'
export { fishingGames } from './fishing'

// Match-3 game
export type { Match3GameConfig, Match3GameSettings, Match3Crystal } from './match3/types'
export { match3Games } from './match3'

// Spelling game
export type { SpellingConfig, SpellingSettings } from './spelling/types'
export { spellingEntries as spellingGames } from './spelling'

// Sliding Puzzle game
export type { SlidingPuzzleConfig, SlidingPuzzleSettings } from './sliding-puzzle/types'
export { slidingPuzzleGames } from './sliding-puzzle'

// Rhythm game
export type { RhythmConfig, RhythmGameSettings, RhythmIcon } from './rhythm/types'
export { rhythmEntries as rhythmGames } from './rhythm'

// Sinnoh Underground-style excavation game
export type {
  UndergroundMiningConfig,
  UndergroundMiningLootEntry,
  UndergroundMiningLootItem,
  UndergroundMiningSettings,
  UndergroundMiningTool,
} from './underground-mining/types'
export { undergroundMiningGames } from './underground-mining'

// TCG Inspection game
export type {
  TcgInspectionGameConfig,
  TcgInspectionGameSettings,
  TcgInspectionQuestionType,
} from './tcg-inspection/types'
export { tcgInspectionGames } from './tcg-inspection'

// TCG Battle game
export type { TcgBattleGameConfig, TcgBattleGameSettings } from './tcg-battle/types'
export { tcgBattleGames } from './tcg-battle'

// Field Observation game
export type {
  FieldObservationConfig,
  FieldObservationSettings,
  FieldObservationPokemonPoolEntry,
} from './field-observation/types'
export { fieldObservationGames } from './field-observation'

// Voltorb Grid ruleset types remain exported for the ruleset renderer.
export type {
  VoltorbGridGameConfig,
  VoltorbGridPosition,
  VoltorbGridProtectedPokemon,
  VoltorbGridSettings,
  VoltorbGridVoltorb,
} from './voltorb-grid'

// Diglett Tunnel Tap game
export type { DiglettTunnelTapGameConfig, DiglettTunnelTapSettings } from './diglett-tunnel-tap'
export { diglettTunnelTapGames } from './diglett-tunnel-tap'

// Magnemite Circuit game
export type {
  MagnemiteCircuitGameConfig,
  MagnemiteCircuitPosition,
  MagnemiteCircuitSettings,
  MagnemiteCircuitTile,
  MagnemiteCircuitTileType,
  MagnemiteCircuitTarget,
  MagnemiteCircuitChargeSettings,
} from './magnemite-circuit'
export { magnemiteCircuitGames } from './magnemite-circuit'

// Rock Tunnel Echo Map game
export type {
  RockTunnelEchoMapGameConfig,
  RockTunnelEchoMapSettings,
  RockTunnelEchoPosition,
} from './rock-tunnel-echo-map'

// Art Academy game
export type { ArtAcademyGameConfig, ArtAcademySettings } from './art-academy'
export { artAcademyGames } from './art-academy'

// Procedure Order game
export type {
  ProcedureOrderCard,
  ProcedureOrderGameConfig,
  ProcedureOrderSettings,
} from './procedure-order'
export { procedureOrderGames } from './procedure-order'

export type { BattleBetsGameConfig, BattleBetsSettings } from './battle-bets/types'
export { battleBetsGames } from './battle-bets'

// Brick Breaker game
export type {
  BrickBreakerGameConfig,
  BrickBreakerGameSettings,
} from './brick-breaker/types'
export { brickBreakerGames } from './brick-breaker'

// Onix Snake game
export * from './snake/types'
export { snakeGames } from './snake'

// All games combined (useful for explore-list)
import { silhouetteEntries as silhouetteGames } from './silhouette'
import { identifyEntries as identifyGames } from './identify'
import { snapEntries as snapGames } from './snap'
import { cryEntries as cryGames } from './cry'
import { compareEntries as compareGames } from './compare'
import { gridPuzzleGames } from './grid-puzzle'
import { runGames } from './run'
import { basicEntries as flapGames } from './flap'
import { surfGames } from './surf'
import { slotGames } from './slots'
import { pachinkoGames } from './pachinko'
import { coinPusherGames } from './coin-pusher'
import { ufoCatcherGames } from './ufo-catcher'
import { chanseyEntries as prizeWheelGames } from './prize-wheel'
import { fishingGames } from './fishing'
import { match3Games } from './match3'
import { spellingEntries as spellingGames } from './spelling'
import { slidingPuzzleGames } from './sliding-puzzle'
import { rhythmEntries as rhythmGames } from './rhythm'
import { undergroundMiningGames } from './underground-mining'
import { tcgInspectionGames } from './tcg-inspection'
import { tcgBattleGames } from './tcg-battle'
import { fieldObservationGames } from './field-observation'
import { diglettTunnelTapGames } from './diglett-tunnel-tap'
import { magnemiteCircuitGames } from './magnemite-circuit'
import { artAcademyGames } from './art-academy'
import { procedureOrderGames } from './procedure-order'
import { battleBetsGames } from './battle-bets'
import { brickBreakerGames } from './brick-breaker'
import { snakeGames } from './snake'
import { rockSmashGames } from './rock-smash'
import { towerDefenceGames } from './tower-defence'
import { mazeChaseGames } from './maze-chase'
import { survivalGames } from './survival'
import { ringBattleGames } from './ring-battle'
import { autoChessGames } from './auto-chess'
export * from './ring-battle/types'
import { pinballGames } from './pinball'
export * from './pinball/types'
export * from './survival/types'
export * from './maze-chase/types'
export * from './tower-defence/types'
import type { BaseGameConfig } from './shared'

export type GameType =
  | 'silhouette'
  | 'identify'
  | 'snap'
  | 'cry'
  | 'compare'
  | 'grid-puzzle'
  | 'run'
  | 'flap'
  | 'surf'
  | 'slots'
  | 'pachinko'
  | 'coin-pusher'
  | 'ufo-catcher'
  | 'prize-wheel'
  | 'fishing'
  | 'match3'
  | 'spelling'
  | 'sliding-puzzle'
  | 'rhythm'
  | 'underground-mining'
  | 'tcg-inspection'
  | 'tcg-battle'
  | 'field-observation'
  | 'diglett-tunnel-tap'
  | 'magnemite-circuit'
  | 'art-academy'
  | 'procedure-order'
  | 'battle-bets'
  | 'brick-breaker'
  | 'snake'
  | 'rock-smash'
  | 'tower-defence'
  | 'maze-chase'
  | 'survival'
  | 'pinball'
  | 'ring-battle'
  | 'auto-chess'

export type FieldResearchGameType = Extract<GameType, 'field-observation'>
export type MiniGameType = Exclude<GameType, FieldResearchGameType>

// Unified settings type that covers all game settings
export interface GameSettings {
  scoreRewards?: import('./shared').VerifiedScoreRewards
  autoChess?: import('./auto-chess').AutoChessSettings
  ringBattle?: import('./ring-battle/types').RingBattleSettings
  pinball?: import('./pinball/types').PinballSettings
  survival?: import('./survival/types').SurvivalSettings
  mazeChase?: import('./maze-chase/types').MazeChaseSettings
  towerDefence?: import('./tower-defence/types').TowerDefenceSettings
  target?: number
  targetMissMessage?: string
  pokemonPool?: any[]
  itemPool?: string[]
  optionsPool?: number[]
  optionCount?: number
  timeLimit?: number
  winRate?: number | { min: number; max: number }
  successThreshold?: number
  // Shared Grid Puzzle ruleset selector
  variant?: import('./grid-puzzle').GridPuzzleVariant
  maxPokemonShown?: number
  comparisonOperator?: (
    | 'height'
    | 'weight'
    | 'hp'
    | 'attack'
    | 'defense'
    | 'specialAttack'
    | 'specialDefense'
    | 'speed'
  )[]
  death?: boolean
  lose_points?: number
  // Rock Push specific
  sideWallEdges?: ('left' | 'right')[]
  playerStart?: import('./rock-push/types').RockPushPosition
  startScreen?: string
  boulders?: import('./rock-push/types').RockPushPosition[]
  holes?: import('./rock-push/types').RockPushPosition[]
  barriers?: import('./rock-push/types').RockPushPosition[]
  ice?: import('./rock-push/types').RockPushPosition[]
  winTiles?: import('./rock-push/types').RockPushExit[]
  teleporters?: import('./rock-push/types').RockPushTeleporter[]
  screens?: import('./rock-push/types').RockPushScreenConfig[]
  prizes?: import('./rock-push/types').RockPushPrizeSquare[]
  maxMoves?: number
  winCondition?: import('./rock-push/types').RockPushWinCondition
  invisibleMaze?: boolean
  pushablePokemonFormId?: string
  boulderSprite?: string
  barrierSprite?: string
  floorSprite?: string
  iceSprite?: string
  holeSprite?: string
  winTileSprite?: string
  teleporterSprite?: string
  playerSprite?: string
  playerIconId?: string
  flashCompanionFormId?: string
  // Run game specific
  winScore?: number
  speed?: number
  sprite?: string | SpriteConfig
  player?: SpriteConfig
  jumpSprite?: string | SpriteConfig
  enemySprite?: string | SpriteConfig
  steeringSpeed?: number
  maxSpeed?: number
  acceleration?: number
  obstacleFrequency?: { min: number; max: number }
  obstacles?: Array<
    | import('./surf/types').SurfObstacleConfig
    | import('./snake/types').SnakeObstacle
  >
  obstacleSprite?: string
  aerialObstacleSprite?: string
  parallaxLayers?: ParallaxLayer[]
  scene?: import('./shared').SideScrollerSceneConfig | import('./fishing/types').FishingSceneConfig
  spawnRate?: { min: number; max: number }
  obstacleHeight?: number
  obstacleWidth?: number
  // Slot game specific
  symbols?: import('./slots/types').SlotSymbol[]
  paytable?: import('./slots/types').SlotPayline[]
  cost?: {
    currencyType:
      | 'crystals'
      | 'mega-shards'
      | 'pokedollars'
      | 'fun-tokens'
      | 'battle-points'
      | 'berry-powder'
      | 'prof-scrip'
      | 'league-ticket'
    amount: number
  }
  machineTheme?: 'classic' | 'modern' | 'neon'
  background?: string
  // Prize Wheel specific
  slots?: import('./prize-wheel/types').PrizeWheelSlot[]
  spinTime?: { min: number; max: number }
  showSlotLabels?: boolean
  // Pachinko specific
  board?: import('./pachinko/types').PachinkoBoard
  payout?: import('./coin-pusher/types').CoinPusherSettings['payout']
  prizePool?: import('./coin-pusher/types').CoinPusherPrize[]
  bubbleChance?: number
  maxBubbles?: number
  ballRadius?: number
  ballBounciness?: number
  gravityScale?: number
  // UFO Catcher specific
  xTravelMs?: number
  yTravelMs?: number
  gripCurveExponent?: number
  tiers?: import('./ufo-catcher/types').UfoCatcherPrizeTier[]
  // Fishing specific
  rods?: {
    old?: import('./fishing/types').FishingRodConfig
    good?: import('./fishing/types').FishingRodConfig
    super?: import('./fishing/types').FishingRodConfig
  }
  sky?: string
  fishingSprite?: string
  gatheringMode?: 'headbutt'
  waterAnimationSpeed?: number
  safariCapture?: {
    balls: number
  }
  // Match-3 specific
  gridSize?: { cols: number; rows: number } | number
  crystalTypes?: import('./match3/types').Match3Crystal[]
  pointsPerMatch?: number
  cascadeMultiplier?: number
  endless?: {
    enabled: boolean
    milestones: import('./run/types').EndlessMilestone[]
    repeatingRewards?: import('./run/types').EndlessRepeatingReward[]
  }
  // Spelling specific
  missingLetters?: number
  extraLetters?: number
  // Sliding Puzzle specific
  image?: string
  shuffleMoves?: number
  // Rhythm game specific
  icons?: import('./rhythm/types').RhythmIcon[]
  // Underground mining specific
  awardLoot?: boolean
  treasureCount?: { min: number; max: number }
  lootPool?: import('./underground-mining/types').UndergroundMiningLootEntry[]
  wallStressLimit?: number
  toolStress?: import('./underground-mining/types').UndergroundMiningSettings['toolStress']
  bedrockChance?: number
  // TCG Inspection specific
  allowedSetIds?: string[]
  allowedRarities?: string[]
  questionTypes?: import('./tcg-inspection/types').TcgInspectionQuestionType[]
  packSize?: number
  requiredAnswers?: number
  rounds?: number
  studySeconds?: number
  lives?: number
  previewSeconds?: number
  pointsPerCorrect?: number
  // TCG Battle specific
  requiredSeries?: string
  opponentDeckCardIds?: string[]
  opponentEnergyType?: import('@/utilities/tcg/tcg-battle').TcgBattleEnergyType
  battleMode?: 'pve' | 'pvp'
  matchmakingModes?: Array<'friendly' | 'quick'>
  themeColour?: string
  // Field Observation specific
  levelRange?: { min: number; max: number }
  answerTimeLimit?: number | { min: number; max: number }
  difficulty?: number
  itemDrops?: import('./field-observation/types').FieldObservationItemDrop[]
  // Voltorb Grid specific
  exit?: import('./voltorb-grid').VoltorbGridPosition
  walls?: import('./voltorb-grid').VoltorbGridPosition[]
  debris?: import('./voltorb-grid').VoltorbGridPosition[]
  voltorbs?: import('./voltorb-grid').VoltorbGridVoltorb[]
  protectedPokemon?: import('./voltorb-grid').VoltorbGridProtectedPokemon[]
  requiredCleared?: number
  maxDischarges?: number
  // Diglett Tunnel Tap specific
  targetScore?: number
  spawnIntervalMs?: number
  visibleMs?: number
  diglettScore?: number
  dugtrioPenalty?: number
  hazardPokemonId?: string
  maxLives?: number
  // Magnemite Circuit specific
  source?: import('./magnemite-circuit').MagnemiteCircuitPosition
  targets?: import('./magnemite-circuit').MagnemiteCircuitTarget[]
  tiles?: import('./magnemite-circuit').MagnemiteCircuitTile[]
  charge?: import('./magnemite-circuit').MagnemiteCircuitChargeSettings
  maxRotations?: number
  // Rock Tunnel Echo Map specific
  revealDurationMs?: number
  light?: boolean
  // Art Academy specific
  formId?: string
  paletteSize?: number
  // Procedure Order specific
  cards?: import('./procedure-order').ProcedureOrderCard[]
  maxSubmissions?: number
  buyIn?: number
  houseEdge?: number
  fixedOdds?: number
  minimumBaseStatTotal?: number
  maximumSpeciesId?: number
  matchmakingSimulationBudget?: number
  simulationCount?: number
  minimumWinChance?: number
  maximumWinChance?: number
  // Brick Breaker specific
  playfield?: import('./brick-breaker/types').BrickBreakerGameSettings['playfield']
  layout?: string[]
  brickPokemonIds?: string[]
  brickGap?: number
  boardPadding?: number
  boardTop?: number
  paddle?: import('./brick-breaker/types').BrickBreakerGameSettings['paddle']
  ball?: import('./brick-breaker/types').BrickBreakerGameSettings['ball']
  pointsPerHit?: number
  rewardLifetimeMs?: number
  // Snake specific
  initialLength?: number
  initialPosition?: import('./snake/types').SnakePosition
  initialHeading?: number
  segmentSpacing?: number
  moveSpeed?: number
  speedUpEvery?: number
  speedUpBy?: number
  turnRate?: number
  headRadius?: number
  boundaryRadius?: number
  bodyRadius?: number
  foodRadius?: number
  rewardRadius?: number
  minimumSpawnDistance?: number
  foodScore?: number
  wrapBoundaries?: boolean
  sprites?: import('./snake/types').SnakeGameSettings['sprites']
}

export interface GameItem extends BaseGameConfig {
  gameType: GameType
  settings: GameSettings
}

export const allGames: GameItem[] = [
  ...silhouetteGames.map((g) => ({ ...g, gameType: 'silhouette' as const })),
  ...identifyGames.map((g) => ({ ...g, gameType: 'identify' as const })),
  ...snapGames.map((g) => ({ ...g, gameType: 'snap' as const })),
  ...cryGames.map((g) => ({ ...g, gameType: 'cry' as const })),
  ...compareGames.map((g) => ({ ...g, gameType: 'compare' as const })),
  ...gridPuzzleGames,
  ...runGames.map((g) => ({ ...g, gameType: 'run' as const })),
  ...flapGames.map((g) => ({ ...g, gameType: 'flap' as const })),
  ...surfGames.map((g) => ({ ...g, gameType: 'surf' as const })),
  ...slotGames.map((g) => ({ ...g, gameType: 'slots' as const })),
  ...pachinkoGames.map((g) => ({ ...g, gameType: 'pachinko' as const })),
  ...coinPusherGames,
  ...ufoCatcherGames.map(
    (g) =>
      ({ ...g, gameType: 'ufo-catcher' as const }) as unknown as GameItem,
  ),
  ...prizeWheelGames.map((g) => ({ ...g, gameType: 'prize-wheel' as const })),
  ...fishingGames.map((g) => ({ ...g, gameType: 'fishing' as const })),
  ...match3Games.map((g) => ({ ...g, gameType: 'match3' as const })),
  ...spellingGames.map((g) => ({ ...g, gameType: 'spelling' as const })),
  ...slidingPuzzleGames.map((g) => ({ ...g, gameType: 'sliding-puzzle' as const })),
  ...rhythmGames.map((g) => ({ ...g, gameType: 'rhythm' as const })),
  ...undergroundMiningGames.map((g) => ({ ...g, gameType: 'underground-mining' as const })),
  ...tcgInspectionGames.map((g) => ({ ...g, gameType: 'tcg-inspection' as const })),
  ...tcgBattleGames.map((g) => ({ ...g, gameType: 'tcg-battle' as const })),
  ...fieldObservationGames.map((g) => ({ ...g, gameType: 'field-observation' as const } as unknown as GameItem)),
  ...diglettTunnelTapGames.map((g) => ({ ...g, gameType: 'diglett-tunnel-tap' as const })),
  ...magnemiteCircuitGames.map((g) => ({ ...g, gameType: 'magnemite-circuit' as const })),
  ...artAcademyGames.map((g) => ({ ...g, gameType: 'art-academy' as const })),
  ...procedureOrderGames.map((g) => ({ ...g, gameType: 'procedure-order' as const })),
  ...battleBetsGames.map((g) => ({ ...g, gameType: 'battle-bets' as const })),
  ...brickBreakerGames.map((g) => ({ ...g, gameType: 'brick-breaker' as const })),
  ...snakeGames.map((g) => ({ ...g, gameType: 'snake' as const })),
  ...rockSmashGames,
  ...towerDefenceGames,
  ...mazeChaseGames,
  ...survivalGames,
  ...pinballGames,
  ...ringBattleGames,
  ...autoChessGames,
]

export const fieldResearchGames = allGames.filter(
  (game): game is GameItem & { gameType: FieldResearchGameType } =>
    game.gameType === 'field-observation',
)

export const miniGames = allGames.filter(
  (game): game is GameItem & { gameType: MiniGameType } =>
    game.gameType !== 'field-observation',
)

const GAME_BY_ID = new Map<string, GameItem>(
  allGames.map((game) => [game.id, game]),
)

export function getGameById(
  id: string | null | undefined,
): GameItem | undefined {
  if (!id) return undefined
  return GAME_BY_ID.get(id)
}
