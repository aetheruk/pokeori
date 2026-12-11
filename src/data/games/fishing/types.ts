import { BaseGameConfig, TaskIcon } from '../shared'
import { LocationReward } from '@/data/types'
import type { TaskCondition } from '@/data/tasks/types'
import type { PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import type { PokemonRarityChances } from '@/utilities/pokemon/rarity-chances'

export type RodType = 'old' | 'good' | 'super'
export type FishingWaterStyle = 'ocean' | 'pond' | 'pool' | 'harbor' | 'rocky-lake'

export interface FishingSceneConfig {
  portraitBackground: string
  landscapeBackground?: string
  waterStyle: FishingWaterStyle
  waterline: {
    portrait: number
    landscape?: number
  }
}

export interface FishingKeepNetRequirement {
  itemId: string
  /** Minimum total quantity across matching item bundles in the keep net. */
  quantity?: number
  /** Minimum occupied matching-item slots, independently of bundle quantity. */
  slots?: number
}

export interface FishingPokemonEntry {
  /** Runtime provenance for a shared replacement unlocked by the keep net. */
  fromKeepNet?: boolean
  /** Disable random Alphas for an authored special fishing target. */
  allowAlpha?: boolean
  speciesId: number
  formId?: string
  requirements?: TaskCondition[]
  rarity?: PokemonRarityId
  rarityChances?: PokemonRarityChances
  weight: number // Relative weight in pool
  symbol?: string // Legacy configuration; bobber markers are selected centrally.
  reactionTime: number // MS window to press hook
  appearTime: { min: number; max: number } // MS range before symbol appears
  time?: 'day' | 'night' // Optional time restriction (Day: 06:00-18:00, Night: 18:00-06:00)
}

export interface FishingItemEntry {
  /** Runtime provenance of a global item-table roll. Local overrides default to common. */
  dropTable?: 'common' | 'rare'
  itemId?: string
  currencyId?: string
  guildId?: string
  /** A reward bundle is a single keep-net object, regardless of quantity. */
  quantity?: number
  weight: number
  symbol?: string // Legacy configuration; ignored by bobber markers.
  reactionTime: number
  appearTime: { min: number; max: number }
  secret?: boolean
}

/** Shared global item catches can be gated by items held in the keep net. */
export interface GlobalFishingItemEntry extends FishingItemEntry {
  /** Rolled once when casting, then persisted as a concrete quantity. */
  quantityRange?: { min: number; max: number }
  keepNetRequirements?: FishingKeepNetRequirement[]
}

export interface FishingRodConfig {
  encounters: {
    chance?: number // Deprecated; the shared keep-net hook balance decides this.
    entries: FishingPokemonEntry[]
  }
  items?: {
    chance?: number // Deprecated; the shared keep-net hook balance decides this.
    entries: FishingItemEntry[]
  }
  // Per-rod catch settings
  levelRange?: { min: number; max: number }
  rarityChances?: PokemonRarityChances
  /** @deprecated Legacy saved content only; no longer affects starting catch odds. */
  catchRateModifier?: number
  timer?: number // Duration for catch attempt in seconds
}

export interface FishingGameConfig extends BaseGameConfig {
  /** Disable random Alphas for an authored special fishing encounter. */
  allowAlpha?: boolean
  gameType: 'fishing'
  settings: {
    /** Tree gathering reuses timing, custom pools, capture and keep-net settlement. */
    gatheringMode?: 'headbutt'
    rods: {
      old?: FishingRodConfig
      good?: FishingRodConfig
      super?: FishingRodConfig
    }
    sky?: string // Sky/top half background for fishing game UI
    scene?: FishingSceneConfig
    fishingSprite?: string // Character/rod sprite
    waterAnimationSpeed?: number // Optional animation speed
    safariCapture?: {
      balls: number
    }
  }
}
