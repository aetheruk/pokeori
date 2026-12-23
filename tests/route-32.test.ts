import { describe, expect, mock, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { getRockSmashEncounter } from '@/data/games/rock-smash'
import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_TM_ID } from '@/data/headbutt'
import { A_CHAT_WITH_FALKNER_TASK_ID } from '@/data/johto-violet-gym'
import { locations } from '@/data/locations'
import { ROUTE_32_ROCK_SMASH_ID, ROUTE_32_SHINY_BELL_TASK_ID, route32ItemDiscoveries, route32ItemDiscoveryDrops } from '@/data/route-32'
import { tasks } from '@/data/tasks'
import { getRockSmashCaptureRewards } from '@/utilities/research/rock-smash-capture'
import { rollRockSmashPokemon } from '@/utilities/research/rock-smash'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const area = { category: 'Johto', subCategory: 'Violet City' }
const catching = locations.find(({ id }) => id === 'route-32-catch')!
const battle = battles.find(({ id }) => id === 'route-32-battle')!
const field = fieldObservationGames.find(({ id }) => id === 'route-32-field-observation')!
const fishing = fishingGames.find(({ id }) => id === 'route-32-fishing')!
const headbutt = fishingGames.find(({ id }) => id === 'route-32-headbutt')!
const rockSmash = allGames.find(({ id }) => id === ROUTE_32_ROCK_SMASH_ID)!

describe('Route 32', () => {
  test('successful normal Route 32 activities offer four independent one-time item discoveries', () => {
    expect(route32ItemDiscoveries.map(({ itemId, quantity, chance }) => [itemId, quantity, chance])).toEqual([
      ['unstable-poison-barb', 1, 5],
      ['unstable-miracle-seed', 1, 5],
      ['battle-super-potion', 3, 10],
      ['great-ball', 5, 10],
    ])
    const ids = new Set(route32ItemDiscoveries.map(({ taskId }) => taskId))
    for (const activity of [catching, battle, field]) {
      expect(activity.rewards?.filter(({ targetId }) => ids.has(String(targetId)))).toEqual(route32ItemDiscoveryDrops)
    }
    for (const activity of [fishing, headbutt, rockSmash, ...battles.filter(({ id }) => id.startsWith('route-32-') && id !== battle.id)]) {
      expect(activity.rewards?.some(({ targetId }) => ids.has(String(targetId))) ?? false).toBe(false)
    }
    const chat = { taskId: A_CHAT_WITH_FALKNER_TASK_ID, count: 1, completedAt: '2026-12-16T20:00:00Z' }
    for (const { taskId, itemId, name, quantity, chance } of route32ItemDiscoveries) {
      const task = tasks.find(({ id }) => id === taskId)!
      expect(task).toMatchObject({ ...area, name: `Item Found: ${name}`, secret: true, repeatable: false,
        completionTrigger: 'auto', requirements: catching.requirements, criteria: [],
        rewards: [{ type: 'item', targetId: itemId, quantity }],
        exitModal: { title: `Item Found: ${name}`, icon: { type: 'item', id: itemId } },
      })
      const drop = route32ItemDiscoveryDrops.find(({ targetId }) => targetId === taskId)!
      expect(drop).toMatchObject({ type: 'task_complete', dropChance: chance, secret: true })
      expect(checkRequirement({ completedTasks: [chat] } as RequirementData, drop.requirements![0], area)).toBe(true)
      expect(checkRequirement({ completedTasks: [chat, { ...chat, taskId }] } as RequirementData, drop.requirements![0], area)).toBe(false)
    }
  })

  test('one Violet City card becomes available only after the Falkner chat', () => {
    const chat = { taskId: A_CHAT_WITH_FALKNER_TASK_ID, count: 1, completedAt: '2026-12-16T20:00:00Z' }
    const activities = [['location', catching], ['battle', battle], ['field-research', field]] as const
    for (const [, activity] of activities) {
      expect(activity).toMatchObject(area)
      expect(activity.requirements).toEqual([{ type: 'task_completed', targetId: chat.taskId }])
      const condition = activity.requirements![0]
      expect(checkRequirement({ completedTasks: [] } as Partial<RequirementData> as RequirementData, condition, area)).toBe(false)
      expect(checkRequirement({ completedTasks: [chat] } as RequirementData, condition, area)).toBe(true)
    }
    const items = [...activities, ['game', fishing] as const, ['game', headbutt] as const, ['game', rockSmash] as const]
      .map(([type, entry]) => ({ ...entry, type, originalData: entry }) as ExploreItem)
    expect(groupExploreLocations(items)).toMatchObject([{ kind: 'group', group: { ...area, name: 'Route 32', items } }])
  })

  test('all three modes use levels 29–36 and the same correctly gated pool', () => {
    const range = { min: 29, max: 36 }
    expect(catching.levelRange).toEqual(range)
    expect(field.settings.levelRange).toEqual(range)
    expect(battle.isWildBattle).toBe(true)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(range)
    const allDay = [[20, 24], [23, 22], [70, 12], [179, 22]]
    for (const [time, isDay] of [['05:59', false], ['06:00', true], ['17:59', true], ['18:00', false]] as const) {
      const expected = [...allDay, ...(isDay ? [[187, 20]] : [[42, 8], [194, 12]])]
      const currentTime = `2026-12-16T${time}:00Z`
      const active = (entry: { requirements?: typeof catching.requirements }) =>
        (entry.requirements ?? []).every((condition) =>
          checkRequirement({ currentTime } as RequirementData, condition, { ...area, timeZone: 'UTC' }))
      expect(catching.encounters.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expected)
      expect(expected.reduce((total, [, weight]) => total + weight, 0)).toBe(100)
    }
  })

  test('fishing uses standard HGSS rod pools and Headbutt uses both tree pools', () => {
    const pools = [
      ['old', 10, [[129, 85], [72, 15]]],
      ['good', 20, [[72, 55], [129, 40], [211, 5]]],
      ['super', 40, [[72, 70], [129, 20], [211, 10]]],
    ] as const
    const gate = { type: 'task_completed', targetId: A_CHAT_WITH_FALKNER_TASK_ID } as const
    expect(fishing.requirements).toEqual([gate])
    expect(fishing.criteria).toEqual([{ type: 'item_owned', targetId: 'old-rod' }])
    for (const [id, level, pool] of pools) {
      const rod = fishing.settings.rods[id]!
      expect(rod.levelRange).toEqual({ min: level, max: level })
      expect(rod.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight])).toEqual(pool.map((entry) => [...entry]))
    }
    expect(headbutt.requirements).toEqual([gate, { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID }])
    expect(headbutt.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
    expect(headbutt.settings.gatheringMode).toBe('headbutt')
    expect(Object.keys(headbutt.settings.rods)).toEqual(['old'])
    expect(headbutt.settings.rods.old!.levelRange).toEqual({ min: 29, max: 36 })
    expect(headbutt.settings.rods.old!.encounters.entries.map(({ speciesId, weight }) => [speciesId, weight]))
      .toEqual([[163, 56], [204, 24], [102, 20]])
  })

  test('Rock Smash rolls only Geodude and rare Shuckle for the Route 32 catch', () => {
    const encounter = getRockSmashEncounter(rockSmash.id)!
    expect(rockSmash).toMatchObject({
      requirements: [{ type: 'task_completed', targetId: A_CHAT_WITH_FALKNER_TASK_ID }],
      criteria: [{ type: 'item_owned', targetId: 'tm-rock-smash' }],
    })
    expect(encounter.locationId).toBe('route-32-catch')
    expect(encounter.levelRange).toEqual({ min: 29, max: 36 })
    expect(encounter.pool).toHaveLength(2)
    expect(rollRockSmashPokemon(() => 0.98999, encounter.pool)).toMatchObject({ speciesId: 74, chance: 99 })
    expect(rollRockSmashPokemon(() => 0.99, encounter.pool)).toMatchObject({ speciesId: 213, chance: 1 })
  })

  test('the tenth successful Route 32 Rock Smash catch completes A Shiny Bell once', async () => {
    const task = tasks.find(({ id }) => id === ROUTE_32_SHINY_BELL_TASK_ID)!
    expect(task).toMatchObject({
      secret: true, repeatable: false, completionTrigger: 'auto',
      rewards: [{ type: 'item', targetId: 'shell-bell', quantity: 1 }],
    })
    let wins = 9
    const recordWin = mock(async (_gameId: string) => { wins++ })
    expect(await getRockSmashCaptureRewards(rockSmash.id, false, recordWin)).toEqual([])
    expect(recordWin).not.toHaveBeenCalled()
    const rewards = await getRockSmashCaptureRewards(rockSmash.id, true, recordWin)
    expect(recordWin).toHaveBeenCalledWith(rockSmash.id)
    expect(rewards).toMatchObject([{ type: 'task_complete', targetId: task.id, dropChance: 100, secret: true }])
    const check = (routeWins: number) => {
      const data = {
        completedTasks: [{ taskId: A_CHAT_WITH_FALKNER_TASK_ID, count: 1 }],
        gameResults: [
          { gameId: rockSmash.id, wins: routeWins, losses: 1 },
          { gameId: 'dark-cave-west-rock-smash', wins: 50, losses: 0 },
        ],
      } as RequirementData
      return task.requirements.every((condition) => checkRequirement(data, condition, area))
    }
    expect(check(9)).toBe(false)
    expect(check(wins)).toBe(true)
  })
})
