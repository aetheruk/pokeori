import { describe, expect, test } from 'bun:test'
import { getBattleById } from '@/data/battles'
import { getLocationById } from '@/data/locations'
import { fieldObservationGames } from '@/data/games/field-observation'
import { unionCaveFishing } from '@/data/games/fishing/entries/union-cave'
import { route32LevelRange } from '@/data/route-32'
import { UNION_CAVE_SHADY_SELLER_TASK_ID } from '@/data/union-cave'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const catchEntry = getLocationById('union-cave-1f-catch')!
const battle = getBattleById('union-cave-1f-battle')!
const field = fieldObservationGames.find(({ id }) => id === 'union-cave-1f-field-observation')!
const [fishing] = unionCaveFishing

describe('Union Cave 1F', () => {
  test('all four activities unlock only after Shady Seller', () => {
    const area = { category: 'Johto', subCategory: 'Union Cave' }
    for (const activity of [catchEntry, battle, field, fishing]) {
      expect(activity).toMatchObject({ ...area, name: 'Union Cave 1F', background: '/backgrounds/johto-union-cave.avif' })
      expect(activity.requirements).toEqual([{ type: 'task_completed', targetId: UNION_CAVE_SHADY_SELLER_TASK_ID }])
      const gate = activity.requirements![0]!
      const done = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-23T21:00:00Z' })
      expect(checkRequirement({ completedTasks: [done('explore-union-cave')] } as RequirementData, gate, area)).toBe(false)
      expect(checkRequirement({ completedTasks: [done(UNION_CAVE_SHADY_SELLER_TASK_ID)] } as RequirementData, gate, area)).toBe(true)
    }
  })

  test('normal encounters share the same exact pool and Route 32 levels', () => {
    const pool = [
      [27,'27',17], [28,'28',5], [19,'10091',17], [42,'42',17],
      [41,'41',17], [74,'74',17], [95,'95',8], [208,'208',2],
    ]
    expect(catchEntry.encounters.map(({ speciesId, formId, chance }) => [speciesId, formId, chance])).toEqual(pool.map((entry) => [...entry]))
    expect(battle.enemyTeam.map(({ speciesId, formId, chance }) => [speciesId, formId, chance])).toEqual(pool.map((entry) => [...entry]))
    expect(field.settings.pokemonPool.map(({ speciesId, formId, weight }) => [speciesId, formId, weight])).toEqual(pool.map((entry) => [...entry]))
    expect(catchEntry.levelRange).toEqual(route32LevelRange)
    expect(field.settings.levelRange).toEqual(route32LevelRange)
    expect(battle.enemyTeam.every(({ level }) => JSON.stringify(level) === JSON.stringify(route32LevelRange))).toBe(true)
  })

  test('HGSS fishing odds and original rod levels; discoveries only in normal three activities', () => {
    expect(fishing.criteria).toEqual([{ type: 'item_owned', targetId: 'old-rod' }])
    expect(fishing.rewards).toEqual([])
    for (const [rod, level, pool] of [
      ['old',10,[[129,85],[118,15]]],
      ['good',20,[[129,40],[118,60]]],
      ['super',40,[[129,20],[118,70],[119,10]]],
    ] as const) {
      const config = fishing.settings.rods[rod]!
      expect(config.levelRange).toEqual({ min: level, max: level })
      expect(config.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight])).toEqual(pool.map((entry) => [...entry]))
    }
  })
})
