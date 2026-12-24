import type { GameDataKeys } from '@/utilities/requirements/analysis'

export const SYNCABLE_GAME_DATA_KEYS = [
  'storyState',
  'inventory',
  'pokedex',
  'tcg',
  'abilityDex',
  'sketchedMoves',
  'completedTasks',
  'battleResults',
  'locationEncounterResults',
  'gameResults',
  'fieldResearchResults',
  'expeditionResults',
  'shopPurchases',
  'pokemon',
  'ordinaryEggCount',
  'activeExpedition',
  'rivalTrainer',
  'weather',
] as const satisfies readonly GameDataKeys[]

export type SyncableGameDataKey = (typeof SYNCABLE_GAME_DATA_KEYS)[number]
export type PokemonPayloadTier = 'channeling' | 'explore' | 'full'

const POKEMON_PAYLOAD_RANK: Record<PokemonPayloadTier, number> = {
  channeling: 1,
  explore: 2,
  full: 3,
}

export function isPokemonPayloadSufficient(
  loaded: PokemonPayloadTier | null | undefined,
  required: PokemonPayloadTier,
): boolean {
  if (!loaded) return false
  return POKEMON_PAYLOAD_RANK[loaded] >= POKEMON_PAYLOAD_RANK[required]
}

export const MAIN_NAV_ROUTES = [
  '/game',
  '/game/inventory',
  '/game/explore',
  '/game/pokemon',
  '/game/artisan',
  '/game/dex',
] as const

export const GAME_DATA_SCOPES = [
  'core',
  'trainer',
  'trainer-collection',
  'pokemon-box',
  'inventory',
  'tcg',
  'pokedex',
  'movedex',
  'abilitydex',
  'explore',
  'channeling',
  'artisan',
  'shop',
] as const

export type GameDataScope = (typeof GAME_DATA_SCOPES)[number]

const TRAINER_COLLECTION_KEYS = [
  'inventory',
  'pokedex',
  'tcg',
  'abilityDex',
  'completedTasks',
  'battleResults',
  'locationEncounterResults',
  'gameResults',
  'fieldResearchResults',
] satisfies GameDataKeys[]

export const GAME_DATA_SCOPE_KEYS: Record<GameDataScope, GameDataKeys[]> = {
  core: ['storyState'],
  trainer: ['inventory'],
  'trainer-collection': TRAINER_COLLECTION_KEYS,
  'pokemon-box': ['inventory', 'pokedex', 'sketchedMoves'],
  inventory: ['inventory', 'pokedex', 'gameResults'],
  tcg: ['inventory', 'tcg'],
  pokedex: ['inventory', 'pokedex'],
  movedex: ['inventory', 'pokedex', 'sketchedMoves'],
  abilitydex: ['abilityDex', 'pokedex'],
  explore: [
    'pokemon',
    'ordinaryEggCount',
    ...TRAINER_COLLECTION_KEYS,
    'sketchedMoves',
    'shopPurchases',
    'expeditionResults',
    'activeExpedition',
    'rivalTrainer',
    'weather',
  ],
  channeling: ['pokemon', 'inventory', 'gameResults'],
  artisan: [
    'inventory',
    'pokedex',
    'tcg',
    'completedTasks',
    'gameResults',
    'shopPurchases',
  ],
  shop: [
    'inventory',
    'pokedex',
    'completedTasks',
    'battleResults',
    'locationEncounterResults',
    'gameResults',
    'fieldResearchResults',
    'expeditionResults',
    'shopPurchases',
  ],
}

export const EXPLORE_POKEMON_SELECT = {
  id: true,
  speciesId: true,
  formId: true,
  name: true,
  namedPokemonId: true,
  nameLocked: true,
  releaseLocked: true,
  ability: true,
  heldItemId: true,
  level: true,
  nature: true,
  ballType: true,
  background: true,
  size: true,
  isAlpha: true,
  shiny: true,
  isShadow: true,
  isRadiant: true,
  partner: true,
  gender: true,
  markingSquare: true,
  markingCircle: true,
  markingTriangle: true,
  markingDiamond: true,
  obtainedMethod: true,
  obtainedRegion: true,
  obtainedLocation: true,
  obtainedSourceId: true,
  rarity: true,
  identified: true,
  stats: true,
  ivs: true,
  evs: true,
  locked: true,
  fusionItemId: true,
  fusionBaseFormId: true,
  fusedWithPokemonId: true,
  fusedIntoPokemonId: true,
  onBattleTeam: true,
  battleTeamPosition: true,
  isCompanion: true,
} as const

export const CHANNELING_POKEMON_SELECT = {
  id: true,
  speciesId: true,
  formId: true,
  name: true,
  level: true,
  shiny: true,
  rarity: true,
  gender: true,
  background: true,
  stats: true,
  fusedIntoPokemonId: true,
} as const

export function getPokemonPayloadForScope(
  scope: GameDataScope,
): 'full' | 'explore' | 'channeling' {
  if (scope === 'channeling') return 'channeling'
  if (scope === 'explore') return 'explore'
  return 'full'
}

export function getGameDataScope(pathname: string): GameDataScope {
  if (pathname === '/game') return 'trainer'
  if (pathname === '/game/pokemon') return 'pokemon-box'
  if (pathname === '/game/inventory') return 'inventory'
  if (pathname === '/game/tcg') return 'tcg'
  if (pathname === '/game/pokedex') return 'pokedex'
  if (pathname === '/game/movedex') return 'movedex'
  if (pathname === '/game/abilitydex') return 'abilitydex'
  if (pathname === '/game/explore') return 'explore'
  if (pathname.startsWith('/game/games/')) return 'inventory'
  if (pathname === '/game/spirit-channeling') return 'channeling'
  if (pathname === '/game/artisan') return 'artisan'
  if (pathname.startsWith('/game/shops/')) return 'shop'
  if (pathname === '/game/dex') return 'trainer-collection'
  if (pathname.startsWith('/game/research/encounter')) return 'inventory'
  return 'core'
}
