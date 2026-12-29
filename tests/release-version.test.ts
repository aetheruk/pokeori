import { expect, test } from 'bun:test'
import { assertNewRelease } from '../scripts/ci/check-version'

test('release gate compares numeric components against the base commit', () => {
  for (const next of ['0.69.100', '0.70.0', '1.0.0']) {
    expect(() => assertNewRelease('0.69.99', next)).not.toThrow()
  }
  for (const next of ['0.69.99', '0.69.9', '0.68.100', '0.69.0100', 'invalid', '0.70.0-beta']) {
    expect(() => assertNewRelease('0.69.99', next)).toThrow()
  }
})
