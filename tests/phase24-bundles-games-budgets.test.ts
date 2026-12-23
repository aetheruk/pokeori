import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getPokemonImageUrl as getLightweightPokemonImageUrl } from '@/utilities/pokemon/image-url'
import { getPokemonImageUrl as getPokedexPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import {
  FIELD_OBSERVATION_RESEARCH_XP_UNLOCKS as lightweightFieldObsUnlocks,
  getResearchXpForLevel as getLightweightResearchXpForLevel,
} from '@/utilities/research/tm-progress'
import {
  FIELD_OBSERVATION_RESEARCH_XP_UNLOCKS as researchLevelsFieldObsUnlocks,
  getResearchXpForLevel as getResearchLevelsXpForLevel,
} from '@/utilities/research/research-levels'
import budgets from '../e2e/production-js-budgets.json' with { type: 'json' }

function readRepoFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8')
}

describe('Phase 24 lightweight helper parity', () => {
  test('getPokemonImageUrl re-export matches lightweight image-url module', () => {
    expect(getPokedexPokemonImageUrl).toBe(getLightweightPokemonImageUrl)
    expect(getLightweightPokemonImageUrl('25', 'sprite')).toBe(
      getPokedexPokemonImageUrl('25', 'sprite'),
    )
    expect(getLightweightPokemonImageUrl('132', 'home', true, 'female')).toBe(
      getPokedexPokemonImageUrl('132', 'home', true, 'female'),
    )
  })

  test('research XP thresholds and field observation unlocks match re-exports', () => {
    expect(researchLevelsFieldObsUnlocks).toBe(lightweightFieldObsUnlocks)
    expect(getResearchLevelsXpForLevel).toBe(getLightweightResearchXpForLevel)
    for (const level of [-1, 0, 1, 2, 3, 4, 5, 6]) {
      expect(getLightweightResearchXpForLevel(level)).toBe(
        getResearchLevelsXpForLevel(level),
      )
    }
  })
})

describe('Phase 24 client bundle, route gate, and CI budget guards', () => {
  test('skills barrel, skills guide, and abilitydex stay free of heavy transitive leaks', () => {
    const skillsIndex = readRepoFile('src/data/skills/index.ts')
    expect(skillsIndex).not.toContain("from './guide'")

    const skillsGuide = readRepoFile('src/data/skills/guide.ts')
    expect(skillsGuide).not.toContain("from '@/utilities/research/research-levels'")
    expect(skillsGuide).toContain("from '@/utilities/research/tm-progress'")

    const abilityDex = readRepoFile('src/utilities/pokemon/abilitydex.ts')
    expect(abilityDex).not.toContain("from '@/utilities/user-state'")
  })

  test('MoveDex and AbilityDex clients rely on server summaries and lazy detail drawers', () => {
    const moveDexClient = readRepoFile(
      'src/app/(frontend)/game/movedex/movedex-client.tsx',
    )
    expect(moveDexClient).toContain("import('./_components/movedex-detail-panel')")
    expect(moveDexClient).not.toContain("from '@/utilities/pokemon/movedex'")
    expect(moveDexClient).not.toContain("from '@/utilities/pokemon/move-display'")
    expect(moveDexClient).not.toContain("from '@/components/game/moves/move-learner-list'")
    expect(moveDexClient).not.toContain("from '@/data/moves'")
    expect(moveDexClient).not.toContain("from '@/data/items'")

    const abilityDexClient = readRepoFile(
      'src/app/(frontend)/game/abilitydex/abilitydex-client.tsx',
    )
    expect(abilityDexClient).toContain(
      "import('./_components/abilitydex-learner-list')",
    )
    expect(abilityDexClient).not.toContain("from '@/utilities/pokemon/abilitydex'")
    expect(abilityDexClient).not.toContain("from '@/utilities/pokemon/pokedex'")
    expect(abilityDexClient).not.toContain("from '@/data/abilities'")
    expect(abilityDexClient).not.toContain("from '@/data/pokemon-data'")
  })

  test('Trainer Home, Artisan, Inventory, and RewardSummary stay free of heavy eager catalogs', () => {
    const trainerLeveling = readRepoFile(
      'src/components/game/trainer-leveling.tsx',
    )
    expect(trainerLeveling).toContain(
      "import('@/components/game/trainer/skill-modal-content')",
    )
    expect(trainerLeveling).not.toContain("from '@/data/skills/guide'")

    const artisanPanel = readRepoFile(
      'src/components/game/artisan/artisan-panel.tsx',
    )
    expect(artisanPanel).not.toContain("from '@/components/game/shared/reward-mapping'")

    const inventoryList = readRepoFile(
      'src/app/(frontend)/game/inventory/_components/inventory-list.tsx',
    )
    expect(inventoryList).toContain(
      "import type { RewardSummary } from '@/utilities/rewards/reward-logic'",
    )

    const rewardSummary = readRepoFile('src/components/game/reward-summary.tsx')
    expect(rewardSummary).toContain("from '@/utilities/pokemon/image-url'")
    expect(rewardSummary).not.toContain("from '@/utilities/pokemon/pokedex'")

    const researchRewardList = readRepoFile(
      'src/components/game/shared/pokemon-research-experience-reward-list.tsx',
    )
    expect(researchRewardList).toContain("from '@/utilities/research/tm-progress'")
    expect(researchRewardList).toContain("from '@/utilities/pokemon/image-url'")
    expect(researchRewardList).not.toContain(
      "from '@/utilities/research/research-levels'",
    )
  })

  test('games/[gameType] uses GameDomainGate and legacy GameRouteDataBoundary is retired', () => {
    const gamesPage = readRepoFile(
      'src/app/(frontend)/game/games/[gameType]/page.tsx',
    )
    expect(gamesPage).toContain('GameDomainGate')
    expect(gamesPage).not.toContain('GameRouteDataBoundary')
    expect(gamesPage).not.toContain('getGameRouteData')

    expect(
      existsSync(
        resolve(
          process.cwd(),
          'src/components/game/shared/GameRouteDataBoundary.tsx',
        ),
      ),
    ).toBe(false)

    const gameShell = readRepoFile('src/components/game/game-shell.tsx')
    expect(gameShell).not.toContain('hasNestedScopedProvider')
  })

  test('CI CSP and JS budget checks cover /game/tcg and enforce tightened caps', () => {
    const cspSpec = readRepoFile('e2e/production-csp.pw.ts')
    expect(cspSpec).toContain("'/game/tcg'")
    expect(budgets.routes['/game/tcg'].maxGzipBytes).toBeLessThanOrEqual(560_000)
    expect(budgets.routes['/game'].maxGzipBytes).toBeLessThanOrEqual(460_000)
    expect(budgets.routes['/game/pokedex'].maxGzipBytes).toBeLessThanOrEqual(485_000)
    expect(budgets.routes['/game/movedex'].maxGzipBytes).toBeLessThanOrEqual(420_000)
    expect(budgets.routes['/game/abilitydex'].maxGzipBytes).toBeLessThanOrEqual(385_000)
  })
})
