import type { MoveConfig } from '@/data/moves'
import { getCallableAuthoredMoves, selectRandomCallableMove } from './callable-moves'

export function getMetronomeCallableMoves(): MoveConfig[] {
  return getCallableAuthoredMoves()
}

export function resolveMetronomeMove(random: () => number = Math.random): MoveConfig {
  const move = selectRandomCallableMove(undefined, random)
  if (!move) throw new Error('Metronome has no callable moves')
  return move
}
