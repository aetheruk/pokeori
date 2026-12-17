import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { BadgeShowcaseContent } from '@/components/game/trainer/badge-showcase'
import { palletTownExpeditions } from '@/data/expeditions/entries/pallet-town'
import { badgeItems } from '@/data/items/entries/badges'
import { items } from '@/data/items'

test('shows Falkner’s earned Zephyr Badge without requiring a Johto badge case', () => {
  const html = renderToStaticMarkup(
    <BadgeShowcaseContent
      inventory={{ 'kanto-badge-case': 1, 'badge-johto-zephyr': 1 }}
    />,
  )

  expect(html.indexOf('>Kanto</h3>')).toBeLessThan(html.indexOf('>Johto</h3>'))
  expect(html).toContain('aria-label="Next badge region"')
  expect(html).toContain('1 / 8')
  expect(html).toMatch(/alt="Zephyr Badge"[^>]*drop-shadow-sm/)
  expect(html).toMatch(/alt="Hive Badge"[^>]*brightness-0/)
  expect(html).not.toContain('>Hoenn</h3>')
})

test('keeps an empty regional case visible without exposing unearned collections', () => {
  const html = renderToStaticMarkup(
    <BadgeShowcaseContent
      inventory={{ 'kanto-badge-case': 1, 'badge-johto-zephyr': 0 }}
    />,
  )

  expect(html).toContain('>Kanto</h3>')
  expect(html).toContain('0 / 8')
  expect(html).not.toContain('>Johto</h3>')
  expect(html).not.toContain('Next badge region')
})

test('the original Pallet Town reward is the only Badge Case item', () => {
  expect(items.filter(({ id }) => id.endsWith('-badge-case'))).toEqual([
    expect.objectContaining({
      id: 'kanto-badge-case',
      name: 'Badge Case',
      unique: true,
    }),
  ])
  const orientation = palletTownExpeditions.find(
    ({ id }) => id === 'pallet-town-orientation',
  )
  expect(orientation?.rewards).toContainEqual(
    expect.objectContaining({
      type: 'item',
      targetId: 'kanto-badge-case',
      quantity: 1,
    }),
  )
})

test('all regions show earned badges with the same starting case', () => {
  const firstBadgeByRegion = new Map<string, (typeof badgeItems)[number]>()
  for (const badge of badgeItems) {
    const region = badge.id.split('-')[1]
    if (!firstBadgeByRegion.has(region)) firstBadgeByRegion.set(region, badge)
  }

  const html = renderToStaticMarkup(
    <BadgeShowcaseContent
      inventory={{
        'kanto-badge-case': 1,
        ...Object.fromEntries(
          Array.from(firstBadgeByRegion.values(), ({ id }) => [id, 1]),
        ),
      }}
    />,
  )

  expect(html.match(/data-slot="carousel-item"/g)).toHaveLength(
    firstBadgeByRegion.size,
  )
  for (const { name } of firstBadgeByRegion.values()) {
    expect(html).toMatch(new RegExp(`alt="${name}"[^>]*drop-shadow-sm`))
  }
})
