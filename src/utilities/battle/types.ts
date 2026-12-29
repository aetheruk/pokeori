import type { Pokemon } from '@/payload-types'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import type { PokemonTypeName } from '@/data/items'
import type {
  BattleAiProfileId,
  BattleConfig,
  Reward,
  TrainerBattleItemConfig,
} from '@/data/types'
import type { WeatherSnapshot } from '@/utilities/weather'
import type { TerrainType } from '@/data/terrain'
import type { TaskIcon } from '@/data/tasks'
import type { PvpRatingChange } from '@/utilities/battle/pvp-rating'
import type {
  SecondaryStatusEffect,
  SecondaryStatusTrigger,
  MoveContinuousConfig,
} from '@/data/moves/types'

export interface BattleExpeditionProgress {
  expeditionId: string
  expeditionName: string
  currentStep: number
  totalSteps: number
  losses: number
  maxLosses: number
  livesLeft: number
  canFail?: boolean
  status: 'active' | 'ready_to_claim' | 'failed'
  progressed: boolean
  stepIcon?: TaskIcon
}

export type BattleStance = 'power' | 'speed' | 'tech'

export type BattleTurnPhase = 'A' | 'B'

export interface BattleTerrainSnapshot {
  terrain: TerrainType
  label: string
  source?: 'ability' | 'move' | 'power'
  originalTerrain?: TerrainType
  overriddenAtTurn?: number
  overriddenBy?: string
}

export interface StatStages {
  attack: number // -6 to +6
  defense: number
  specialAttack: number
  specialDefense: number
  speed: number
  crit: number // 0 to +3 (crit stage)
  accuracy: number
  evasion: number
}

export type BattleCoreStat =
  | 'attack'
  | 'defense'
  | 'specialAttack'
  | 'specialDefense'
  | 'speed'

export interface BattleShoutBoost {
  turnsRemaining: number
  activatedTurn: number
  appliedStages: Partial<Record<BattleCoreStat, number>>
}

export interface BattlePokemon extends Omit<Pokemon, 'stats'> {
  stats: {
    hp: number
    attack: number
    defense: number
    specialAttack: number
    specialDefense: number
    speed: number
  }
  currentHp: number
  maxHp: number
  /**
   * The owned Pokémon's persisted level before a battle level cap is applied.
   * Battle `level` remains the effective combat level for stat and damage
   * calculations, while rewards use this value for PvE experience.
   */
  actualLevel?: number
  /** Battle-instance-only multiplier applied after normal stat modifiers. */
  battleStatMultiplier?: number
  name: string // Ensure name is always present
  types: string[]
  statStages?: StatStages // Stat modifiers from X-items
  shoutBoost?: BattleShoutBoost
  teraTypeOverride?: PokemonTypeName // Active battle type while Terastallized
  teraTurnsRemaining?: number
  teraActivatedTurn?: number
  teraUsed?: boolean // Whether this Pokemon has used Tera this battle
  /** Natural battle typing underneath a permanent held-item type change. */
  battlePaintbrushOriginalTypes?: string[]
  battleTypeOverride?: string[]
  battleTypeOriginalTypes?: string[]
  battleTypeTurnsRemaining?: number
  rarityBattleState?: {
    entryApplied?: boolean
    baseTypes?: string[]
    extraType?: string
  }
  /** Snapshot of a matching key item in this Pokémon owner's inventory at entry. */
  ownedDenseRarityCrystalId?: string
  zMoveReady?: boolean
  // Mega/Dynamax fields
  isMega?: boolean // Whether this Pokemon is currently Mega Evolved
  megaTurnsRemaining?: number // Legacy field; Mega Evolution no longer expires by turns
  isDynamaxed?: boolean
  dynamaxTurnsRemaining?: number
  dynamaxOriginalMaxHp?: number
  originalFormId?: string // Store original form for reference (e.g., for Mega/Dynamax revert)
  originalHeldItemId?: string | null
  battleAbilityState?: {
    commanderLinkedTo?: string
    consumedShields?: string[]
    zeroToHeroActivated?: boolean
    battleBondActivated?: boolean
    heldItemLost?: boolean
    suppressed?: boolean
    lastIntimidatedOpponent?: string
    lastForewarnedOpponent?: string
    lastBeforeMoveSkipTurn?: number
    beforeAttackTypeChangeActivated?: boolean
    illusionMask?: {
      name: string
      formId?: string
    }
    originalAbility?: string
    originalTransform?: {
      name: string
      formId: string
      types: string[]
      stats: BattlePokemon['stats']
      statStages?: StatStages
      shoutBoost?: BattleShoutBoost
      assignedMoves?: { moveId: string; id?: string | null }[] | null
      battleMoveIds?: string[]
    }
  }
  heldItem?: { id: string; name: string } // Minimal item data for battle logic
  heldItemBattleOnly?: boolean
  disqualifiedByGymRule?: boolean
  consumedHeldItems?: {
    itemId: string
    name: string
    persistent?: boolean
    forceClear?: boolean
  }[]
  pokemonResearchLevel?: number
  observedPreferredStance?: BattleStance
  // Status Effect
  status?: {
    id: string
    counter: number // For things like Bad Poison intensity or Sleep duration
  }
  disabledStance?: {
    stance: BattleStance
    turnsRemaining: number
    appliedTurn?: number
  }
  secondaryStatuses?: BattleSecondaryStatusInstance[]
  isShadow?: boolean
  isRadiant?: boolean
  battleMoveIds?: string[]
  aiMoves?: string[]
  aiMoveLoadout?: string[]
  activeTurnStarted?: number
  moveUsesRemaining?: number
  nextDamageModifier?: {
    percent: number
    remainingUses: number
    sourceMoveName?: string
  }
  nextBerryAccuracyMultiplier?: number
  nextAccuracyBypass?: {
    remainingUses: number
    sourceMoveName?: string
  }
  encoredMove?: {
    moveId: string
    moveName?: string
    turnsRemaining: number
    permanent?: boolean
    source?: 'move' | 'ability'
  }
}

export interface BattleSecondaryStatusInstance {
  id: string
  name: string
  triggers: SecondaryStatusTrigger[]
  effects: SecondaryStatusEffect[]
  sourceSide: 'player' | 'enemy'
  sourcePokemonId?: string
  target: 'pokemon' | 'side' | 'field'
  targetSide?: 'player' | 'enemy'
  remainingTurns?: number
  delayTurns?: number
  reflectedAttack?: boolean
}

export interface BattleMoveLock {
  type: 'charge' | 'continuous' | 'recharge'
  moveId: string
  moveName?: string
  selectedType?: string
  remainingTurns: number
  continuous?: MoveContinuousConfig
  repeatUses?: number
}

export interface BattleItemUsage {
  itemId: string
  turn: number
}

export interface BattleMoveHistoryEntry {
  moveId?: string
  moveName?: string
  side: 'player' | 'enemy'
  pokemonId?: string
  turn: number
  attackType?: string
}

export interface BattleDamageHistoryEntry {
  id: string
  sourceSide: 'player' | 'enemy'
  targetSide: 'player' | 'enemy'
  sourcePokemonId?: string
  targetPokemonId?: string
  moveId?: string
  moveName?: string
  turn: number
  damage: number
  attackType?: string
}

export interface BattleDelayedDamageEntry {
  id: string
  sourceSide: 'player' | 'enemy'
  targetSide: 'player' | 'enemy'
  targetSlot?: 0 | 1
  sourcePokemonId?: string
  moveId: string
  moveName: string
  turnsRemaining: number
  damage: number
  attackType?: string
  isSuperEffective?: boolean
}

// Powers state for tracking special battle mechanics
export interface PowersState {
  stanceWinCharges?: number
  // Moves
  moveUsesRemaining: number // Default 2, configurable
  // Tera
  teraUsesRemaining: number // Default 1 per battle
  // Mega Evolution
  megaUsesRemaining: number // Default 1
  megaEvolved: boolean // Once per battle
  megaTurnsRemaining: number // Legacy field; Mega Evolution lasts until battle end
  megaFormId?: string
  // Z-Move
  zMoveUsesRemaining: number // Default 1
  zMoveUsed: boolean // Once per battle
  // Dynamax
  dynamaxAvailable: boolean // Unlocked after 5 turns
  dynamaxActive: boolean
  dynamaxTurnsRemaining: number // 3 turns
  dynamaxUsesRemaining: number // Default 1
  gigantamaxFormId?: string
  turnsPlayedThisBattle: number // Track for Dynamax unlock
  // Victory Power
  victoryUsesRemaining: number // Default 1
  // Weather Power
  weatherUsesRemaining: number // Default 1
  // Shout Power
  shoutUsesRemaining: number // Default 1
  // Circadian Power
  circadianUsesRemaining: number // Default 1
  dimensionalShift: {
    charges: {
      wins: number
      losses: number
      draws: number
    }
    activeEffect?: {
      type: 'time' | 'space' | 'chaos'
      turnsRemaining: number // For Space Lock? Or just permanent lock?
      // For Chaos, we might need a stored copy of "original stats" or "shuffled stats" if it persists?
      // Logic says "until switched".
      // We can check `isChaosObserved` on pokemon instead? Or store it here.
    }
  }
}

export type BattlePresentationSide = 'player' | 'enemy'

type BattlePresentationEventBase = {
  phase?: BattleTurnPhase
}

export type BattlePresentationEvent =
  | (BattlePresentationEventBase & {
      type: 'attack'
      actorSide: BattlePresentationSide
      targetSide: BattlePresentationSide
      actorIndex: number
      targetIndex: number
      damage: number
      hpAfter: number
      attackType?: string
      moveId?: string
      stance?: BattleStance
      visualTargetSelf?: boolean
      visualMissed?: boolean
      simultaneousGroup?: string
      animateActor?: boolean
      stanceWinner?: boolean
      message: string
    })
  | (BattlePresentationEventBase & {
      type: 'hp-change'
      side: BattlePresentationSide
      pokemonIndex: number
      kind: 'damage' | 'heal'
      amount: number
      hpAfter: number
      simultaneousGroup?: string
      message: string
    })
  | (BattlePresentationEventBase & {
      type: 'message'
      animationCue?: import('./animation-compat/cues').AnimationCue
      message: string
    })
  | (BattlePresentationEventBase & {
      type: 'boost'
      side: BattlePresentationSide
      pokemonIndex: number
      kind: 'shout'
      message: string
    })
  | (BattlePresentationEventBase & {
      type: 'faint'
      side: BattlePresentationSide
      pokemonIndex: number
      hpAfter: number
      formId?: string
      message: string
    })
  | (BattlePresentationEventBase & {
      type: 'switch'
      side: BattlePresentationSide
      fromIndex: number
      toIndex: number
      hpOnEntry: number
      reason: 'voluntary' | 'replacement' | 'lead'
      message: string
    })

export interface BattlePresentation {
  sequenceId: string
  turn: number
  events: BattlePresentationEvent[]
}

export interface PendingBattleMoveSwitch {
  kind: 'self' | 'forced'
  side: BattlePresentationSide
  activeIndex: number
  passStatStages?: StatStages
}

export interface PendingBattleSketch {
  id: string
  name: string
  userId: string
  attackerName?: string
}

export interface BattleState {
  gridAdventureContext?: {
    encounterId: string
    objectKey: string
    rollSnapshot?: number
  }
  battleCapturePokemon?: import('@/utilities/pokemon/alpha').BattleCapturePokemon
  battleCaptureStartedAt?: number
  battleCaptureId?: string
  alphaCapturePokemon?: import('@/utilities/pokemon/alpha').AlphaCapturePokemon
  alphaCaptureStartedAt?: number
  format?: 'single' | 'double'
  /** Ordered active team indexes; null represents an unfilled doubles slot. */
  activePlayerSlots?: [number | null, number | null]
  activeEnemySlots?: [number | null, number | null]
  pendingPlayerReplacementSlots?: number[]
  pendingEnemyReplacementSlots?: number[]
  playerTeam: BattlePokemon[]
  enemyTeam: BattlePokemon[]
  activePlayerIndex: number
  activeEnemyIndex: number
  playerParticipantIndexes?: number[]
  turn: number
  history: BattleLogEntry[]
  presentation?: BattlePresentation
  status: 'ongoing' | 'won' | 'lost' | 'draw'
  pendingPlayerSwitch?: boolean
  pendingPlayerSwitchReason?: 'lead' | 'fainted' | 'move'
  pendingPlayerSwitchStatStages?: StatStages
  pendingMoveSwitches?: PendingBattleMoveSwitch[]
  battleId: string
  /** Unique settlement identity used for durable economy receipts. */
  economyActionId?: string
  background?: string
  playerName: string
  enemyName: string
  rewards?: RewardSummary
  sketchedMoves?: { id: string; name: string }[]
  pendingSketchedMoves?: PendingBattleSketch[]
  moveRewards?: Reward[]
  expeditionProgress?: BattleExpeditionProgress
  expeditionContext?: {
    expeditionId: string
    expeditionName: string
  }
  chronicle?: {
    expeditionId: string
    expeditionName: string
  }
  chronicleInventory?: Record<string, number>
  isEligibleForReplay?: boolean
  isWildBattle?: boolean
  weather?: WeatherSnapshot
  terrain?: BattleTerrainSnapshot
  secondaryStatuses?: BattleSecondaryStatusInstance[]
  playerMoveLock?: BattleMoveLock
  // Battle item tracking
  itemsUsedThisBattle: BattleItemUsage[]
  itemUseModifiers?: {
    player?: number
    enemy?: number
  }
  itemUseAvailabilityModifiers?: {
    player?: number
    enemy?: number
  }
  moveHistory?: {
    /** Each doubles combatant’s latest successful action, including basic attacks. */
    doublesLastSuccessful?: Partial<Record<'player' | 'enemy', Record<string, { moveId?: string }>>>
    lastSuccessful?: {
      player?: BattleMoveHistoryEntry
      enemy?: BattleMoveHistoryEntry
    }
    lastFailed?: {
      player?: BattleMoveHistoryEntry
      enemy?: BattleMoveHistoryEntry
    }
    usedByPokemon?: Record<string, string[]>
    lastFainted?: {
      player?: { turn: number; pokemonId?: string }
      enemy?: { turn: number; pokemonId?: string }
    }
    statLoweredThisTurn?: {
      player?: { turn: number; pokemonId?: string }
      enemy?: { turn: number; pokemonId?: string }
    }
    switchingOut?: {
      player?: { turn: number; pokemonId?: string }
      enemy?: { turn: number; pokemonId?: string }
    }
    damage?: {
      lastTakenByPokemon?: Record<string, BattleDamageHistoryEntry>
      lastTakenBySide?: {
        player?: BattleDamageHistoryEntry
        enemy?: BattleDamageHistoryEntry
      }
    }
  }
  pokemonBattleKOs?: Record<string, number>
  pokemonBattleKOsPersisted?: boolean
  /** Battle-local counters for each persistent owned Pokémon involved. */
  pokemonBattleMetrics?: Record<
    string,
    Partial<{
      superEffectiveHitsLanded: number
      stanceVictories: number
      stanceLosses: number
      battleKOs: number
      timesKOd: number
      movesUsed: number
    }>
  >
  /** Idempotency keys for faint metrics emitted more than once by a turn. */
  pokemonBattleMetricEvents?: Record<string, true>
  pokemonBattleMetricsPersisted?: boolean
  pokemonBattleEvsPersisted?: boolean
  heldItemsSettled?: boolean
  heldItemChargeRewards?: {
    ownerId: string
    pokemonId: string
    itemId: string
    sourceItemId?: string
    quantity: number
  }[]
  delayedDamage?: BattleDelayedDamageEntry[]
  trainerItems?: TrainerBattleItemConfig[]
  trainerItemInitialQuantities?: Record<string, number>
  trainerItemLastUsedTurn?: number
  enemyMoveUsesRemaining?: number
  enemyMoveLock?: BattleMoveLock
  revealedEnemyStance?: BattleStance // From Battle Observer item
  preparedEnemyAttack?: {
    speciesId: number
    formId: string
    stance: BattleStance
  }
  // Powers state
  powers?: PowersState
  // Per-player PVP powers keyed by user id. Perspective states expose the viewer's bucket via `powers`.
  pvpPowers?: Record<string, PowersState>
  pvpMoveUseLimits?: Record<string, number>
  pvpItemUseLimits?: Record<string, number>
  // Legacy Z-Move state retained for older serialized battles.
  zMoveStance?: BattleStance
  enemyZMoveStance?: BattleStance
  // Battle configuration (carried from initial setup)
  config?: {
    itemsPerBattle?: number
    movesPerBattle?: number
    allowedItems?: string[]
    allowSwapping?: boolean
    maxPokemon?: number
    /** Effective player-side combat cap resolved when the battle started. */
    levelCap?: number
    enemyAttackTelegraphChance?: number
    music?: string // Custom background music URL
  }
  dynamicBattleConfig?: BattleConfig
  ai?: {
    version: 1
    profile: BattleAiProfileId
  }
  // PVP
  pvpBattleId?: string
  isPvp?: boolean
  /** Viewer-specific rating change from the terminal ranked PvP result. */
  pvpRatingChange?: PvpRatingChange
  /** Canonical terminal rating changes keyed by participant id. */
  pvpRatingChanges?: Record<string, PvpRatingChange>
  // Trainer Data for VS Screen
  playerTrainer?: {
    name: string
    icon?: string
    banner?: string
    title?: string
  }
  enemyTrainer?: {
    name: string
    icon?: string
    banner?: string
    title?: string
  }
}

export interface BattleLogEntry {
  playerMoveId?: string
  enemyMoveId?: string
  playerMoveTargetSelf?: boolean
  enemyMoveTargetSelf?: boolean
  playerMoveMissed?: boolean
  enemyMoveMissed?: boolean
  playerExecutedAttack?: boolean
  enemyExecutedAttack?: boolean
  turn: number
  phase?: BattleTurnPhase
  playerStance: BattleStance
  enemyStance: BattleStance
  result: 'win' | 'loss' | 'tie'
  damageDealt: number
  damageTaken: number
  playerAttackType?: string
  enemyAttackType?: string
  message: string
}

export interface StanceResult {
  result: 'win' | 'loss' | 'tie'
  damageMultiplier: number
}

export interface BattleInventoryItem {
  itemId: string
  name: string
  quantity: number
  spriteId?: string
  battleEffect: import('@/data/items').BattleEffect
}
