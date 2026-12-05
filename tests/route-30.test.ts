import { describe, expect, test } from 'bun:test'
import {
  getLocationCardGroupName,
  isLocationCardMode,
} from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { runGames } from '@/data/games/run'
import { locations } from '@/data/locations'
import { cherrygroveGuideTaskId, exploreCherrygroveTaskId } from '@/data/route-29'
import {
  cherrygroveSalesmanTaskId,
  joeyBestFriendTitleId,
  route30JoeyBattleId,
  route30JoeyTaskId,
  route30RattataRunId,
} from '@/data/route-30'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { resolveEnemyBattleEvs, resolveEnemyBattleIvs } from '@/utilities/battle/enemy-stat-rolls'
import { normalizeTrainerBattleItems } from '@/utilities/battle/trainer-items'
import { createArcadeRound, stepArcadeSimulation } from '@/utilities/research/arcade-authority'
import { getAchievedUnclaimedMilestones, getEarnedRepeatingRewards } from '@/utilities/research/endless-milestones'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const context = { category: 'Johto', subCategory: 'Cherrygrove City' }
const battle = battles.find((entry) => entry.id === 'route-30-battle')!
const catching = locations.find((entry) => entry.id === 'route-30-catch')!
const field = fieldObservationGames.find((entry) => entry.id === 'route-30-field-observation')!
const mikey = battles.find((entry) => entry.id === 'route-30-youngster-mikey')!
const don = battles.find((entry) => entry.id === 'route-30-bug-catcher-don')!
const joey = battles.find((entry) => entry.id === route30JoeyBattleId)!
const oldFriend = tasks.find((entry) => entry.id === route30JoeyTaskId)!
const hardRun = runGames.find((entry) => entry.id === route30RattataRunId)!
const originalRun = runGames.find((entry) => entry.id === 'joeys-rattata-run')!

function completed(taskId: string) {
  return { taskId, completedAt: '2026-12-05T00:00:00Z', count: 1 }
}

function check(requirements: TaskCondition[] = [], data: Partial<RequirementData> = {}) {
  return requirements.every((condition) =>
    checkRequirement({ completedTasks: [], battleResults: [], ...data } as RequirementData, condition, context),
  )
}

describe('Cherrygrove Route 30', () => {
  test('all three modes group under Cherrygrove after the Traveling Salesman', () => {
    expect(subCategories['Route 30']).toBeUndefined()
    for (const [type, activity] of [['battle', battle], ['location', catching], ['field-research', field]] as const) {
      expect(activity).toMatchObject({ ...context, name: 'Route 30', rewards: [] })
      expect(check(activity.requirements, {
        completedTasks: [completed(exploreCherrygroveTaskId), completed(cherrygroveGuideTaskId)],
      })).toBe(false)
      expect(check(activity.requirements, {
        completedTasks: [completed(cherrygroveSalesmanTaskId)],
      })).toBe(true)
      const item = { type, name: activity.name, originalData: activity } as ExploreItem
      expect(isLocationCardMode(item)).toBe(true)
      expect(getLocationCardGroupName(item)).toBe('Route 30')
    }
  })

  test('Mikey and Don unlock together after the salesman and remain until won', () => {
    for (const trainer of [mikey, don]) {
      expect(trainer).toMatchObject(context)
      expect(check(trainer.requirements, { completedTasks: [completed(cherrygroveGuideTaskId)] })).toBe(false)
      expect(check(trainer.requirements, { completedTasks: [completed(cherrygroveSalesmanTaskId)] })).toBe(true)
      expect(check(trainer.requirements, {
        completedTasks: [completed(cherrygroveSalesmanTaskId)],
        battleResults: [{ battleId: trainer.id, wins: 1, losses: 0 }],
      })).toBe(false)
      expect(trainer.enemyTeam.map((enemy) => enemy.level)).toEqual([42, 42])
    }
    expect(mikey.enemyTeam.map((enemy) => enemy.speciesId)).toEqual([18, 20])
    expect(mikey.enemyTeam[0].heldItemId).toBe('sharp-beak')
    expect(don.enemyTeam.map((enemy) => [enemy.speciesId, enemy.rarity])).toEqual([[12, 'normal'], [12, 'shiny']])
  })

  test('owning Joey’s title is required, equipping it is not', () => {
    const completedTasks = [completed(cherrygroveSalesmanTaskId)]
    const player = { title: 'new-beginnings', unlockedTitles: [joeyBestFriendTitleId] } as RequirementData['user']
    expect(check(oldFriend.requirements, { user: player })).toBe(false)
    expect(check(oldFriend.requirements, {
      completedTasks,
      user: { ...player, title: joeyBestFriendTitleId, unlockedTitles: [] },
    })).toBe(false)
    expect(check(oldFriend.requirements, { completedTasks, user: player })).toBe(true)
    expect(check(joey.requirements, { completedTasks })).toBe(false)
    expect(check(joey.requirements, { completedTasks: [...completedTasks, completed(oldFriend.id)] })).toBe(true)
    const [rattata] = joey.enemyTeam
    expect(rattata).toMatchObject({ speciesId: 19, level: 50, heldItemId: 'wiki-berry' })
    expect(Object.values(resolveEnemyBattleIvs({ enemy: rattata, level: 50 }))).toEqual(Array(6).fill(31))
    expect(Object.values(resolveEnemyBattleEvs({ enemy: rattata, level: 50 }))).toEqual(Array(6).fill(252))
    expect(normalizeTrainerBattleItems(joey.trainerItems)).toEqual([{ itemId: 'battle-full-restore', quantity: 2 }])
  })

  test('hard mode unlocks after a completed win or loss and has its own scoring and icon', () => {
    expect(check(hardRun.requirements)).toBe(false)
    for (const [wins, losses] of [[1, 0], [0, 1]]) {
      expect(check(hardRun.requirements, { battleResults: [{ battleId: joey.id, wins, losses }] })).toBe(true)
    }
    expect(check(hardRun.requirements, {
      battleResults: [{ battleId: 'cer-youngster-joey', wins: 1, losses: 0 }],
    })).toBe(false)
    expect(hardRun.settings.speed).toBeGreaterThan(originalRun.settings.speed)
    for (const [game, score] of [[hardRun, 20], [originalRun, 10]] as const) {
      let sim = createArcadeRound('run', game.settings, 0, 1).simulation
      for (let tick = 0; tick < 60; tick++) sim = stepArcadeSimulation('run', game.settings, sim)
      expect(sim.score).toBe(score)
    }
    const milestones = hardRun.settings.endless!.milestones
    expect(getAchievedUnclaimedMilestones(milestones, 9999)).toEqual([])
    expect(getAchievedUnclaimedMilestones(milestones, 10_000)[0]?.rewards)
      .toEqual([{ type: 'icon', targetId: 'pokemon-19' }])
  })

  test('hard mode grants one unlocked forage item per 200 points exactly', () => {
    const repeating = hardRun.settings.endless!.repeatingRewards!
    expect(getEarnedRepeatingRewards(repeating, 199, 70)).toEqual([])
    expect(getEarnedRepeatingRewards(repeating, 399, 1, () => 0.999)).toEqual([
      { type: 'item', targetId: 'nut-red', quantity: 1 },
    ])
    expect(getEarnedRepeatingRewards(repeating, 400, 70, () => 0.999)).toEqual([
      { type: 'item', targetId: 'tamato-berry', quantity: 2 },
    ])
    expect(getEarnedRepeatingRewards(repeating, 10_000, 70, () => 0)).toEqual([
      { type: 'item', targetId: 'nut-red', quantity: 50 },
    ])
  })

  test('the base level range is 26–33 for every mode', () => {
    const levelRange = { min: 26, max: 33 }
    expect(catching.levelRange).toEqual(levelRange)
    expect(field.settings.levelRange).toEqual(levelRange)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(levelRange)
  })

  const day = [[11, 21], [12, 6], [14, 21], [15, 6], [17, 30], [18, 8], [165, 8]]
  const night = [[20, 40], [163, 45], [167, 15]]
  for (const [utc, local, expected] of [
    ['2026-12-04T20:59:59Z', '05:59', night],
    ['2026-12-04T21:00:00Z', '06:00', day],
    ['2026-12-05T08:59:59Z', '17:59', day],
    ['2026-12-05T09:00:00Z', '18:00', night],
  ] as const) {
    test(`each mode has the same full 100% pool at ${local} Johto time`, () => {
      const active = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { currentTime: utc })
      const catchPool = catching.encounters.filter(active)
      expect(catchPool.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(catchPool.reduce((total, encounter) => total + encounter.chance, 0)).toBe(100)
      expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance]))
        .toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight]))
        .toEqual(expected)
    })
  }
})
