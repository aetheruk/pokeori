import { createHash, randomUUID } from 'node:crypto'
import type { Pokemon } from '@/payload-types'
import type { CollectionWire } from './collection-wire'

// Process-local acceleration only. No player documents, permissions or balances
// are served from this cache. Every sync reads current, authenticated data.
type Revision = { manifest: boolean; version: string; indices: Map<string, number>; expires: number }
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
  const previous = last && !last.manifest && last.expires > now && last.version === base ? last : null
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
  const version = remember(account, indices, now)
  return reused && previous
    ? { pokemonRevision: version, pokemonDelta: { base, rows } }
    : { pokemonRevision: version, pokemon }
}

function remember(account: string, indices: Map<string, number>, now: number, manifest = false) {
  forget(account)
  for (const [key, entry] of revisions) {
    if (entry.expires > now && revisions.size < MAX_ACCOUNTS &&
        retainedRows + indices.size <= MAX_ROWS) break
    forget(key)
  }
  const version = randomUUID()
  revisions.set(account, { manifest, version, indices, expires: now + TTL })
  retainedRows += indices.size
  return version
}

export type OwnedStamp = { _id: unknown; updatedAt?: Date; syncRevision?: string }

function rowKey(row: OwnedStamp) {
  const time = row.updatedAt instanceof Date ? row.updatedAt.getTime() : NaN
  if (!Number.isFinite(time)) return null
  return [String(row._id), time, row.syncRevision ?? 'legacy'].join(':')
}

export function usesDigestBase(account: string, base: string) {
  const previous = revisions.get(account)
  return previous && !previous.manifest && previous.version === base && previous.expires > Date.now()
}

export function previousCollection(account: string, base: string, now = Date.now()) {
  const previous = revisions.get(account)
  return previous?.manifest && previous.version === base && previous.expires > now &&
    previous.indices.size >= 100 ? previous.indices : undefined
}

// The manifest is read with the same owner and fusion filters as the details.
// Never infer ownership from cached IDs, including on the unchanged path.
export async function encodeOwnedManifest(
  account: string, base: string, manifest: OwnedStamp[],
  fetchDetails: (ids: string[]) => Promise<Array<{ stamp: OwnedStamp; pokemon: Pokemon }> | null>,
  now = Date.now(),
): Promise<CollectionWire | null> {
  if (manifest.length < 100 || manifest.length > MAX_ROWS) return null
  const previous = previousCollection(account, base, now)
  const indices = new Map<string, number>()
  const changed: string[] = []
  const rows: Array<Pokemon | number> = new Array(manifest.length)
  for (const [i, entry] of manifest.entries()) {
    const key = rowKey(entry)
    if (!key || indices.has(key)) return null
    indices.set(key, i)
    const prior = previous?.get(key)
    if (prior === undefined) changed.push(String(entry._id))
    else rows[i] = prior
  }
  if (changed.length) {
    const details = await fetchDetails(changed)
    if (!details || details.length !== changed.length) return null
    for (const { stamp, pokemon } of details) {
      const key = rowKey(stamp)
      const index = key ? indices.get(key) : undefined
      if (index === undefined || rows[index] !== undefined || String(stamp._id) !== pokemon.id) return null
      rows[index] = pokemon
    }
  }
  const pokemonRevision = remember(account, indices, now, true)
  if (changed.length === rows.length) return { pokemonRevision, pokemon: rows as Pokemon[] }
  return { pokemonRevision, pokemonDelta: { base, rows } }
}
