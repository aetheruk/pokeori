import type { TcgBattleSide } from './tcg-battle'

export function getAllowedTcgBattleAttackCost(turnNumber: number): number {
  if (turnNumber >= 10) return Number.POSITIVE_INFINITY
  if (turnNumber >= 7) return 4
  if (turnNumber >= 5) return 3
  if (turnNumber >= 3) return 2
  return 1
}

export function getNextTcgBattleTurnNumber(
  turnNumber: number,
  currentSide: TcgBattleSide,
  nextSide: TcgBattleSide,
): number {
  return currentSide === 'opponent' && nextSide === 'player' ? turnNumber + 1 : turnNumber
}

export function hasTcgBattleReachedFinalAttackAllowance(turnNumber: number): boolean {
  return getAllowedTcgBattleAttackCost(turnNumber) === Number.POSITIVE_INFINITY
}
