import { describe, expect, test } from 'bun:test'
import { fishingGames } from '@/data/games/fishing'
import { locations } from '@/data/locations'
import {
  applyQuestionBonusToCatchRate,
  getStartingCatchRate,
  TUTORIAL_CATCH_LOCATION_ID,
} from '@/utilities/pokemon/catch-balance'

describe('starting catch odds', () => {
  test('keeps the species baseline through level 15 and halves it from level 60', () => {
    expect(getStartingCatchRate(255, 1)).toBe(127)
    expect(getStartingCatchRate(255, 15)).toBe(127)
    expect(getStartingCatchRate(255, 60)).toBe(63.5)
    expect(getStartingCatchRate(255, 100)).toBe(63.5)
    expect(getStartingCatchRate(45, 60)).toBe(11)
  })

  test('the decline is gradual, monotonic, and only applies to opening odds', () => {
    const rates = Array.from({ length: 46 }, (_, index) => getStartingCatchRate(200, 15 + index))
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i]).toBeLessThan(rates[i - 1])
      expect(rates[i - 1] - rates[i]).toBeLessThan(1.7)
    }
    expect(getStartingCatchRate(200, 30)).toBeCloseTo(87.04)
    expect(getStartingCatchRate(200, 45)).toBeCloseTo(62.96)
    for (const level of [15, 30, 60]) {
      const start = getStartingCatchRate(45, level)
      expect(applyQuestionBonusToCatchRate(start, 45, 1) - start).toBeCloseTo(7.5)
    }
  })

  test('only the first tutorial catch has a location boost', () => {
    expect(locations.some((entry) => entry.id === TUTORIAL_CATCH_LOCATION_ID)).toBe(true)
    expect(getStartingCatchRate(45, 5, TUTORIAL_CATCH_LOCATION_ID)).toBe(255)
    expect(getStartingCatchRate(45, 5, 'route-1')).toBe(22)
    expect(getStartingCatchRate(45, 5, 'route-29')).toBe(22)
    expect(locations.filter((entry) => entry.catchRateModifier)).toEqual([])
    for (const fishing of fishingGames) {
      for (const rod of Object.values(fishing.settings.rods)) {
        expect(rod?.catchRateModifier).toBeUndefined()
      }
    }
  })
})
