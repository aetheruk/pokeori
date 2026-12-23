import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { DexPageShell } from '@/components/game/dex'
import { GamePanelState } from '@/components/game/shared/GamePanelState'

function readRepoFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8')
}

describe('Phase 25 shared UI components', () => {
  test('GamePanelState renders accessible loading, empty, and error states', () => {
    const loadingMarkup = renderToStaticMarkup(
      <GamePanelState variant="loading" description="Loading friends…" />,
    )
    expect(loadingMarkup).toContain('role="status"')
    expect(loadingMarkup).toContain('aria-live="polite"')
    expect(loadingMarkup).toContain('Loading friends…')

    const emptyMarkup = renderToStaticMarkup(
      <GamePanelState
        variant="empty"
        title="Nothing here yet"
        description="No ranked battles yet."
      />,
    )
    expect(emptyMarkup).toContain('role="status"')
    expect(emptyMarkup).toContain('Nothing here yet')
    expect(emptyMarkup).toContain('No ranked battles yet.')

    const errorMarkup = renderToStaticMarkup(
      <GamePanelState variant="error" description="Could not sync." />,
    )
    expect(errorMarkup).toContain('role="alert"')
    expect(errorMarkup).toContain('aria-live="assertive"')
    expect(errorMarkup).toContain('Could not sync.')
  })

  test('DexPageShell renders Collections breadcrumb, optional emblem, and avoids nested main landmark', () => {
    const markup = renderToStaticMarkup(
      <DexPageShell
        title="MoveDex"
        subtitle="10 of 100 TMs known"
        icon={<span data-testid="emblem" />}
      >
        <div>Body</div>
      </DexPageShell>,
    )

    expect(markup).toContain('href="/game/dex"')
    expect(markup).toContain('Collections')
    expect(markup).toContain('data-testid="emblem"')
    expect(markup).not.toContain('<main')
  })
})

describe('Phase 25 navigation, Dex, control, and modal consistency guards', () => {
  test('GameNavigation highlights Dex on sub-routes, uses sprite icons on desktop, and shows mobile active accent', () => {
    const navSource = readRepoFile('src/components/game/game-navigation.tsx')
    expect(navSource).toContain("'/game/pokedex'")
    expect(navSource).toContain("'/game/movedex'")
    expect(navSource).toContain("'/game/abilitydex'")
    expect(navSource).toContain("'/game/tcg'")
    expect(navSource).toContain('before:bg-game-ochre')
    expect(navSource).not.toContain('lucide-react')
    expect(navSource).not.toContain('react-icons')
  })

  test('all four Dex sub-routes adopt DexPageShell, PremiumSearch, and header emblems', () => {
    for (const file of [
      'src/app/(frontend)/game/pokedex/pokedex-client.tsx',
      'src/app/(frontend)/game/movedex/movedex-client.tsx',
      'src/app/(frontend)/game/abilitydex/abilitydex-client.tsx',
      'src/app/(frontend)/game/tcg/tcg-client.tsx',
    ]) {
      const source = readRepoFile(file)
      expect(source).toContain('<DexPageShell')
      expect(source).toContain('PremiumSearch')
      expect(source).toContain('ItemSprite')
    }

    const dexHub = readRepoFile(
      'src/components/game/trainer/trainer-collection.tsx',
    )
    expect(dexHub).toContain('game-paper-first game-paper-background')
    expect(dexHub).toContain('title="MoveDex"')
    expect(dexHub).toContain('title="AbilityDex"')
  })

  test('shared control, modal, and Trainer sub-tab holdouts are unified', () => {
    const dailyModal = readRepoFile(
      'src/components/game/modals/DailyRefreshModal.tsx',
    )
    expect(dailyModal).toContain('bg-game-surface')
    expect(dailyModal).not.toContain('bg-white')

    const useItemDialog = readRepoFile(
      'src/app/(frontend)/game/pokemon/_components/use-item-dialog.tsx',
    )
    expect(useItemDialog).toContain('<ResponsivePanel')
    expect(useItemDialog).toContain("from '@/components/game/shared/arcade-result'")
    expect(useItemDialog).not.toContain('<DialogContent')

    const mysteryGift = readRepoFile(
      'src/components/game/trainer/mystery-gift.tsx',
    )
    expect(mysteryGift).toContain('itemId="relic-gold"')
    expect(mysteryGift).toContain("from '@/components/game/shared/arcade-result'")
    expect(mysteryGift).toContain('refreshUser')
    expect(mysteryGift).not.toContain('router.refresh()')

    const detailsDialog = readRepoFile(
      'src/app/(frontend)/game/pokemon/_components/pokemon-details-dialog.tsx',
    )
    expect(detailsDialog).toContain('<PremiumSelect')
    expect(detailsDialog).not.toContain("from '@/components/ui/select'")

    const encounterPicker = readRepoFile(
      'src/components/game/features/explore/EncounterItemPicker.tsx',
    )
    expect(encounterPicker).toContain('<PremiumSearch')

    for (const file of [
      'src/components/game/trainer/trainer-search.tsx',
      'src/components/game/trainer/friends-list.tsx',
      'src/components/game/trainer/high-scores.tsx',
    ]) {
      expect(readRepoFile(file)).toContain('GamePanelState')
    }

    for (const file of [
      'src/app/(frontend)/game/inventory/_components/inventory-list.tsx',
      'src/components/game/artisan/artisan-panel.tsx',
      'src/components/game/shared/page-skeletons.tsx',
    ]) {
      expect(readRepoFile(file)).toContain('<SecondaryControlBar responsiveOrder>')
    }
  })
})
