import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { GameStartupScreen } from '@/components/game/game-startup'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import BattleLoading from '@/app/(frontend)/game/battles/loading'
import BattleEncounterLoading from '@/app/(frontend)/game/battles/encounter/loading'
import LocationsLoading from '@/app/(frontend)/game/locations/loading'
import LocationEncounterLoading from '@/app/(frontend)/game/locations/encounter/loading'
import ResearchLoading from '@/app/(frontend)/game/research/loading'
import ResearchEncounterLoading from '@/app/(frontend)/game/research/encounter/loading'
import FieldResearchLoading from '@/app/(frontend)/game/field-research/loading'
import ActivityLoading from '@/app/(frontend)/game/games/[gameType]/loading'
import styles from '@/components/game/game-startup.module.css'

const startup = renderToStaticMarkup(<GameStartupScreen stalledReload />)
const sprite = startup.match(/src="(data:image\/png;base64,[^"]+)"/)?.[1]

describe('shared Ditto loading screen', () => {
  test('all generic route fallbacks reuse the network-independent startup image and compact Loading chip', () => {
    expect(sprite).toBeTruthy()
    for (const Fallback of [BattleLoading, BattleEncounterLoading, LocationsLoading,
      LocationEncounterLoading, ResearchLoading, ResearchEncounterLoading,
      FieldResearchLoading, ActivityLoading]) {
      const html = renderToStaticMarkup(<Fallback />)
      expect(html).toContain('data-game-loading')
      expect(html).toContain(`src="${sprite}"`)
      expect(html).toContain('>Loading</span>')
      expect(html).toContain('role="status"')
      expect(html).not.toContain('Field notes')
      expect(html).not.toContain('data-game-startup')
      expect(html).not.toContain('>Reload</a>')
    }
  })

  test('labels stay available to assistive technology, overlay and local sizes are distinct', () => {
    const normal = renderToStaticMarkup(<GameLoadingState label="Preparing research" />)
    const overlay = renderToStaticMarkup(<GameLoadingState fullscreen overlay label="Preparing cards" />)
    expect(normal).toContain('aria-label="Preparing research"')
    expect(normal).toContain('h-full')
    expect(normal).not.toContain(styles.activityOverlay)
    expect(overlay).toContain(styles.activityOverlay)
    expect(overlay).toContain('h-dvh')
    expect(overlay).toContain('aria-label="Preparing cards"')
    expect(startup).toContain('>Reload</a>')
  })

  test('only cold-start splash expires; regular activity loading remains visible until replaced', () => {
    const css = readFileSync('src/components/game/game-startup.module.css', 'utf8')
    expect(css.match(/\.screen\s*\{([^}]+)\}/)?.[1]).toContain('startup-expire 8s')
    expect(css.match(/\.activity\s*\{([^}]+)\}/g)?.at(-1)).not.toContain('animation')
    expect(css).toContain('prefers-reduced-motion: reduce')
    expect(css).toContain('.ditto { animation: none; }')
  })
})
