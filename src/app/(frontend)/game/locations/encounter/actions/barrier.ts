import type { EncounterState } from './types'

export interface ClientEncounterBarrierState {
  strength: number
  regeneration?: number
  active: boolean
  progress: number
}
export function serializeEncounterBarrier(
  state: EncounterState,
): ClientEncounterBarrierState | undefined {
  const barrier = state.barrier
  if (!barrier) return undefined

  return {
    strength: barrier.config.strength,
    regeneration: barrier.config.regeneration,
    active: barrier.active,
    progress: barrier.active ? barrier.correctAnswers : 0,
  }
}

export function applyCorrectAnswerToBarrier(
  state: EncounterState,
): { wasBarriered: boolean; brokeBarrier: boolean } {
  const barrier = state.barrier
  if (!barrier?.active) return { wasBarriered: false, brokeBarrier: false }

  barrier.correctAnswers += 1
  if (barrier.correctAnswers < barrier.config.strength) {
    return { wasBarriered: true, brokeBarrier: false }
  }

  barrier.active = false
  barrier.correctAnswers = 0
  barrier.incorrectAnswersSinceBreak = 0
  return { wasBarriered: true, brokeBarrier: true }
}

export function applyIncorrectAnswerToBarrier(state: EncounterState): boolean {
  state.consecutiveCorrectAnswers = 0
  const barrier = state.barrier
  if (!barrier) return false

  if (barrier.active) return true
  if (!barrier.config.regeneration) return false

  barrier.incorrectAnswersSinceBreak += 1
  if (barrier.incorrectAnswersSinceBreak >= barrier.config.regeneration) {
    barrier.active = true
    barrier.correctAnswers = 0
    barrier.incorrectAnswersSinceBreak = 0
  }

  return false
}
