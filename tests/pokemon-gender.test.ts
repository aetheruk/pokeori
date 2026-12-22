import { describe, expect, test } from 'bun:test'
import {
  isGenderCompatibleFormAbility,
  isNaturalFormAbilityForForm,
  resolveEvolvedAbility,
  resolveGenderCompatibleFormAbility,
} from '@/data/abilities'
import { MEGA_EVOLUTIONS } from '@/data/powers'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import {
  formatPokemonGenderLabel,
  getDefaultPokemonGender,
  getOwnedPokemonGender,
  rollPokemonGender,
} from '@/utilities/pokemon/gender'

describe('Pokemon gender data', () => {
  test('loads gender rates from source species data', () => {
    expect(getPokemonSpecies(1)?.gender_rate).toBe(1)
    expect(getPokemonSpecies(1)?.has_gender_differences).toBe(false)
    expect(getPokemonSpecies(3)?.has_gender_differences).toBe(true)
    expect(getPokemonSpecies(120)?.gender_rate).toBe(-1)
    expect(getPokemonSpecies(29)?.gender_rate).toBe(8)
    expect(getPokemonSpecies(32)?.gender_rate).toBe(0)
  })

  test('rolls legal genders from source gender rates', () => {
    expect(rollPokemonGender(120)).toBe('genderless')
    expect(rollPokemonGender(29)).toBe('female')
    expect(rollPokemonGender(32)).toBe('male')
    expect(rollPokemonGender(1, () => 0)).toBe('female')
    expect(rollPokemonGender(1, () => 0.999)).toBe('male')
  })

  test('defaults missing owned Pokemon gender to male for legacy records', () => {
    expect(getOwnedPokemonGender({})).toBe('male')
    expect(getDefaultPokemonGender(120)).toBe('genderless')
  })

  test('formats stored genders as display labels', () => {
    expect(formatPokemonGenderLabel('male')).toBe('Male')
    expect(formatPokemonGenderLabel('female')).toBe('Female')
    expect(formatPokemonGenderLabel('genderless')).toBe('Genderless')
  })

  test('supports Meowstic gender-specific abilities while retaining shared base stats', () => {
    expect(isNaturalFormAbilityForForm('678', 'prankster', 'male')).toBe(true)
    expect(isNaturalFormAbilityForForm('678', 'prankster', 'female')).toBe(false)
    expect(isNaturalFormAbilityForForm('678', 'competitive', 'female')).toBe(true)
    expect(isNaturalFormAbilityForForm('678', 'competitive', 'male')).toBe(false)

    expect(isGenderCompatibleFormAbility('678', 'prankster', 'male')).toBe(true)
    expect(isGenderCompatibleFormAbility('678', 'prankster', 'female')).toBe(false)
    expect(isGenderCompatibleFormAbility('678', 'competitive', 'female')).toBe(true)
    expect(isGenderCompatibleFormAbility('678', 'competitive', 'male')).toBe(false)

    const male = getPokemonForm('678', 'male')
    const female = getPokemonForm('678', 'female')
    expect(male?.stats).toEqual(female?.stats)
    expect(male?.stats).toEqual({
      hp: 74,
      attack: 48,
      defense: 76,
      'special-attack': 83,
      'special-defense': 81,
      speed: 104,
    })
  })

  test('retains ability slots on evolution and corrects incompatible legacy abilities', () => {
    expect(resolveEvolvedAbility('677', 'own_tempo', '678', Math.random, true, 'female')).toBe('competitive')
    expect(resolveEvolvedAbility('677', 'own_tempo', '678', Math.random, true, 'male')).toBe('prankster')
    expect(resolveEvolvedAbility('915', 'aroma_veil', '916', Math.random, false, 'female')).toBe('aroma_veil')
    expect(resolveEvolvedAbility('915', 'aroma_veil', '916', Math.random, false, 'male')).toBe('lingering_aroma')
    expect(resolveGenderCompatibleFormAbility('876', 'inner_focus', 'female')).toBe('own_tempo')
    expect(resolveGenderCompatibleFormAbility('678', 'competitive', 'male')).toBe('prankster')
    expect(resolveGenderCompatibleFormAbility('876', 'synchronize', 'female')).toBeUndefined()
  })

  test('uses one Mega Meowstic form with separate female sprites', () => {
    const megas = MEGA_EVOLUTIONS.filter((entry) => entry.baseFormId === '678')
    expect(megas.map((entry) => entry.megaFormId)).toEqual(['10314'])
    const formId = megas[0]!.megaFormId
    expect(getBundledPokemonSpriteUrl({ formId, female: true })).toEndWith('/female/10314.avif')
    expect(getBundledPokemonSpriteUrl({
      formId, female: true, family: 'gen-v', direction: 'back', shiny: true,
    })).toEndWith('/back/shiny-female/10314.avif')
  })

  test('gendered lookups leave the shared species and form indexes intact', () => {
    expect(getPokemonSpecies(916, 'base', 'female')?.stats.hp).toBe(115)
    expect(getPokemonForm('916')?.stats.hp).toBe(110)
    expect(getPokemonForm('902', 'female')?.stats.attack).toBe(92)
    expect(getPokemonSpecies(902, undefined, 'male')?.stats.attack).toBe(112)
    expect(getPokemonForm('876', 'female')?.evYield?.specialDefense).toBe(2)
    expect(getPokemonForm('876', 'male')?.evYield?.specialAttack).toBe(2)
  })

  test('applies source gender-specific stats to forms that differ', () => {
    const maleIndeedee = getPokemonForm('876', 'male')
    const femaleIndeedee = getPokemonForm('876', 'female')

    expect(maleIndeedee?.stats).not.toEqual(femaleIndeedee?.stats)
    expect(femaleIndeedee?.stats).toEqual({
      hp: 70,
      attack: 55,
      defense: 65,
      'special-attack': 95,
      'special-defense': 105,
      speed: 85,
    })
  })
})
