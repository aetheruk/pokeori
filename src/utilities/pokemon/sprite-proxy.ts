export function getPokemonTypeIconUrl(typeId: string | number, tera = false): string {
  const variant = tera ? 'tera' : 'default'
  const normalizedTypeId = String(typeId) === '10002' ? '10001' : String(typeId)
  return `/sprites/types/${variant}/${normalizedTypeId}.avif`
}

const pokemonTypeNamesInSpriteOrder = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel',
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy',
]

export function getPokemonTypeIconUrlByName(typeName?: string): string | undefined {
  const index = pokemonTypeNamesInSpriteOrder.indexOf(typeName?.trim().toLowerCase() ?? '')
  return index < 0 ? undefined : getPokemonTypeIconUrl(index + 1)
}
