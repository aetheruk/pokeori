import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { BadgeShowcaseContent } from '@/components/game/trainer/badge-showcase'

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
