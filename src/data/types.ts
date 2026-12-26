import { TaskCondition, TaskIcon, TaskCardRewardParams } from './tasks/types'
import { StatusEffectId } from './moves/types'
import type { SkillXpConfig } from './skills/xp'
import type { TrainerClassId } from './trainers'
import type { PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import type { PokemonRarityChances } from '@/utilities/pokemon/rarity-chances'
export type { PokemonRarityChances } from '@/utilities/pokemon/rarity-chances'
import type { PokemonTypeName } from './items/types'

export * from './tasks/types'
export * from './moves/types'

export interface LocationEncounter {
  rarityChances?: PokemonRarityChances
  speciesId: number
  formId?: string
  rarity?: PokemonRarityId
  chance: number // 0-100 percentage
  requirements?: TaskCondition[]
  secret?: boolean // If true, locked preview does not reveal requirements
}

export interface LocationEncounterBarrier {
  strength: number
  /** Number of incorrect answers while broken before the barrier returns. */
  regeneration?: number
}

export interface Reward {
  type:
    | 'item'
    | 'pokemon'
    | 'card'
    | 'xp'
    | 'currency'
    | 'task_complete'
    | 'banner'
    | 'icon'
    | 'title'
    | 'increase_max_pokemon'
    | 'increase_max_boxes'
    | 'pokemon_research_xp'
    | 'pokemon_experience'
    | 'active_companion_friendship'
    | 'active_companion_research_xp'
    | 'active_companion_ev'
    | 'expedition_safari_balls'
    | 'expedition_lives'
    | 'guild_membership'
    | 'guild_xp'
    | 'egg'
  targetId?: string | number // Changed: Now used for currency type (e.g. 'crystals')
  skill?: string
  quantity?: number | { min: number; max: number }
  cardDrawParams?: TaskCardRewardParams
  requirements?: TaskCondition[]
  dropChance?: number // 0-100 percentage, defaults to 100 if not specified
  guaranteed?: boolean // If true, reward selection logic should not roll this reward out
  secret?: boolean // If true, shows as "???" in the UI
  suppressExitModal?: boolean // If true, a task_complete reward applies silently.
  label?: string
  icon?: TaskIcon
  isCompanion?: boolean
  pokemonData?: {
    releaseLocked?: boolean
    level?: number
    formId?: string
    ability?: string
    shiny?: boolean
    rarity?: PokemonRarityId
    ivs?: {
      hp?: number
      attack?: number
      defense?: number
      specialAttack?: number
      specialDefense?: number
      speed?: number
    }
    evs?: {
      hp?: number
      attack?: number
      defense?: number
      specialAttack?: number
      specialDefense?: number
      speed?: number
    }
    nature?: string
    ballType?: string
    background?: string
    isShadow?: boolean
    isRadiant?: boolean
    partner?: boolean
    gender?: 'male' | 'female' | 'genderless'
    obtainedMethod?: 'caught' | 'trade' | 'gift' | 'starter' | 'purchased' | 'reward' | 'hatched'
    obtainedRegion?: string
    obtainedLocation?: string
    obtainedSourceId?: string
  }
  eggData?: {
    rarity?: PokemonRarityId
    sourceResearchId?: string
    sourceBackground?: string
    sourceRegion?: string
    sourceLocation?: string
  }
}

// Backwards compatibility alias
export type LocationReward = Reward

export type LocationCategory = string

export interface Location {
  /** Disable random Alphas for an authored special capture encounter. */
  allowAlpha?: boolean
  rarityChances?: PokemonRarityChances
  id: string
  hide?: string
  /** Keep this encounter available to expedition paths without listing it separately in Explore. */
  expeditionOnly?: boolean
  /** Only allow this encounter to start from a matching active Grid Adventure object. */
  gridAdventureOnly?: boolean
  overrides?: string
  name: string
  description: string
  category: LocationCategory
  subCategory?: string
  icon: TaskIcon
  requirements: TaskCondition[]
  criteria?: TaskCondition[]
  /** Replaces the standard research quiz with Safari Bait/Shout choices. */
  encounterMode?: 'standard' | 'safari'
  /** Safari Balls issued for a standalone Safari encounter outside an expedition. */
  safariBallAllowance?: number
  requiredItem?: {
    id: string
    useOnCatch?: boolean
    breakChance?: number // 0-100
  }
  encounters: LocationEncounter[]
  rewards: LocationReward[]
  background?: string // Background image filename (e.g. 'forest.png', 'cave.png')
  /** @deprecated Legacy saved content only; no longer affects starting catch odds. */
  catchRateModifier?: number
  barrier?: LocationEncounterBarrier
  fleeRate?: number // Optional 0-100 chance for the Pokemon to flee after an incorrect answer
  timer?: number // Encounter duration in seconds (default 30)
  levelRange?: { min: number; max: number } // Level range for encounters
  daily?: boolean
  isRandomEvent?: boolean
  keyEncounter?: boolean // If true, encounter abilities cannot replace the configured encounter.
  specialEncounter?: {
    type: 'silph-scope-ghost'
    requiredItemId: string
    failMessage?: string
  }
  music?: string // Optional custom background music URL
  skillXp?: SkillXpConfig
}

export interface BattleEnemy {
  rarityChances?: PokemonRarityChances
  speciesId: number
  formId?: string
  nature?: string
  /** Relative spawn weight for wild encounters; omitted entries default to 1. */
  chance?: number
  level: number | { min: number; max: number }
  name?: string // Optional override
  nameLocked?: boolean
  requirements?: TaskCondition[]
  ivs?: {
    hp?: number
    attack?: number
    defense?: number
    specialAttack?: number
    specialDefense?: number
    speed?: number
  }
  evs?: {
    hp?: number
    attack?: number
    defense?: number
    specialAttack?: number
    specialDefense?: number

    speed?: number
  }
  shiny?: boolean
  rarity?: PokemonRarityId
  initialStatus?: StatusEffectId
  heldItemId?: string
  aiMoves?: string[]
  /** Pin this enemy's Alpha state instead of using the ordinary Alpha roll. */
  isAlpha?: boolean
  /** Override the ordinary +5 levels for an authored Alpha. */
  alphaLevelBonus?: number
  isShadow?: boolean
  isRadiant?: boolean
  gender?: 'male' | 'female' | 'genderless'
}

export interface GemDropTier {
  min: number
  max: number
  dropRate: number // 0-100 percentage
}

export interface GemRewardConfig {
  base?: GemDropTier
  shining?: GemDropTier
  pristine?: GemDropTier
}

export interface TrainerBattleItemConfig {
  itemId: string
  quantity?: number
}

export type BattleAiProfileId = 'wild' | 'trainer' | 'advanced' | 'boss'

export interface BattleConfig {
  /** Singles remain the default for existing authored battles. */
  format?: 'single' | 'double'
  rarityChances?: PokemonRarityChances
  id: string
  hide?: string
  overrides?: string
  dynamicOpponent?: 'rival'
  rivalLevel?: number
  trainerClassId?: TrainerClassId
  trainerName?: string
  /** Optional authored dialogue shown on the result screen after a win. */
  winMessage?: string
  /** Optional authored dialogue shown on the result screen after a loss. */
  loseMessage?: string
  name: string
  description: string
  category: string
  subCategory?: string
  icon: TaskIcon
  background: string
  title?: string // If set, triggers VS animation with this title text/id
  requirements: TaskCondition[]
  criteria?: TaskCondition[]
  enemyTeam: BattleEnemy[]
  trainerItems?: TrainerBattleItemConfig[]
  rewards: LocationReward[]
  /** Rewards granted only if the post-battle capture succeeds. */
  captureRewards?: Reward[]
  /** Later victories offer another capture attempt, but no battle payout. */
  firstWinRewardsOnly?: boolean
  levelCap?: number // Optional level cap for player?
  /** Player Battle Team members with these types cannot enter this battle. */
  bannedPlayerTypes?: PokemonTypeName[]
  /** Each participating player Pokemon must have at least one of these types. */
  allowedPlayerTypes?: PokemonTypeName[]
  /** Alternative to the allowed-player-types gate; not shown in the battle rules. */
  allowedPlayerTypeExceptionAbilityId?: string
  allowedPlayerTypeExceptionItemId?: string
  /** Battle-floor effect applied to every player Pokemon when the battle starts. */
  playerTeamInitialStatus?: StatusEffectId
  maxPokemon: number // Required, 1-6
  itemsPerBattle?: number // Optional hard cap against the Trainer skill item-use limit
  allowedItems?: string[] // Item IDs allowed in battle, empty = all battle items
  allowSwapping?: boolean // Whether Pokemon swapping is allowed (default: true)
  aiProfile?: BattleAiProfileId // Optional enemy AI difficulty override
  /** Optional 1-5 trainer stat-quality tier used by VS Seeker battles. */
  enemyDifficulty?: number
  enemyAttackTelegraphChance?: number // 1-100 chance to prepare the next enemy stance when the player ends a turn below half HP
  isWildBattle?: boolean // Whether this is a random encounter (pick one Pokemon from enemyTeam)
  /** Disable random Alphas for an authored special wild encounter. */
  allowAlpha?: boolean
  /** Offer a post-victory capture for non-standard variants in this wild encounter. */
  allowVariantCatches?: boolean
  // Limit Overrides
  movesPerBattle?: number // Optional per-Pokemon hard cap against the Trainer skill move-use limit
  enemyMovesPerBattle?: number // Optional per-enemy-Pokemon override for enemy TM/manual AI move uses
  teraUsesPerBattle?: number // Default 1
  dynamaxPerBattle?: number // Default 1
  megaEvolutionsPerBattle?: number // Default 1
  zMovesPerBattle?: number // Default 1
  victoryUses?: number // Number of times Victory Power can be used (default 1)
  weatherUses?: number // Number of times Weather Control can be used (default 1)
  shoutsPerBattle?: number // Number of times Shouts can be used (default 1)
  circadianUses?: number // Number of times Circadian Power can be used (default 1)
  gemConfig?: GemRewardConfig
  pvp?: boolean
  pvp_type?: 'friendly' | 'ranked'
  daily?: boolean
  isRandomEvent?: boolean
  disableRewards?: boolean
  /** Prevent currency deductions when the player loses this battle. */
  disableLossPayout?: boolean
  /** Only allow this battle to start from a matching active Grid Adventure object. */
  gridAdventureOnly?: boolean
  disableCandyRewards?: boolean
  generatedXpMultiplier?: number
  music?: string // Optional custom background music URL
  skillXp?: SkillXpConfig
}

export interface ResearchConfig {
  id: string
  hide?: string
  name: string
  description: string
  category: string
  subCategory?: string
  type:
    'whos-that-pokemon' | 'quick-identify' | 'pokemon-snap' | 'cry-recognition' | 'research-compare'
  icon: TaskIcon
  requirements: TaskCondition[]
  criteria?: TaskCondition[]
  rewards: LocationReward[] // Uses existing reward system
  overrides?: string
  skillXp?: SkillXpConfig

  // Game-specific settings
  settings: {
    pokemonPool?: number[] // Species IDs for correct answers (empty = all)
    optionsPool?: number[] // Additional species IDs to show as wrong options (empty = show all)
    timeLimit?: number // Seconds for timed games
    winRate?: number // Number of correct identifications needed to win
    successThreshold?: number // For reaction-based games (ms)
    maxPokemonShown?: number // For compare games: 2-6 (default 2)
    comparisonOperator?: (
      | 'height'
      | 'weight'
      | 'hp'
      | 'attack'
      | 'defense'
      | 'specialAttack'
      | 'specialDefense'
      | 'speed'
    )[] // Stats to include in comparison pool
    death?: boolean // If true, game ends on first wrong answer
    lose_points?: number // Points to lose on wrong answer
  }
  background?: string
  isRandomEvent?: boolean
}
