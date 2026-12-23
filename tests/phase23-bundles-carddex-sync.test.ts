import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { items } from '@/data/items'
import { isPokemonTargetedInventoryItem } from '@/utilities/pokemon/item-target-check'
import { isPokemonTargetedInventoryItem as reexportedTargetCheck } from '@/utilities/pokemon/item-usability'
import {
  getMaxResearchLevelForXp,
  MAX_RESEARCH_LEVEL,
  RESEARCH_LEVEL_THRESHOLDS,
} from '@/utilities/research/tm-progress'
import {
  getBasicTrainerAppearance,
  getTrainerGender,
  GRID_TRAINER_SPRITES,
} from '@/utilities/trainer-gender'

const readSource = (relPath: string) =>
  readFileSync(resolve(process.cwd(), relPath), 'utf8')

describe('Phase 23 lightweight helper parity', () => {
  test('isPokemonTargetedInventoryItem matches item-usability re-export for every item', () => {
    expect(isPokemonTargetedInventoryItem).toBe(reexportedTargetCheck)
    const targetedCount = items.filter(isPokemonTargetedInventoryItem).length
    expect(targetedCount).toBeGreaterThan(20)
    expect(targetedCount).toBeLessThan(items.length)
  })

  test('getMaxResearchLevelForXp matches RESEARCH_LEVEL_THRESHOLDS boundaries', () => {
    expect(MAX_RESEARCH_LEVEL).toBe(5)
    expect(getMaxResearchLevelForXp(0)).toBe(0)
    for (let level = 1; level <= MAX_RESEARCH_LEVEL; level++) {
      expect(getMaxResearchLevelForXp(RESEARCH_LEVEL_THRESHOLDS[level] - 1)).toBe(
        level - 1,
      )
      expect(getMaxResearchLevelForXp(RESEARCH_LEVEL_THRESHOLDS[level])).toBe(
        level,
      )
    }
    expect(getMaxResearchLevelForXp(999999)).toBe(MAX_RESEARCH_LEVEL)
  })

  test('getBasicTrainerAppearance resolves gender fallbacks and trainer portraits without overworld JSON', () => {
    expect(getTrainerGender('male')).toBe('male')
    expect(getTrainerGender('female')).toBe('female')
    expect(getTrainerGender('unknown')).toBe('neither')
    expect(getBasicTrainerAppearance('male').src).toBe(GRID_TRAINER_SPRITES.male)
    expect(getBasicTrainerAppearance('female').src).toBe(
      GRID_TRAINER_SPRITES.female,
    )
    expect(getBasicTrainerAppearance(undefined).src).toBe(
      GRID_TRAINER_SPRITES.neither,
    )
    const red = getBasicTrainerAppearance('male', 'trainer-red')
    expect(red.isStatic).toBe(true)
    expect(red.src).toBeTruthy()
  })
})

describe('Phase 23 route architecture, bundle, and UX boundary guards', () => {
  test('Carddex (/game/tcg) uses non-blocking GameDomainGate, scroll memory, and touch guards', () => {
    const tcgPage = readSource('src/app/(frontend)/game/tcg/page.tsx')
    expect(tcgPage).toContain('GameDomainGate')
    expect(tcgPage).not.toContain('GameRouteDataBoundary')
    expect(tcgPage).not.toContain('getGameRouteData')

    const tcgClient = readSource('src/app/(frontend)/game/tcg/tcg-client.tsx')
    expect(tcgClient).toContain('useMenuScroll')
    expect(tcgClient).toContain('useScrollClickGuard')
    expect(tcgClient).toContain('[content-visibility:auto]')
  })

  test('TrainerDashboard and validators.ts avoid importing overworld-sprites JSON', () => {
    const dashboard = readSource(
      'src/components/game/trainer/trainer-dashboard.tsx',
    )
    expect(dashboard).not.toContain('trainer-appearance')
    expect(dashboard).not.toContain('overworld-sprites')

    const validators = readSource('src/utilities/validators.ts')
    expect(validators).toContain('./trainer-gender')
    expect(validators).not.toContain('./trainer-appearance')
  })

  test('Pokédex initial client chunk excludes @/data/moves and @/data/items via lazy species card', () => {
    const pokedexClient = readSource(
      'src/app/(frontend)/game/pokedex/pokedex-client.tsx',
    )
    expect(pokedexClient).not.toMatch(/from\s+['"]@\/data\/moves['"]/)
    expect(pokedexClient).not.toMatch(/from\s+['"]@\/data\/items['"]/)
    expect(pokedexClient).not.toContain('@/utilities/research/research-levels')
    expect(pokedexClient).toContain('./_components/pokedex-species-card')
  })

  test('Inventory and Artisan avoid eager heavy catalogs and reward overlays', () => {
    const inventoryList = readSource(
      'src/app/(frontend)/game/inventory/_components/inventory-list.tsx',
    )
    expect(inventoryList).toContain('@/utilities/pokemon/item-target-check')
    expect(inventoryList).not.toContain('@/utilities/pokemon/item-usability')
    expect(inventoryList).toContain('@/components/game/shared/arcade-result')
    expect(inventoryList).not.toContain(
      "from '@/components/game/shared/RewardResultOverlay'",
    )
    expect(inventoryList).toContain('[content-visibility:auto]')

    const artisanPanel = readSource(
      'src/components/game/artisan/artisan-panel.tsx',
    )
    expect(artisanPanel).toContain('@/components/game/shared/arcade-result')
    expect(artisanPanel).not.toContain(
      "from '@/components/game/shared/RewardResultOverlay'",
    )
    expect(artisanPanel).toContain('[content-visibility:auto]')
  })

  test('BattleInterface and EncounterClient do not bundle full battle or location catalogs', () => {
    const battleInterface = readSource(
      'src/app/(frontend)/game/battles/_components/battle-interface.tsx',
    )
    expect(battleInterface).not.toMatch(/from\s+['"]@\/data\/battles['"]/)
    expect(battleInterface).not.toContain('trainer-result-dialogue')

    const encounterClient = readSource(
      'src/app/(frontend)/game/locations/encounter/encounter-client.tsx',
    )
    expect(encounterClient).not.toMatch(
      /import\s+\{[^}]*\}\s+from\s+['"]@\/data\/locations['"]/,
    )
  })
})
