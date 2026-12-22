import { expect, test } from 'bun:test'
import { gzipSync } from 'node:zlib'
import type { Pokemon } from '@/payload-types'
import { encodeCollection } from '@/utilities/pokemon/collection-revisions'
import { decodeCollection } from '@/utilities/pokemon/collection-wire'
import { compactExplorePokemonForWire } from '@/utilities/pokemon/explore-wire-compact'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { GAME_DATA_SCOPE_KEYS as scopes } from '@/utilities/game-data-scopes'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'

const size = (value: unknown) =>
  gzipSync(JSON.stringify(value), { level: 6 }).byteLength

for (const count of [10, 500, 2000]) {
  test(`catch and return to Explore with ${count} owned Pokémon`, async () => {
    const user = { id: `fixture-${count}` }
    const rows = Array.from({ length: count }, (_, i) =>
      compactExplorePokemonForWire({
        id: i.toString(16).padStart(24, '0'),
        speciesId: (i % 151) + 1,
        formId: String((i % 151) + 1),
        identified: true,
        level: (i % 100) + 1,
        stats: { hp: 25, attack: 10, defense: 8 },
        ability: 'overgrow',
      } as Pokemon),
    )
    const caught = [{ ...rows[0]!, id: 'new' }, ...rows]
    const initial = encodeCollection(user.id, rows, 'initial')
    expect(decodeCollection(initial)).toBe(true)
    const store = useGameAccountStore.getState()
    const original = globalThis.fetch
    store.resetForAccount(user.id)
    const snapshot = {
      ...Object.fromEntries(scopes.explore.map((key) => [key, []])),
      user,
      pokemon: rows,
      ordinaryEggCount: 0,
      weatherSlot: 1,
      activeExpedition: null,
      rivalTrainer: null,
    }
    const requests: string[][] = []
    try {
      store.hydrateSnapshot(
        snapshot as unknown as Parameters<typeof store.hydrateSnapshot>[0],
        { domains: scopes.explore, pokemonPayload: 'explore' },
      )
      globalThis.fetch = (async (path: string) => {
        const params = new URL(path, 'https://example.test').searchParams
        const domains = params.get('domains')!.split(',')
        requests.push(domains.sort())
        const wire = encodeCollection(
          user.id,
          caught,
          params.get('pokemonBase')!,
        )
        const fullBytes = size({ pokemon: caught })
        const transferred = size(wire)
        console.info({ count, fullBytes, transferred })
        if (count >= 500) expect(transferred).toBeLessThan(fullBytes * 0.5)
        return Response.json({
          user,
          ...Object.fromEntries(domains.map((k) => [k, []])),
          ...wire,
        })
      }) as unknown as typeof fetch
      await store.ensureDomains(scopes.explore)
      expect(requests).toHaveLength(0)
      store.markDomainsDirty(
        deriveInvalidatedDomainsFromRewardSummary(
          { pokemon: [caught[0]] },
          { baseDomains: ['inventory', 'locationEncounterResults'] },
        ),
      )
      const result = await store.ensureDomains(scopes.explore)
      expect(result?.pokemon).toEqual(caught)
      await store.ensureDomains(scopes.explore)
      expect(requests).toEqual([
        [
          'abilityDex',
          'inventory',
          'locationEncounterResults',
          'pokedex',
          'pokemon',
        ],
      ])
    } finally {
      globalThis.fetch = original
      store.resetForAccount(null)
    }
  })
}

test('paired menu gate catches slowdowns and insufficient evidence', async () => {
  const { mkdtemp, writeFile, unlink, rmdir } = await import('node:fs/promises')
  const directory = await mkdtemp('/tmp/pokeori-perf-')
  const file = `${directory}/samples.jsonl`
  async function compare(duration: number, samples: number) {
    const rows = ['baseline', 'candidate'].flatMap((label) => [
      { label, kind: 'run', viewport: 'mobile' },
      ...Array.from({ length: samples }, (_, trial) => ({
        label,
        trial,
        menu: 'inventory',
        mode: 'warm',
        ok: true,
        tapToUsableMs: label === 'baseline' ? 100 : duration,
      })),
    ])
    await writeFile(file, rows.map((row) => JSON.stringify(row)).join('\n'))
    const child = Bun.spawn(
      [
        process.execPath,
        'scripts/compare-paired-menus.cjs',
        file,
        'baseline',
        'candidate',
      ],
      {
        env: { ...process.env, PERF_GATE: '1', JSON: '1' },
        stderr: 'ignore',
        stdout: 'ignore',
      },
    )
    return child.exited
  }
  try {
    expect(await compare(110, 3)).toBe(0)
    expect(await compare(145, 3)).toBe(1)
    expect(await compare(80, 2)).toBe(1)
  } finally {
    await unlink(file)
    await rmdir(directory)
  }
})
