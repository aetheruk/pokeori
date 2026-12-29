import type { BattlePokemon, BattleState } from '../types'

export type VisualHpPatch = {
  side: 'player' | 'enemy'
  index: number
  hp: (pokemon: Readonly<BattlePokemon>) => number
}

/**
 * Apply presentation-only HP changes without cloning the authoritative battle
 * data, history, or unaffected Pokémon. Copy each touched team at most once;
 * ordered patches to the same Pokémon see the previous patch.
 */
export function patchVisualHp(
  state: BattleState,
  patches: readonly VisualHpPatch[],
): BattleState {
  let next = state
  for (const { side, index, hp } of patches) {
    const teamKey = side === 'player' ? 'playerTeam' : 'enemyTeam'
    const team = next[teamKey]
    const pokemon = team[index]
    if (!pokemon) continue
    const currentHp = hp(pokemon)
    if (Object.is(currentHp, pokemon.currentHp)) continue

    if (next === state) next = { ...state }
    if (next[teamKey] === state[teamKey]) next[teamKey] = [...team]
    next[teamKey][index] = { ...pokemon, currentHp }
  }
  return next
}
