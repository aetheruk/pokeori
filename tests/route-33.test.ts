import { describe, expect, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { getBattleById } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { getLocationById } from '@/data/locations'
import { EXPLORE_AZALEA_TOWN_TASK_ID, ROUTE_33_ANTHONY_BATTLE_ID, ROUTE_33_ANTHONY_TASK_ID, route33Activity, route33AnthonyDrop } from '@/data/route-33'
import { journalEntries } from '@/data/journal/journey-journal'
import { subCategories } from '@/data/sub-region-map'
import { getTaskById } from '@/data/tasks'
import { UNION_CAVE_EXIT_TASK_ID, UNION_CAVE_TINY_FLICKER_TASK_ID } from '@/data/union-cave'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import type { TaskCondition } from '@/data/types'

const area = { category: 'Johto', subCategory: 'Azalea Town' }
const catchEntry = getLocationById('route-33-catch')!
const battle = getBattleById('route-33-battle')!
const field = fieldObservationGames.find(game => game.id === 'route-33-field-observation')!
const anthony = getBattleById(ROUTE_33_ANTHONY_BATTLE_ID)!
const approach = getTaskById(ROUTE_33_ANTHONY_TASK_ID)!
const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-24T07:00:00Z' })
const check = (conditions: TaskCondition[], data: Partial<RequirementData>) => conditions.every(condition =>
  checkRequirement(data as RequirementData, condition, { ...area, timeZone: 'UTC' }))

describe('Route 33 in Azalea Town', () => {
  test('all three normal activities group together once the main cave exit task is complete', () => {
    const before = { completedTasks: [stamp(UNION_CAVE_TINY_FLICKER_TASK_ID)] }
    const after = { completedTasks: [stamp(UNION_CAVE_EXIT_TASK_ID)] }
    for (const activity of [catchEntry, battle, field]) {
      expect(activity).toMatchObject({ ...area, name: 'Route 33', background: '/backgrounds/rocky-path.avif' })
      expect(activity.requirements).toEqual(subCategories['Azalea Town'].unlockRequirements!)
      expect(check(activity.requirements!, before)).toBe(false)
      expect(check(activity.requirements!, after)).toBe(true)
      expect(activity.rewards).toEqual([route33AnthonyDrop])
    }
    const items = ([['location', catchEntry], ['battle', battle], ['field-research', field]] as const)
      .map(([type, entry]) => ({ ...entry, type, originalData: entry }) as ExploreItem)
    expect(groupExploreLocations(items)).toMatchObject([{ kind: 'group', group: { ...area, name: 'Route 33', items } }])
  })

  test('each time band has the specified species and exact 100% pool, at the same level range', () => {
    const levelRange = { min: 31, max: 38 }
    expect(catchEntry.levelRange).toEqual(levelRange)
    expect(field.settings.levelRange).toEqual(levelRange)
    expect(battle.isWildBattle).toBe(true)
    expect(battle.maxPokemon).toBe(1)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(levelRange)
    const allDay = [[21, 25], [22, 10], [23, 25], [24, 10]]
    for (const [time, isDay] of [['05:59', false], ['06:00', true], ['17:59', true], ['18:00', false]] as const) {
      const expected = [...allDay, ...(isDay ? [[187, 25], [189, 5]] : [[167, 25], [168, 5]])]
      const currentTime = `2026-12-24T${time}:00Z`
      const active = (entry: { requirements?: TaskCondition[] }) => check(entry.requirements ?? [], { currentTime })
      expect(catchEntry.encounters.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expected)
      expect(expected.reduce((sum, [, weight]) => sum + weight!, 0)).toBe(100)
    }
  })

  test('Anthony uses the standard one-time trainer approach and a strong, balanced two-Pokémon team', () => {
    expect(route33AnthonyDrop).toMatchObject({ type: 'task_complete', targetId: ROUTE_33_ANTHONY_TASK_ID, dropChance: 80, secret: true })
    expect(approach).toMatchObject({
      ...area, name: 'A Trainer Approaches!', icon: { type: 'trainer', id: 'hiker' },
      requirements: route33Activity.requirements, completionTrigger: 'auto', repeatable: false, secret: true,
    })
    const completedTasks = [stamp(UNION_CAVE_EXIT_TASK_ID)]
    const introduced = [...completedTasks, stamp(ROUTE_33_ANTHONY_TASK_ID)]
    expect(check(route33AnthonyDrop.requirements!, { completedTasks: [] })).toBe(false)
    expect(check(route33AnthonyDrop.requirements!, { completedTasks })).toBe(true)
    expect(check(route33AnthonyDrop.requirements!, { completedTasks: introduced })).toBe(false)
    expect(check(anthony.requirements, { completedTasks })).toBe(false)
    expect(check(anthony.requirements, { completedTasks: introduced, battleResults: [{ battleId: anthony.id, wins: 0, losses: 1 }] })).toBe(true)
    expect(check(anthony.requirements, { completedTasks: introduced, battleResults: [{ battleId: anthony.id, wins: 1, losses: 1 }] })).toBe(false)
    expect(anthony).toMatchObject({ ...area, name: 'Hiker Anthony', trainerName: 'Anthony', trainerClassId: 'hiker', maxPokemon: 2, aiProfile: 'advanced', rewards: [{ type: 'currency', targetId: 'pokedollars', quantity: 1750, dropChance: 100 }] })
    expect(anthony.criteria ?? []).toEqual([])
    expect(anthony.enemyTeam.map(({ speciesId, level, nature }) => [speciesId, level, nature])).toEqual([[68, 49, 'adamant'], [76, 50, 'adamant']])
    for (const enemy of anthony.enemyTeam) {
      expect(enemy.ivs?.attack).toBe(31)
      expect(enemy.evs?.attack).toBe(252)
      expect(Object.values(enemy.evs ?? {}).reduce((total, value) => total + value, 0)).toBe(508)
    }
  })
  test('Explore Azalea Town follows Anthony’s win, rewards Explorer XP, and records the mainline checkpoint', () => {
    const task = getTaskById(EXPLORE_AZALEA_TOWN_TASK_ID)!
    expect(task).toMatchObject({
      ...area, name: 'Explore Azalea Town', background: '/backgrounds/johto-azalea-town.avif',
      completionTrigger: 'manual', completeButtonText: 'Explore', repeatable: false, secret: false,
      requirements: [{ type: 'battle_result', targetId: anthony.id, battleStatus: 'win', count: 1 }],
      rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
      exitModal: { title: 'Azalea Town', message: expect.stringContaining('stepping back in time') },
    })
    const completedTasks = [stamp(UNION_CAVE_EXIT_TASK_ID), stamp(ROUTE_33_ANTHONY_TASK_ID)]
    expect(check(task.requirements, {completedTasks})).toBe(false)
    expect(check(task.requirements, {completedTasks, battleResults: [{battleId: anthony.id, wins: 0, losses: 1}]})).toBe(false)
    expect(check(task.requirements, {completedTasks, battleResults: [{battleId: anthony.id, wins: 1, losses: 1}]})).toBe(true)
    expect(journalEntries.findIndex(entry => entry.taskId === EXPLORE_AZALEA_TOWN_TASK_ID)).toBeGreaterThan(journalEntries.findIndex(entry => entry.taskId === UNION_CAVE_EXIT_TASK_ID))
  })
})
