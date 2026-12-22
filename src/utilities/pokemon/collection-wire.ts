import type { Pokemon } from '@/payload-types'

// A number copies a row from that exact prior snapshot. Order and omissions
// encode moves and deletions without a separate list of owned IDs.
export type CollectionWire = {
  pokemonRevision?: string
  pokemonDelta?: { base: string; rows: (Pokemon | number)[] }
  pokemon?: Pokemon[]
}

const versions = new WeakMap<Pokemon[], string>()

export function collectionRevision(rows?: Pokemon[]) {
  return rows && versions.get(rows)
}

/** False requests a single unconditional retry without delta negotiation. */
export function decodeCollection(data: CollectionWire, previous?: Pokemon[]) {
  const delta = data.pokemonDelta
  if (delta) {
    if (!previous || !data.pokemonRevision || !delta.base ||
        delta.base !== collectionRevision(previous) || !Array.isArray(delta.rows)) return false
    const rows: Pokemon[] = []
    let unchanged = previous.length === delta.rows.length
    for (const entry of delta.rows) {
      const row = typeof entry === 'number' ? previous[entry] : entry
      if (!row || typeof row.id !== 'string') return false
      if (entry !== rows.length) unchanged = false
      rows.push(row)
    }
    data.pokemon = unchanged ? previous : rows
    delete data.pokemonDelta
  }
  if (data.pokemon && data.pokemonRevision) {
    versions.set(data.pokemon, data.pokemonRevision)
    delete data.pokemonRevision
  }
  return true
}
