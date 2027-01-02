import { describe, expect, test } from 'bun:test'
import { getEchoMapFlashCompanion } from '@/utilities/research/echo-map-flash-companion'

describe('Flash intro companion', () => {
  test('uses the companion’s name and sprite instead of Pikachu', () => {
    expect(getEchoMapFlashCompanion({ speciesId: 181, formId: '181', name: 'Beacon' })).toEqual({
      name: 'Beacon',
      sprite: '/sprites/pokemon/home/normal/181.avif',
    })
  })

  test('uses the actual form name and shiny sprite when unnamed', () => {
    expect(getEchoMapFlashCompanion({ speciesId: 479, formId: '10008', shiny: true })).toEqual({
      name: 'Heat Rotom',
      sprite: '/sprites/pokemon/home/shiny/10008.avif',
    })
  })

  test('preserves the gender-specific shiny sprite', () => {
    expect(getEchoMapFlashCompanion({ speciesId: 405, formId: '405', shiny: true, gender: 'female' })).toEqual({
      name: 'Luxray',
      sprite: '/sprites/pokemon/home/shiny-female/405.avif',
    })
  })

  test('a historical Flash scene always uses its authored Pokémon, including restored sessions', () => {
    const expected = { name: 'Ampharos', sprite: '/sprites/pokemon/home/normal/181.avif' }
    expect(getEchoMapFlashCompanion({ speciesId: 405, formId: '405', name: 'Current companion', shiny: true }, '181')).toEqual(expected)
    expect(getEchoMapFlashCompanion(null, '181')).toEqual(expected)
  })

  test('does not invent a Pokémon if none is available', () => {
    expect(getEchoMapFlashCompanion()).toBeNull()
  })
})
