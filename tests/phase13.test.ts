import { expect, test } from 'bun:test'
import { encodeOwnedManifest, type OwnedStamp } from '@/utilities/pokemon/collection-revisions'
import { decodeCollection } from '@/utilities/pokemon/collection-wire'
import type { Pokemon } from '@/payload-types'

for (const size of [100, 1000, 5000, 10000]) {
  test('incremental reads at ' + size + ' Pokémon', async () => {
    const owner = String(size)
    const stamps: OwnedStamp[] = Array.from({ length: size }, (_, i) => ({
      _id: String(i), updatedAt: new Date(500), syncRevision: 'a',
    }))
    let details = 0
    const read = async (ids: string[]) => {
      details += ids.length
      const keys = new Set(ids)
      return stamps.filter(row => keys.has(String(row._id))).reverse().map(stamp => ({
        stamp, pokemon: { id: stamp._id, level: stamp.syncRevision === 'a' ? 1 : 2 } as Pokemon,
      }))
    }
    const first = (await encodeOwnedManifest(owner, 'initial', stamps, read))!
    const base = first.pokemonRevision!
    expect(decodeCollection(first)).toBeTrue()
    expect(details).toBe(size)
    details = 0
    stamps.unshift({ _id: 'caught', updatedAt: new Date(501), syncRevision: 'b' })
    const caught = (await encodeOwnedManifest(owner, base, stamps, read))!
    const afterCatch = caught.pokemonRevision!
    expect(details).toBe(1)
    expect(decodeCollection(caught, first.pokemon)).toBeTrue()
    expect(caught.pokemon![1]).toBe(first.pokemon![0])
    details = 0
    stamps.pop()
    stamps[1]!.syncRevision = 'c'
    const edited = (await encodeOwnedManifest(owner, afterCatch, stamps, read))!
    const afterEdit = edited.pokemonRevision!
    expect(details).toBe(1)
    expect(decodeCollection(edited, caught.pokemon)).toBeTrue()
    expect(edited.pokemon!.length).toBe(size)
    expect(edited.pokemon![1]!.level).toBe(2)
    details = 0
    const unchanged = (await encodeOwnedManifest(owner, afterEdit, stamps, read))!
    const last = unchanged.pokemonRevision!
    expect(details).toBe(0)
    expect(decodeCollection(unchanged, edited.pokemon)).toBeTrue()
    expect(unchanged.pokemon).toBe(edited.pokemon)
    stamps[1]!.syncRevision = 'd'
    expect(await encodeOwnedManifest(owner, last, stamps, async () => [])).toBeNull()
    const foreign = await encodeOwnedManifest('other', last, stamps, read)
    expect(foreign?.pokemon?.length).toBe(size)
  })
}

test('actual read model requests only changed IDs and scopes both queries to the owner', () => {
  const result = Bun.spawnSync([process.execPath, 'tests/fixtures/phase13-read.ts'])
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})
