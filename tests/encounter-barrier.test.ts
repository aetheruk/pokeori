import { describe, expect, test } from 'bun:test'
import type { EncounterState } from '@/app/(frontend)/game/locations/encounter/actions/types'
import {
  applyCorrectAnswerToBarrier,
  applyIncorrectAnswerToBarrier,
  serializeEncounterBarrier,
} from '@/app/(frontend)/game/locations/encounter/actions/barrier'

function buildBarrierState(
  strength: number,
  regeneration?: number,
): EncounterState {
  return {
    userId: 'user-1',
    locationId: 'test-location',
    pokemonId: 150,
    formId: '150',
    isShiny: false,
    startTime: 1000,
    expiry: 61000,
    baseCatchRate: 30,
    currentCatchRate: 0,
    questionsAnswered: [],
    itemsUsed: [],
    totalCorrectAnswers: 0,
    consecutiveCorrectAnswers: 0,
    barrier: {
      config: { strength, regeneration },
      active: true,
      correctAnswers: 0,
      incorrectAnswersSinceBreak: 0,
    },
  }
}

describe('encounter barriers', () => {
  test('strength counts correct answers without requiring a consecutive streak', () => {
    const state = buildBarrierState(2)

    expect(applyCorrectAnswerToBarrier(state)).toEqual({
      wasBarriered: true,
      brokeBarrier: false,
    })
    expect(applyIncorrectAnswerToBarrier(state)).toBe(true)
    expect(state.barrier?.correctAnswers).toBe(1)
    expect(applyCorrectAnswerToBarrier(state).brokeBarrier).toBe(true)
    expect(state.barrier?.active).toBe(false)
  })

  test('regeneration counts incorrect answers while broken and preserves catch rate', () => {
    const state = buildBarrierState(1, 2)
    expect(applyCorrectAnswerToBarrier(state).brokeBarrier).toBe(true)

    state.currentCatchRate = 45
    expect(applyIncorrectAnswerToBarrier(state)).toBe(false)
    expect(state.barrier?.active).toBe(false)
    expect(applyIncorrectAnswerToBarrier(state)).toBe(false)
    expect(state.barrier?.active).toBe(true)
    expect(state.currentCatchRate).toBe(45)
    expect(state.barrier?.correctAnswers).toBe(0)
  })

  test('barriers without regeneration remain broken after their first break', () => {
    const state = buildBarrierState(1)
    expect(applyCorrectAnswerToBarrier(state).brokeBarrier).toBe(true)
    expect(applyIncorrectAnswerToBarrier(state)).toBe(false)
    expect(applyCorrectAnswerToBarrier(state).wasBarriered).toBe(false)
  })

  test('serializes strength, regeneration, and progress', () => {
    const state = buildBarrierState(5, 1)
    expect(serializeEncounterBarrier(state)).toEqual({
      strength: 5,
      regeneration: 1,
      active: true,
      progress: 0,
    })
  })
})
