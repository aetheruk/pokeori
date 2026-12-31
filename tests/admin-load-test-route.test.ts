import { expect, test } from 'bun:test'

test('load test HTTP route guards authorization, prevents overlap, and cleans up after stop', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/admin-load-test-route.ts'],
    cwd: process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(result.stdout.toString() + result.stderr.toString()).toContain(
    'Admin access, isolation admission, stop, cleanup and cooldown verified',
  )
  expect(result.exitCode).toBe(0)
})
