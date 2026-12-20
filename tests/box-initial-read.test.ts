import { expect, test } from 'bun:test'

test('initial box reads share a trusted owner and preserve roster, pagination and egg capacity', () => {
  const result = Bun.spawnSync([process.execPath, 'tests/fixtures/box-initial-read.ts'])
  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
})
