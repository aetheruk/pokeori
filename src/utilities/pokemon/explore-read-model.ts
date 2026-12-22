import 'server-only'
import { encodeCollection, encodeOwnedManifest, previousCollection, usesDigestBase, type OwnedStamp } from './collection-revisions'
import { compactExplorePokemonForWire } from './explore-wire-compact'
import type { Payload } from 'payload'
import type { Pokemon } from '@/payload-types'
import { EXPLORE_POKEMON_SELECT } from '@/utilities/game-data-scopes'

function hasReadHooks(fields: unknown[]): boolean {
  return fields.some((value) => {
    const field = value as { hooks?: { afterRead?: unknown[] }; fields?: unknown[]; tabs?: { fields: unknown[] }[] }
    return !!field.hooks?.afterRead?.length || !!(field.fields && hasReadHooks(field.fields)) ||
      !!field.tabs?.some((tab) => hasReadHooks(tab.fields))
  })
}

function needsLegacyDefaults(data: Record<string, unknown>, fields: unknown[], selection?: Record<string, boolean>): boolean {
  return fields.some((value) => {
    const field = value as { name?: string; defaultValue?: unknown; fields?: unknown[]; tabs?: { name?: string; fields: unknown[] }[] }
    if (field.name && selection && !selection[field.name]) return false
    const stored = field.name ? data[field.name] : data
    if (field.name && stored === undefined && field.defaultValue !== undefined) return true
    const childData = stored && typeof stored === 'object' ? stored as Record<string, unknown> : {}
    return !!(field.fields && needsLegacyDefaults(childData, field.fields, field.name ? undefined : selection)) ||
      !!field.tabs?.some((tab) => needsLegacyDefaults(
        tab.name ? (data[tab.name] || {}) as Record<string, unknown> : data, tab.fields, tab.name ? undefined : selection))
  })
}

function getReadModel(payload: Payload, userId: string) {
  const collection = payload.collections?.pokemon?.config
  const model = (payload.db as { collections?: Record<string, any> } | undefined)?.collections?.pokemon
  if (!/^[a-f0-9]{24}$/i.test(userId) || !model?.find || !collection ||
    collection.hooks?.beforeRead?.length || collection.hooks?.afterRead?.length ||
    collection.hooks?.afterOperation?.length || collection.hooks?.beforeOperation?.length ||
    hasReadHooks(collection.fields)) return null
  return { collection, model }
}

function owned(userId: string) {
  return {
    user: userId,
    $or: [{ fusedIntoPokemonId: { $exists: false } }, { fusedIntoPokemonId: null }, { fusedIntoPokemonId: '' }],
  }
}

type SourceRow = Record<string, unknown> & OwnedStamp
const revisionFields = { updatedAt: true, syncRevision: true }
const detailFields = { ...EXPLORE_POKEMON_SELECT, ...revisionFields }

export async function readOwnedCollection(payload: Payload, userId: string, base: string) {
  if (usesDigestBase(userId, base)) return null
  const source = getReadModel(payload, userId)
  if (!source) return null
  const { model, collection } = source
  const previous = previousCollection(userId, base)
  const entries: SourceRow[] = await model.find(owned(userId))
    .select(previous ? revisionFields : detailFields).sort({ createdAt: -1 }).lean().exec()
  const details = (rows: SourceRow[]) => {
    if (rows.some(row => needsLegacyDefaults(row, collection.fields, EXPLORE_POKEMON_SELECT))) return null
    return rows.map(({ _id, updatedAt, syncRevision, ...data }) => ({
      stamp: { _id, updatedAt, syncRevision },
      pokemon: compactExplorePokemonForWire({ ...data, id: String(_id) } as Pokemon),
    }))
  }
  if (!previous && entries.length < 100) {
    const rows = details(entries)
    return rows ? encodeCollection(userId, rows.map(row => row.pokemon), base) : null
  }
  return encodeOwnedManifest(userId, base, entries, async (ids) => {
    if (!previous) return details(entries)
    const changed = await model.find({ ...owned(userId), _id: { $in: ids } })
      .select(detailFields).lean().exec()
    return details(changed)
  })
}

/** Complete, owned presentation/requirements DTO. Never use for writes or an
 * existing transaction: those require Payload's normal request-aware path.
 * Pokemon currently has no read hooks; fall back if future hooks are authored. */
export async function loadExplorePokemonReadModel(payload: Payload, userId: string): Promise<Pokemon[] | null> {
  const source = getReadModel(payload, userId)
  if (!source) return null
  const { model, collection } = source
  const rows = await model.find(owned(userId)).select(EXPLORE_POKEMON_SELECT).sort({ createdAt: -1 }).lean().exec()
  // Payload supplies newly authored defaults to older documents on read. Keep
  // its canonical behavior for those accounts instead of inventing defaults.
  if (rows.some((row: Record<string, unknown>) => needsLegacyDefaults(row, collection.fields, EXPLORE_POKEMON_SELECT))) return null
  return rows.map((row: Record<string, unknown>) => {
    const { _id, ...data } = row
    return { ...data, id: String(_id) } as unknown as Pokemon
  })
}
