import { describe, expect, test } from 'bun:test'
import { getBattleById } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { fishingGames } from '@/data/games/fishing'
import { BUG_GOD_RETURN_TASK_ID, HEADBUTT_TM_ID, ILEX_FOREST_HEADBUTT_ID } from '@/data/headbutt'
import { ILEX_FAR_AND_FETCHD_TASK_ID, ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID, ilexForestItemDiscoveries, ilexForestLevelRange } from '@/data/ilex-forest'
import { getLocationById } from '@/data/locations'
import { FAR_ID, FETCHD_ID } from '@/data/named-pokemon'
import { AZALEA_MYSTERIOUS_GIRL_TASK_ID } from '@/data/route-33'
import { subCategories } from '@/data/sub-region-map'
import { getTaskById } from '@/data/tasks'
import type { TaskCondition } from '@/data/types'
import { checkRequirement, isPokemonEligibleForConsumption, type RequirementData } from '@/utilities/requirements'
import { getNamedPokemonCandidates, rollNamedPokemon } from '@/utilities/pokemon/named-pokemon'
import { makeBattlePokemon } from './helpers/battle-fixtures'
import { AZALEA_HARVEST_CARD_ID } from '@/data/azalea-harvest'
import areaDetails from '@/data/explore-areas/johto-ilex-forest.json'

const catching = getLocationById('ilex-forest-catch')!
const battle = getBattleById('ilex-forest-battle')!
const research = fieldObservationGames.find(entry => entry.id === 'ilex-forest-field-observation')!
const headbutt = fishingGames.find(entry => entry.id === ILEX_FOREST_HEADBUTT_ID)!
const area = { category: 'Johto', subCategory: 'Ilex Forest', timeZone: 'UTC' }
const gate = { type: 'task_completed', targetId: AZALEA_MYSTERIOUS_GIRL_TASK_ID } as const
const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2027-01-02T00:00:00Z' })
const check = (conditions: TaskCondition[] = [], data: Partial<RequirementData>) =>
  conditions.every(condition => checkRequirement(data as RequirementData, condition, area))

describe('Ilex Forest', () => {
  test('all four activities have the forest map gate, and standard Headbutt requirements', () => {
    expect(subCategories['Ilex Forest'].unlockRequirements).toEqual([gate])
    for (const activity of [catching, battle, research, headbutt]) {
      expect(activity).toMatchObject({ name: 'Ilex Forest', category: 'Johto', subCategory: 'Ilex Forest', background: '/backgrounds/johto-ilex-forest.avif' })
      expect(activity.requirements).toContainEqual(gate)
      expect(check(activity.requirements, { completedTasks: [stamp(BUG_GOD_RETURN_TASK_ID)] })).toBe(false)
      expect(check(activity.requirements, { completedTasks: [stamp(BUG_GOD_RETURN_TASK_ID), stamp(gate.targetId)] })).toBe(true)
    }
    expect(headbutt.requirements).toEqual([gate, { type: 'task_completed', targetId: BUG_GOD_RETURN_TASK_ID }])
    expect(headbutt.criteria).toEqual([{ type: 'item_owned', targetId: HEADBUTT_TM_ID }])
    expect(headbutt.settings.gatheringMode).toBe('headbutt')
    expect(headbutt.settings.rods.old?.levelRange).toEqual(ilexForestLevelRange)
    expect(headbutt.settings.rods.old?.encounters.entries.map(e => [e.speciesId, e.weight])).toEqual([[204,40],[415,25],[412,20],[214,12],[840,3]])
    expect(Object.keys(areaDetails)).toEqual(expect.arrayContaining([
      'location:ilex-forest-catch', 'battle:ilex-forest-battle', 'game:ilex-forest-headbutt',
    ]))
  })

  test('catch, battle and research share the same 100% day/night pools', () => {
    expect(catching.levelRange).toEqual(ilexForestLevelRange)
    expect(research.settings.levelRange).toEqual(ilexForestLevelRange)
    for (const [time, isDay] of [['00:00', false], ['05:59', false], ['06:00', true], ['17:59', true], ['18:00', false], ['23:59', false]] as const) {
      const active = (e: { requirements?: TaskCondition[] }) => check(e.requirements, { currentTime: `2027-01-02T${time}:00Z` })
      const slots = catching.encounters.filter(active).map(e => [e.speciesId, e.chance])
      expect(slots).toEqual(isDay
        ? [[44,18],[47,16],[49,14],[83,12],[274,10],[541,10],[585,8],[123,5],[275,4],[470,3]]
        : [[44,16],[47,14],[168,14],[164,12],[83,12],[755,10],[756,9],[708,8],[709,3],[429,2]])
      expect(slots.reduce((sum, e) => sum + e[1], 0)).toBe(100)
      expect(battle.enemyTeam.filter(active).map(e => [e.speciesId, e.chance])).toEqual(slots)
      expect(research.settings.pokemonPool.filter(active).map(e => [e.speciesId, e.weight])).toEqual(slots)
    }
    expect(battle.isWildBattle).toBe(true)
    expect(battle.allowVariantCatches).toBe(true)
  })

  test('the three base modes share one-time secret discoveries with the correct rewards', () => {
    for (const activity of [catching, battle, research]) expect(activity.rewards).toEqual(ilexForestItemDiscoveries.drops)
    for (const [itemId, chance] of [['tiny-mushroom',10],['big-mushroom',5],['ether',5],['x-attack',10],['revive',5]] as const) {
      const targetId = `ilex-forest-found-${itemId}`
      const drop = ilexForestItemDiscoveries.drops.find(e => e.targetId === targetId)!
      expect(drop).toMatchObject({ type: 'task_complete', secret: true, dropChance: chance })
      const task = getTaskById(targetId)!
      expect(task).toMatchObject({ requirements: [gate], completionTrigger: 'auto', repeatable: false, secret: true, rewards: [{ type: 'item', targetId: itemId, quantity: 1 }] })
      expect(check(drop.requirements, { completedTasks: [stamp(gate.targetId)] })).toBe(true)
      expect(check(drop.requirements, { completedTasks: [stamp(gate.targetId), stamp(targetId)] })).toBe(false)
    }
  })

  test('Far and Fetchd each have an exclusive 1-in-35 roll on normal Farfetch’d', () => {
    for (const locationId of [catching.id, battle.id]) {
      const target = { speciesId: 83, formId: '83', rarity: 'normal', isAlpha: false, locationId } as const
      const candidates = getNamedPokemonCandidates(target)
      expect(candidates.map(c => [c.id, c.name, c.chance])).toEqual([[FAR_ID,'Far',35],[FETCHD_ID,'Fetchd',35]])
      for (const [time, id] of [['05:59', FETCHD_ID], ['06:00', FAR_ID], ['17:59', FAR_ID], ['18:00', FETCHD_ID]] as const) {
        const eligible = (entry: typeof candidates[number]) => check(entry.requirements, { currentTime: `2027-01-02T${time}:00Z` })
        expect(candidates.filter(eligible).map(c => c.id)).toEqual([id])
        expect(rollNamedPokemon(candidates, eligible, () => 1/35 - 0.000001)?.id).toBe(id)
        expect(rollNamedPokemon(candidates, eligible, () => 1/35)).toBeUndefined()
      }
      expect(getNamedPokemonCandidates({ ...target, rarity: 'shiny' })).toEqual([])
      expect(getNamedPokemonCandidates({ ...target, isAlpha: true })).toEqual([])
      expect(getNamedPokemonCandidates({ ...target, locationId: 'route-33-catch' })).toEqual([])
    }
  })
})

describe('Searching Far and Wide', () => {
  const intro = getTaskById(ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID)!
  const reunion = getTaskById(ILEX_FAR_AND_FETCHD_TASK_ID)!
  const far = makeBattlePokemon({ id: 'far-1', speciesId: 83, formId: '83', name: 'Far', namedPokemonId: FAR_ID, releaseLocked: true })
  const fetchd = makeBattlePokemon({ id: 'fetchd-1', speciesId: 83, formId: '83', name: 'Fetchd', namedPokemonId: FETCHD_ID, releaseLocked: true })
  const ordinary = makeBattlePokemon({ id: 'ordinary', speciesId: 83, formId: '83', name: 'Far' })
  const criteria = reunion.criteria

  test('intro shares the forest gate and return quest requires both true identities', () => {
    expect(intro.requirements).toEqual([gate])
    expect(intro.icon).toEqual({ type: 'trainer', id: 'firebreather' })
    expect(intro.enterModal?.length).toBe(3)
    expect(reunion.requirements).toEqual([gate, { type: 'task_completed', targetId: intro.id }])
    expect(reunion.repeatable).toBe(false)
    expect(reunion.rewards).toEqual([
      { type: 'item', targetId: AZALEA_HARVEST_CARD_ID, quantity: 25, secret: true },
      { type: 'xp', skill: 'catching', quantity: 2500 },
    ])
    expect(check(criteria, { pokemon: [far, fetchd] })).toBe(true)
    expect(check(criteria, { pokemon: [ordinary, fetchd] })).toBe(false)
    expect(check(criteria, { pokemon: [far, ordinary] })).toBe(false)
    expect(check(criteria, { pokemon: [far, { ...far, id: 'far-2' }] })).toBe(false)
    expect(check(criteria, { pokemon: [far, { ...fetchd, locked: true }] })).toBe(false)
  })

  test('release locks are bypassed only for the exact explicitly authorised identity', () => {
    expect(isPokemonEligibleForConsumption(far, criteria[0])).toBe(true)
    expect(isPokemonEligibleForConsumption(fetchd, criteria[0])).toBe(false)
    expect(isPokemonEligibleForConsumption(ordinary, criteria[0])).toBe(false)
    expect(isPokemonEligibleForConsumption(far, { ...criteria[0], allowNamedPokemonHandover: false })).toBe(false)
    expect(isPokemonEligibleForConsumption(far, { type:'pokemon_owned', consume:true, targetId:'83' })).toBe(false)
    expect(isPokemonEligibleForConsumption(far, { ...criteria[0], pokemonCriteria: { speciesId: 83 } })).toBe(false)
    expect(isPokemonEligibleForConsumption({ ...far, locked: true }, criteria[0])).toBe(false)
    expect(isPokemonEligibleForConsumption({ ...far, obtainedMethod: 'starter' }, criteria[0])).toBe(false)
  })

  test('each named bird stops spawning while owned, and both remain gone after the handover', () => {
    for (const [time, id, pokemon] of [['12:00', FAR_ID, far], ['22:00', FETCHD_ID, fetchd]] as const) {
      const candidates = getNamedPokemonCandidates({ speciesId: 83, formId: '83', rarity: 'normal', isAlpha: false, locationId: catching.id })
      const roll = (data: Partial<RequirementData>) => rollNamedPokemon(candidates, entry => check(entry.requirements, { ...data, currentTime: `2027-01-02T${time}:00Z` }), () => 0)
      expect(roll({ completedTasks: [], pokemon: [] })?.id).toBe(id)
      expect(roll({ completedTasks: [], pokemon: [pokemon] })).toBeUndefined()
      expect(roll({ completedTasks: [stamp(reunion.id)], pokemon: [] })).toBeUndefined()
      expect(roll({ completedTasks: [], pokemon: [ordinary] })?.id).toBe(id)
    }
  })
})
