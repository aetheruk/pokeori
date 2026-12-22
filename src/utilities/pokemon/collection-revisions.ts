import { createHash, randomUUID } from 'node:crypto'
import type { Pokemon } from '@/payload-types'
import type { CollectionWire } from './collection-wire'

// Process-local acceleration only. No player documents, permissions or balances
// are served from this cache. Every sync reads current, authenticated data.
type Revision = { version: string; indices: Map<string, number>; expires: number }
const revisions = new Map<string, Revision>()
const MAX_ROWS = 50_000
const MAX_ACCOUNTS = 250
const TTL = 10 * 60_000
let retainedRows = 0

function forget(key: string) {
  retainedRows -= revisions.get(key)?.indices.size ?? 0
  revisions.delete(key)
}

export function encodeCollection(
  account: string,
  pokemon: Pokemon[],
  base: string,
  now = Date.now(),
): CollectionWire {
  // Small collections cost little to send. Limit memory even for outlier accounts.
  if (pokemon.length < 32 || pokemon.length > MAX_ROWS) return { pokemon }
  const last = revisions.get(account)
  const previous = last && last.expires > now && last.version === base ? last : null
  const indices = new Map<string, number>()
  const rows: (Pokemon | number)[] = []
  let reused = 0
  for (const [i, row] of pokemon.entries()) {
    const signature = createHash('sha256').update(JSON.stringify(row)).digest('base64')
    indices.set(signature, i)
    const index = previous?.indices.get(signature)
    if (index !== undefined) reused++
    rows.push(index ?? row)
  }
  forget(account)
  for (const [key, entry] of revisions) {
    if (entry.expires > now && revisions.size < MAX_ACCOUNTS &&
        retainedRows + indices.size <= MAX_ROWS) break
    forget(key)
  }
  const version = randomUUID()
  revisions.set(account, { version, indices, expires: now + TTL })
  retainedRows += indices.size
  return reused && previous
    ? { pokemonRevision: version, pokemonDelta: { base, rows } }
    : { pokemonRevision: version, pokemon }
}
