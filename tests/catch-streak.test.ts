import { describe, expect, test } from 'bun:test'
import type { Location, Reward } from '@/data/types'
import {
  applyCatchStreakXp, getCatchStreakItemRerolls, getCatchStreakShinySourceMultiplier,
  isCatchStreakLocation, isCatchStreakMilestone, resolveCatchStreak, rollCatchStreakAlpha, startCatchStreak,
  type CatchStreak,
} from '@/utilities/pokemon/catch-streak'
import { getShinyChance } from '@/utilities/pokemon/shiny-odds'

describe('location catch streaks', () => {
  test('one location can go past ten, with milestones only every ten catches', () => {
    let streak: CatchStreak = {}
    const bonuses: number[] = []
    for (let time = 1; time <= 31; time++) {
      const reserved = startCatchStreak(streak, 'route-29', time)
      expect(reserved.count).toBe(time - 1)
      streak = resolveCatchStreak(reserved, 'route-29', time, 'catch')!
      if (isCatchStreakMilestone(streak.count!)) bonuses.push(streak.count!)
    }
    expect(bonuses).toEqual([10, 20, 30])
    expect(streak.count).toBe(31)
  })

  test('different locations, abandoned encounters and misses break the chain', () => {
    const previous = { locationId: 'route-1', count: 9, encounterStartedAt: null }
    expect(startCatchStreak(previous, 'route-99', 1).count).toBe(0)
    const reserved = startCatchStreak(previous, 'route-1', 1)
    expect(startCatchStreak(reserved, 'route-1', 2).count).toBe(0)
    expect(resolveCatchStreak(reserved, 'route-1', 1, 'miss')).toEqual({
      locationId: null, count: 0, encounterStartedAt: null,
    })
    const retry = resolveCatchStreak(reserved, 'route-1', 1, 'retry')!
    expect(resolveCatchStreak(retry, 'route-1', 1, 'catch')?.count).toBe(1)
    expect(resolveCatchStreak({}, 'route-1', 1, 'catch')).toBeUndefined()
    expect(resolveCatchStreak(reserved, 'route-1', 2, 'catch')).toBeUndefined()
    expect(resolveCatchStreak({ ...previous, count: 10 }, 'route-1', 1, 'catch')).toBeUndefined()
  })

  test('milestone rolls respect regular Alpha eligibility, and shiny boosts start after 25 catches', () => {
    expect(rollCatchStreakAlpha(false, 9, () => 0)).toBe(false)
    expect(rollCatchStreakAlpha(true, 9, () => 0.099)).toBe(true)
    expect(rollCatchStreakAlpha(true, 19, () => 0.10)).toBe(false)
    expect(rollCatchStreakAlpha(true, 10, () => 0.099)).toBe(false)
    expect(getShinyChance({ sourceModifier: getCatchStreakShinySourceMultiplier(24) })).toBe(1 / 512)
    expect(getShinyChance({ sourceModifier: getCatchStreakShinySourceMultiplier(25) })).toBe(1 / 400)
    expect(getShinyChance({ sourceModifier: getCatchStreakShinySourceMultiplier(25), researcherModifier: 2 })).toBe(1 / 200)
  })

  test('only normal repeatable wild encounters participate', () => {
    const route = { category: 'Johto' } as Location
    expect(isCatchStreakLocation(route, false)).toBe(true)
    expect(isCatchStreakLocation(route, true)).toBe(false)
    expect(isCatchStreakLocation({ ...route, encounterMode: 'safari' }, false)).toBe(false)
    expect(isCatchStreakLocation({ ...route, isRandomEvent: true }, false)).toBe(false)
    expect(isCatchStreakLocation({ ...route, keyEncounter: true }, false)).toBe(false)
  })

  test('only Explorer and Pokémon Research XP multiply; only ordinary items roll again', () => {
    const rewards: Reward[] = [
      { type: 'xp', skill: 'catching', quantity: 20 },
      { type: 'xp', skill: 'researching', quantity: 20 },
      { type: 'pokemon_research_xp', targetId: '25', quantity: { min: 3, max: 5 } },
      { type: 'item', targetId: 'pouch', dropChance: 10 },
      { type: 'item', targetId: 'key', dropChance: 10 },
      { type: 'item', targetId: 'unique' },
      { type: 'item', targetId: 'secret', secret: true },
      { type: 'task_complete', targetId: 'quest' },
    ]
    expect(applyCatchStreakXp(rewards, 9)).toBe(rewards)
    expect(applyCatchStreakXp(rewards, 20).slice(0, 3).map((r) => r.quantity)).toEqual([100, 20, { min: 9, max: 15 }])
    expect(getCatchStreakItemRerolls(rewards, (id) => ({ unique: id === 'unique', category: id === 'key' ? 'key' : 'material' }))).toEqual([rewards[3]])
  })
})
