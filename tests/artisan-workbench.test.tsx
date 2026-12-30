import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  BalanceArt,
  CrushArt,
  getCraftPigment,
  MixingArt,
  PressArt,
  ScatterArt,
} from '@/components/game/artisan/crafting-workbench'
import { artisanRecipes } from '@/data/artisan'

describe('layered crafting workbench', () => {
  test('all seven apricorn colours reuse the empty mortar with distinct dynamic pigments', () => {
    const colors = [
      'red',
      'blue',
      'green',
      'yellow',
      'purple',
      'white',
      'black',
    ]
    const pigments = colors.map((color) => {
      const recipe = artisanRecipes.find(
        (candidate) => candidate.id === `paint-${color}`,
      )
      expect(recipe).toBeDefined()
      return getCraftPigment(recipe!, `paint-${color}`)
    })
    expect(new Set(pigments).size).toBe(7)
    for (const color of ['red', 'blue']) {
      const recipe = artisanRecipes.find(
        (candidate) => candidate.id === `paint-${color}`,
      )!
      const html = renderToStaticMarkup(
        <CrushArt
          recipe={recipe}
          outputItemId={`paint-${color}`}
          taps={8}
          target={16}
        />,
      )
      expect(html).toContain('/games/artisan/mortar.webp')
      expect(html).toContain('/games/artisan/pestle.webp')
      expect(html).toContain(`nut-${color}.avif`)
    }
  })
  test('press piston and lever move using existing pressure, independently from output sprite', () => {
    const html = renderToStaticMarkup(
      <PressArt outputItemId="level-ball" progress={0.5} />,
    )
    expect(html).toContain('translateY(33.5%)')
    expect(html).toContain('rotate(22.5deg)')
    expect(html).toContain('level-ball.avif')
  })
  test('balance markers and target windows use normalized gameplay values', () => {
    const recipe = artisanRecipes.find(
      (candidate) => candidate.id === 'craft-revive',
    )!
    const html = renderToStaticMarkup(
      <BalanceArt
        recipe={recipe}
        outputItemId="battle-revive"
        perfectWindow={0.05}
        stages={[
          {
            target: 0.6,
            marker: 0.4,
            active: true,
            locked: false,
            quality: 'Waiting',
          },
        ]}
      />,
    )
    expect(html).toContain('height:40%')
    expect(html).toContain('height:10%')
    expect(html).toContain('artisan-tube-active')
  })
  test('mix and scatter retain dynamic layers', () => {
    const recipe = artisanRecipes.find(
      (candidate) => candidate.id === 'mix-potion',
    )!
    const mix = renderToStaticMarkup(
      <MixingArt
        recipe={recipe}
        outputItemId="battle-potion"
        angle={0.5}
        rotations={2}
      />,
    )
    expect(mix).toContain('rotate(0.5rad)')
    expect(mix).toContain('artisan-spoon')
    const scatter = renderToStaticMarkup(
      <ScatterArt outputItemId="battle-observer" count={5} target={10} />,
    )
    expect(scatter).toContain('inset(50% 0 0 0)')
  })
})
