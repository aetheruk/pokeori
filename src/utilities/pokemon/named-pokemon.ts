import {
  namedPokemon,
  type NamedPokemonDefinition,
  type NamedPokemonEncounter,
} from '@/data/named-pokemon'
import type { Reward } from '@/data/types'
import { normalizePokemonEvs } from './evs'
import { generateAlphaStats } from './alpha'
import { generatePokemonStats } from './pokemon-mechanics'
import type { PokemonRarityId } from './rarity-effects'

export const NAMED_POKEMON_BATTLE_ROLLS = 5
export const NAMED_POKEMON_LOCKS = { nameLocked: true, releaseLocked: true } as const

export function isNaturalNamedPokemonSource(
  source: { category: string; isRandomEvent?: boolean; eventContexts?: unknown[]; expeditionOnly?: boolean; gridAdventureOnly?: boolean },
  scripted: boolean,
) {
  return !scripted && !source.isRandomEvent && !source.eventContexts?.length &&
    !source.expeditionOnly && !source.gridAdventureOnly &&
    !['special', 'secret', 'test'].includes(source.category.toLowerCase())
}

export function getNamedPokemonCandidates(
  target: { locationId: string; speciesId: number; formId: string; rarity: PokemonRarityId; isAlpha: boolean },
  definitions = namedPokemon,
) {
  if (target.rarity !== 'normal') return []
  const routeId = target.locationId.replace(/^exp-/, '').replace(/-(?:catch|battle)$/, '')
  return definitions.filter((entry) =>
    entry.speciesId === target.speciesId &&
    (entry.formId === undefined || entry.formId === target.formId) &&
    (!target.isAlpha || entry.isAlpha === true) &&
    (entry.locationId === undefined ||
      [entry.locationId].flat().some((id) => id === target.locationId || id === routeId)),
  )
}

export function rollNamedPokemon(
  candidates: readonly NamedPokemonDefinition[],
  eligible: (candidate: NamedPokemonDefinition) => boolean,
  random = Math.random,
): NamedPokemonEncounter | undefined {
  for (const candidate of candidates) {
    if (!Number.isSafeInteger(candidate.chance) || candidate.chance < 1 || !eligible(candidate)) continue
    if (random() >= 1 / candidate.chance) continue
    const { id, name, nature, ivs, evs, isAlpha, maximumAlphaSize } = candidate
    return { id, name, nature, ivs, evs, isAlpha, maximumAlphaSize }
  }
}

export function generateNamedPokemonStats(
  encounter: NamedPokemonEncounter,
  baseHeight: number,
  baseWeight: number,
  random = Math.random,
) {
  const stats = encounter.isAlpha
    ? generateAlphaStats(baseHeight, baseWeight, random)
    : generatePokemonStats(baseHeight, baseWeight, random)
  return {
    ...stats,
    nature: encounter.nature ?? stats.nature,
    ivs: { ...stats.ivs, ...encounter.ivs },
    evs: normalizePokemonEvs({ ...stats.evs, ...encounter.evs }),
    ...(encounter.isAlpha && encounter.maximumAlphaSize
      ? {
          height: Math.round(baseHeight * 1.2 * 1.1 * 10) / 10,
          weight: Math.round(baseWeight * 1.2 * 1.1 * 10) / 10,
          size: 'XXXL' as const,
        }
      : {}),
  }
}

export function rollNamedPokemonBattleRewards(rewards: Reward[]): Reward[] {
  return rewards.flatMap((reward) => {
    // Combine deterministic XP awards so Pokémon don't need five separate writes.
    if (
      ['xp', 'pokemon_experience', 'pokemon_research_xp', 'active_companion_research_xp'].includes(reward.type) &&
      (reward.dropChance ?? 100) >= 100 &&
      typeof (reward.quantity ?? 1) === 'number'
    ) {
      return [{ ...reward, quantity: Number(reward.quantity ?? 1) * NAMED_POKEMON_BATTLE_ROLLS }]
    }
    // Let the existing grant logic independently roll drops and enforce unique rewards.
    return Array.from({ length: NAMED_POKEMON_BATTLE_ROLLS }, () => ({ ...reward }))
  })
}
