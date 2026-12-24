import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { fieldObservationGames } from '@/data/games/field-observation'
import { A_CHAT_WITH_FALKNER_TASK_ID } from '@/data/johto-violet-gym'
import { locations } from '@/data/locations'
import {
  ALPH_RESEARCH_RUINED_TASK_ID,
  ALPH_OPPORTUNIST_ARTIST_TASK_ID,
  ALPH_RELIEVED_RESEARCHER_TASK_ID,
  ALPH_GRAFFITI_ARTIST_CATCH_ID,
} from '@/data/ruins-of-alph'
import { EXPLORE_UNION_CAVE_TASK_ID } from '@/data/route-32'
import { UNION_CAVE_EXIT_TASK_ID, UNION_CAVE_TRAVERSALS, UNION_CAVE_TINY_FLICKER_TASK_ID } from '@/data/union-cave'
import { subCategories } from '@/data/sub-region-map'
import { journalEntries } from '@/data/journal/journey-journal'
import exploreTasks from '@/data/explore-tasks.json'
import { route32Trainers } from '@/data/route-32-trainers'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const area = { category: 'Johto', subCategory: 'Violet City' }
const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-17T00:00:00Z' })
const battleResult = (battleId: string, wins: number) => ({ battleId, wins, losses: wins ? 0 : 1 })
const check = (conditions: TaskCondition[], data: Partial<RequirementData>) =>
  conditions.every((condition) => checkRequirement(data as RequirementData, condition, area))

describe('Route 32 trainer sequence', () => {
  test('Peter’s victory unlocks Explore Union Cave, and only completion opens its map', () => {
    const task = tasks.find(({ id }) => id === EXPLORE_UNION_CAVE_TASK_ID)!
    expect(task).toMatchObject({
      ...area,
      name: 'Explore Union Cave',
      completionTrigger: 'manual',
      repeatable: false,
      secret: false,
      completeButtonText: 'Enter',
      rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
      exitModal: { message: 'Looks like I’ll have to find my way through here to get to the next Gym.' },
    })
    const completedTasks = [stamp(A_CHAT_WITH_FALKNER_TASK_ID)]
    const peter = route32Trainers.at(-1)!.battleId
    expect(check(task.requirements, { completedTasks, battleResults: [] })).toBe(false)
    expect(check(task.requirements, { completedTasks, battleResults: [battleResult(peter, 0)] })).toBe(false)
    expect(check(task.requirements, { completedTasks, battleResults: [battleResult('route-32-fisherman-henry', 1)] })).toBe(false)
    const battleResults = [battleResult(peter, 1)]
    expect(check(task.requirements, { completedTasks, battleResults })).toBe(true)
    const mapGate = subCategories['Union Cave'].unlockRequirements!
    expect(subCategories['Union Cave'].icon).toEqual({ type: 'trainer', id: 'hiker' })
    expect(check(mapGate, { completedTasks, battleResults })).toBe(false)
    expect(check(mapGate, { completedTasks: [...completedTasks, stamp(task.id)], battleResults })).toBe(true)
    expect(exploreTasks.find(({ id }) => id === task.id)).toMatchObject({ requirements: task.requirements })
    expect(journalEntries.some(({ taskId }) => taskId === EXPLORE_UNION_CAVE_TASK_ID)).toBe(true)
  })

  test('Azalea Town opens on completing Exiting Union Cave, not merely winning the third traversal or the optional Cyndaquil quest', () => {
    const map = subCategories['Azalea Town']
    expect(map.icon).toEqual({ type: 'trainer', id: 'gym-johto-bugsy' })
    expect(map.unlockRequirements).toEqual([{ type: 'task_completed', targetId: UNION_CAVE_EXIT_TASK_ID }])
    const gameResults = UNION_CAVE_TRAVERSALS.map(gameId => ({ gameId, wins: 1, losses: 0 }))
    expect(check(map.unlockRequirements!, { gameResults, completedTasks: [] })).toBe(false)
    expect(check(map.unlockRequirements!, { gameResults, completedTasks: [stamp(UNION_CAVE_TINY_FLICKER_TASK_ID)] })).toBe(false)
    expect(check(map.unlockRequirements!, { gameResults, completedTasks: [stamp(UNION_CAVE_EXIT_TASK_ID)] })).toBe(true)
  })

  test('Gordon’s win unlocks a one-time brown Wooper flavour task', () => {
    const task = tasks.find(({ id }) => id === 'route-32-a-brown-wooper')!
    expect(task).toMatchObject({
      ...area,
      name: 'A Brown Wooper!',
      icon: { type: 'pokemon', id: '10253' },
      completionTrigger: 'manual',
      repeatable: false,
      secret: false,
      criteria: [],
      rewards: [{ type: 'xp', skill: 'catching', quantity: 100 }],
      exitModal: { message: 'Oh, it was just a regular Wooper covered in mud. Disappointing.' },
    })
    const completedTasks = [stamp(A_CHAT_WITH_FALKNER_TASK_ID)]
    const gordon = 'route-32-youngster-gordon'
    expect(check(task.requirements, { completedTasks, battleResults: [] })).toBe(false)
    expect(check(task.requirements, { completedTasks, battleResults: [battleResult(gordon, 0)] })).toBe(false)
    expect(check(task.requirements, { completedTasks, battleResults: [battleResult('route-32-battle', 1)] })).toBe(false)
    expect(check(task.requirements, { completedTasks, battleResults: [battleResult(gordon, 1)] })).toBe(true)
  })

  test('only the next introduction is eligible and each of the three route activities rolls 80%', () => {
    const sources = [
      locations.find(({ id }) => id === 'route-32-catch')!,
      battles.find(({ id }) => id === 'route-32-battle')!,
      fieldObservationGames.find(({ id }) => id === 'route-32-field-observation')!,
    ]
    const targets = new Set(route32Trainers.map(({ taskId }) => taskId))
    const approaches = sources.map(({ rewards }) => rewards!.filter(({ type, targetId }) =>
      type === 'task_complete' && targets.has(String(targetId))))
    expect(approaches[0]).toHaveLength(8)
    expect(approaches[1]).toEqual(approaches[0])
    expect(approaches[2]).toEqual(approaches[0])
    for (const drop of approaches[0]) expect(drop).toMatchObject({ dropChance: 80, secret: true })
    for (const game of allGames.filter(({ id }) => ['route-32-fishing', 'route-32-headbutt', 'route-32-rock-smash'].includes(id))) {
      expect(game.rewards.some(({ targetId }) => targets.has(String(targetId)))).toBe(false)
    }
    for (let i = 0; i <= route32Trainers.length; i++) {
      const upcoming = route32Trainers[i]
      const previous = route32Trainers.slice(0, i)
      const battleResults = previous.map(({ battleId }) => battleResult(battleId, 1))
      if (upcoming) battleResults.push(battleResult(upcoming.battleId, 0))
      const data = {
        completedTasks: [
          stamp(A_CHAT_WITH_FALKNER_TASK_ID),
          ...previous.map(({ taskId }) => stamp(taskId)),
          ...(i >= 3 ? [stamp(ALPH_RELIEVED_RESEARCHER_TASK_ID)] : []),
        ],
        battleResults,
      }
      const eligible = (player: typeof data) => approaches[0].filter(({ requirements = [] }) => check(requirements, player))
      expect(eligible(data).map(({ targetId }) => targetId)).toEqual(upcoming ? [upcoming.taskId] : [])
      if (!upcoming) continue
      const task = tasks.find(({ id }) => id === upcoming.taskId)!
      const trainerBattle = battles.find(({ id }) => id === upcoming.battleId)!
      expect(task).toMatchObject({
        name: 'A Trainer Approaches!', description: 'It looks like it’s time to battle.',
        icon: { type: 'trainer', id: upcoming.trainerClassId },
        secret: true, repeatable: false, completionTrigger: 'auto',
      })
      expect(check(task.requirements, data)).toBe(true)
      expect(check(trainerBattle.requirements, data)).toBe(false)
      const introduced = { ...data, completedTasks: [...data.completedTasks, stamp(upcoming.taskId)] }
      expect(eligible(introduced)).toHaveLength(0)
      expect(check(trainerBattle.requirements, introduced)).toBe(true)
      expect(check(trainerBattle.requirements, {
        ...introduced,
        battleResults: [...battleResults.slice(0, -1), battleResult(upcoming.battleId, 1)],
      })).toBe(false)
      if (previous.length > 0) {
        expect(check(trainerBattle.requirements, { ...introduced, battleResults: [] })).toBe(false)
      }
    }
  })

  test('Roland leads into the full Smeargle story before Gordon, without the optional Artist', () => {
    const gordon = route32Trainers.find(({ slug }) => slug === 'youngster-gordon')!
    const ralph = route32Trainers.find(({ slug }) => slug === 'fisherman-ralph')!
    const gordonTask = tasks.find(({ id }) => id === gordon.taskId)!
    const gordonBattle = battles.find(({ id }) => id === gordon.battleId)!
    const gordonReward = locations.find(({ id }) => id === 'route-32-catch')!.rewards!
      .find(({ targetId }) => targetId === gordon.taskId)!
    const ralphTask = tasks.find(({ id }) => id === ralph.taskId)!
    const prior = [stamp(A_CHAT_WITH_FALKNER_TASK_ID), ...route32Trainers.slice(0, 3).map(({ taskId }) => stamp(taskId))]
    const battleResults = route32Trainers.slice(0, 3).map(({ battleId }) => battleResult(battleId, 1))
    const phases = [
      [],
      [stamp(ALPH_RESEARCH_RUINED_TASK_ID)],
      [stamp(ALPH_RESEARCH_RUINED_TASK_ID), stamp(ALPH_OPPORTUNIST_ARTIST_TASK_ID)],
    ]
    for (const extra of phases) {
      const data = {
        completedTasks: [...prior, ...extra],
        battleResults,
        locationEncounterResults: [{
          locationId: ALPH_GRAFFITI_ARTIST_CATCH_ID, wins: extra.length === 2 ? 1 : 0, losses: 0,
        }],
      }
      expect(check(gordonReward.requirements!, data)).toBe(false)
      expect(check(gordonTask.requirements, data)).toBe(false)
      // Pre-update players may already have triggered his approach.
      expect(check(gordonBattle.requirements, {
        ...data, completedTasks: [...data.completedTasks, stamp(gordon.taskId)],
      })).toBe(false)
    }
    const reported = { completedTasks: [...prior, ...phases[2], stamp(ALPH_RELIEVED_RESEARCHER_TASK_ID)], battleResults }
    expect(check(gordonReward.requirements!, reported)).toBe(true)
    expect(check(gordonTask.requirements, reported)).toBe(true)
    expect(check(gordonBattle.requirements, {
      ...reported, completedTasks: [...reported.completedTasks, stamp(gordon.taskId)],
    })).toBe(true)

    // An existing Gordon victory stays valid: never roll back later progress.
    expect(check(ralphTask.requirements, {
      completedTasks: prior, battleResults: [...battleResults, battleResult(gordon.battleId, 1)],
    })).toBe(true)
  })

  test('rosters match the requested order and cap singles teams without requiring a full team', () => {
    const entries = route32Trainers.map(({ battleId }) => battles.find(({ id }) => id === battleId)!)
    expect(entries.map(({ trainerName, enemyTeam }) => [trainerName, enemyTeam.map(({ speciesId }) => speciesId)])).toEqual([
      ['Albert', [20, 42]], ['Liz', [30]], ['Roland', [33]], ['Gordon', [194]], ['Ralph', [119]],
      ['Justin', [129, 129, 129, 129]], ['Henry', [62, 186]], ['Peter', [227, 22]],
    ])
    for (const entry of entries) {
      const size = entry.enemyTeam.length
      expect(entry.maxPokemon).toBe(size)
      expect(entry.format).not.toBe('double')
      expect(entry.criteria ?? []).toEqual([])
      expect(entry.enemyTeam.every(({ level }) => typeof level === 'number' && level >= 44 && level <= 48)).toBe(true)
    }
  })
})
