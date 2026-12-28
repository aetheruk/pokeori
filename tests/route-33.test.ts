import { describe, expect, test } from 'bun:test'
import { groupExploreLocations } from '@/components/game/features/explore/grouping'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { getBattleById } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { getLocationById } from '@/data/locations'
import { AZALEA_EAVESDROPPING_TASK_ID, AZALEA_SILVER_TASK_ID, AZALEA_IMPRESSED_ONLOOKER_TASK_ID, AZALEA_RED_HAIRED_BOY_BATTLE_ID, EXPLORE_AZALEA_TOWN_TASK_ID, ROUTE_33_ANTHONY_BATTLE_ID, ROUTE_33_ANTHONY_TASK_ID, route33Activity, route33AnthonyDrop } from '@/data/route-33'
import { journalEntries } from '@/data/journal/journey-journal'
import { subCategories } from '@/data/sub-region-map'
import { getTrainerSpriteUrl, getVsSeekerTrainerClasses } from '@/data/trainers'
import { getOverworldSpriteIdForProfileIcon, getOverworldSpriteSheet, getTrainerOverworldSpriteId } from '@/data/games/overworld-sprites'
import { existsSync } from 'node:fs'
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

describe('Azalea Town rival storyline', () => {
  const eavesdrop = getTaskById(AZALEA_EAVESDROPPING_TASK_ID)!
  const rival = getBattleById(AZALEA_RED_HAIRED_BOY_BATTLE_ID)!
  const silver = getTaskById(AZALEA_SILVER_TASK_ID)!

  test('mainline opens in order, retries losses, closes after the first win', () => {
    const arrived = [stamp(EXPLORE_AZALEA_TOWN_TASK_ID)]
    const listened = [...arrived, stamp(AZALEA_EAVESDROPPING_TASK_ID)]
    const loss = [{ battleId: rival.id, wins: 0, losses: 1 }]
    const win = [{ battleId: rival.id, wins: 1, losses: 1 }]
    expect(check(eavesdrop.requirements, { completedTasks: [] })).toBe(false)
    expect(check(eavesdrop.requirements, { completedTasks: arrived })).toBe(true)
    expect(check(rival.requirements, { completedTasks: arrived })).toBe(false)
    expect(check(rival.requirements, { completedTasks: listened, battleResults: loss })).toBe(true)
    expect(check(rival.requirements, { completedTasks: listened, battleResults: win })).toBe(false)
    expect(check(silver.requirements, { completedTasks: listened, battleResults: loss })).toBe(false)
    expect(check(silver.requirements, { completedTasks: listened, battleResults: win })).toBe(true)
    expect(silver).toMatchObject({ ...area, repeatable: false, secret: false, completionTrigger: 'manual', rewards: [{ type: 'xp', skill: 'battling', quantity: 500 }] })
    expect(journalEntries.findIndex(entry => entry.taskId === silver.id)).toBeGreaterThan(journalEntries.findIndex(entry => entry.taskId === EXPLORE_AZALEA_TOWN_TASK_ID))
  })

  test('dialogue portraits and names preserve the mystery until Silver introduces himself', () => {
    expect(eavesdrop).toMatchObject({ ...area, completeButtonText: 'Listen in', repeatable: false, secret: false, chat: true })
    expect(eavesdrop.enterModal).toHaveLength(6)
    expect(eavesdrop.enterModal?.slice(0, 4).map(node => node.title)).toEqual(['Man', 'Red-Haired Boy', 'Man', 'Red-Haired Boy'])
    expect(eavesdrop.enterModal?.[0].icon).toEqual({ type: 'trainer', id: 'proton' })
    expect(eavesdrop.enterModal?.[1].icon).toEqual({ type: 'trainer', id: 'chronicle-silver' })
    expect(getTrainerSpriteUrl('proton')).toBe('/sprites/trainers/special/proton.avif')
    expect(eavesdrop.enterModal?.flatMap(node => node.buttons.map(button => button.text))).toEqual(Array(6).fill('Continue listening'))
    expect(eavesdrop.enterModal?.at(-1)?.buttons[0].type).toBe('success')
    expect(silver.enterModal?.at(-1)?.message).toContain('The name’s Silver')
    expect(silver.enterModal?.at(-1)?.buttons[0].type).toBe('success')
  })

  test('rival has a trained but moderately invested three-Pokemon team and exactly one of each medicine', () => {
    expect(rival).toMatchObject({ ...area, name: 'Red-Haired Boy', trainerName: 'Red-Haired Boy', maxPokemon: 3, aiProfile: 'advanced', trainerItems: [
      { itemId: 'battle-hyper-potion', quantity: 1 }, { itemId: 'revive', quantity: 1 },
    ] })
    expect(rival.enemyTeam.map(({ speciesId, level }) => [speciesId, level])).toEqual([[160, 52], [94, 51], [169, 50]])
    for (const enemy of rival.enemyTeam) {
      expect(Object.values(enemy.evs ?? {}).reduce((sum, value) => sum + value, 0)).toBe(256)
      expect(Math.max(...Object.values(enemy.evs ?? {}))).toBeLessThanOrEqual(160)
      expect(Object.values(enemy.ivs ?? {}).every(value => value >= 20 && value <= 31)).toBe(true)
    }
  })
})

describe('Kurt and Slowpoke Well', () => {
  const onlooker = getTaskById(AZALEA_IMPRESSED_ONLOOKER_TASK_ID)!
  const map = subCategories['Slowpoke Well']
  const icon = { type: 'trainer', id: 'kurt' } as const

  test('Kurt approaches only after Silver’s follow-up, and completing the conversation opens the map', () => {
    expect(onlooker).toMatchObject({
      ...area, name: 'An Impressed Onlooker', icon,
      repeatable: false, secret: false, completionTrigger: 'manual', chat: true,
      completeButtonText: 'Hello?', rewards: [], criteria: [],
    })
    expect(onlooker.requirements).toEqual([{ type: 'task_completed', targetId: AZALEA_SILVER_TASK_ID }])
    const arrived = [stamp(EXPLORE_AZALEA_TOWN_TASK_ID), stamp(AZALEA_EAVESDROPPING_TASK_ID)]
    const won = { completedTasks: arrived, battleResults: [{ battleId: AZALEA_RED_HAIRED_BOY_BATTLE_ID, wins: 1, losses: 0 }] }
    expect(check(onlooker.requirements, won)).toBe(false)
    const spoke = { ...won, completedTasks: [...arrived, stamp(AZALEA_SILVER_TASK_ID)] }
    expect(check(onlooker.requirements, spoke)).toBe(true)
    expect(map.region).toBe('Johto')
    expect(map.unlockRequirements).toEqual([{ type: 'task_completed', targetId: onlooker.id }])
    expect(check(map.unlockRequirements!, won)).toBe(false)
    expect(check(map.unlockRequirements!, spoke)).toBe(false)
    expect(check(map.unlockRequirements!, { ...spoke, completedTasks: [...spoke.completedTasks, stamp(onlooker.id)] })).toBe(true)
    expect(journalEntries.findIndex(entry => entry.taskId === onlooker.id)).toBeGreaterThan(journalEntries.findIndex(entry => entry.taskId === AZALEA_SILVER_TASK_ID))
  })

  test('all eight dialogue steps use Kurt’s portrait and the final button completes the task without giving the promised reward early', () => {
    expect(onlooker.enterModal).toHaveLength(8)
    expect(onlooker.enterModal?.map(node => node.buttons[0].text)).toEqual([
      'Thanks!', 'Sure.', 'How can I help?', 'I sure have.', 'Isn’t that good?', 'Huh.', 'Actually, I just make my own.', 'Sweet!',
    ])
    for (const node of onlooker.enterModal ?? []) {
      expect(node.title).toBe('Kurt')
      expect(node.icon).toEqual(icon)
      expect(node.buttons[0]).toMatchObject(node.id === 8 ? { type: 'success' } : { type: 'navigate', id: node.id + 1 })
    }
    expect(onlooker.enterModal?.[2].message).toContain('Keen as Mustard')
    expect(onlooker.exitModal).toMatchObject({ title: 'An Impressed Onlooker', message: expect.stringContaining('wet, slimy well') })
    expect(onlooker.rewards).toEqual([])
  })

  test('Kurt has his own portrait, four-direction walking art, and is excluded from VS Seeker', () => {
    const portrait = getTrainerSpriteUrl('kurt')
    expect(portrait).toBe('/sprites/trainers/special/kurt.avif')
    expect(existsSync('public' + portrait)).toBe(true)
    expect(getTrainerOverworldSpriteId('kurt')).toBe('trainer-kurt')
    expect(getOverworldSpriteIdForProfileIcon('trainer-kurt')).toBe('trainer-kurt')
    const sheet = getOverworldSpriteSheet('trainer-kurt')!
    expect(sheet).toMatchObject({
      src: '/games/trainers/source/johto/kurt.png', frameWidth: 64, frameHeight: 64,
      rows: 4, columns: 4, directionRows: { down: 0, left: 1, right: 2, up: 3 },
    })
    expect(existsSync('public' + sheet.src)).toBe(true)
    expect(getVsSeekerTrainerClasses().some(trainer => trainer.id === 'kurt')).toBe(false)
  })
})
