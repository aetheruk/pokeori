import type { LocationEncounterBarrier } from '@/data/locations'
import type { EncounterQteState } from '@/utilities/pokemon/encounter-qte'
import type { CaptureAimTiming } from '@/utilities/pokemon/capture-timing'
import type { PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import type { WeatherSnapshot } from '@/utilities/weather'
import type { FishingKeepNetEntry } from '@/utilities/fishing/keep-net'
import { SAFARI_ENCOUNTER_TTL_SECONDS } from '@/utilities/pokemon/safari-catch'

export interface EncounterBarrierState {
  config: LocationEncounterBarrier
  active: boolean
  correctAnswers: number
  incorrectAnswersSinceBreak: number
}

export interface EncounterState {
  /** Consecutive catches before this eligible encounter started. */
  catchStreak?: number
  /** Replay the originating wall game instead of replaying the shared catch location. */
  rockSmashGameId?: string
  gridAdventureContext?: {
    encounterId: string
    objectKey: string
    rollSnapshot?: number
  }
  /** A battle already completed successfully before its optional catch session. */
  gridAdventureReturnOutcome?: 'won'
  battleCapturePokemon?: import('@/utilities/pokemon/alpha').BattleCapturePokemon
  namedPokemon?: import('@/data/named-pokemon').NamedPokemonEncounter
  battleCaptureId?: string
  alphaPokemon?: import('@/utilities/pokemon/alpha').AlphaCapturePokemon
  alphaBattleId?: string
  background?: string
  locationSnapshot?: import('@/data/types').Location
  userId: string
  locationId: string
  pokemonId: number
  formId: string
  isShiny: boolean
  rarity?: PokemonRarityId
  gender?: 'male' | 'female' | 'genderless'
  startTime: number
  settlementRevision?: number
  expiry: number
  baseCatchRate: number
  currentCatchRate: number
  questionsAnswered: string[]
  pendingQuestionId?: string
  itemsUsed: string[]
  /** Chosen before entering the encounter, unlike items used during it. */
  encounterItemId?: string
  /** Frozen at encounter start if the player spent a Nature Herb. */
  herbNature?: import('@/data/natures').NatureName
  totalCorrectAnswers?: number
  consecutiveCorrectAnswers?: number
  barrier?: EncounterBarrierState
  fleeRate?: number
  level?: number
  levelRange?: {
    min: number
    max: number
  }
  catchRateModifier?: number
  captureAttempts?: number
  captureTiming?: CaptureAimTiming
  secondChanceUsed?: boolean
  secondChanceModifier?: number
  encounterPool?: {
    speciesId: number
    formId?: string
    chance: number
  }[]
  weather?: WeatherSnapshot
  encounterMode?: 'standard' | 'safari'
  safari?: {
    stage: number
    actions: number
    ballsRemaining: number
    scope?: 'expedition' | 'encounter'
  }
  /** Fishing haul to settle on capture or forfeit on a failed catch. */
  fishingKeepNet?: FishingKeepNetEntry[]
  gatheringMode?: 'headbutt'
  /** Crystal multiplier from matching forms stored in the fishing keep net. */
  fishingCatchCrystalMultiplier?: number

  /** Override the default location activity for synthetic encounters. */
  expeditionActivityType?: 'location' | 'game'
  expeditionActivityId?: string

  activeAbilityId?: string
  activeAbilitySourcePokemonId?: string
  activeAbilitySourceFormId?: string
  activeAbilitySourceLevel?: number
  copiedAbilityId?: string
  lastCorrectOptionIndex?: number
  lastAnswerWasWrong?: boolean
  answerAbilityState?: {
    highlightedOptionIndex?: number
    highlightedUntil?: number
    disabledWrongUntil?: number
  }

  levelModifier?: number
  rewardModifier?: string
  qte?: EncounterQteState
  normalQuestionsSinceLastQte?: number
  abilityEscapeAttempted?: boolean
  specialEncounter?: {
    type: 'silph-scope-ghost'
    requiredItemId: string
    hasRequiredItem: boolean
    failMessage?: string
  }
  chronicle?: {
    expeditionId: string
    expeditionName: string
    balls?: Record<string, number>
  }
}

export function getEncounterActivityReference(state: EncounterState): {
  activityType: 'location' | 'game'
  activityId: string
} {
  if (state.expeditionActivityType && state.expeditionActivityId) {
    return {
      activityType: state.expeditionActivityType,
      activityId: state.expeditionActivityId,
    }
  }

  return {
    activityType: 'location',
    activityId: state.locationId,
  }
}

export function getEncounterRedisTtlSeconds(
  state: Pick<EncounterState, 'encounterMode' | 'expiry'>,
) {
  if (state.encounterMode === 'safari') return SAFARI_ENCOUNTER_TTL_SECONDS
  return Math.max(60, Math.floor((state.expiry - Date.now()) / 1000) + 60)
}
