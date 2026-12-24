import { describe, expect, test } from 'bun:test'
import { tasks } from '@/data/tasks'
import { generateDailyTasks } from '@/utilities/tasks/daily-generator'
import { getDailyTaskTitle } from '@/utilities/tasks/daily-task-title'

const userData = {
  user: {},
  inventory: [],
  pokemon: [],
  tcg: [],
  pokedex: [],
  completedTasks: tasks.map((task) => ({ taskId: task.id })),
  battleResults: [],
  locationEncounterResults: [],
  gameResults: [],
  fieldResearchResults: [],
} as any

function getDailyScripRewards(date: Date) {
  return generateDailyTasks(userData, { date }).map((task) => {
    const reward = task.rewards?.find(
      (entry) => entry.type === 'currency' && entry.targetId === 'prof-scrip',
    )
    return typeof reward?.quantity === 'number' ? reward.quantity : 0
  })
}

describe('daily task generator', () => {
  test('gem deliveries rotate across types available from single-type catches', () => {
    const otherFamilies = [
      'catch',
      'battle',
      'game',
      'field-research',
      'fishing',
      'artisan',
      'shop',
      'voyage',
      'tcg',
      'berry-delivery',
      'material-delivery',
    ].map((family) => ({
      dailyMetadata: {
        family,
        signature: family,
        templateId: family,
        sourceHint: family,
      },
    })) as any
    const gemIds = new Set<string>()

    // Spread seeds over the generator range rather than sampling adjacent
    // starting states; new encounter sources legitimately change RNG consumption.
    for (let initialSeed = 1; initialSeed <= 256; initialSeed += 1) {
      let seed = (initialSeed * 1_000_003) % 2_147_483_647
      const generated = generateDailyTasks(userData, {
        previousTasks: otherFamilies,
        random: () => {
          seed = (seed * 48271) % 2147483647
          return seed / 2147483647
        },
      })
      const gemTask = generated.find(
        (task) => task.dailyMetadata?.family === 'gem-delivery',
      )
      const itemId = gemTask?.criteria[0]?.targetId
      if (typeof itemId === 'string') gemIds.add(itemId)
    }

    expect(gemIds.has('normal-gem')).toBe(true)
    expect(gemIds.has('water-gem')).toBe(true)
    expect(gemIds.size).toBeGreaterThan(4)
  })

  test('berry deliveries follow Field Observation Researcher unlocks', () => {
    const otherFamilies = [
      'catch',
      'battle',
      'game',
      'field-research',
      'fishing',
      'artisan',
      'shop',
      'voyage',
      'tcg',
      'gem-delivery',
      'material-delivery',
    ].map((family) => ({
      dailyMetadata: {
        family,
        signature: family,
        templateId: family,
        sourceHint: family,
      },
    })) as any
    const getBerryTask = (researcherLevel: number, random: () => number) =>
      generateDailyTasks(
        {
          ...userData,
          user: { skills: { researching: { level: researcherLevel } } },
        } as any,
        { previousTasks: otherFamilies, random },
      ).find((task) => task.dailyMetadata?.family === 'berry-delivery')

    expect(getBerryTask(13, () => 0)).toBeUndefined()
    expect(getBerryTask(14, () => 0)?.criteria[0]?.targetId).toBe('razz-berry')
    expect(getBerryTask(16, () => 0.999999)?.criteria[0]?.targetId).toBe(
      'persim-berry',
    )
    expect(getBerryTask(38, () => 0.999999)?.criteria[0]?.targetId).toBe(
      'lum-berry',
    )
    expect(getBerryTask(42, () => 0.999999)?.criteria[0]?.targetId).toBe(
      'tamato-berry',
    )
  })

  test('Field Research challenge titles say Research for generated and saved tasks', () => {
    const otherFamilies = [
      'catch',
      'battle',
      'game',
      'fishing',
      'artisan',
      'shop',
      'voyage',
      'tcg',
      'gem-delivery',
      'berry-delivery',
      'material-delivery',
    ].map((family) => ({
      dailyMetadata: {
        family,
        signature: family,
        templateId: family,
        sourceHint: family,
      },
    })) as any
    let seed = 2
    const generated = generateDailyTasks(userData, {
      date: new Date('2026-05-27T12:00:00'),
      previousTasks: otherFamilies,
      random: () => {
        seed = (seed * 48271) % 2147483647
        return seed / 2147483647
      },
    })
    const fieldResearchTask = generated.find(
      (task) => task.dailyMetadata?.family === 'field-research',
    )

    expect(fieldResearchTask?.name.startsWith('Research ')).toBe(true)
    expect(
      getDailyTaskTitle({
        name: 'Complete Route 13',
        dailyMetadata: { family: 'field-research' },
      }),
    ).toBe('Research Route 13')
    expect(
      getDailyTaskTitle({
        name: 'Complete Viridian Forest',
        dailyMetadata: { family: 'game' },
      }),
    ).toBe('Complete Viridian Forest')
  })

  test('creates six source-hinted challenges with typed daily activity criteria', () => {
    const generated = generateDailyTasks(userData, {
      date: new Date('2026-05-27T12:00:00'),
      random: () => 0,
    })

    expect(generated).toHaveLength(6)
    expect(
      generated.every((task) => task.background === '/backgrounds/lab.avif'),
    ).toBe(true)
    expect(generated.every((task) => task.dailyMetadata?.sourceHint)).toBe(true)
    expect(
      generated.some((task) => task.criteria[0]?.type === 'daily_activity'),
    ).toBe(true)
    expect(
      new Set(generated.map((task) => task.dailyMetadata?.signature)).size,
    ).toBe(6)
    expect(
      generated.filter((task) => task.dailyMetadata?.isBonus),
    ).toHaveLength(1)
    const battleTasks = generated.filter(
      (task) => task.criteria[0]?.dailyActivity?.kind === 'battle_win',
    )
    expect(battleTasks.length).toBeGreaterThan(0)
    expect(
      battleTasks.every(
        (task) =>
          !task.dailyMetadata?.sourceHint.includes('Route 1') &&
          task.dailyMetadata?.sourceHint.includes('any unlocked'),
      ),
    ).toBe(true)
  })

  test('never selects development Test content as a daily challenge source', () => {
    const generated = generateDailyTasks(userData, {
      date: new Date('2026-05-27T12:00:00'),
      random: () => 0.99,
    })

    expect(
      generated.some((task) => task.dailyMetadata?.sourceHint.includes('Test')),
    ).toBe(false)
    expect(generated.some((task) => task.name.includes('Test'))).toBe(false)
  })

  test('only offers card crystallizing when the player owns the Crystalizer and a duplicate', () => {
    const otherFamilies = [
      'catch',
      'battle',
      'game',
      'field-research',
      'fishing',
      'artisan',
      'shop',
      'voyage',
      'gem-delivery',
      'berry-delivery',
      'material-delivery',
    ].map((family) => ({
      dailyMetadata: {
        family,
        signature: family,
        templateId: family,
        sourceHint: family,
      },
    })) as any
    const withoutDuplicate = generateDailyTasks(
      {
        ...userData,
        inventory: [{ itemId: 'card-crystalizer', quantity: 1 }],
      },
      {
        date: new Date('2026-05-27T12:00:00'),
        random: () => 0.99,
        previousTasks: otherFamilies,
      },
    )
    const withDuplicate = generateDailyTasks(
      {
        ...userData,
        inventory: [{ itemId: 'card-crystalizer', quantity: 1 }],
        tcg: [{ cardId: 'base1-1', quantity: 4 }],
      },
      {
        date: new Date('2026-05-27T12:00:00'),
        random: () => 0.99,
        previousTasks: otherFamilies,
      },
    )

    expect(
      withoutDuplicate.some(
        (task) => task.criteria[0]?.dailyActivity?.kind === 'card_crystalized',
      ),
    ).toBe(false)
    expect(
      withDuplicate.some(
        (task) => task.criteria[0]?.dailyActivity?.kind === 'card_crystalized',
      ),
    ).toBe(true)
  })

  test("accepts yesterday's set as rotation input while retaining six distinct signatures", () => {
    const firstDay = generateDailyTasks(userData, {
      date: new Date('2026-05-27T12:00:00'),
      random: () => 0.25,
    })
    const secondDay = generateDailyTasks(userData, {
      date: new Date('2026-05-28T12:00:00'),
      previousTasks: firstDay,
      random: () => 0.25,
    })
    expect(secondDay).toHaveLength(6)
    expect(
      new Set(secondDay.map((task) => task.dailyMetadata?.signature)).size,
    ).toBe(6)
  })

  test('rewards five standard challenges and one fixed 25-scrip Daily Bonus', () => {
    expect(
      getDailyScripRewards(new Date('2026-05-27T12:00:00')).sort(
        (a, b) => (a || 0) - (b || 0),
      ),
    ).toEqual([5, 5, 5, 5, 5, 25])
    expect(
      getDailyScripRewards(new Date('2026-05-30T12:00:00')).sort(
        (a, b) => (a || 0) - (b || 0),
      ),
    ).toEqual([5, 5, 5, 5, 5, 25])
    expect(
      getDailyScripRewards(new Date('2026-05-31T12:00:00')).sort(
        (a, b) => (a || 0) - (b || 0),
      ),
    ).toEqual([5, 5, 5, 5, 5, 25])
    expect(
      getDailyScripRewards(new Date('2026-05-31T00:15:00.000Z')).sort(
        (a, b) => (a || 0) - (b || 0),
      ),
    ).toEqual([5, 5, 5, 5, 5, 25])
  })
})
