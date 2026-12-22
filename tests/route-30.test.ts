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
  route30FlyingFishTaskId,
  route30JoeyBattleId,
  route30JoeyTaskId,
  route30JohnPokemonTaskId,
  route30MrPokemonHouseTaskId,
  route30RattataRunId,
} from '@/data/route-30'
import { cherrygroveCityShops } from '@/data/shops/entries/cherrygrove-city'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import { getTrainerSpriteUrl } from '@/data/trainers'
import type { TaskCondition } from '@/data/types'
import { resolveEnemyBattleEvs, resolveEnemyBattleIvs } from '@/utilities/battle/enemy-stat-rolls'
import { normalizeTrainerBattleItems } from '@/utilities/battle/trainer-items'
import { createArcadeRound, getArcadeSessionSettings, stepArcadeSimulation, verifyArcadeCheckpoint, type ArcadeInput } from '@/utilities/research/arcade-authority'
import { getAchievedUnclaimedMilestones, getEarnedRandomRepeatingRewards, getEarnedRepeatingRewards } from '@/utilities/research/endless-milestones'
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
    checkRequirement({
      completedTasks: [], battleResults: [], locationEncounterResults: [], fieldResearchResults: [],
      ...data,
    } as RequirementData, condition, context),
  )
}

describe('Cherrygrove Route 30', () => {
  test('The Dunnest Sparce opens with the Mart and grants research for all three forms once', () => {
    const task = tasks.find(({ id }) => id === 'cherrygrove-the-dunnest-sparce')!
    expect(task).toMatchObject({ ...context, repeatable: false, chat: true, criteria: [] })
    expect(task.requirements ?? []).toEqual(cherrygroveCityShops[0].requirements ?? [])
    expect(check(task.requirements)).toBe(false)
    expect(check(task.requirements, { completedTasks: [completed(cherrygroveGuideTaskId)] })).toBe(true)
    expect(task.rewards).toEqual(['206', '982', '10255'].map((targetId) => ({
      type: 'pokemon_research_xp', targetId, quantity: 30, dropChance: 100,
    })))
    expect(task.enterModal?.flatMap(({ buttons }) => buttons)).toEqual([
      { text: 'Nice tune…', type: 'navigate', id: 2 },
      { text: 'Okay?', type: 'navigate', id: 3 },
      { text: 'Huh.', type: 'navigate', id: 4 },
      { text: 'What on earth are you talking about?', type: 'navigate', id: 5 },
      { text: 'Walk Away', type: 'success' },
    ])
    expect(getTrainerSpriteUrl('pokemaniac')).toBe('/sprites/trainers/pokemaniac.avif')
  })

  test('all three modes group under Cherrygrove after the Traveling Salesman', () => {
    expect(subCategories['Route 30']).toBeUndefined()
    for (const [type, activity] of [['battle', battle], ['location', catching], ['field-research', field]] as const) {
      expect(activity).toMatchObject({ ...context, name: 'Route 30' })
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

  test('John Pokémon appears with Route 30 and requires five wild wins, two catches, two research wins and both trainer wins', () => {
    const task = tasks.find((entry) => entry.id === route30JohnPokemonTaskId)!
    expect(task).toMatchObject({
      ...context,
      name: 'Reaching John Pokémon',
      repeatable: false,
      completionTrigger: 'manual',
      exitModal: { title: 'Reaching John Pokémon' },
    })
    expect(task.requirements).toEqual(battle.requirements!)
    const completedTasks = [completed(cherrygroveSalesmanTaskId)]
    expect(check(task.requirements, { completedTasks })).toBe(true)
    expect(check(task.criteria, { completedTasks })).toBe(false)
    const result = { wins: 1, losses: 10 }
    const progress = {
      completedTasks,
      battleResults: [
        { battleId: battle.id, ...result, wins: 5 },
        { battleId: mikey.id, ...result },
        { battleId: don.id, ...result },
      ],
      locationEncounterResults: [{ locationId: catching.id, ...result, wins: 2 }],
      fieldResearchResults: [{ fieldResearchId: field.id, ...result, wins: 2 }],
    }
    expect(check(task.criteria, progress)).toBe(true)
    for (const battleId of [battle.id, mikey.id, don.id]) {
      expect(check(task.criteria, {
        ...progress,
        battleResults: [
          ...progress.battleResults.map((entry) =>
            entry.battleId === battleId ? { ...entry, wins: entry.wins - 1 } : entry,
          ),
          { battleId: joey.id, ...result, wins: 10 },
        ],
      })).toBe(false)
    }
    expect(check(task.criteria, {
      ...progress, locationEncounterResults: [{ locationId: catching.id, ...result }],
    })).toBe(false)
    expect(check(task.criteria, {
      ...progress, fieldResearchResults: [{ fieldResearchId: field.id, ...result }],
    })).toBe(false)
  })

  test('Mr. Pokémon’s house unlocks after reaching it and awards Researcher XP once', () => {
    const task = tasks.find((entry) => entry.id === route30MrPokemonHouseTaskId)!
    expect(task).toMatchObject({
      ...context,
      icon: { type: 'trainer', id: 'oak' },
      chat: true,
      repeatable: false,
      completionTrigger: 'manual',
      completeButtonText: 'Knock',
      criteria: [],
      rewards: [{ type: 'xp', skill: 'researching', quantity: 500 }],
    })
    expect(check(task.requirements, { completedTasks: [completed(cherrygroveSalesmanTaskId)] })).toBe(false)
    expect(check(task.requirements, { completedTasks: [completed(route30JohnPokemonTaskId)] })).toBe(true)
    const steps = task.enterModal!
    expect(getTrainerSpriteUrl(task.icon.id)).toBe('/sprites/trainers/special/oak.avif')
    expect(steps.every((step) => step.icon?.type === 'trainer')).toBe(true)
    const ids = steps.map((step) => step.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const [i, step] of steps.slice(0, -1).entries()) {
      expect(step.buttons[0]).toMatchObject({ type: 'navigate', id: ids[i + 1] })
    }
    expect(steps.at(-1)?.buttons).toEqual([{ text: 'Lead the way', type: 'success' }])
    expect(steps.some((step) => step.title === 'Professor Oak' && step.message === 'Violet?')).toBe(true)
  })

  test('Oak explains Pokémon energy at Elm’s Lab only after the house scene', () => {
    const task = tasks.find((entry) => entry.id === 'new-bark-a-common-frequency')!
    expect(task).toMatchObject({
      category: 'Johto',
      subCategory: 'New Bark Town',
      background: '/backgrounds/lab.avif',
      chat: true,
      repeatable: false,
      completionTrigger: 'manual',
      criteria: [],
      rewards: [{ type: 'xp', skill: 'researching', quantity: 2000 }],
    })
    expect(check(task.requirements, { completedTasks: [completed(route30JohnPokemonTaskId)] })).toBe(false)
    expect(check(task.requirements, { completedTasks: [completed(route30MrPokemonHouseTaskId)] })).toBe(true)
    const steps = task.enterModal!
    const ids = steps.map((step) => step.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const [i, step] of steps.slice(0, -1).entries()) {
      expect(step.buttons[0]).toMatchObject({ type: 'navigate', id: ids[i + 1] })
    }
    expect(steps.at(-1)?.buttons).toEqual([{ text: 'I’m listening', type: 'success' }])
    expect(task.exitModal?.message).toContain('hadn’t opened it')
  })

  test('the egg reveal follows the energy lesson and the theft uses the earlier hidden Crystal removal', () => {
    const task = tasks.find((entry) => entry.id === 'new-bark-whats-in-the-case')!
    const arrival = tasks.find((entry) => entry.id === 'new-bark-a-whole-new-world')!
    expect(task).toMatchObject({
      category: 'Johto',
      subCategory: 'New Bark Town',
      background: '/backgrounds/lab.avif',
      chat: true,
      repeatable: false,
      completionTrigger: 'manual',
      criteria: [],
      rewards: [],
    })
    expect(check(task.requirements, { completedTasks: [completed(route30MrPokemonHouseTaskId)] })).toBe(false)
    expect(check(task.requirements, { completedTasks: [completed('new-bark-a-common-frequency')] })).toBe(true)
    expect(arrival.criteria).toContainEqual({
      type: 'item_owned', targetId: 'shadow-crystal', count: 1, consume: true, secret: true,
    })
    const steps = task.enterModal!
    const reveal = steps.findIndex((step) => step.message.includes('is a Pokémon Egg'))
    expect(task.completeButtonText).toBe('Continue')
    expect(steps[reveal]?.message).toContain('A faint violet light pulses through the shell.')
    expect(steps.some((step) => step.message.includes('The Crystal didn’t change'))).toBe(true)
    const checkBag = steps.findIndex((step) => step.buttons.some((button) => button.text === 'Check my bag'))
    const theft = steps.findIndex((step) => step.message.includes('Someone’s taken the Crystal'))
    expect(reveal).toBeGreaterThanOrEqual(0)
    expect(checkBag).toBeGreaterThan(reveal)
    expect(theft).toBeGreaterThan(checkBag)
    for (const [i, step] of steps.slice(0, -1).entries()) {
      expect(step.buttons[0]).toMatchObject({ type: 'navigate', id: steps[i + 1].id })
    }
    expect(steps.at(-1)?.buttons).toEqual([{ text: 'Continue', type: 'success' }])
  })

  test('only Route 30 Field Observation rolls the once-only Flying Fish secret and it awards Pidgeot research', () => {
    expect(battle.rewards).toEqual([])
    expect(catching.rewards).toEqual([])
    expect(field.rewards).toEqual([
      { type: 'task_complete', targetId: route30FlyingFishTaskId, dropChance: 5, secret: true },
    ])
    expect(tasks.find((entry) => entry.id === route30FlyingFishTaskId)).toMatchObject({
      category: 'Secret',
      secret: true,
      repeatable: false,
      completionTrigger: 'auto',
      requirements: field.requirements!,
      rewards: [{ type: 'pokemon_research_xp', targetId: '18', quantity: 50, dropChance: 100 }],
      exitModal: { title: 'Flying Fish!', icon: { type: 'pokemon', id: '129' } },
    })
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

  test('hard mode queues a visible pickup at exact 200-point intervals from the round’s Researcher pool', () => {
    const repeating = hardRun.settings.endless!.repeatingRewards!
    expect(getEarnedRepeatingRewards(repeating, 10_000, 70)).toEqual([])
    const beginner = getArcadeSessionSettings('run', hardRun.settings, 60, 1)
    const experienced = getArcadeSessionSettings('run', hardRun.settings, 60, 42)
    expect(beginner.endless.repeatingRewards[0].rewards.map((r: any) => r.targetId)).toEqual(['nut-red'])
    expect(experienced.endless.repeatingRewards[0].rewards.map((r: any) => r.targetId))
      .toEqual(expect.arrayContaining(['nut-black', 'oran-berry', 'tamato-berry']))
    expect(experienced.endless.repeatingRewards[0].rewards.map((r: any) => r.targetId))
      .not.toContain('wiki-berry')
    let sim = createArcadeRound('run', beginner, 0, 1).simulation
    for (let tick = 0; tick < 600; tick++) {
      // This case checks only pickup cadence, independent of hazards.
      sim = stepArcadeSimulation('run', beginner, { ...sim, nextGround: Infinity })
      if (tick < 599) expect(sim.collectibles).toEqual([])
    }
    expect(sim.score).toBe(200)
    expect(sim.collectibles).toMatchObject([{ reward: { type: 'item', targetId: 'nut-red' } }])
    expect(sim.collectibleSchedules[0]).toBe(400)
    expect(getEarnedRandomRepeatingRewards({
      repeatingRewards: beginner.endless.repeatingRewards,
      finalScore: sim.score,
      collectedRewards: sim.collectedRewards,
    })).toEqual([])
  })

  test('a legacy in-progress run still settles its old score-based reward', () => {
    expect(getEarnedRepeatingRewards([
      { everyScore: 200, randomPool: 'research-forage', rewards: [] },
    ], 200, 1, () => 0)).toEqual([{ type: 'item', targetId: 'nut-red', quantity: 1 }])
  })

  test('hard mode forces earlier jumps yet the course stays playable through 10,000 verified points', () => {
    const startedAt = 1_800_000_000_000
    const settings = getArcadeSessionSettings('run', hardRun.settings, 60, 42)
    let round = createArcadeRound('run', settings, startedAt, 7)
    let idle = round.simulation
    for (let tick = 0; tick < 130; tick++) idle = stepArcadeSimulation('run', settings, idle)
    expect(idle.status).toBe('lost')
    let pewter = createArcadeRound('run', originalRun.settings, startedAt, 7).simulation
    for (let tick = 0; tick < 130; tick++) pewter = stepArcadeSimulation('run', originalRun.settings, pewter)
    expect(pewter.status).toBe('playing')

    let sim = round.simulation
    let inputs: ArcadeInput[] = []
    for (let tick = 1; tick <= 30_000; tick++) {
      const rocks = sim.obstacles.filter((o) => !o.isAerial && o.x + o.width > 147)
      const approaching = rocks.some((o) => o.x >= 137 && o.x < 215)
      const secondJump = sim.isJumping && !sim.hasDoubleJumped &&
        sim.velocity <= 0 && sim.playerY <= 80 && rocks.some((o) => o.x > 152 && o.x < 222)
      const jump: ArcadeInput[] = (!sim.isJumping && approaching) || secondJump
        ? [{ tick, kind: 'jump' }] : []
      inputs.push(...jump)
      sim = stepArcadeSimulation('run', settings, sim, jump)
      if (tick % 600 !== 0) continue
      const result = verifyArcadeCheckpoint('run', hardRun.settings, round, {
        kind: 'arcade', sessionId: round.sessionId, revision: round.revision,
        targetTick: tick, inputs,
      }, startedAt + (tick * 1000) / 60)
      if (!result.success) throw Error(result.error)
      expect(result.score).toBe(sim.score)
      round = result.roundData
      inputs = []
    }
    expect(round.simulation.status).toBe('playing')
    expect(round.simulation.speed).toBeGreaterThan(hardRun.settings.speed)
    expect(round.simulation.score).toBe(10_000)
    const collection = getEarnedRandomRepeatingRewards({
      repeatingRewards: round.settings.endless.repeatingRewards,
      finalScore: round.simulation.score,
      collectedRewards: round.simulation.collectedRewards,
    })
    const count = collection.reduce((sum, reward) => sum + Number(reward.quantity), 0)
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(50) // Missed pickups don't pay out.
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
