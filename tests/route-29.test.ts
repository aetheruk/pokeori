import { describe, expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { locations } from '@/data/locations'
import { getIcon } from '@/data/user'
import {
  cherrygroveGuideTaskId,
  chikoritaDiscoveryTaskId,
  exploreCherrygroveTaskId,
  noctowlCapturedTaskId,
  noctowlEmperorBattleId,
  noctowlPosterTaskId,
  noctowlSightingTaskId,
  roadToCherrygroveTaskId,
} from '@/data/route-29'
import { shops } from '@/data/shops'
import { getRemainingStock, isOutOfStock } from '@/utilities/shops/stock'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { rollLuredEncounter } from '@/utilities/pokemon/encounter-spawn'
import {
  checkRequirement,
  getRegionTimeZone,
  getTimeZoneClockTime,
  type RequirementData,
} from '@/utilities/requirements'

const category = 'Johto'
const subCategory = 'New Bark Town'
const arrival = 'new-bark-a-whole-new-world'
const elm = 'new-bark-the-pokemon-professor'
const elmTask = tasks.find((task) => task.id === elm)!
const battle = battles.find((entry) => entry.id === 'route-29-battle')!
const catching = locations.find((entry) => entry.id === 'route-29-catch')!
const field = fieldObservationGames.find((entry) => entry.id === 'route-29-field-observation')!

const check = (conditions: TaskCondition[] = [], data: Partial<RequirementData> = {}) =>
  conditions.every((condition) =>
    checkRequirement({ completedTasks: [], ...data } as RequirementData, condition, { category, subCategory }),
  )
const done = (...taskIds: string[]) => ({
  completedTasks: taskIds.map((taskId) => ({ taskId, completedAt: '2026-12-04T00:00:00Z', count: 1 })),
})

describe('The Emperor of Dark Nights', () => {
  test('only successful Route 29 Field Observation can discover Chikorita after the Emperor is caught', () => {
    const reward = field.rewards.find((entry) => entry.targetId === chikoritaDiscoveryTaskId)!
    const discovery = tasks.find(({ id }) => id === chikoritaDiscoveryTaskId)!
    expect(reward).toMatchObject({ type: 'task_complete', dropChance: 15, secret: true })
    expect([...battle.rewards, ...catching.rewards].some((entry) => entry.targetId === chikoritaDiscoveryTaskId)).toBe(false)
    expect(discovery).toMatchObject({
      repeatable: false, secret: true, completionTrigger: 'auto',
      exitModal: { title: 'Out of the Hedgerow', icon: { type: 'pokemon', id: '152' } },
    })
    for (const currentTime of ['2026-12-06T04:00:00Z', '2026-12-06T12:00:00Z']) {
      for (const requirements of [reward.requirements, discovery.requirements]) {
        expect(check(requirements, { ...done(noctowlSightingTaskId), currentTime })).toBe(false)
        expect(check(requirements, { ...done(noctowlCapturedTaskId), currentTime })).toBe(true)
      }
    }
  })

  test('the poster shows alongside the Poké Mart but needs Researcher 42 to read', () => {
    const poster = tasks.find((entry) => entry.id === noctowlPosterTaskId)!
    expect(poster).toMatchObject({
      category: 'Johto', subCategory: 'Cherrygrove City', completeButtonText: 'Read',
    })
    expect(poster.requirements).toEqual([{ type: 'task_completed', targetId: cherrygroveGuideTaskId }])
    expect(check(poster.requirements, done(exploreCherrygroveTaskId))).toBe(false)
    expect(check(poster.requirements, done(cherrygroveGuideTaskId))).toBe(true)
    for (const level of [41, 42]) {
      const user = { skills: { researching: { level } } } as RequirementData['user']
      expect(check(poster.criteria, { user })).toBe(level === 42)
    }
  })

  test('only Route 29 Field Observation rolls the once-only sighting, after the poster and only at night', () => {
    const reward = field.rewards.find((entry) => entry.targetId === noctowlSightingTaskId)!
    expect(reward).toMatchObject({ type: 'task_complete', dropChance: 100 / 64, secret: true })
    expect([...battle.rewards, ...catching.rewards].some((entry) => entry.targetId === noctowlSightingTaskId)).toBe(false)
    expect(check(reward.requirements, { currentTime: '2026-12-06T09:00:00Z' })).toBe(false)
    for (const [utc, allowed] of [
      ['2026-12-06T08:59:59Z', false],
      ['2026-12-06T09:00:00Z', true],
      ['2026-12-06T20:59:59Z', true],
      ['2026-12-06T21:00:00Z', false],
    ] as const) {
      expect(check(reward.requirements, { ...done(noctowlPosterTaskId), currentTime: utc })).toBe(allowed)
    }
    expect(tasks.find((entry) => entry.id === noctowlSightingTaskId)).toMatchObject({
      secret: true, repeatable: false, completionTrigger: 'auto',
      rewards: [{ type: 'xp', skill: 'researching', quantity: 5000 }],
      exitModal: { title: 'The Emperor' },
    })
  })

  test('the New Bark battle is available after spotting the Emperor until it is caught', () => {
    const emperor = battles.find((entry) => entry.id === noctowlEmperorBattleId)!
    expect(emperor).toMatchObject({ category, subCategory, name: 'The Emperor', isWildBattle: true })
    expect(check(emperor.requirements, done(noctowlPosterTaskId))).toBe(false)
    expect(check(emperor.requirements, done(noctowlSightingTaskId))).toBe(true)
    expect(check(emperor.requirements, {
      ...done(noctowlSightingTaskId),
      battleResults: [{ battleId: noctowlEmperorBattleId, wins: 1, losses: 0 }],
    })).toBe(true)
    expect(check(emperor.requirements, done(noctowlSightingTaskId, noctowlCapturedTaskId))).toBe(false)
    expect(emperor.rewards).toEqual([])
    expect(emperor.captureRewards).toEqual([
      { type: 'task_complete', targetId: noctowlCapturedTaskId, secret: true },
    ])
    expect(tasks.find((entry) => entry.id === noctowlCapturedTaskId)).toMatchObject({
      repeatable: false, secret: true, rewards: [{ type: 'icon', targetId: 'pokemon-164' }],
    })
    expect(getIcon('pokemon-164')).toBeDefined()
  })
})

describe('Johto’s first main-story handoff', () => {
  test('groups Route 29 under New Bark Town and gates all three activities on Elm', () => {
    expect(check(elmTask.requirements)).toBe(false)
    expect(check(elmTask.requirements, done(arrival))).toBe(true)
    expect(elmTask.repeatable).toBe(false)
    expect(elmTask.chat).toBe(true)
    expect(elmTask.enterModal?.map((step) => step.buttons?.[0])).toEqual([
      { text: 'Continue', type: 'navigate', id: 2 },
      { text: 'Continue', type: 'navigate', id: 3 },
      { text: 'Pokégear?', type: 'navigate', id: 4 },
      { text: 'Mr. Pokémon?', type: 'navigate', id: 5 },
      { text: 'Thanks, Professor', type: 'success' },
    ])
    expect(elmTask.exitModal?.closeButtonText).toBe('On to Route 29')
    for (const entry of [battle, catching, field]) {
      expect([entry.category, entry.subCategory]).toEqual([category, subCategory])
      expect(check(entry.requirements, done(arrival))).toBe(false)
      expect(check(entry.requirements, done(arrival, elm))).toBe(true)
    }
    expect(subCategories[subCategory]?.region).toBe(category)
    expect(subCategories['Route 29']).toBeUndefined()
  })

  test('the road checks five Route 29 wins and two catches before Cherrygrove opens', () => {
    const road = tasks.find((task) => task.id === roadToCherrygroveTaskId)!
    const explore = tasks.find((task) => task.id === exploreCherrygroveTaskId)!
    const city = subCategories['Cherrygrove City']
    const stats = (wins: number, catches: number) => ({
      battleResults: [{ battleId: battle.id, wins, losses: 9 }, { battleId: 'new-bark-lyra-battle', wins: 9, losses: 0 }],
      locationEncounterResults: [{ locationId: catching.id, wins: catches, losses: 9 }, { locationId: 'other-route', wins: 9, losses: 0 }],
    })
    expect(road).toMatchObject({ category, subCategory, repeatable: false, completionTrigger: 'manual' })
    expect(check(road.requirements, { ...done(arrival), ...stats(5, 2) })).toBe(false)
    expect(check(road.requirements, done(arrival, elm))).toBe(true)
    expect(check(road.criteria, stats(4, 2))).toBe(false)
    expect(check(road.criteria, stats(5, 1))).toBe(false)
    expect(check(road.criteria, stats(5, 2))).toBe(true)
    expect(city.region).toBe(category)
    expect(explore).toMatchObject({ category, subCategory: city.category, repeatable: false, completionTrigger: 'manual' })
    for (const requirements of [city.unlockRequirements, explore.requirements]) {
      expect(check(requirements, { ...done(arrival, elm), ...stats(5, 2) })).toBe(false)
      expect(check(requirements, done(arrival, elm, road.id))).toBe(true)
    }
    expect(explore.enterModal).toBeUndefined()
    expect(explore.exitModal?.message).toContain('déjà vu')
    expect(explore.rewards).toEqual([{ type: 'xp', skill: 'catching', quantity: 500 }])
  })

  test('the town guide unlocks five remedies and three single-pouch purchases a day', () => {
    const guide = tasks.find((task) => task.id === cherrygroveGuideTaskId)!
    const mart = shops.find((entry) => entry.id === 'cherrygrove-city-mart')!
    expect(guide).toMatchObject({ category, subCategory: 'Cherrygrove City', repeatable: false })
    expect(check(guide.requirements, done(roadToCherrygroveTaskId))).toBe(false)
    expect(check(guide.requirements, done(exploreCherrygroveTaskId))).toBe(true)
    expect(guide.enterModal?.map((step) => step.buttons?.[0]?.type))
      .toEqual(['navigate', 'navigate', 'navigate', 'navigate', 'navigate', 'navigate', 'success'])
    expect(check(mart.requirements, done(exploreCherrygroveTaskId))).toBe(false)
    expect(check(mart.requirements, done(exploreCherrygroveTaskId, guide.id))).toBe(true)
    const { items } = mart
    expect(items.flatMap((item) => item.rewards.map((reward) => reward.targetId)))
      .toEqual(['antidote', 'awakening', 'burn-heal', 'ice-heal', 'paralyze-heal', 'pouch-of-nuts'])
    for (const remedy of items.slice(0, -1)) expect(remedy.stock).toBeUndefined()
    const pouch = items.at(-1)!
    expect(pouch).toMatchObject({
      stock: 3,
      daily: true,
      cost: [{ type: 'currency', id: 'pokedollars', amount: 1000 }],
      rewards: [{ type: 'item', targetId: 'pouch-of-nuts', quantity: 1, dropChance: 100 }],
    })
    const today = new Date().toISOString()
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    expect(getRemainingStock(pouch, { count: 2, lastPurchasedAt: today })).toBe(1)
    expect(isOutOfStock(pouch, { count: 3, lastPurchasedAt: today })).toBe(true)
    expect(getRemainingStock(pouch, { count: 3, lastPurchasedAt: yesterday })).toBe(3)
  })

  test('the tour unlocks Cherrygrove Shore with the correct rod levels and local day/night pools', () => {
    const spot = fishingGames.find((entry) => entry.id === 'cherrygrove-city-fishing')!
    expect(spot).toMatchObject({ category, subCategory: 'Cherrygrove City' })
    expect(check(spot.requirements, done(exploreCherrygroveTaskId))).toBe(false)
    expect(check(spot.requirements, done(cherrygroveGuideTaskId))).toBe(true)
    const { old, good, super: superRod } = spot.settings.rods
    for (const [rod, level] of [[old, 10], [good, 20], [superRod, 40]] as const) {
      expect(rod?.levelRange).toEqual({ min: level, max: level })
    }
    for (const [utc, expectedTime, species] of [
      ['2026-12-03T20:59:59Z', 'night', 120], // 05:59 in Johto
      ['2026-12-03T21:00:00Z', 'day', 222], // 06:00
      ['2026-12-04T08:59:59Z', 'day', 222], // 17:59
      ['2026-12-04T09:00:00Z', 'night', 120], // 18:00
    ] as const) {
      const { hour } = getTimeZoneClockTime(new Date(utc), getRegionTimeZone(spot.category))
      const time = hour >= 6 && hour < 18 ? 'day' : 'night'
      expect(time).toBe(expectedTime)
      const pool = (rod: typeof old) => rod?.encounters.entries
        .filter((entry) => !entry.time || entry.time === time)
        .map(({ speciesId, weight }) => [speciesId, weight])
      expect(pool(old)).toEqual([[98, 15], [129, 85]])
      expect(pool(good)).toEqual([[98, 50], [129, 40], [species, 10]])
      expect(pool(superRod)).toEqual([[98, 60], [99, 10], [species, 30]])
    }
  })

  test('the Traveling Salesman appears after the tour and is just a one-time chat', () => {
    const salesman = tasks.find((task) => task.id === 'cherrygrove-traveling-salesman')!
    expect(salesman).toMatchObject({
      category, subCategory: 'Cherrygrove City', chat: true, repeatable: false,
      completionTrigger: 'manual', completeButtonText: 'Hey!', criteria: [], rewards: [],
    })
    expect(check(salesman.requirements, done(exploreCherrygroveTaskId))).toBe(false)
    expect(check(salesman.requirements, done(cherrygroveGuideTaskId))).toBe(true)
    expect(salesman.enterModal?.slice(0, -1).map((step) => step.buttons?.[0]?.id))
      .toEqual([2, 3, 4, 5])
    expect(salesman.enterModal?.at(-1)?.buttons).toEqual([
      { text: 'I couldn’t possibly see how that would benefit me at all.', type: 'success' },
    ])
    expect(salesman.exitModal).toBeUndefined()
  })

  test('the base level range is 25–32 for all three activities', () => {
    const levelRange = { min: 25, max: 32 }
    expect(catching.levelRange).toEqual(levelRange)
    expect(field.settings.levelRange).toEqual(levelRange)
    for (const enemy of battle.enemyTeam) expect(enemy.level).toEqual(levelRange)
  })

  test('the once-only Marill scene leads to Ethan, Lyra and a retryable trainer battle', () => {
    const marill = 'route-29-not-my-pokemon'
    for (const [entry, odds] of [[catching, 15], [field, 15], [battle, 5]] as const) {
      expect(entry.rewards).toContainEqual({
        type: 'task_complete', targetId: marill, dropChance: odds, secret: true,
      })
    }
    const marillTask = tasks.find((entry) => entry.id === marill)!
    expect(marillTask).toMatchObject({ secret: true, repeatable: false, completionTrigger: 'auto' })
    expect(marillTask.exitModal).toMatchObject({ title: 'Not My Pokémon', icon: { type: 'pokemon', id: '183' } })
    const ethan = tasks.find((entry) => entry.id === 'new-bark-ethans-adventure')!
    const lyra = tasks.find((entry) => entry.id === 'new-bark-lyras-late-appearance')!
    const lyraBattle = battles.find((entry) => entry.id === 'new-bark-lyra-battle')!
    for (const [entry, prerequisite] of [[ethan, marill], [lyra, ethan.id], [lyraBattle, lyra.id]] as const) {
      expect([entry.category, entry.subCategory]).toEqual([category, subCategory])
      const stats = { battleResults: [] } as Partial<RequirementData>
      expect(check(entry.requirements, { ...stats, ...done() })).toBe(false)
      expect(check(entry.requirements, { ...stats, ...done(prerequisite) })).toBe(true)
    }
    expect(lyraBattle.requirements).toContainEqual({
      type: 'battle_result', targetId: lyraBattle.id, battleStatus: 'win', inverse: true,
    })
    expect(lyraBattle.maxPokemon).toBe(3)
    expect(lyraBattle.winMessage).toBeTruthy()
    expect(lyraBattle.loseMessage).toBeTruthy()
    expect(lyraBattle.rewards).toEqual(['trainer-ethan', 'trainer-lyra'].map((targetId) => ({
      type: 'icon', targetId, dropChance: 100, secret: true,
    })))
    for (const reward of lyraBattle.rewards) expect(getIcon(String(reward.targetId))).toBeDefined()
  })

  // Johto uses Asia/Tokyo (UTC+9), not the server's local clock.
  for (const [utc, local, species] of [
    ['2026-12-03T20:59:59Z', '05:59', 163],
    ['2026-12-03T21:00:00Z', '06:00', 161],
    ['2026-12-04T00:00:00Z', '09:00', 161],
    ['2026-12-04T08:59:59Z', '17:59', 161],
    ['2026-12-04T09:00:00Z', '18:00', 163],
    ['2026-12-04T15:00:00Z', '00:00', 163],
  ] as const) {
    test(`all pools use the exact 35/35/30 split at ${local} Johto time`, () => {
      const active = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { currentTime: utc })
      const expected = [[16, 35], [19, 35], [species, 30]]
      const enemies = battle.enemyTeam.filter(active)
      expect(enemies.map((entry) => [entry.speciesId, entry.chance])).toEqual(expected)
      expect(catching.encounters.filter(active).map((entry) => [entry.speciesId, entry.chance]))
        .toEqual(expected)
      expect(field.settings.pokemonPool.filter(active).map((entry) => [entry.speciesId, entry.weight]))
        .toEqual(expected)
      for (const [roll, id] of [[0.3499, 16], [0.35, 19], [0.6999, 19], [0.7, species]]) {
        expect(rollLuredEncounter(enemies, undefined, () => roll)?.speciesId).toBe(id)
      }

      const caughtEmperor = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { ...done(noctowlCapturedTaskId), currentTime: utc })
      expect(catching.encounters.filter(caughtEmperor).map(({ speciesId }) => speciesId)).not.toContain(152)

      const afterDiscovery = (entry: { requirements?: TaskCondition[] }) =>
        check(entry.requirements, { ...done(noctowlCapturedTaskId, chikoritaDiscoveryTaskId), currentTime: utc })
      const expandedPool = [...expected, [152, 5]]
      const expandedEnemies = battle.enemyTeam.filter(afterDiscovery)
      expect(expandedEnemies.map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expandedPool)
      expect(catching.encounters.filter(afterDiscovery).map(({ speciesId, chance }) => [speciesId, chance])).toEqual(expandedPool)
      expect(field.settings.pokemonPool.filter(afterDiscovery).map(({ speciesId, weight }) => [speciesId, weight])).toEqual(expandedPool)
      expect(rollLuredEncounter(expandedEnemies, undefined, () => 0.9523)?.speciesId).toBe(species)
      expect(rollLuredEncounter(expandedEnemies, undefined, () => 0.9524)?.speciesId).toBe(152)
    })
  }
})
