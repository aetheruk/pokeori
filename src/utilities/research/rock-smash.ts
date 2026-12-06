import {
  JOHTO_ROCK_SMASH_TAPS,
  JOHTO_ROCK_SMASH_TIME_SECONDS,
} from '@/data/johto-crystal-investigation'

export const ROCK_SMASH_WINDOW_MS = JOHTO_ROCK_SMASH_TIME_SECONDS * 1000
export const ROCK_SMASH_MIN_TAP_SPACING_MS = 45
// Allow for the start response and finish request travelling over a mobile connection.
const FINISH_NETWORK_GRACE_MS = 2200

export function isValidRockSmashTranscript(taps: unknown, serverElapsedMs: number): boolean {
  if (!Array.isArray(taps) || taps.length !== JOHTO_ROCK_SMASH_TAPS ||
      !Number.isFinite(serverElapsedMs) || serverElapsedMs < 0 ||
      serverElapsedMs > ROCK_SMASH_WINDOW_MS + FINISH_NETWORK_GRACE_MS) return false
  return taps.every((offset, i) =>
    typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 &&
    offset <= ROCK_SMASH_WINDOW_MS && offset <= serverElapsedMs &&
    (i === 0 || offset - taps[i - 1] >= ROCK_SMASH_MIN_TAP_SPACING_MS),
  )
}

export const rockSmashPokemonPool = [
  { speciesId: 75, formId: '75', chance: 50 },
  { speciesId: 206, formId: '206', chance: 50 },
] as const

export function rollRockSmashPokemon(random = Math.random) {
  return rockSmashPokemonPool[random() < 0.5 ? 0 : 1]
}
