import { describe, expect, test } from 'bun:test'
import type { RequirementData } from '@/utilities/requirements'
import {
  checkRequirement,
  getRequirementProgress,
} from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import {
  checkTaskCriteria,
  checkTaskRequirements,
  getTaskProgress,
} from '@/utilities/tasks/task-logic'
import type { Task, TaskCondition } from '@/data/tasks'
import { tasks } from '@/data/tasks'
import { locations } from '@/data/locations'
import { rockTunnelTasks } from '@/data/tasks/entries/rock-tunnel'
import { pewterCityTasks } from '@/data/tasks/entries/pewter-city'
import { palletTownBattles } from '@/data/battles/entries/pallet-town'
import { isToday } from '@/utilities/date-utils'
import { allGames } from '@/data/games'
import { taskConditionSchema } from '@/data/tasks/condition-schema'
import { taskConditionSchema as gameTaskConditionSchema } from '@/data/games/schemas'
import { UserDataConverters } from '@/types/user-data'


const baseRequirementData = {
  user: { id: 'user-1' },
  inventory: [],
  pokemon: [],
  tcg: [],
  pokedex: [],
  completedTasks: [],
  battleResults: [],
  locationEncounterResults: [],
  gameResults: [],
  fieldResearchResults: [],
} as unknown as RequirementData

describe('requirements and criteria semantics', () => {
  test('Bank of M.O.M. criteria check saved funds, not available wallet cash', () => {
    const condition: TaskCondition = { type: 'mom_bank_balance', count: 250 }
    const user = { ...baseRequirementData.user, currency: { pokedollars: 9000 } }
    expect(checkRequirement({ ...baseRequirementData, user }, condition)).toBe(false)
    const data = { ...baseRequirementData, user: { ...user, momBank: { balance: 250 } } }
    expect(getRequirementProgress(data, condition)).toEqual({ current: 250, target: 250, completed: true })
    expect(checkRequirement(data, { ...condition, count: 251 })).toBe(false)
    expect(checkRequirement(data, { ...condition, consume: true })).toBe(false)
    for (const schema of [taskConditionSchema, gameTaskConditionSchema]) {
      expect(schema.safeParse(condition).success).toBe(true)
      expect(schema.safeParse({ ...condition, count: 0 }).success).toBe(false)
      expect(schema.safeParse({ ...condition, consume: true }).success).toBe(false)
    }
  })

  test('release-locked Pokémon count for ownership but cannot be handed over', () => {
    const gift = {
      speciesId: 129, formId: '129', obtainedSourceId: 'magikarp-secret-deal',
    } as RequirementData['pokemon'][number]
    const owns: TaskCondition = { type: 'pokemon_owned', targetId: '129' }
    const data = { ...baseRequirementData, pokemon: [gift] }
    expect(checkRequirement(data, owns)).toBe(true)
    expect(checkRequirement(data, { ...owns, consume: true })).toBe(false)
    expect(checkRequirement({
      ...data,
      pokemon: [{ ...gift, obtainedSourceId: 'route-catch', releaseLocked: false }],
    }, { ...owns, consume: true })).toBe(true)
  })

  test('a first partner counts for owning a Pokemon but not for handing it over', () => {
    const starter = { speciesId: 3, formId: '3', obtainedMethod: 'starter' } as RequirementData['pokemon'][number]
    const owns: TaskCondition = { type: 'pokemon_owned', targetId: '3' }
    const data = { ...baseRequirementData, pokemon: [starter] }
    expect(checkRequirement(data, owns)).toBe(true)
    expect(checkRequirement(data, { ...owns, consume: true })).toBe(false)
    expect(checkRequirement({
      ...data, pokemon: [starter, { ...starter, obtainedMethod: 'caught' }],
    }, { ...owns, consume: true })).toBe(true)
  })

  test('catch streak criteria use only the named location’s historical personal best', () => {
    const condition: TaskCondition = {
      type: 'location_catch_streak',
      targetId: 'route-1',
      count: 10,
    }
    const locationEncounterResults = UserDataConverters.locationStatsToArray({
      'route-1': { wins: 100, losses: 6, highScore: 9 },
      'route-2': { wins: 40, highScore: 16 },
    })
    const data = { ...baseRequirementData, locationEncounterResults }
    expect(analyzeRequirements([condition])).toContain('locationEncounterResults')
    expect(getRequirementProgress(data, condition)).toEqual({ current: 9, target: 10, completed: false })
    expect(checkRequirement(data, { ...condition, targetId: 'route-2' })).toBe(true)
    expect(checkRequirement(data, { ...condition, targetId: ['route-1', 'route-2'] })).toBe(false)
    expect(checkRequirement(data, { ...condition, targetId: 'never-played' })).toBe(false)
    expect(checkRequirement(data, { ...condition, count: 0, inverse: true })).toBe(false)
  })

  test('catch streak schemas require one location and a positive whole-number count', () => {
    for (const schema of [taskConditionSchema, gameTaskConditionSchema]) {
      const criterion = { type: 'location_catch_streak', targetId: 'route-1', count: 10 }
      expect(schema.safeParse(criterion).success).toBe(true)
      expect(schema.safeParse({ ...criterion, targetId: ['route-1', 'route-2'] }).success).toBe(false)
      expect(schema.safeParse({ ...criterion, targetId: '' }).success).toBe(false)
      expect(schema.safeParse({ ...criterion, count: 1.5 }).success).toBe(false)
      expect(schema.safeParse({ ...criterion, count: 0 }).success).toBe(false)
    }
  })

  test('Savage Raticate uses a one-in-sixteen shared roll', () => {
    const battle = palletTownBattles.find(
      (entry) => entry.id === 'pallet-town-savage-raticate',
    )
    const rollRequirement = battle?.requirements?.find(
      (condition) => condition.type === 'roll',
    )

    expect(rollRequirement?.count).toBe(62_500)
  })

  test('daily reset checks use UTC calendar days', () => {
    expect(
      isToday('2026-05-12T23:30:00.000Z', '2026-05-12T00:15:00.000Z'),
    ).toBe(true)
    expect(
      isToday('2026-05-12T23:30:00.000Z', '2026-05-13T00:15:00.000Z'),
    ).toBe(false)
  })

  test('the Pokemon Center Wheel has no daily attempt gate', () => {
    const wheels = allGames.filter((game) => game.id.startsWith('chansey-wheel-'))
    expect(wheels).toHaveLength(1)
    expect(wheels[0]?.name).toBe('Pokemon Center Wheel')
    const wheel = wheels[0]!
    expect(wheel.daily).not.toBe(true)
    expect(
      wheel.requirements.some(
        (requirement) => requirement.type === 'daily_not_completed',
      ),
    ).toBe(false)
  })

  test('requirements gate access while criteria gate completion', () => {
    const task = {
      id: 'starter-task',
      name: 'Starter Task',
      description: '',
      category: 'Test',
      icon: { type: 'item', id: 'poke-ball' },
      repeatable: false,
      requirements: [{ type: 'task_completed', targetId: 'tutorial-1' }],
      criteria: [{ type: 'item_owned', targetId: 'poke-ball', count: 1 }],
      rewards: [],
    } as Task

    const unlockedData = {
      ...baseRequirementData,
      completedTasks: [
        {
          taskId: 'tutorial-1',
          completedAt: new Date().toISOString(),
          count: 1,
        },
      ],
    } as RequirementData

    const completedData = {
      ...unlockedData,
      inventory: [{ itemId: 'poke-ball', quantity: 1 }],
    } as RequirementData

    expect(checkTaskRequirements(baseRequirementData, task)).toBe(false)
    expect(checkTaskRequirements(unlockedData, task)).toBe(true)
    expect(checkTaskCriteria(unlockedData, task)).toBe(false)
    expect(checkTaskCriteria(completedData, task)).toBe(true)
  })

  test('Affable Alpha appears after Ol Ron and requires an Alpha companion to complete', () => {
    const task = pewterCityTasks.find((entry) => entry.id === 'affable-alpha')
    const unlockedData = {
      ...baseRequirementData,
      completedTasks: [
        {
          taskId: 'old-ron',
          completedAt: new Date().toISOString(),
          count: 1,
        },
      ],
    } as RequirementData

    expect(task).toBeDefined()
    expect(checkTaskRequirements(unlockedData, task!)).toBe(true)
    expect(checkTaskCriteria(unlockedData, task!)).toBe(false)

    const alphaCompanionData = {
      ...unlockedData,
      pokemon: [{ speciesId: 95, formId: '95', isAlpha: true, isCompanion: true }],
    } as unknown as RequirementData

    expect(checkTaskCriteria(alphaCompanionData, task!)).toBe(true)
  })

  test('Mankey Size Study recognizes a tiny Mankey and any XL-or-larger Mankey', () => {
    const task = rockTunnelTasks.find(
      (entry) => entry.id === 'rock-tunnel-mankey-size-study',
    )
    const data = {
      ...baseRequirementData,
      pokemon: [
        { id: 1, speciesId: 56, formId: '56', level: 20, size: 'XS' },
        { id: 2, speciesId: 56, formId: '56', level: 20, size: 'XXXL' },
      ],
    } as unknown as RequirementData

    expect(task).toBeDefined()
    expect(checkTaskCriteria(data, task!)).toBe(true)

    for (const size of ['XL', 'XXL', 'XXXL'] as const) {
      const largeMankeyData = {
        ...data,
        pokemon: [data.pokemon[0], { ...data.pokemon[1], size }],
      }
      expect(checkTaskCriteria(largeMankeyData, task!)).toBe(true)
    }
  })

  test('progress reports current values without mutating state', () => {
    const data = {
      ...baseRequirementData,
      inventory: [{ itemId: 'old-rod', quantity: 2 }],
    } as RequirementData

    expect(
      getRequirementProgress(data, {
        type: 'item_owned',
        targetId: 'old-rod',
        count: 3,
      }),
    ).toMatchObject({
      current: 2,
      target: 3,
      completed: false,
    })

    expect(
      checkRequirement(data, {
        type: 'item_owned',
        targetId: 'old-rod',
        count: 2,
      }),
    ).toBe(true)
  })

  test('any_of requirements pass when any nested requirement passes', () => {
    const requirement: TaskCondition = {
      type: 'any_of',
      conditions: [
        {
          type: 'card_collected_set',
          targetId: 'base3',
          count: 62,
          unique: true,
          inverse: true,
        },
        { type: 'research_level', targetId: '142', count: 1, inverse: true },
      ],
    }
    const completeData = {
      ...baseRequirementData,
      tcg: Array.from({ length: 62 }, (_, index) => ({
        cardId: `base3-${index + 1}`,
        setId: 'base3',
        quantity: 1,
      })),
      pokedex: [
        {
          speciesId: 142,
          formId: '142',
          seen: true,
          caught: true,
          researchLevel: 1,
          researchXp: 10,
        },
      ],
    } as RequirementData

    expect(checkRequirement(baseRequirementData, requirement)).toBe(true)
    expect(getRequirementProgress(completeData, requirement)).toMatchObject({
      current: 0,
      target: 1,
      completed: false,
    })
    expect(analyzeRequirements([requirement]).sort()).toEqual([
      'pokedex',
      'tcg',
    ])
  })

  test('research level requirements use the highest level when duplicate form rows exist', () => {
    const data = {
      ...baseRequirementData,
      pokedex: [
        { speciesId: 10, formId: '13', seen: true, caught: false },
        {
          speciesId: 13,
          formId: '13',
          seen: true,
          caught: true,
          researchLevel: 2,
          researchXp: 133,
        },
      ],
    } as RequirementData

    expect(
      getRequirementProgress(data, {
        type: 'research_level',
        targetId: '13',
        count: 1,
      }),
    ).toMatchObject({
      current: 2,
      target: 1,
      completed: true,
    })
  })

  test('repeatable task requirements use stored completion counts', () => {
    const data = {
      ...baseRequirementData,
      completedTasks: [
        {
          taskId: 'repeatable-task',
          completedAt: new Date().toISOString(),
          count: 4,
        },
      ],
    } as RequirementData

    expect(
      getRequirementProgress(data, {
        type: 'task_completed',
        targetId: 'repeatable-task',
        count: 5,
      }),
    ).toMatchObject({
      current: 4,
      target: 5,
      completed: false,
    })

    expect(
      checkRequirement(
        {
          ...data,
          completedTasks: [
            {
              taskId: 'repeatable-task',
              completedAt: new Date().toISOString(),
              count: 5,
            },
          ],
        } as RequirementData,
        { type: 'task_completed', targetId: 'repeatable-task', count: 5 },
      ),
    ).toBe(true)

    expect(
      checkRequirement(
        {
          ...baseRequirementData,
          completedTasks: [
            {
              taskId: 'legacy-task',
              completedAt: new Date().toISOString(),
            } as any,
          ],
        } as RequirementData,
        { type: 'task_completed', targetId: 'legacy-task' },
      ),
    ).toBe(true)
  })

  test('voyage requirements accept legacy numeric completion counts', () => {
    const requirement: TaskCondition = {
      type: 'voyage_completed',
      targetId: 'rattata-scavenge',
      count: 10,
    }

    const data = {
      ...baseRequirementData,
      user: {
        id: 'user-1',
        voyageStats: {
          completedVoyages: {
            'rattata-scavenge': 32,
          },
        },
      },
    } as unknown as RequirementData

    expect(getRequirementProgress(data, requirement)).toMatchObject({
      current: 32,
      target: 10,
      completed: true,
    })
    expect(checkRequirement(data, requirement)).toBe(true)
  })

  test('unique card set requirements count card ids instead of duplicate copies', () => {
    const duplicateHeavyCollection = [
      { cardId: 'base3-1', setId: 'base3', quantity: 20 },
      { cardId: 'base3-2', setId: 'base3', quantity: 13 },
    ]

    const data = {
      ...baseRequirementData,
      tcg: duplicateHeavyCollection,
    } as RequirementData

    expect(
      getRequirementProgress(data, {
        type: 'card_collected_set',
        targetId: 'base3',
        count: 3,
      }),
    ).toMatchObject({
      current: 33,
      completed: true,
    })

    expect(
      getRequirementProgress(data, {
        type: 'card_collected_set',
        targetId: 'base3',
        count: 3,
        unique: true,
      }),
    ).toMatchObject({
      current: 2,
      completed: false,
    })
  })

  test('starter unrestricted-area tasks appear at three successful local catches', () => {
    const pairs = [
      ['secret-garden-trust', 'viridian-secret-garden', 'viridian-secret-garden-open'],
      ['growlithe-knows-the-way', 'charmander-den', 'charmander-den-growlithe'],
      ['squirtle-cove-regular', 'vermilion-squirtle-cove', 'vermilion-squirtle-cove-open'],
    ]

    for (const [taskId, locationId, openLocationId] of pairs) {
      const task = tasks.find((entry) => entry.id === taskId)!
      const openLocation = locations.find((entry) => entry.id === openLocationId)!
      const data = {
        ...baseRequirementData,
        completedTasks: [
          { taskId: 'bulbasaur-2', count: 1 },
          { taskId: 'charred-hiker-4', count: 1 },
        ],
        expeditionResults: [{ expeditionId: 'squirtle-squad-chronicle', wins: 1, losses: 0 }],
        locationEncounterResults: [{ locationId, wins: 2, losses: 20 }],
      } as RequirementData

      expect(checkTaskRequirements(data, task)).toBe(false)
      expect(checkTaskRequirements({
        ...data,
        locationEncounterResults: [{ locationId: 'another-area', wins: 3, losses: 0 }],
      } as RequirementData, task)).toBe(false)

      for (const wins of [3, 5]) {
        const eligibleData = {
          ...data,
          locationEncounterResults: [{ locationId, wins, losses: 20 }],
        } as RequirementData
        expect(checkTaskRequirements(eligibleData, task)).toBe(true)
        expect(checkTaskCriteria(eligibleData, task)).toBe(true)
      }

      expect(openLocation.criteria).toEqual([])
      expect(openLocation.requirements.every((requirement) =>
        checkRequirement({
          ...baseRequirementData,
          completedTasks: [{ taskId, count: 1 }],
        } as RequirementData, requirement),
      )).toBe(true)
    }
  })

  test('location result requirements can be satisfied by any authored target', () => {
    const data = {
      ...baseRequirementData,
      locationEncounterResults: [
        {
          locationId: 'charmander-den-growlithe',
          wins: 1,
          losses: 0,
          lastPlayed: new Date().toISOString(),
        },
      ],
    } as RequirementData

    const requirement: TaskCondition = {
      type: 'location_encounter_result',
      targetId: ['charmander-den', 'charmander-den-growlithe'],
      count: 1,
    }

    expect(getRequirementProgress(data, requirement)).toMatchObject({
      current: 1,
      target: 1,
      completed: true,
    })
    expect(checkRequirement(data, requirement)).toBe(true)
  })

  test('rival selection requirements track whether a rival trainer is set', () => {
    const data = {
      ...baseRequirementData,
      user: { id: 'user-1', rivalTrainerId: 'user-2' },
    } as unknown as RequirementData

    expect(checkRequirement(data, { type: 'rival_selected' })).toBe(true)
    expect(
      checkRequirement(baseRequirementData, { type: 'rival_selected' }),
    ).toBe(false)
    expect(
      checkRequirement(baseRequirementData, {
        type: 'rival_selected',
        inverse: true,
      }),
    ).toBe(true)
    expect(
      getRequirementProgress(data, { type: 'rival_selected' }),
    ).toMatchObject({
      current: 1,
      target: 1,
      completed: true,
    })

    const kidData = {
      ...data,
      user: { ...data.user, kidMode: true },
    } as RequirementData
    expect(checkRequirement(kidData, { type: 'rival_selected' })).toBe(false)
  })

  test('kid mode requirements support direct and inverse gating', () => {
    const kidData = {
      ...baseRequirementData,
      user: { id: 'user-1', kidMode: true },
    } as unknown as RequirementData

    expect(checkRequirement(kidData, { type: 'kid_mode' })).toBe(true)
    expect(
      checkRequirement(kidData, { type: 'kid_mode', inverse: true }),
    ).toBe(false)
    expect(checkRequirement(baseRequirementData, { type: 'kid_mode' })).toBe(
      false,
    )
    expect(
      checkRequirement(baseRequirementData, {
        type: 'kid_mode',
        inverse: true,
      }),
    ).toBe(true)
  })

  test('time range criteria fall back to UTC consistently', () => {
    const data = {
      ...baseRequirementData,
      currentTime: '2026-05-13T07:30:00.000Z',
    } as RequirementData

    expect(
      checkRequirement(data, {
        type: 'time_range',
        timeRange: { start: '07:00', end: '08:00' },
      }),
    ).toBe(true)

    expect(
      checkRequirement(
        { ...data, currentTime: '2026-05-13T06:59:00.000Z' } as RequirementData,
        {
          type: 'time_range',
          timeRange: { start: '07:00', end: '08:00' },
        },
      ),
    ).toBe(false)
  })

  test('weather requirements resolve against sub-region weather slots', () => {
    const data = {
      ...baseRequirementData,
      weatherSlot: 1,
    } as RequirementData

    expect(
      checkRequirement(
        data,
        { type: 'weather', targetId: 'rain' },
        { category: 'Kanto', subCategory: 'Viridian Forest' },
      ),
    ).toBe(true)

    expect(
      checkRequirement(
        data,
        { type: 'weather', targetId: ['rain', 'thunderstorm'] },
        { category: 'Kanto', subCategory: 'Viridian Forest' },
      ),
    ).toBe(true)

    expect(
      checkRequirement(
        data,
        { type: 'weather', targetId: 'thunderstorm' },
        { category: 'Kanto', subCategory: 'Viridian Forest' },
      ),
    ).toBe(false)

    expect(
      checkRequirement(
        data,
        { type: 'weather', targetId: 'thunderstorm', inverse: true },
        { category: 'Kanto', subCategory: 'Viridian Forest' },
      ),
    ).toBe(true)
  })

  test('time range criteria use the region timezone when a category is provided', () => {
    const data = {
      ...baseRequirementData,
      currentTime: '2026-05-12T22:30:00.000Z',
    } as RequirementData

    expect(
      checkRequirement(
        data,
        {
          type: 'time_range',
          timeRange: { start: '07:00', end: '08:00' },
        },
        { category: 'Kanto' },
      ),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'time_range',
        timeRange: { start: '07:00', end: '08:00' },
      }),
    ).toBe(false)
  })

  test('non-repeatable completed tasks stay completed independent of criteria', () => {
    const task = {
      id: 'claim-once',
      name: 'Claim Once',
      description: '',
      category: 'Test',
      icon: { type: 'item', id: 'potion' },
      repeatable: false,
      requirements: [],
      criteria: [{ type: 'item_owned', targetId: 'potion', count: 1 }],
      rewards: [],
    } as Task

    const data = {
      ...baseRequirementData,
      completedTasks: [
        {
          taskId: 'claim-once',
          completedAt: new Date().toISOString(),
          count: 1,
        },
      ],
    } as RequirementData

    expect(getTaskProgress(data, task)).toMatchObject({
      isCompleted: true,
      criteriaMet: false,
    })
  })

  test('pokemon criteria can require radiant or shadow variants', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 25, formId: '25', level: 12, isRadiant: true },
        { speciesId: 25, formId: '25', level: 12, isShadow: true },
        { speciesId: 25, formId: '25', level: 12 },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 25, isRadiant: true },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 25, isRadiant: true },
      }),
    ).toBe(false)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 25, isShadow: true },
      }),
    ).toBe(true)
  })

  test('pokemon requirements can require Alpha status', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 25, formId: '25', level: 12, isAlpha: true },
        { speciesId: 25, formId: '25', level: 12, isAlpha: false },
        { speciesId: 25, formId: '25', level: 12 },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 25, isAlpha: true },
      }),
    ).toBe(true)
    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 25, isAlpha: true },
      }),
    ).toBe(false)
    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 25, isAlpha: false },
      }),
    ).toBe(true)
  })

  test('companion and battle-team checks can require Alpha status', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        {
          speciesId: 25,
          formId: '25',
          level: 12,
          isAlpha: true,
          isCompanion: true,
          onBattleTeam: true,
          battleTeamPosition: 1,
        },
        {
          speciesId: 25,
          formId: '25',
          level: 12,
          isAlpha: false,
          onBattleTeam: true,
          battleTeamPosition: 2,
        },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'companion',
        companionCheck: { speciesId: 25, isAlpha: true },
      }),
    ).toBe(true)
    expect(
      checkRequirement(data, {
        type: 'battle_team',
        battleTeamCheck: { position: 'any', isAlpha: true },
      }),
    ).toBe(true)
    expect(
      checkRequirement(data, {
        type: 'battle_team',
        count: 2,
        battleTeamCheck: { position: 'any', isAlpha: true, qty: 2 },
      }),
    ).toBe(false)
  })

  test('pokemon criteria can require partner ownership', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 83, formId: '83', level: 12, partner: false },
        { speciesId: 83, formId: '83', level: 12, partner: true },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 83, partner: true },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 83, partner: false },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 83, partner: true },
      }),
    ).toBe(false)
  })

  test('pokemon criteria can require obtained region or location', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        {
          speciesId: 19,
          formId: '19',
          level: 12,
          obtainedMethod: 'caught',
          obtainedRegion: 'Kanto',
          obtainedLocation: 'Route 4',
          obtainedSourceId: 'route-4',
        },
        {
          speciesId: 19,
          formId: '19',
          level: 12,
          obtainedMethod: 'caught',
          obtainedRegion: 'Kanto',
          obtainedLocation: 'Route 4',
          obtainedSourceId: 'route-4',
        },
        {
          speciesId: 19,
          formId: '19',
          level: 12,
          obtainedMethod: 'caught',
          obtainedRegion: 'Johto',
          obtainedLocation: 'Route 29',
          obtainedSourceId: 'route-29',
        },
        {
          speciesId: 21,
          formId: '21',
          level: 12,
          obtainedMethod: 'caught',
          obtainedRegion: 'Kanto',
          obtainedLocation: 'Route 4',
          obtainedSourceId: 'route-4',
        },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 3,
        pokemonCriteria: { region: 'kanto' },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 3,
        pokemonCriteria: { speciesId: 19, region: 'Kanto' },
      }),
    ).toBe(false)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 19, location: 'Route 4' },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 19, locationId: 'route-4' },
      }),
    ).toBe(true)
  })

  test('pokemon criteria can require current stats', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 66, formId: '66', level: 20, stats: { attack: 51 } },
        { speciesId: 56, formId: '56', level: 20, stats: { attack: 50 } },
        { speciesId: 19, formId: '19', level: 20, stats: { attack: 49 } },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { stats: { attack: 50 } },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 3,
        pokemonCriteria: { stats: { attack: 50 } },
      }),
    ).toBe(false)
  })

  test('pokemon criteria can require a specific capture ball', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 16, formId: '16', level: 12, ballType: 'nest-ball' },
        { speciesId: 16, formId: '16', level: 12, ballType: 'poke-ball' },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { speciesId: 16, ballType: 'nest-ball' },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { speciesId: 16, ballType: 'nest-ball' },
      }),
    ).toBe(false)
  })

  test('pokemon criteria can require natures', () => {
    const data = {
      ...baseRequirementData,
      pokemon: [
        { speciesId: 16, formId: '16', level: 12, nature: 'Lonely' },
        { speciesId: 16, formId: '16', level: 12, nature: 'brave' },
      ],
    } as unknown as RequirementData

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { nature: 'lonely' },
      }),
    ).toBe(true)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 2,
        pokemonCriteria: { nature: 'lonely' },
      }),
    ).toBe(false)

    expect(
      checkRequirement(data, {
        type: 'pokemon_owned',
        count: 1,
        pokemonCriteria: { nature: 'jolly' },
      }),
    ).toBe(false)
  })

  test('companion requirements only pass for the active matching companion', () => {
    const noCompanionData = {
      ...baseRequirementData,
      pokemon: [{ speciesId: 1, formId: '1', level: 12 }],
    } as unknown as RequirementData

    const nonGrassCompanionData = {
      ...baseRequirementData,
      pokemon: [{ speciesId: 4, formId: '4', level: 12, isCompanion: true }],
    } as unknown as RequirementData

    const grassCompanionData = {
      ...baseRequirementData,
      pokemon: [{ speciesId: 1, formId: '1', level: 12, isCompanion: true }],
    } as unknown as RequirementData

    const grassCompanionRequirement = {
      type: 'companion',
      companionCheck: { type: 'grass' },
    } as const

    expect(checkRequirement(noCompanionData, grassCompanionRequirement)).toBe(
      false,
    )
    expect(
      checkRequirement(nonGrassCompanionData, grassCompanionRequirement),
    ).toBe(false)
    expect(
      checkRequirement(grassCompanionData, grassCompanionRequirement),
    ).toBe(true)
  })
})
