import { expect, test } from 'bun:test'
import type { Pokemon } from '@/payload-types'
import type { PokemonCriteria, TaskCondition } from '@/data/tasks'
import { EXPLORE_POKEMON_SELECT } from '@/utilities/game-data-scopes'
import { compactExplorePokemonForWire } from '@/utilities/pokemon/explore-wire-compact'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'
import { getRequirementProgress, isPokemonEligible, type RequirementData } from '@/utilities/requirements'
import { getOwnedPokemonGender } from '@/utilities/pokemon/gender'

const stats = { hp: 30, attack: 20, defense: 25, specialAttack: 35, specialDefense: 40, speed: 15 }
const source = { id: 'owned', speciesId: 1, formId: '1', name: 'Leaf', level: 12, nature: 'modest', ballType: 'friend-ball', size: 'L',
  obtainedRegion: 'Kanto', obtainedLocation: 'Pallet Town', obtainedSourceId: 'pallet-starter', partner: true, identified: true,
  shiny: false, isShadow: false, isRadiant: false, rarity: 'normal', stats, ivs: stats, evs: stats,
  locked: true, onBattleTeam: true, battleTeamPosition: 2, isCompanion: true, gender: 'female',
  markingSquare: true, markingCircle: false, markingTriangle: true, markingDiamond: false,
} as unknown as Pokemon
function project(value: Pokemon): Pokemon {
  return Object.fromEntries(Object.keys(EXPLORE_POKEMON_SELECT).filter((key) => key in value).map((key) => [key, value[key as keyof Pokemon]])) as unknown as Pokemon
}

test('Explore projections preserve every Pokemon eligibility criterion and explicit false/legacy rarity values', () => {
  const criteria: PokemonCriteria[] = [
    { speciesId: 1 }, { speciesId: 2 }, { region: ['kanto', 'johto'] }, { region: 'johto' }, { location: 'PALLET TOWN' }, { location: 'Viridian City' },
    { locationId: 'pallet-starter' }, { locationId: 'route-1' }, { ballType: 'friend-ball' }, { ballType: 'poke-ball' },
    { minLevel: 10 }, { minLevel: 20 }, { maxLevel: 20 }, { maxLevel: 10 }, { size: 'L' }, { size: 'S' },
    { nature: 'Modest' }, { nature: 'adamant' }, { shiny: true }, { shiny: false }, { isShadow: true }, { isShadow: false },
    { isRadiant: true }, { isRadiant: false }, { identified: true }, { identified: false }, { partner: true }, { partner: false },
    { formId: '1' }, { formId: '2' }, { type: 'Grass' }, { type: 'Fire' }, { rarity: 'normal' }, { rarity: 'shadow' }, { rarity: 'radiant' }, { rarity: 'shiny' },
    { stats: { hp: 25 } }, { stats: { hp: 40 } }, { ivs: { attack: 15 } }, { ivs: { attack: 30 } }, { evs: { speed: 10 } }, { evs: { speed: 20 } },
  ]
  for (const pokemon of [source, { ...source, rarity: undefined, isShadow: true }, { ...source, rarity: undefined, isRadiant: true },
    { ...source, rarity: undefined, shiny: true }, { ...source, partner: false, identified: false }]) {
    const projected = project(pokemon)
    const compacted = compactExplorePokemonForWire(projected)
    for (const criterion of criteria) {
      expect(isPokemonEligible(projected, criterion)).toBe(isPokemonEligible(pokemon, criterion))
      expect(isPokemonEligible(compacted, criterion)).toBe(isPokemonEligible(pokemon, criterion))
    }
    expect(resolvePokemonRarity(compacted)).toBe(resolvePokemonRarity(pokemon))
    expect(projected.stats).toEqual(pokemon.stats)
    expect(projected.ivs).toEqual(pokemon.ivs)
    expect(projected.evs).toEqual(pokemon.evs)
  }
})

test('Explore wire compaction preserves explicit identified: false, legacy rarity conflict, and shrinks typical rows', () => {
  const typicalRow = {
    id: 'mon-1',
    speciesId: 16,
    formId: '16',
    name: 'Pidgey',
    level: 5,
    nature: 'hardy',
    ballType: 'poke-ball',
    size: 'M',
    obtainedRegion: 'Kanto',
    obtainedLocation: 'Route 1',
    obtainedSourceId: 'route-1',
    partner: false,
    identified: true,
    shiny: false,
    isAlpha: false,
    isShadow: false,
    isRadiant: false,
    rarity: 'normal',
    ability: 'keen-eye',
    heldItemId: null,
    stats: { hp: 20, attack: 10, defense: 10, specialAttack: 9, specialDefense: 9, speed: 11 },
    ivs: { hp: 12, attack: 8, defense: 15, specialAttack: 4, specialDefense: 9, speed: 14 },
    evs: { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
    locked: false,
    onBattleTeam: false,
    battleTeamPosition: null,
    isCompanion: false,
    gender: 'male',
    markingSquare: false,
    markingCircle: false,
    markingTriangle: false,
    markingDiamond: false,
  } as unknown as Pokemon

  const compacted = compactExplorePokemonForWire(typicalRow)
  expect(JSON.stringify(compacted).length).toBeLessThan(JSON.stringify(typicalRow).length * 0.65)
  expect(resolvePokemonRarity(compacted)).toBe('normal')
  expect(isPokemonEligible(compacted, { evs: { hp: 0 } })).toBe(true)
  expect(isPokemonEligible(compacted, { evs: { hp: 1 } })).toBe(false)

  // Strict `identified === false` checks (e.g. fusion guard) must stay intact.
  const unidentified = compactExplorePokemonForWire({ ...typicalRow, identified: false } as unknown as Pokemon)
  expect(unidentified.identified).toBe(false)

  // Explicit `rarity: 'normal'` must NOT be stripped when a legacy rarity flag is truthy,
  // otherwise resolvePokemonRarity would fall back to the legacy flag.
  const explicitNormalWithLegacyFlag = compactExplorePokemonForWire({
    ...typicalRow,
    rarity: 'normal',
    shiny: true,
  } as unknown as Pokemon)
  expect(explicitNormalWithLegacyFlag.rarity).toBe('normal')
  expect(resolvePokemonRarity(explicitNormalWithLegacyFlag)).toBe('normal')
})

test('Explore team, companion and consumable selection semantics survive projection and compaction', () => {
  const conditions: TaskCondition[] = [
    { type: 'pokemon_owned', count: 1, pokemonCriteria: { partner: true, region: 'kanto', identified: true } },
    { type: 'battle_team', battleTeamCheck: { position: 2, speciesId: 1, locationId: 'pallet-starter' } },
    { type: 'battle_team', battleTeamCheck: { position: 1, speciesId: 1 } },
    { type: 'companion', companionCheck: { partner: true, nature: 'modest' } },
  ]
  const data = { user: { id: 'owner' }, inventory: [], pokemon: [source], tcg: [], pokedex: [], completedTasks: [], battleResults: [], locationEncounterResults: [] } as unknown as RequirementData
  for (const condition of conditions) {
    expect(getRequirementProgress({ ...data, pokemon: [project(source)] }, condition)).toEqual(getRequirementProgress(data, condition))
    expect(getRequirementProgress({ ...data, pokemon: [compactExplorePokemonForWire(project(source))] }, condition)).toEqual(getRequirementProgress(data, condition))
  }
  expect(project(source).locked).toBe(true)
  expect(compactExplorePokemonForWire(project(source)).locked).toBe(true)
})

test('Explore selection cards retain female sprites and player markings', () => {
  const projected = project(source)
  const compacted = compactExplorePokemonForWire(projected)
  expect(getOwnedPokemonGender(projected)).toBe('female')
  expect(getOwnedPokemonGender(compacted)).toBe('female')
  for (const key of ['markingSquare', 'markingCircle', 'markingTriangle', 'markingDiamond'] as const) {
    expect(projected[key]).toBe(source[key])
    expect(Boolean(compacted[key])).toBe(Boolean(source[key]))
  }
})
