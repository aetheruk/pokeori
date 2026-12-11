import { describe, expect, test } from 'bun:test'
import { Pokemon } from '@/collections/Pokemon'
import { mtMoonTasks } from '@/data/tasks/entries/mt-moon'
import {
  isRarePokemonForPermanentLoss,
  selectionNeedsRarePokemonWarning,
} from '@/utilities/pokemon/permanent-loss'
import {
  isPokemonReleaseLocked,
  SHADOW_MAGIKARP_GIFT_TASK_ID,
} from '@/utilities/pokemon/release-lock'
import { POKEMON_RARITY_IDS } from '@/utilities/pokemon/rarity-effects'

describe('permanent Pokémon loss', () => {
  const gift = mtMoonTasks.find((task) => task.id === SHADOW_MAGIKARP_GIFT_TASK_ID)!
    .rewards.find((reward) => reward.type === 'pokemon')!
  const legacy = {
    ...gift.pokemonData,
    releaseLocked: false,
    speciesId: 129,
  }

  test('only the story copy of Shadow Magikarp is release locked', () => {
    expect(gift.pokemonData?.releaseLocked).toBe(true)
    expect(isPokemonReleaseLocked(legacy)).toBe(true)
    expect(isPokemonReleaseLocked({ obtainedSourceId: SHADOW_MAGIKARP_GIFT_TASK_ID })).toBe(true)
    expect(isPokemonReleaseLocked({ ...legacy, obtainedMethod: 'caught' })).toBe(false)
    expect(isPokemonReleaseLocked({ ...legacy, obtainedSourceId: 'different-gift' })).toBe(false)
    expect(isPokemonReleaseLocked({ ...legacy, background: '/backgrounds/cave.avif' })).toBe(false)
    expect(isPokemonReleaseLocked({ ...legacy, ivs: { ...legacy.ivs, speed: 31 } })).toBe(false)
    expect(isPokemonReleaseLocked({ ...legacy, isShadow: false })).toBe(false)
  })

  test('saves a legacy gift’s lock on the next write without locking its name', () => {
    const hook = Pokemon.hooks!.beforeChange![0]
    const update = (originalDoc: unknown, data: unknown) =>
      hook({ originalDoc, data, operation: 'update' } as Parameters<typeof hook>[0])

    expect(update(legacy, { name: 'Splash' })).toMatchObject({
      name: 'Splash', rarity: 'shadow', releaseLocked: true,
    })
    expect(update({ ...legacy, obtainedMethod: 'caught' }, { name: 'Splash' }))
      .not.toHaveProperty('releaseLocked')
  })

  test('warns for every special rarity except Shadow and for all Legendary or Mythical Pokémon', () => {
    for (const rarity of POKEMON_RARITY_IDS) {
      expect(isRarePokemonForPermanentLoss({ id: 'pidgey', speciesId: 16, rarity }))
        .toBe(rarity !== 'normal' && rarity !== 'shadow')
    }
    expect(isRarePokemonForPermanentLoss({ id: 'mewtwo', speciesId: 150, rarity: 'normal' })).toBe(true)
    expect(isRarePokemonForPermanentLoss({ id: 'mew', speciesId: 151, rarity: 'shadow' })).toBe(true)
    expect(isRarePokemonForPermanentLoss({ id: 'old-shiny', speciesId: 16, shiny: true })).toBe(true)
  })

  test('one rare selection triggers the extra step; unselected rare Pokémon do not', () => {
    const roster = [
      { id: 'pidgey', speciesId: 16, rarity: 'normal' as const },
      { id: 'shiny', speciesId: 19, rarity: 'shiny' as const },
    ]
    expect(selectionNeedsRarePokemonWarning([], roster)).toBe(false)
    expect(selectionNeedsRarePokemonWarning(['pidgey'], roster)).toBe(false)
    expect(selectionNeedsRarePokemonWarning(['pidgey', 'shiny'], roster)).toBe(true)
  })
})
