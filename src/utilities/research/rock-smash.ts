export const ROCK_SMASH_MIN_TAPS = 15
export const ROCK_SMASH_MAX_TAPS = 35
export const ROCK_SMASH_MIN_TAP_SPACING_MS = 45

export function isRockSmashTapTarget(target: unknown): target is number {
  return typeof target === 'number' && Number.isInteger(target) &&
    target >= ROCK_SMASH_MIN_TAPS && target <= ROCK_SMASH_MAX_TAPS
}

export function rollRockSmashTapTarget(random = Math.random): number {
  return ROCK_SMASH_MIN_TAPS + Math.floor(random() * (ROCK_SMASH_MAX_TAPS - ROCK_SMASH_MIN_TAPS + 1))
}

export function isValidRockSmashTranscript(taps: unknown, requiredTaps: number, serverElapsedMs: number): boolean {
  if (!isRockSmashTapTarget(requiredTaps) || !Array.isArray(taps) || taps.length !== requiredTaps ||
      !Number.isFinite(serverElapsedMs) || serverElapsedMs < 0) return false
  return taps.every((offset, i) =>
    typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 &&
    offset <= serverElapsedMs &&
    (i === 0 || offset - taps[i - 1] >= ROCK_SMASH_MIN_TAP_SPACING_MS),
  )
}

export const rockSmashPokemonPool = [
  { speciesId: 75, formId: '75', chance: 50 },
  { speciesId: 206, formId: '206', chance: 50 },
] as const

export function rollRockSmashPokemon(
  random = Math.random,
  pool: readonly { speciesId: number; formId: string; chance: number }[] = rockSmashPokemonPool,
) {
  const total = pool.reduce((sum, entry) => sum + entry.chance, 0)
  let roll = random() * total
  for (const entry of pool) {
    roll -= entry.chance
    if (roll < 0) return entry
  }
  return pool.at(-1)!
}
