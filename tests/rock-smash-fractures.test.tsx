import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { RockSmashFractures } from '@/app/(frontend)/game/research/encounter/rock-smash-fractures'

describe('Rock Smash fractures', () => {
  test('displays nothing before the round starts', () => {
    expect(renderToStaticMarkup(<RockSmashFractures taps={0} />)).toBe('')
  })

  test.each([15, 24, 35])('reveals three fracture stages for a %i-tap round', (requiredTaps) => {
    const at = (taps: number) => renderToStaticMarkup(
      <RockSmashFractures taps={taps} requiredTaps={requiredTaps} />,
    )
    expect(at(Math.ceil(requiredTaps / 4) - 1)).toBe('')
    for (const stage of [1, 2, 3]) {
      const next = Math.ceil(requiredTaps * stage / 4)
      expect(at(next - 1).match(/<g>/g) ?? []).toHaveLength(stage - 1)
      expect(at(next).match(/<g>/g)).toHaveLength(stage)
    }
    expect(at(requiredTaps)).toContain('aria-hidden="true"')
  })
})
