import { getAllMoves, type MoveConfig } from '@/data/moves'

// Both Metronome and other move-copy mechanics must exclude moves whose
// follow-up turn would conflict with the single stored move lock.
export function canCallMove(move: MoveConfig, sourceMoveId?: string): boolean {
  return (
    move.id !== sourceMoveId &&
    move.id !== 'metronome' &&
    !move.charged &&
    !move.recharge &&
    !move.continuous
  )
}

let authoredPool:
  | { moves: readonly MoveConfig[]; positions: Map<string, number> }
  | undefined

function getAuthoredPool() {
  if (!authoredPool) {
    const moves = getAllMoves().filter((move) => canCallMove(move))
    authoredPool = {
      moves,
      positions: new Map(moves.map((move, index) => [move.id, index])),
    }
  }
  return authoredPool
}

/** Each caller owns its list; never allow mutation of the shared authored pool. */
export function getCallableAuthoredMoves(sourceMoveId?: string): MoveConfig[] {
  const { moves: pool } = getAuthoredPool()
  return sourceMoveId
    ? pool.filter((move) => move.id !== sourceMoveId)
    : [...pool]
}

/** Choose without rebuilding the pool, preserving its original order. */
export function selectRandomCallableMove(
  sourceMoveId?: string,
  random: () => number = Math.random,
): MoveConfig | undefined {
  const { moves: pool, positions } = getAuthoredPool()
  if (!pool.length) return undefined
  if (!sourceMoveId) return pool[Math.floor(random() * pool.length)]

  const excludedIndex = positions.get(sourceMoveId) ?? -1
  const length = pool.length - Number(excludedIndex >= 0)
  if (!length) return undefined
  const index = Math.floor(random() * length)
  return pool[excludedIndex >= 0 && index >= excludedIndex ? index + 1 : index]
}
