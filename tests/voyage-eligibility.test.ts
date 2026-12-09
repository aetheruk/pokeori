import { describe, expect, test } from 'bun:test'
import type { VoyageCriteria } from '@/data/voyages/types'
import { isVoyagePokemonEligible } from '@/utilities/voyages/eligibility'
import { getVoyage } from '@/data/voyages'
import { tasks } from '@/data/tasks'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import type { TaskCondition } from '@/data/tasks/types'
import { EXPLORE_POKEMON_SELECT } from '@/utilities/game-data-scopes'

const pidgey = { speciesId: 16, formId: '16', level: 20 }
const oddish = { speciesId: 43, formId: '43', level: 20 }
const pikachu = { speciesId: 25, formId: '25', level: 20 }

describe('voyage pokemon eligibility', () => {
  test('allowedTypes filters by form type case-insensitively', () => {
    const flyingOnly: VoyageCriteria = { allowedTypes: ['flying'] }
    expect(isVoyagePokemonEligible(pidgey, flyingOnly)).toBe(true)
    expect(isVoyagePokemonEligible(oddish, flyingOnly)).toBe(false)
  })

  test('allowedSpeciesIds filters by species', () => {
    expect(
      isVoyagePokemonEligible(pidgey, { allowedSpeciesIds: [16] }),
    ).toBe(true)
    expect(
      isVoyagePokemonEligible(oddish, { allowedSpeciesIds: [16] }),
    ).toBe(false)
  })

  test('allowedFormIds filters by form', () => {
    expect(isVoyagePokemonEligible(pikachu, { allowedFormIds: ['25'] })).toBe(
      true,
    )
    expect(isVoyagePokemonEligible(pidgey, { allowedFormIds: ['25'] })).toBe(
      false,
    )
  })

  test('min level bound is enforced', () => {
    expect(isVoyagePokemonEligible(pidgey, { minLevel: 15 })).toBe(true)
    expect(isVoyagePokemonEligible(pidgey, { minLevel: 25 })).toBe(false)
  })

  test('empty criteria allows everything', () => {
    expect(isVoyagePokemonEligible(oddish, {})).toBe(true)
  })
})

describe('Safari Release & Monitor', () => {
  const voyage = getVoyage('safari-release-and-monitor')!
  const criteria = voyage.pokemonCriteria!
  const safariCatch = {
    ...oddish,
    obtainedMethod: 'caught',
    obtainedSourceId: 'safari-east-catch',
    ballType: 'great-ball',
  }

  test('accepts recorded Safari catches, independent of ball and species', () => {
    expect(EXPLORE_POKEMON_SELECT.obtainedMethod).toBe(true)
    expect(isVoyagePokemonEligible(safariCatch, criteria)).toBe(true)
    for (const obtainedSourceId of [
      'safari-west-standard-catch',
      'safari-north-fishing',
      'field-research-snap:safari-central-field-observation',
    ]) {
      expect(isVoyagePokemonEligible({ ...safariCatch, obtainedSourceId }, criteria)).toBe(true)
    }
    const nonSafariCatch = {
      ...safariCatch, ballType: 'safari-ball', obtainedSourceId: 'route-1-catch',
    }
    expect(isVoyagePokemonEligible(nonSafariCatch, criteria)).toBe(false)
    expect(isVoyagePokemonEligible({ ...safariCatch, obtainedMethod: 'gift' }, criteria)).toBe(false)
    expect(isVoyagePokemonEligible({ ...safariCatch, obtainedSourceId: null }, criteria)).toBe(false)
  })

  test('protects active and fused Pokémon from release', () => {
    for (const protectedState of [
      { onBattleTeam: true }, { isCompanion: true }, { partner: true },
      { fusedIntoPokemonId: 'fusion-root' }, { fusedWithPokemonId: 'fusion-donor' },
    ]) {
      expect(isVoyagePokemonEligible({ ...safariCatch, ...protectedState }, criteria)).toBe(false)
    }
  })

  test('unlocks at Rank 3 without requiring the introductory task', () => {
    const canStartAt = (rank: number) => voyage.requirements!.every((requirement) =>
      checkRequirement({
        user: { guilds: { 'fuchsia-research-guild': { rank } } },
        completedTasks: [],
      } as unknown as RequirementData, requirement as TaskCondition),
    )
    expect(canStartAt(2)).toBe(false)
    expect(canStartAt(3)).toBe(true)
    expect(tasks.find((task) => task.id === 'fuchsia-institute-rank-3-surveyor')
      ?.enterModal?.some((step) => step.message.includes('tag and release'))).toBe(true)
  })

  test('takes five catches and guarantees the approved Researcher and Institute payouts', () => {
    expect(voyage).toMatchObject({
      minPokemon: 5, maxPokemon: 5, durationMinutes: 180, isRepeatable: true,
      confirmRelease: true, independentSlot: true, successChance: 100,
    })
    expect(voyage.rewards).toEqual([
      {
        type: 'guild_xp', targetId: 'fuchsia-research-guild',
        quantity: { min: 50, max: 100 }, dropChance: 100,
      },
      { type: 'xp', skill: 'researching', quantity: 1000, dropChance: 100 },
    ])
  })
})
