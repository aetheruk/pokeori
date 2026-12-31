import { expect, test } from 'bun:test'

test('Battle Bets works with an empty Pokédex, exact fixed payout and no spectator sightings or owned Pokémon writes', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/battle-bets-fixed-spectator.ts'],
    cwd: process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(result.stdout.toString() + result.stderr.toString()).toContain(
    'Fixed return spectator battle preserved Pokédex and owned Pokémon',
  )
  expect(result.exitCode).toBe(0)
})
