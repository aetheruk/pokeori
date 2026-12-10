import { describe, expect, test } from 'bun:test'
import { fieldObservationGames } from '@/data/games/field-observation'
import { chikoritaDiscoveryTaskId } from '@/data/route-29'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { rollFieldObservationVariantSubject } from '@/utilities/research/field-observation'
import { getFieldResearchSnapPokemonXpRewards, rollFieldResearchSnapShiny } from '@/utilities/research/field-research-snap-rewards'
import { BASE_SHINY_CHANCE } from '@/utilities/pokemon/shiny-odds'
import { createFieldResearchCompareRound } from '@/utilities/research/field-research-compare'
import {
  allowsFieldResearchBubbleClaims,
  createFieldResearchSnapRound,
  createFieldResearchCryRound,
  FIELD_RESEARCH_SNAP_TIME_LIMIT,
  FIELD_RESEARCH_SNAP_WINDOW_MS,
  getFieldResearchSnapCatchStatus,
  getFieldResearchSnapWindows,
  isFieldResearchSnapCorrect,
  getFieldResearchVariant,
  isFieldResearchCryCorrect,
} from '@/utilities/research/field-research-snap'

describe('Field Research Snap', () => {
  test('a shiny photo can resume the same catch but never opens a second encounter', () => {
    const locationId = 'field-research-snap:route-29-field-observation'
    const active = { locationId, startTime: 1000, expiry: 31000 }
    expect(getFieldResearchSnapCatchStatus({}, null, locationId, 2000)).toBe('available')
    expect(getFieldResearchSnapCatchStatus({}, active, locationId, 2000)).toBe('busy')
    expect(getFieldResearchSnapCatchStatus({ openedAt: 1000 }, active, locationId, 2000)).toBe('resume')
    expect(getFieldResearchSnapCatchStatus({ openedAt: 1000 }, active, locationId, 31000)).toBe('ended')
    expect(getFieldResearchSnapCatchStatus({ openedAt: 1000 }, null, locationId, 2000)).toBe('ended')
    expect(getFieldResearchSnapCatchStatus({ openedAt: 1000 }, { ...active, startTime: 1500 }, locationId, 2000)).toBe('ended')
  })

  test('grants deterministic Pokémon research XP for both roles at the standard milestones', () => {
    for (const [level, quantity] of [[1, 5], [17, 5], [18, 6], [50, 7], [70, 8], [100, 9]]) {
      expect(getFieldResearchSnapPokemonXpRewards('152', '25', level)).toEqual([
        { type: 'pokemon_research_xp', targetId: '152', quantity, dropChance: 100 },
        { type: 'pokemon_research_xp', targetId: '25', quantity, dropChance: 100 },
      ])
    }
    expect(getFieldResearchSnapPokemonXpRewards('152', '152', 1)).toMatchObject([{ targetId: '152', quantity: 10 }])
    expect(getFieldResearchSnapPokemonXpRewards('152', undefined, 1)).toMatchObject([{ targetId: '152', quantity: 5 }])
  })

  test('uses normal shiny odds, the form level 5 extra roll, and additional bonuses', () => {
    const chance = BASE_SHINY_CHANCE
    const roll = () => chance * 1.5
    expect(rollFieldResearchSnapShiny({ chance, formResearchLevel: 4, extraChance: 0 }, roll)).toBe(false)
    expect(rollFieldResearchSnapShiny({ chance, formResearchLevel: 5, extraChance: 0 }, roll)).toBe(true)
    expect(rollFieldResearchSnapShiny({ chance: 2 * chance, formResearchLevel: 4, extraChance: 0 }, roll)).toBe(true)
    expect(rollFieldResearchSnapShiny({ chance, formResearchLevel: 4, extraChance: chance }, roll)).toBe(true)
    expect(createFieldResearchSnapRound({ speciesId: 152, formId: '152', shiny: true }, [152]).shiny).toBe(true)
  })

  test('Snap, Cry, Compare and Investigation each get 1-in-8; muted Cry returns to Observation', () => {
    expect(Array.from({ length: 8 }, (_, roll) => getFieldResearchVariant(roll, true)))
      .toEqual(['snap', 'cry', 'compare', 'investigation', ...Array(4).fill('observation')])
    expect(Array.from({ length: 8 }, (_, roll) => getFieldResearchVariant(roll, false)))
      .toEqual(['snap', 'observation', 'compare', 'investigation', ...Array(4).fill('observation')])
  })

  test('only Observation and 360 Investigation support claiming bubbles', () => {
    const bubbleModes = (audio: boolean) => Array.from({ length: 8 }, (_, roll) => {
      const mode = getFieldResearchVariant(roll, audio)
      return allowsFieldResearchBubbleClaims(mode !== 'observation', mode === 'investigation')
    })
    expect(bubbleModes(true)).toEqual([false, false, false, true, true, true, true, true])
    expect(bubbleModes(false)).toEqual([false, true, false, true, true, true, true, true])
  })

  test('Compare asks about unequal stats, keeps real forms, and shuffles the answer slot', () => {
    const pidgey = { speciesId: 16, formId: '16' }
    const diglett = { speciesId: 50, formId: '10105' }
    // Pidgey is taller than Alolan Diglett, but slower. Both directions are possible.
    const round = (stat: number, slot: number) => {
      const rolls = [stat, slot]
      return createFieldResearchCompareRound(pidgey, [pidgey, diglett], () => rolls.shift()!)
    }
    expect(round(0, 0.9)).toEqual({
      gameType: 'field-research-compare', pokemon: [16, 50], formIds: ['16', '10105'],
      stat: 'height', isHighest: true,
    })
    expect(round(0.999, 0.1)).toMatchObject({
      pokemon: [50, 16], formIds: ['10105', '16'], stat: 'speed', isHighest: false,
    })
    const fallback = createFieldResearchCompareRound(pidgey, [pidgey], () => 0)!
    expect(fallback.pokemon).toContain(16)
    expect(new Set(fallback.pokemon).size).toBe(fallback.pokemon.length)
    expect(fallback.pokemon.length).toBeGreaterThan(1)
  })

  test('Compare can show six distinct Pokémon while preserving one correct answer', () => {
    const target = { speciesId: 143, formId: '143' }
    const pool = [10, 13, 16, 19, 25, 41, 143, 19].map((speciesId) => ({ speciesId }))
    const round = createFieldResearchCompareRound(target, pool, () => 0)!
    expect(round.pokemon).toHaveLength(6)
    expect(new Set(round.pokemon).size).toBe(6)
    expect(round.pokemon).toContain(target.speciesId)
    expect(round.pokemon.every((id) => pool.some((entry) => entry.speciesId === id))).toBe(true)
    expect(round).toMatchObject({ stat: 'height', isHighest: true })
    // Two species tied on height cannot produce a height question.
    const tied = [16, 19].map((speciesId) => ({ speciesId }))
    expect(createFieldResearchCompareRound(tied[0], tied, () => 0)?.stat).not.toBe('height')
  })

  test('Cry retains shiny/form identity and lets the player distinguish one target from distinct choices', () => {
    const round = createFieldResearchCryRound({ speciesId: 19, formId: '19-alola', shiny: true }, [19, 19, 41])
    expect(round).toMatchObject({ gameType: 'field-research-cry', targetFormId: '19-alola', shiny: true })
    expect(round.optionIds).toHaveLength(4)
    expect(new Set(round.optionIds).size).toBe(4)
    expect(round.optionIds).toContain(19)
    expect(round.optionIds).toContain(41)
    expect(isFieldResearchCryCorrect(19, 19, 29_999)).toBe(true)
    expect(isFieldResearchCryCorrect(19, 41, 1000)).toBe(false)
    expect(isFieldResearchCryCorrect(19, 19, 30_000)).toBe(false)
  })

  test('chooses from the eligible route pool, keeping the selected form and route level', () => {
    const route = fieldObservationGames.find(({ id }) => id === 'route-29-field-observation')!
    const subject = (currentTime: string, discovered: boolean) => {
      const data = {
        currentTime,
        completedTasks: discovered
          ? [{ taskId: chikoritaDiscoveryTaskId, completedAt: currentTime, count: 1 }]
          : [],
      } as RequirementData
      const pokemonPool = route.settings.pokemonPool.filter(({ requirements }) =>
        !requirements || requirements.every((r) => checkRequirement(data, r, {
          category: route.category, subCategory: route.subCategory,
        })),
      )
      return rollFieldObservationVariantSubject({ ...route.settings, pokemonPool }, () => 0.999)
    }
    expect(subject('2026-12-08T04:00:00Z', false)).toMatchObject({ speciesId: 161, level: 32 })
    expect(subject('2026-12-08T12:00:00Z', false)).toMatchObject({ speciesId: 163, level: 32 })
    expect(subject('2026-12-08T12:00:00Z', true)).toMatchObject({ speciesId: 152, formId: '152', level: 32 })
    expect(rollFieldObservationVariantSubject({ ...route.settings, pokemonPool: [] })).toBeUndefined()
    expect(rollFieldObservationVariantSubject({
      ...route.settings, pokemonPool: [{ speciesId: 19, formId: '19-alola', weight: 1 }],
    }, () => 0)).toMatchObject({ speciesId: 19, formId: '19-alola', level: 25 })
  })

  test('accepts the right photo in its window, not an empty, wrong or late shot', () => {
    const round = createFieldResearchSnapRound({ speciesId: 152, formId: '152' }, [152, 16, 19, 19], () => 0.99999)
    expect(round).toMatchObject({ gameType: 'field-research-snap', decoyIds: [16, 19] })
    expect(FIELD_RESEARCH_SNAP_WINDOW_MS).toBe(1000)
    const start = round.snapTargetAppearAtMs
    expect(start + FIELD_RESEARCH_SNAP_WINDOW_MS).toBeLessThan(FIELD_RESEARCH_SNAP_TIME_LIMIT * 1000)
    expect(isFieldResearchSnapCorrect(round, 152, start)).toBe(true)
    expect(isFieldResearchSnapCorrect(round, 152, start + 1_999)).toBe(true)
    expect(isFieldResearchSnapCorrect(round, 152, start + 2_001)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, start + 6000)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, getFieldResearchSnapWindows(start)[1])).toBe(true)
    expect(isFieldResearchSnapCorrect(round, null, start)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 16, start)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, start - 251)).toBe(false)
    expect(isFieldResearchSnapCorrect(round, 152, FIELD_RESEARCH_SNAP_TIME_LIMIT * 1000)).toBe(false)
  })
})
