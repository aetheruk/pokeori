import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { GridPrizePot } from '@/components/game/shared/grid-prize-pot'
import { getItemSpriteUrl } from '@/data/items/utils'

test('cash-out chip displays both real reward icons and formatted amounts with accessible names', () => {
  const html = renderToStaticMarkup(
    <GridPrizePot money={3000} trainerXp={1500} hasTrainerXp />,
  )
  expect(html).toContain('alt="PokéDollars"')
  expect(html).toContain(encodeURIComponent(getItemSpriteUrl('relic-gold')))
  expect(html).toContain('alt="Trainer XP"')
  expect(html).toContain('trainer-v2.png')
  expect(html).toContain('>3,000<')
  expect(html).toContain('>1,500<')
  expect(html).toContain('class="sr-only">Prize pot:</span>')
  expect(html).not.toContain('₽')
  expect(html).not.toContain('1,500 Trainer XP')
})

test('cash-out chip retains zero totals and hides XP for money-only challenges', () => {
  const both = renderToStaticMarkup(
    <GridPrizePot money={0} trainerXp={0} hasTrainerXp />,
  )
  expect(both.match(/>0</g)?.length).toBe(2)
  const moneyOnly = renderToStaticMarkup(
    <GridPrizePot money={0} trainerXp={0} hasTrainerXp={false} />,
  )
  expect(moneyOnly.match(/>0</g)?.length).toBe(1)
  expect(moneyOnly).not.toContain('Trainer XP')
})
