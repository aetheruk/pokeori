import { describe, expect, test } from 'bun:test'
import { FIRST_PARTNER_PROTECTED_MESSAGE, isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import {
  buildPokemonReleaseRewards,
  getPokemonReleaseBlockMessage,
} from '@/utilities/pokemon/release-planning'

describe('pokemon release planning', () => {
  test('blocks a benched or evolved starter by provenance, not role or species', () => {
    expect(getPokemonReleaseBlockMessage({
      obtainedMethod: 'starter', partner: false, isCompanion: false, locked: false, onBattleTeam: false,
    })).toBe(FIRST_PARTNER_PROTECTED_MESSAGE)
    expect(getPokemonReleaseBlockMessage({
      obtainedSourceId: 'starter-bulbasaur', partner: false, isCompanion: false,
    })).toBe(FIRST_PARTNER_PROTECTED_MESSAGE)
    expect(getPokemonReleaseBlockMessage({
      obtainedMethod: 'caught', obtainedSourceId: 'route-24-catch',
    })).toBeNull()
  })

  test('recognizes an older Oak gift without protecting ordinary Cherish Ball captures', () => {
    const legacy = { ballType: 'cherish-ball', background: '/backgrounds/lab.avif' }
    expect(isFirstPartnerPokemon(legacy)).toBe(true)
    expect(isFirstPartnerPokemon({ ...legacy, background: '/backgrounds/grassy-route.avif' })).toBe(false)
    expect(isFirstPartnerPokemon({ ...legacy, obtainedMethod: 'caught' })).toBe(false)
    expect(isFirstPartnerPokemon({ ...legacy, obtainedSourceId: 'other-gift' })).toBe(false)
  })

  test('single and mixed bulk release reject first partners and release-locked Pokémon before granting or deleting', () => {
    const result = Bun.spawnSync({
      cmd: ['bun', 'tests/fixtures/first-partner-release.ts'],
      cwd: process.cwd(), stdout: 'pipe', stderr: 'pipe',
    })
    expect(new TextDecoder().decode(result.stderr)).toBe('')
    expect(result.exitCode).toBe(0)
  })
  test('blocks locked, battle team, and partner pokemon from release', () => {
    expect(getPokemonReleaseBlockMessage({ locked: true })).toBe(
      'Cannot release a locked Pokemon!',
    )
    expect(getPokemonReleaseBlockMessage({ onBattleTeam: true })).toBe(
      'Cannot release a Pokemon in your battle team!',
    )
    expect(getPokemonReleaseBlockMessage({ partner: true })).toBe(
      'Cannot release a Partner Pokemon!',
    )
    expect(getPokemonReleaseBlockMessage({ isCompanion: true })).toBe(
      'Cannot release a Partner Pokemon!',
    )
    expect(getPokemonReleaseBlockMessage({})).toBeNull()
  })

  test('unresearched release rewards only include candy and broken ball casing', () => {
    const rewards = buildPokemonReleaseRewards({
      pokemon: {
        level: 5,
        speciesId: 25,
        formId: '25',
      },
      pokedex: {},
      researchingLevel: 1,
    })

    expect(rewards).toEqual([
      {
        type: 'item',
        targetId: 'rare-candy-xs',
        quantity: 1,
        dropChance: 10,
      },
      {
        type: 'item',
        targetId: 'broken-ball-t1',
        quantity: 1,
        dropChance: 100,
      },
    ])
  })

  test('held items are returned as guaranteed release rewards', () => {
    const rewards = buildPokemonReleaseRewards({
      pokemon: {
        level: 5,
        speciesId: 25,
        formId: '25',
        heldItemId: 'hard-stone',
      },
      pokedex: {},
      researchingLevel: 1,
    })

    expect(rewards[0]).toEqual({
      type: 'item',
      targetId: 'hard-stone',
      quantity: 1,
      dropChance: 100,
    })
    expect(rewards).toHaveLength(3)
  })

  test('researched release rewards add five material rolls for that pokemon type', () => {
    const rewards = buildPokemonReleaseRewards({
      pokemon: {
        level: 5,
        speciesId: 25,
        formId: '25',
      },
      pokedex: {
        25: {
          25: { researchLevel: 2 },
        },
      },
      researchingLevel: 1,
    })

    expect(rewards).toHaveLength(7)
    expect(
      rewards.filter((reward) => reward.targetId === 'electric-component-t1'),
    ).toHaveLength(5)
  })
})
