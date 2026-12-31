import type { BattleState } from '@/utilities/battle/types'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'

export type BattleBetsSide = 'female' | 'male'

export interface BattleBetsPokemonPreview {
  speciesId: number
  formId: string
  name: string
  level: number
  types: string[]
  heldItemId?: string
  isShadow: boolean
}

export interface BattleBetsTeamPreview {
  trainerName: string
  trainerSpriteId: 'rocket-grunt-f' | 'rocket-grunt-m'
  pokemon: BattleBetsPokemonPreview[]
  trainerItemId?: string
}

export interface BattleBetsPublicState {
  gameId: string
  sessionId: string
  tokenBalance: number
  phase: 'inspect' | 'battle' | 'result'
  femaleTeam: BattleBetsTeamPreview
  maleTeam: BattleBetsTeamPreview
  femaleOdds: number
  maleOdds: number
  /** Gross multiplier, frozen for new fixed-return sessions. */
  fixedOdds?: number
  pricingPending?: boolean
  selectedSide?: BattleBetsSide
  stake?: number
  potentialPayout?: number
  won?: boolean
  payout?: number
  rewardSummary?: RewardSummary
  battle?: BattleState
  createdAt: number
  expiresAt: number
}

export function constrainBattleBetsWinChance(params: {
  femaleWinChance: number
  minimumWinChance: number
  maximumWinChance: number
}): number {
  if (
    !Number.isFinite(params.femaleWinChance) ||
    !Number.isFinite(params.minimumWinChance) ||
    !Number.isFinite(params.maximumWinChance)
  ) {
    return 0.5
  }

  const minimum = Math.max(params.minimumWinChance, 1 - params.maximumWinChance)
  const maximum = Math.min(params.maximumWinChance, 1 - params.minimumWinChance)
  if (minimum > maximum) return 0.5

  return Math.max(minimum, Math.min(maximum, params.femaleWinChance))
}

export function calculateBattleBetsDecimalOdds(params: {
  selectedProbability: number
  houseEdge: number
}): number {
  if (
    !Number.isFinite(params.selectedProbability) ||
    !Number.isFinite(params.houseEdge) ||
    params.selectedProbability <= 0
  ) {
    return 0
  }

  return Math.max(0, (1 - params.houseEdge) / params.selectedProbability)
}

export function calculateBattleBetsPayout(params: {
  stake: number
  selectedProbability: number
  houseEdge: number
}): number {
  if (
    !Number.isFinite(params.stake) ||
    !Number.isFinite(params.selectedProbability) ||
    !Number.isFinite(params.houseEdge) ||
    params.stake <= 0 ||
    params.selectedProbability <= 0
  ) {
    return 0
  }

  return Math.max(
    0,
    Math.floor(
      params.stake *
        calculateBattleBetsDecimalOdds({
          selectedProbability: params.selectedProbability,
          houseEdge: params.houseEdge,
        }),
    ),
  )
}

export function calculateBattleBetsFixedPayout(params: {
  stake: number
  fixedOdds: number
  won?: boolean
}): number {
  if (
    params.won === false ||
    !Number.isSafeInteger(params.stake) ||
    params.stake <= 0 ||
    !Number.isFinite(params.fixedOdds) ||
    params.fixedOdds < 1
  )
    return 0
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.floor(params.stake * params.fixedOdds),
  )
}

export function calculateBattleBetsSettlement(params: {
  won: boolean
  stake: number
  selectedProbability: number
  houseEdge: number
}): number {
  if (!params.won) return 0
  return calculateBattleBetsPayout(params)
}

export function mirrorBattleBetsBattleState(state: BattleState): BattleState {
  const playerId = String(state.playerTeam[0]?.user || 'battle-bets-player')
  const enemyId = String(state.enemyTeam[0]?.user || 'battle-bets-enemy')

  return {
    ...state,
    playerTeam: state.enemyTeam,
    enemyTeam: state.playerTeam,
    activePlayerIndex: state.activeEnemyIndex,
    activeEnemyIndex: state.activePlayerIndex,
    playerName: state.enemyName,
    enemyName: state.playerName,
    playerTrainer: state.enemyTrainer,
    enemyTrainer: state.playerTrainer,
    powers: state.pvpPowers?.[enemyId] ?? state.powers,
    pvpPowers: state.pvpPowers
      ? {
          ...state.pvpPowers,
          [playerId]: state.pvpPowers[playerId],
          [enemyId]: state.pvpPowers[enemyId],
        }
      : undefined,
  }
}

export function getBattleBetsFallbackWinner(params: {
  femaleRemainingHp: number
  femaleMaximumHp: number
  maleRemainingHp: number
  maleMaximumHp: number
  random?: () => number
}): BattleBetsSide {
  const femaleRatio =
    params.femaleMaximumHp > 0
      ? params.femaleRemainingHp / params.femaleMaximumHp
      : 0
  const maleRatio =
    params.maleMaximumHp > 0 ? params.maleRemainingHp / params.maleMaximumHp : 0

  if (femaleRatio > maleRatio) return 'female'
  if (maleRatio > femaleRatio) return 'male'
  return (params.random ?? Math.random)() < 0.5 ? 'female' : 'male'
}
