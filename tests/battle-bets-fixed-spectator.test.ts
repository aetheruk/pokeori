import { expect, test } from 'bun:test'

for (const legacy of [false, true]) {
  test(`Battle Bets preserves ${legacy ? 'legacy 1.5x' : 'new 1.85x'} payout and never records spectator sightings or owned Pokémon writes`, () => {
    const result = Bun.spawnSync({
      cmd: [
        'bun',
        'tests/fixtures/battle-bets-fixed-spectator.ts',
        ...(legacy ? ['--legacy-odds'] : []),
      ],
      cwd: process.cwd(),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    expect(result.stdout.toString() + result.stderr.toString()).toContain(
      'Fixed return spectator battle preserved Pokédex and owned Pokémon',
    )
    expect(result.exitCode).toBe(0)
  })
}
