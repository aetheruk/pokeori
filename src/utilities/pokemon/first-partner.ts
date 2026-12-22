export function isFirstPartnerPokemon(pokemon: {
  obtainedMethod?: string | null
  obtainedSourceId?: string | null
  ballType?: string | null
  background?: string | null
}): boolean {
  // Starter task provenance survives a change of active companion, Box moves,
  // nickname changes, and evolution. The source also covers older records.
  return pokemon.obtainedMethod === 'starter' ||
    pokemon.obtainedSourceId?.startsWith('starter-') === true ||
    // Old Oak gifts predate provenance. Never override a known other source.
    (!pokemon.obtainedSourceId &&
      (pokemon.obtainedMethod == null || pokemon.obtainedMethod === 'reward') &&
      pokemon.ballType === 'cherish-ball' &&
      pokemon.background === '/backgrounds/lab.avif')
}

export const FIRST_PARTNER_PROTECTED_MESSAGE = 'Your first partner Pokémon cannot be given away.'
