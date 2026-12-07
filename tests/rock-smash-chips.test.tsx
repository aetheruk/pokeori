import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { RockSmashChips } from '@/app/(frontend)/game/research/encounter/rock-smash-chips'

describe('Rock Smash chips', () => {
  const at = (taps: number) => renderToStaticMarkup(<RockSmashChips taps={taps} />)
  const countChips = (html: string) => (html.match(/--apex-x/g) ?? []).length

  test('starts quiet and adds three aria-hidden chips per tap', () => {
    expect(at(0)).toBe('')
    expect(countChips(at(1))).toBe(3)
    expect(countChips(at(2))).toBe(6)
    expect(at(1)).toContain('aria-hidden="true"')
  })

  test('keeps only eight recent bursts during fast taps', () => {
    expect(countChips(at(35))).toBe(24)
  })

  test('alternates outer facets and sends all three chips outward on each side', () => {
    const html = at(2)
    expect(html).toContain('left:22%;top:39%')
    expect(html).toContain('left:79%;top:36%')
    expect(html.match(/--end-x:-\d+cqw/g)).toHaveLength(3)
    expect(html.match(/--end-x:\d+cqw/g)).toHaveLength(3)
  })
})
