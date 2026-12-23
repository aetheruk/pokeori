import { afterEach, describe, expect, mock, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  prefetchRouteIntent,
  useGameAccountStore,
} from '@/app/(frontend)/store/game-account-store'
import { battles, getBattleById } from '@/data/battles'
import { items } from '@/data/items'
import pokemonData from '@/data/pokemon-data'
import { getHeldItemDefinition } from '@/utilities/pokemon/held-items'
import {
  getPokemonForm,
  getPokemonSpecies,
  getSpeciesIdForForm,
} from '@/utilities/pokemon/pokedex'
import { deriveInvalidatedDomainsFromRewardSummary } from '@/utilities/rewards/invalidation'

describe('action-driven reward invalidation derivation', () => {
  test('keeps routine story dialogue tasks scoped to completedTasks and storyState', () => {
    const domains = deriveInvalidatedDomainsFromRewardSummary(
      {
        items: [],
        pokemon: [],
        cards: [],
        tasksCompleted: [{ id: 'story-beat-1', name: 'Story Beat' }],
      },
      { baseDomains: ['completedTasks', 'storyState'] },
    )
    expect(domains.sort()).toEqual(['completedTasks', 'storyState'])
  })

  test('adds only domains affected by consumed criteria and granted rewards', () => {
    const domains = deriveInvalidatedDomainsFromRewardSummary(
      {
        items: [{ id: 'potion' }],
        pokemon: [{ speciesId: 25 }],
        cards: [{ id: 'base1-4' }],
        sketchedMoves: [{ id: 'tackle' }],
        researchBreakthroughs: [{ formId: '25' }],
        eggs: [{ id: 'egg-1' }],
      },
      {
        baseDomains: ['completedTasks'],
        criteria: [
          { type: 'item', consume: true },
          { type: 'pokemon_owned', consume: false },
          { type: 'tcg_card_owned', consume: true },
        ],
        expeditionProgress: { expeditionId: 'mt-moon' },
      },
    )

    expect(new Set(domains)).toEqual(
      new Set([
        'completedTasks',
        'inventory',
        'pokemon',
        'pokedex',
        'abilityDex',
        'tcg',
        'sketchedMoves',
        'ordinaryEggCount',
        'activeExpedition',
        'expeditionResults',
      ]),
    )
  })

  test('invalidates inventory when tasks consume item_owned criteria without item rewards (e.g. Jungle Booster Box Delivery)', () => {
    const domains = deriveInvalidatedDomainsFromRewardSummary(
      { items: [], pokemon: [], cards: [] },
      {
        baseDomains: ['completedTasks', 'storyState'],
        requirements: [{ type: 'item_owned', consume: false }],
        criteria: [{ type: 'item_owned', consume: true }],
      },
    )

    expect(new Set(domains)).toEqual(
      new Set(['completedTasks', 'storyState', 'inventory']),
    )
  })

  test('invalidates ordinaryEggCount and consumed requirements conditions', () => {
    const domains = deriveInvalidatedDomainsFromRewardSummary(
      { items: [], pokemon: [], cards: [] },
      {
        baseDomains: ['completedTasks', 'storyState'],
        requirements: [{ type: 'item_owned', consume: true }],
        criteria: [{ type: 'egg_owned', consume: true }],
      },
    )

    expect(new Set(domains)).toEqual(
      new Set([
        'completedTasks',
        'storyState',
        'inventory',
        'ordinaryEggCount',
      ]),
    )
  })
})

describe('O(1) catalog indexes for pokedex, held items, and battles', () => {
  test('getPokemonSpecies, getPokemonForm, and getSpeciesIdForForm match raw pokemonData', () => {
    const sampleSpecies = [pokemonData[0], pokemonData[24], pokemonData[pokemonData.length - 1]]
    for (const species of sampleSpecies) {
      const base = getPokemonSpecies(species.id)
      expect(base).not.toBeNull()
      expect(base?.id).toBe(
        (species.forms.find((f) => f.form === 'base') || species.forms[0]).id,
      )
      expect(base?.growth_rate).toBe(species.growth_rate)

      for (const form of species.forms) {
        const byFormId = getPokemonForm(form.id)
        expect(byFormId?.id).toBe(form.id)
        expect(byFormId?.name).toBe(form.name)
        expect(getSpeciesIdForForm(form.id)).toBe(species.id)
        expect(getPokemonSpecies(species.id, form.form)?.id).toBe(form.id)
      }
    }

    expect(getPokemonSpecies(999999)).toBeNull()
    expect(getPokemonForm('nonexistent-form')).toBeNull()
    expect(getSpeciesIdForForm('nonexistent-form')).toBeNull()
  })

  test('getHeldItemDefinition and getBattleById match linear array lookups', () => {
    const heldItems = items.filter((item) => Boolean(item.heldConfig)).slice(0, 10)
    for (const item of heldItems) {
      expect(getHeldItemDefinition(item.id)?.id).toBe(item.id)
      expect(getHeldItemDefinition(item.id)?.heldConfig).toEqual(item.heldConfig!)
    }
    expect(getHeldItemDefinition('poke-ball')).toBeNull()
    expect(getHeldItemDefinition(null)).toBeNull()

    const sampleBattles = [battles[0], battles[Math.floor(battles.length / 2)], battles[battles.length - 1]]
    for (const battle of sampleBattles) {
      expect(getBattleById(battle.id)).toBe(battle)
    }
    expect(getBattleById('nonexistent-battle')).toBeUndefined()
    expect(getBattleById(undefined)).toBeUndefined()
  })
})

describe('Phase 4 sub-route, bundle, and battle boundary guards', () => {
  test('Dex sub-routes use non-blocking GameDomainGate', () => {
    for (const route of ['pokedex', 'movedex', 'abilitydex']) {
      const source = readFileSync(
        resolve(process.cwd(), `src/app/(frontend)/game/${route}/page.tsx`),
        'utf8',
      )
      expect(source).toContain('GameDomainGate')
      expect(source).not.toContain('GameRouteDataBoundary')
    }
  })

  test('games index, ArtisanPanel, and battle client files avoid heavy unnecessary static imports', () => {
    const gamesIndex = readFileSync(
      resolve(process.cwd(), 'src/data/games/index.ts'),
      'utf8',
    )
    expect(gamesIndex).not.toContain("export * from './overworld-sprites'")

    const artisanPanel = readFileSync(
      resolve(process.cwd(), 'src/components/game/artisan/artisan-panel.tsx'),
      'utf8',
    )
    expect(artisanPanel).not.toContain(
      "from '@/components/game/shared/criteria-mapping'",
    )

    const battleInterface = readFileSync(
      resolve(
        process.cwd(),
        'src/app/(frontend)/game/battles/_components/battle-interface.tsx',
      ),
      'utf8',
    )
    expect(battleInterface).not.toContain("from '@/data/tasks'")
    expect(battleInterface).toContain('useAudioActions')
    expect(battleInterface).not.toContain('useAudio(')

    const battleManager = readFileSync(
      resolve(
        process.cwd(),
        'src/utilities/battle/engine/useBattleManager.ts',
      ),
      'utf8',
    )
    expect(battleManager).not.toContain("from '@/data/tasks'")
    expect(battleManager).toContain('useAudioActions')
    expect(battleManager).not.toContain('useAudio(')
  })
})

describe('Pokemon Box intent prefetch deduplication', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    useGameAccountStore.getState().resetForAccount(null)
  })

  test('deduplicates concurrent prefetchPokemonBox calls and skips refetch while fresh', async () => {
    const store = useGameAccountStore.getState()
    store.resetForAccount('user-box-1')
    store.hydrateSnapshot(
      {
        user: { id: 'user-box-1', updatedAt: new Date().toISOString() } as any,
        inventory: [],
        pokedex: [],
        sketchedMoves: [],
        pokemon: [],
        tcg: [],
        completedTasks: [],
        battleResults: [],
        locationEncounterResults: [],
      } as any,
      { domains: ['inventory', 'pokedex', 'sketchedMoves'] },
    )

    let boxFetchCount = 0
    globalThis.fetch = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.startsWith('/api/game/box')) {
        boxFetchCount += 1
        return new Response(
          JSON.stringify({
            docs: [{ id: 'p1', speciesId: 1, formId: '1', name: 'Bulbasaur' }],
            hasNextPage: false,
            nextPage: null,
            eggs: [],
            totalPokemonCount: 1,
            battleTeam: [],
            companion: null,
            readStartedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }
      return new Response('{}', { status: 200 })
    }) as unknown as typeof fetch

    const [first, second] = await Promise.all([
      useGameAccountStore.getState().prefetchPokemonBox(),
      useGameAccountStore.getState().prefetchPokemonBox(),
    ])
    expect(boxFetchCount).toBe(1)
    expect(first?.totalPokemonCount).toBe(1)
    expect(second?.totalPokemonCount).toBe(1)
    expect(useGameAccountStore.getState().pokemonBox?.totalPokemonCount).toBe(1)

    // Subsequent intent prefetch while fresh makes zero extra requests.
    prefetchRouteIntent('/game/pokemon')
    await Promise.resolve()
    expect(boxFetchCount).toBe(1)
  })
})
