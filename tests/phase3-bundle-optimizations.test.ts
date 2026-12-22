import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ABILITIES } from '@/data/abilities'
import { battles } from '@/data/battles'
import { fieldResearchGames, miniGames } from '@/data/games'
import { locations } from '@/data/locations'
import pokemonData from '@/data/pokemon-data'
import { tcgSetSummaries } from '@/data/tcg/summaries'
import { suppressesBattleHeldItemEffectsByAbility as battleEngineSuppressesHeldItem } from '@/utilities/battle/abilities'
import {
  BATTLE_HELD_ITEM_SUPPRESSING_ABILITY_IDS,
  suppressesBattleHeldItemEffectsByAbility,
} from '@/utilities/battle/held-item-suppression'
import { getDexCollectionSummary } from '@/utilities/dex/collection-summary'
import { ALL_ABILITY_DEX_ENTRIES } from '@/utilities/pokemon/abilitydex'
import { ALL_MOVE_DEX_ENTRIES } from '@/utilities/pokemon/movedex'

describe('held-item suppression lightweight helper', () => {
  test('matches battle abilities catalog for every defined ability', () => {
    const expectedIds = new Set<string>()
    for (const ability of Object.values(ABILITIES)) {
      const battleResult = battleEngineSuppressesHeldItem({
        ability: ability.id,
      })
      const lightweightResult = suppressesBattleHeldItemEffectsByAbility({
        ability: ability.id,
      })
      expect(lightweightResult).toBe(battleResult)
      if (battleResult) {
        expectedIds.add(ability.id.trim().toLowerCase())
      }
    }

    expect(Array.from(BATTLE_HELD_ITEM_SUPPRESSING_ABILITY_IDS).sort()).toEqual(
      Array.from(expectedIds).sort(),
    )
    expect(suppressesBattleHeldItemEffectsByAbility({ ability: ' KLUTZ ' })).toBe(true)
    expect(suppressesBattleHeldItemEffectsByAbility({ ability: null })).toBe(false)
    expect(suppressesBattleHeldItemEffectsByAbility({})).toBe(false)
  })

  test('requirements/index.ts does not import full battle abilities or moves catalogs', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/utilities/requirements/index.ts'),
      'utf8',
    )
    expect(source).not.toContain("@/utilities/battle/abilities")
    expect(source).not.toContain("@/data/abilities")
    expect(source).not.toContain("@/data/moves")
  })
})

describe('Dex collection summary server precomputation', () => {
  test('matches live static catalogs for counts, form IDs, and activity names', () => {
    const summary = getDexCollectionSummary()

    expect(summary.totalPokemon).toBe(pokemonData.length)
    expect(summary.totalTcgCards).toBe(
      tcgSetSummaries.reduce((total, set) => total + set.total, 0),
    )
    expect(summary.totalMoveDexEntries).toBe(ALL_MOVE_DEX_ENTRIES.length)
    expect(summary.totalAbilityDexEntries).toBe(ALL_ABILITY_DEX_ENTRIES.length)
    expect(summary.moveDexItemIds).toEqual(
      ALL_MOVE_DEX_ENTRIES.map((entry) => entry.itemId),
    )
    expect(summary.speciesFormIds).toHaveLength(pokemonData.length)
    expect(summary.speciesFormIds[0]).toEqual(
      pokemonData[0].forms.map((form) => form.id),
    )
    expect(Object.keys(summary.battleNames)).toHaveLength(battles.length)
    expect(Object.keys(summary.locationNames)).toHaveLength(locations.length)
    expect(Object.keys(summary.gameNames)).toHaveLength(miniGames.length)
    expect(Object.keys(summary.fieldResearchNames)).toHaveLength(
      fieldResearchGames.length,
    )
  })

  test('TrainerCollection client component does not bundle heavy static catalogs', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/game/trainer/trainer-collection.tsx'),
      'utf8',
    )
    expect(source).not.toContain("@/data/battles")
    expect(source).not.toContain("@/data/games")
    expect(source).not.toContain("@/data/locations")
    expect(source).not.toContain("@/data/pokemon-data")
    expect(source).not.toContain("@/data/tcg/summaries")
    expect(source).not.toContain("@/utilities/pokemon/abilitydex")
    expect(source).not.toContain("@/utilities/pokemon/movedex")
  })
})
