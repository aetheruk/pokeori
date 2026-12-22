import type { Pokemon } from '@/payload-types'

const DEFAULT_FALSE_EXPLORE_BOOLEAN_KEYS = new Set([
  'shiny',
  'isAlpha',
  'isShadow',
  'isRadiant',
  'partner',
  'locked',
  'markingSquare',
  'markingCircle',
  'markingTriangle',
  'markingDiamond',
  'onBattleTeam',
  'isCompanion',
])

function compactZeroStatGroup(
  group: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(group)) {
    if (value !== null && value !== undefined && value !== 0) {
      out[key] = value
    }
  }
  return out
}

/**
 * Strips default-false booleans, empty/null optional fields, default `'normal'`
 * rarity (when no legacy rarity flag is set), and zero-valued EV entries from
 * Explore Pokémon rows before JSON serialization. Preserves every eligibility
 * criterion (`isPokemonEligible`), rarity resolution (`resolvePokemonRarity`),
 * team/companion checks, and explicit `identified: false`.
 */
export function compactExplorePokemonForWire(pokemon: Pokemon): Pokemon {
  const source = pokemon as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  const hasLegacyRarityFlag = Boolean(
    source.shiny || source.isShadow || source.isRadiant,
  )

  for (const [key, value] of Object.entries(source)) {
    if (value === null || value === undefined || value === '') continue
    if (value === false && DEFAULT_FALSE_EXPLORE_BOOLEAN_KEYS.has(key)) continue
    if (key === 'rarity' && value === 'normal' && !hasLegacyRarityFlag) continue
    if (
      key === 'evs' &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      out.evs = compactZeroStatGroup(value as Record<string, unknown>)
      continue
    }
    out[key] = value
  }

  return out as unknown as Pokemon
}
