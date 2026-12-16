import { expect, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { snakeGames } from '@/data/games/snake'
import { journalEntries } from '@/data/journal/journey-journal'
import { locations } from '@/data/locations'
import { VIOLET_GYM_CHALLENGE_ID } from '@/data/johto-violet-gym'
import { route31LevelRange } from '@/data/route-31'
import {
  AN_APOLOGY_TASK_ID,
  BERRY_SQUASHING_GAME_ID,
  SAGE_NICOS_TRIAL_TASK_ID,
  SUFFICIENTLY_SQUASHED_TASK_ID,
  SAGE_CHOWS_TRIAL_TASK_ID,
  SAGELY_SUPPLIES_TASK_ID,
  RETURNING_TO_SPROUT_TOWER_TASK_ID,
  ELDER_SAGE_LI_BATTLE_ID,
  LIS_LAST_STAND_TASK_ID,
  CLEANSING_THE_TOWER_TASK_ID,
  DETERMINATION_TASK_ID,
  NATURES_BLESSING_TASK_ID,
  SAGE_EDMONDS_TRIAL_TASK_ID,
  SAGE_JINS_TRIAL_TASK_ID,
  SPROUT_TOWER_B2F_CATCH_ID,
  EXPLORE_SPROUT_TOWER_TASK_ID,
  LOSS_OF_AN_ONIX_TASK_ID,
  SAGE_NEALS_TRIAL_TASK_ID,
  SAGE_TROYS_TRIAL_TASK_ID,
  SPROUT_TOWER_2F_BATTLE_ID,
  SPROUT_TOWER_LOST_BALLOON_TASK_ID,
  SPROUT_TOWER_ENTRY_TASK_ID,
  TRAINING_WITH_SIX_SAGES_TASK_ID,
  VIOLET_CITY_GYM_TASK_ID,
  VIOLET_MYSTERIOUS_GIRL_TASK_ID,
  VIOLET_SWAYING_SAGE_TASK_ID,
} from '@/data/johto-sprout-tower'
import { tasks } from '@/data/tasks'
import { getTrainerSpriteUrl } from '@/data/trainers'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

test('winning Field Research on 2F has a 5% chance to award the one-time Lost Balloon task', () => {
  const source = fieldObservationGames.filter(({ rewards }) =>
    rewards?.some(({ targetId }) => targetId === SPROUT_TOWER_LOST_BALLOON_TASK_ID),
  )
  expect(source.map(({ id }) => id)).toEqual(['sprout-tower-2f-field-observation'])
  expect(source[0].rewards).toEqual([{ type: 'task_complete', targetId: SPROUT_TOWER_LOST_BALLOON_TASK_ID, dropChance: 5, secret: true }])
  expect(tasks.find(({ id }) => id === SPROUT_TOWER_LOST_BALLOON_TASK_ID)).toMatchObject({
    name: 'Lost Balloon',
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: source[0].requirements,
    rewards: [{ type: 'item', targetId: 'air-balloon', quantity: 1, dropChance: 100 }],
    exitModal: { title: 'Lost Balloon', icon: { type: 'item', id: 'air-balloon' } },
  })
})

test('Violet mainline opens the Gym, then the tower through the two story conversations', () => {
  const [gym, girl, sage, tower] = [
    VIOLET_CITY_GYM_TASK_ID, VIOLET_MYSTERIOUS_GIRL_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID, SPROUT_TOWER_ENTRY_TASK_ID,
  ].map((id) => tasks.find((task) => task.id === id)!)
  expect([gym, girl, sage, tower].map((task) => task.subCategory)).toEqual(['Violet City', 'Violet City', 'Violet City', 'Sprout Tower'])
  expect(getTrainerSpriteUrl(girl.icon.id)).toBe('/sprites/trainers/kimono-girl.avif')
  expect(getTrainerSpriteUrl(sage.icon.id)).toBe('/sprites/trainers/sage.avif')
  expect(girl.enterModal?.flatMap(({ buttons }) => buttons.map(({ text }) => text))).toContain('I smell?')
  expect(gym.enterModal?.[0].message).toContain('Falkner')
  expect(tower.enterModal?.[0].buttons).toEqual([{ text: 'Pay 500 Pokédollars', type: 'success' }])
  const firstGymNote = journalEntries.findIndex(({ taskId }) => taskId === VIOLET_CITY_GYM_TASK_ID)
  const lastTowerNote = journalEntries.findIndex(({ taskId }) => taskId === LIS_LAST_STAND_TASK_ID)
  expect(journalEntries.slice(firstGymNote, lastTowerNote + 1).map(({ taskId }) => taskId)).toEqual([VIOLET_CITY_GYM_TASK_ID, VIOLET_SWAYING_SAGE_TASK_ID, TRAINING_WITH_SIX_SAGES_TASK_ID, SAGE_TROYS_TRIAL_TASK_ID, LOSS_OF_AN_ONIX_TASK_ID, SAGE_NEALS_TRIAL_TASK_ID, DETERMINATION_TASK_ID, SAGE_JINS_TRIAL_TASK_ID, SAGE_EDMONDS_TRIAL_TASK_ID, CLEANSING_THE_TOWER_TASK_ID, SAGE_NICOS_TRIAL_TASK_ID, SUFFICIENTLY_SQUASHED_TASK_ID, SAGE_CHOWS_TRIAL_TASK_ID, SAGELY_SUPPLIES_TASK_ID, RETURNING_TO_SPROUT_TOWER_TASK_ID, LIS_LAST_STAND_TASK_ID])
})

test('Li uses his special portrait, three level 7 Bellsprout, and a player level cap of 45', () => {
  const returning = tasks.find(({ id }) => id === RETURNING_TO_SPROUT_TOWER_TASK_ID)!
  const battle = battles.find(({ id }) => id === ELDER_SAGE_LI_BATTLE_ID)!
  const lastStand = tasks.find(({ id }) => id === LIS_LAST_STAND_TASK_ID)!
  for (const entry of [returning, battle, lastStand]) {
    expect(entry.subCategory).toBe('Sprout Tower')
    expect(getTrainerSpriteUrl(entry.icon.id)).toBe('/sprites/trainers/special/li.avif')
  }
  expect(battle).toMatchObject({ trainerClassId: 'li', levelCap: 45, winMessage: 'What on earth was that?!', loseMessage: 'Train more, and approach me again when you’re ready.' })
  expect(battle.enemyTeam.map(({ speciesId, level }) => [speciesId, level])).toEqual([[69, 7], [69, 7], [69, 7]])
  const canFight = (hasReturned: boolean, wins: number, losses: number) =>
    battle.requirements.every((condition) => checkRequirement({
      completedTasks: hasReturned ? [{ taskId: returning.id, count: 1 }] : [],
      battleResults: [{ battleId: battle.id, wins, losses }],
    } as RequirementData, condition))
  expect(canFight(false, 0, 0)).toBe(false)
  expect(canFight(true, 0, 0)).toBe(true)
  expect(canFight(true, 0, 1)).toBe(true)
  expect(canFight(true, 1, 1)).toBe(false)
  expect(lastStand.exitModal?.message).toContain('Gym’s open')
})

test('Chow sends the player to Cherrygrove’s Poké Mart, where the wine is revealed', () => {
  const chow = tasks.find(({ id }) => id === SAGE_CHOWS_TRIAL_TASK_ID)!
  const supplies = tasks.find(({ id }) => id === SAGELY_SUPPLIES_TASK_ID)!
  expect(chow).toMatchObject({ category: 'Johto', subCategory: 'Sprout Tower', criteria: [], rewards: [] })
  expect(chow.requirements).toEqual([{ type: 'task_completed', targetId: SUFFICIENTLY_SQUASHED_TASK_ID }])
  expect(chow.enterModal?.some(({ message }) => message.includes('Cheri Wine'))).toBe(false)
  expect(supplies).toMatchObject({ category: 'Johto', subCategory: 'Cherrygrove City', background: '/backgrounds/shop.avif', criteria: [], rewards: [] })
  expect(supplies.requirements).toEqual([{ type: 'task_completed', targetId: SAGE_CHOWS_TRIAL_TASK_ID }])
  expect(supplies.enterModal?.[2].message).toContain('Cheri Wine')
  expect(supplies.exitModal?.message).toContain('back to Sprout Tower')
})

test('Berry Squashing is a 200-point story game that disappears only after a win', () => {
  const game = snakeGames.find(({ id }) => id === BERRY_SQUASHING_GAME_ID)!
  expect(game.settings).toMatchObject({ winScore: 200, foodScore: 10, sprites: { food: '/sprites/items/berries/cheri.avif' } })
  expect(game.settings.endless).toBeUndefined()
  expect(game.isEligibleForReplay).not.toBe(true)
  const canPlay = (briefed: boolean, wins: number, losses: number) =>
    game.requirements?.every((condition) => checkRequirement({
      completedTasks: briefed ? [{ taskId: SAGE_NICOS_TRIAL_TASK_ID, count: 1 }] : [],
      gameResults: [{ gameId: BERRY_SQUASHING_GAME_ID, wins, losses }],
    } as RequirementData, condition))
  expect(canPlay(false, 0, 0)).toBe(false)
  expect(canPlay(true, 0, 0)).toBe(true)
  expect(canPlay(true, 0, 3)).toBe(true)
  expect(canPlay(true, 1, 3)).toBe(false)
})

test('Sage Troy’s pitch is free and the authored jokes precede payment', () => {
  const exploration = tasks.find(({ id }) => id === EXPLORE_SPROUT_TOWER_TASK_ID)!
  const training = tasks.find(({ id }) => id === TRAINING_WITH_SIX_SAGES_TASK_ID)!
  expect(exploration.criteria).toEqual([])
  expect(exploration.exitModal?.message).toContain('a link to the past')
  expect(training.enterModal?.[0].message).toContain('If it does, try force.')
  expect(training.enterModal?.[1].buttons[0]).toMatchObject({ text: 'That’s some High Rules', type: 'navigate' })
  expect(training.enterModal?.at(-1)?.buttons[0]).toEqual({ text: 'Pay 5,000 Pokédollars', type: 'success' })
})

test('server enforces ordered progression, fees, handovers, 25 local wins and 10 basement catches', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-mainline.ts'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})

test('Neal unlocks all three Sprout Tower 2F activities at Route 31 levels', () => {
  const catching = locations.find(({ id }) => id === 'sprout-tower-2f-catch')!
  const battle = battles.find(({ id }) => id === SPROUT_TOWER_2F_BATTLE_ID)!
  const research = fieldObservationGames.find(({ id }) => id === 'sprout-tower-2f-field-observation')!
  for (const activity of [catching, battle, research]) {
    expect(activity.subCategory).toBe('Sprout Tower')
    expect(activity.name).toBe('Sprout Tower 2F')
    expect(activity.requirements).toEqual([{ type: 'task_completed', targetId: SAGE_NEALS_TRIAL_TASK_ID }])
  }
  expect(catching.levelRange).toEqual(route31LevelRange)
  expect(research.settings.levelRange).toEqual(route31LevelRange)
  expect(battle.isWildBattle).toBe(true)
  for (const { level } of battle.enemyTeam) expect(level).toEqual(route31LevelRange)
  const items = ([['location', catching], ['battle', battle], ['field-research', research]] as const)
    .map(([type, entry]) => ({ ...entry, type, originalData: entry }) as ExploreItem)
  expect(groupExploreLocations(items)).toMatchObject([
    { kind: 'group', group: { category: 'Johto', subCategory: 'Sprout Tower', name: 'Sprout Tower 2F', items } },
  ])

  for (const [clock, isNight] of [['05:59', true], ['06:00', false], ['17:59', false], ['18:00', true]] as const) {
    const data = { currentTime: `2026-12-14T${clock}:00Z` } as RequirementData
    const active = ({ requirements = [] }: { requirements?: TaskCondition[] }) =>
      requirements.every((requirement) => checkRequirement(data, requirement, { timeZone: 'UTC' }))
    const expected = isNight ? [[19, 34], [20, 25], [92, 25], [93, 15], [200, 1]] : [[19, 65], [20, 35]]
    expect(catching.encounters.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
    expect(battle.enemyTeam.filter(active).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expected)
    expect(research.settings.pokemonPool.filter(active).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expected)
  }
})

test('Tower payment controls and Troy’s post-handover dialogue work in order', () => {
  const result = Bun.spawnSync({ cmd: ['bun', 'tests/fixtures/sprout-tower-sign-ui.tsx'], stdout: 'pipe', stderr: 'pipe' })
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})

test('Jin’s reveal follows berry handover, and Edmond’s trial opens all three basement activities', () => {
  const blessing = tasks.find(({ id }) => id === NATURES_BLESSING_TASK_ID)!
  expect(blessing.requirements).toEqual([{ type: 'task_completed', targetId: SAGE_JINS_TRIAL_TASK_ID }])
  expect(blessing.criteria).toEqual([{ type: 'item_owned', targetId: 'cheri-berry', count: 20, consume: true }])
  expect(blessing.exitModal?.prelude?.[0].buttonText).toBe('Batch?')
  const catching = locations.find(({ id }) => id === SPROUT_TOWER_B2F_CATCH_ID)!
  const battle = battles.find(({ id }) => id === 'sprout-tower-b2f-battle')!
  const research = fieldObservationGames.find(({ id }) => id === 'sprout-tower-b2f-field-observation')!
  const pool = [[88, 35], [89, 5], [109, 35], [110, 5], [568, 20]]
  expect(catching.encounters.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(pool)
  expect(battle.enemyTeam.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(pool)
  expect(research.settings.pokemonPool.map(({ speciesId, weight }) => [speciesId, weight])).toEqual(pool)
  const items = ([['location', catching], ['battle', battle], ['field-research', research]] as const)
    .map(([type, entry]) => ({ ...entry, type, originalData: entry }) as ExploreItem)
  for (const item of items) {
    expect(item.requirements).toEqual([{ type: 'task_completed', targetId: SAGE_EDMONDS_TRIAL_TASK_ID }])
  }
  expect(groupExploreLocations(items)).toMatchObject([
    { kind: 'group', group: { category: 'Johto', subCategory: 'Sprout Tower', name: 'Sprout Tower B2F', items } },
  ])
})

test('Li’s optional post-Gym apology refunds only the training fee, once and unadvertised', () => {
  const apology = tasks.find(({ id }) => id === AN_APOLOGY_TASK_ID)!
  const training = tasks.find(({ id }) => id === TRAINING_WITH_SIX_SAGES_TASK_ID)!
  const canSee = (sawLastStand: boolean, wins: number) =>
    apology.requirements.every((condition) => checkRequirement({
      completedTasks: sawLastStand ? [{ taskId: LIS_LAST_STAND_TASK_ID, count: 1 }] : [],
      gameResults: [{ gameId: VIOLET_GYM_CHALLENGE_ID, wins, losses: 1 }],
    } as RequirementData, condition))
  expect(canSee(false, 1)).toBe(false)
  expect(canSee(true, 0)).toBe(false)
  expect(canSee(true, 1)).toBe(true)
  expect(apology).toMatchObject({
    name: 'An Apology',
    subCategory: 'Sprout Tower',
    chat: true,
    secret: false,
    repeatable: false,
    completionTrigger: 'manual',
    completeButtonText: 'Hello?',
    criteria: [],
    showCompletionResults: true,
    rewards: [{ type: 'currency', targetId: 'pokedollars', quantity: 5000, dropChance: 100, secret: true }],
  })
  expect(training.criteria).toContainEqual({ type: 'currency_owned', targetId: 'pokedollars', count: 5000, consume: true })
  expect(apology.enterModal?.flatMap(({ buttons }) => buttons.map(({ text }) => text))).toEqual(['You think?', 'I’m not giving you any more money.', 'Hmmm'])
  expect(apology.enterModal?.at(-1)?.buttons).toEqual([{ text: 'Hmmm', type: 'success' }])
  expect(tasks.filter(({ requirements }) => requirements.some(({ targetId }) => targetId === apology.id)).map(({ id }) => id)).toEqual(['sprout-tower-lis-proposition'])
  expect(journalEntries.some(({ taskId }) => taskId === apology.id)).toBe(false)
})
