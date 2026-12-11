import { describe, expect, mock, test } from 'bun:test'
import type { Payload } from 'payload'
import { Pokemon } from '@/collections/Pokemon'
import { noctowlEmperorBackground } from '@/data/route-29'
import { isPokemonNameLocked, POKEMON_NAME_LOCKED_MESSAGE } from '@/utilities/pokemon/name-lock'
import { renamePokemon } from '@/utilities/pokemon/pokemon-mechanics'

const legacyEmperor = {
  speciesId: 164,
  formId: '164',
  isAlpha: true,
  rarity: 'shiny',
  obtainedMethod: 'caught',
  obtainedRegion: 'Johto',
  obtainedLocation: 'New Bark Town',
  obtainedSourceId: 'old-battle-uuid',
  background: noctowlEmperorBackground,
  name: 'AlreadyNamed',
} as const

describe('Pokémon name locks', () => {
  test('the rename action refuses locked records, including an already-caught Emperor', async () => {
    for (const doc of [{ nameLocked: true }, { ...legacyEmperor, nameLocked: false }]) {
      const update = mock()
      const payload = { findByID: async () => doc, update } as unknown as Payload
      await expect(renamePokemon(payload, 'pokemon-1', 'Ruffles')).rejects.toThrow(POKEMON_NAME_LOCKED_MESSAGE)
      expect(update).not.toHaveBeenCalled()
    }
  })

  test('another shiny alpha Noctowl can still be renamed, even given the same nickname', async () => {
    const doc = { ...legacyEmperor, name: 'The Emperor', background: '/backgrounds/grassy-route.avif' }
    expect(isPokemonNameLocked(doc)).toBe(false)
    const update = mock(async ({ data }) => ({ ...doc, ...data }))
    const payload = { findByID: async () => doc, update } as unknown as Payload
    expect(await renamePokemon(payload, 'pokemon-2', '  Ruffles  ')).toMatchObject({ name: 'Ruffles' })
    expect(update).toHaveBeenCalledTimes(1)
  })

  test('collection writes preserve old Emperor names and backfill the flag on unrelated updates', () => {
    const hook = Pokemon.hooks!.beforeChange![0]
    const update = (originalDoc: unknown, data: unknown) =>
      hook({ originalDoc, data, operation: 'update' } as Parameters<typeof hook>[0])
    expect(() => update(legacyEmperor, { name: 'NewName' })).toThrow(POKEMON_NAME_LOCKED_MESSAGE)
    expect(() => update({ name: 'Fixed', nameLocked: true }, { name: 'Changed', nameLocked: false }))
      .toThrow(POKEMON_NAME_LOCKED_MESSAGE)
    expect(update(legacyEmperor, { friendship: 90 })).toMatchObject({ friendship: 90, nameLocked: true })
    expect(update({ name: 'Fixed', nameLocked: true }, { name: 'Fixed', friendship: 90 }))
      .toMatchObject({ name: 'Fixed', friendship: 90 })
  })
})
