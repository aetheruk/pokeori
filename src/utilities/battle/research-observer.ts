import { getHeldItemDefinition } from '@/utilities/pokemon/held-items'
import { getInvolvedPlayerPokemon } from './participants'
import { getPersistentPokemonId } from './pokemon-metrics'
import type { BattlePokemon, BattleState } from './types'

export function getResearchObserver(pokemon: BattlePokemon) {
  if (!getPersistentPokemonId(pokemon) || pokemon.heldItemBattleOnly) return null
  const item = getHeldItemDefinition(pokemon.heldItem?.id || pokemon.heldItemId)
  if (
    !item ||
    (pokemon.originalHeldItemId !== undefined && pokemon.originalHeldItemId !== item.id) ||
    item.heldConfig.effect.type !== 'reward-multiplier' ||
    item.heldConfig.effect.rewardType !== 'pokemon-research-xp'
  ) return null

  return item
}

export function rollResearchObserverBreaks(
  state: BattleState,
  random: () => number = Math.random,
) {
  if (state.isPvp || state.chronicle || state.status === 'ongoing') return []

  const seen = new Set<string>()
  return getInvolvedPlayerPokemon(state).flatMap((pokemon) => {
    const id = getPersistentPokemonId(pokemon)
    const item = getResearchObserver(pokemon)
    if (!id || !item || seen.has(id)) return []
    seen.add(id)
    const config = item.heldConfig
    return config.consumeOnUse &&
      config.consumeTrigger === 'battle-end' &&
      random() < (config.consumeChance ?? 100) / 100
      ? [{ id, pokemon, item }]
      : []
  })
}
