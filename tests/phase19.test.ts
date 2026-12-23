import { expect, test } from 'bun:test'
import { exploreLookups } from '../scripts/generate-explore-lookups'
import { getGameActivityRouteForId as compactRoute } from '@/components/game/features/explore/game-routes'
import { getGameActivityRouteForId } from '@/utilities/games/activity-domain'
import { isLegendaryOrMythical, pokemonTypes } from '@/utilities/pokemon/form-summary'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { allPokemon } from '@/data/pokemon'
import { allGames } from '@/data/games'

test('compact data stays current and matches every authored form and game', async () => {
  const json = await Bun.file('src/data/explore-lookups.json').text()
  expect(json.length).toBeLessThan(60000)
  expect(JSON.parse(json)).toEqual(exploreLookups())
  for (const species of allPokemon) {
    expect(isLegendaryOrMythical(species.id)).toBe(Boolean(species.is_mythical || species.is_legendary))
    for (const { id } of species.forms) expect(pokemonTypes(id)).toEqual(getPokemonForm(id)?.types)
  }
  for (const { id } of allGames) expect(compactRoute(id)).toBe(getGameActivityRouteForId(id))
  expect(compactRoute('constructor')).toBeNull()
  expect(pokemonTypes('__proto__')).toBeUndefined()
})
