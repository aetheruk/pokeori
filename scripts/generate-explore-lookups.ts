import { allGames } from '../src/data/games'
import { allPokemon } from '../src/data/pokemon'
import { getGameActivityRouteForId } from '../src/utilities/games/activity-domain'

export function exploreLookups() {
  const types: Record<string, string[]> = Object.create(null)
  const restricted: number[] = []
  for (const species of allPokemon) {
    if (species.is_legendary || species.is_mythical) restricted.push(species.id)
    for (const form of species.forms) types[form.id] ??= form.types
  }
  const routes = Object.fromEntries(allGames.map(game => [game.id, getGameActivityRouteForId(game.id)]))
  return { types, restricted, routes }
}

if (import.meta.main) {
  await Bun.write('src/data/explore-lookups.json', JSON.stringify(exploreLookups()) + '\n')
}
