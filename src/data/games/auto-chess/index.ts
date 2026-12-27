import { allPokemon } from '@/data/pokemon'
import type { PokemonForm } from '@/data/pokemon/types'
import { GENERATED_CHESS_FAMILIES, type ChessRosterConfig } from './catalogue'
export * from './catalogue'

export type ChessRole = 'guard' | 'striker' | 'caster'
export type ChessRuleset = 'classic' | 'academy' | 'endless'

export interface ChessFamily {
  id: string
  forms: string[]
  role: ChessRole
  cost: number
}

/** Small proof-of-concept catalogue. Production encounters can supply different families. */
export const CHESS_FAMILIES: ChessFamily[] = [
  { id: 'bulbasaur', forms: ['1', '2', '3'], role: 'caster', cost: 2 },
  { id: 'charmander', forms: ['4', '5', '6'], role: 'striker', cost: 2 },
  { id: 'squirtle', forms: ['7', '8', '9'], role: 'guard', cost: 2 },
  { id: 'caterpie', forms: ['10', '11', '12'], role: 'caster', cost: 1 },
  { id: 'pidgey', forms: ['16', '17', '18'], role: 'striker', cost: 1 },
  { id: 'pikachu', forms: ['25', '26'], role: 'caster', cost: 3 },
  { id: 'vulpix', forms: ['37', '38'], role: 'caster', cost: 2 },
  { id: 'oddish', forms: ['43', '44', '45'], role: 'caster', cost: 2 },
  { id: 'psyduck', forms: ['54', '55'], role: 'caster', cost: 2 },
  { id: 'growlithe', forms: ['58', '59'], role: 'striker', cost: 3 },
  { id: 'poliwag', forms: ['60', '61', '62'], role: 'guard', cost: 2 },
  { id: 'abra', forms: ['63', '64', '65'], role: 'caster', cost: 3 },
  { id: 'machop', forms: ['66', '67', '68'], role: 'striker', cost: 2 },
  { id: 'geodude', forms: ['74', '75', '76'], role: 'guard', cost: 2 },
  { id: 'gastly', forms: ['92', '93', '94'], role: 'caster', cost: 3 },
  { id: 'magnemite', forms: ['81', '82'], role: 'caster', cost: 2 },
]

// Keep the original catalogue and its order frozen for classic sessions.
export const ACADEMY_FAMILIES: ChessFamily[] = [
  ...CHESS_FAMILIES,
  { id: 'weedle', forms: ['13','14','15'], role: 'striker', cost: 1 },
  { id: 'rattata', forms: ['19','20'], role: 'striker', cost: 1 },
  { id: 'sandshrew', forms: ['27','28'], role: 'guard', cost: 1 },
  { id: 'clefairy', forms: ['35','36'], role: 'caster', cost: 2 },
  { id: 'zubat', forms: ['41','42','169'], role: 'striker', cost: 1 },
  { id: 'paras', forms: ['46','47'], role: 'caster', cost: 1 },
  { id: 'bellsprout', forms: ['69','70','71'], role: 'caster', cost: 1 },
  { id: 'ponyta', forms: ['77','78'], role: 'striker', cost: 2 },
  { id: 'slowpoke', forms: ['79','80'], role: 'guard', cost: 2 },
  { id: 'shellder', forms: ['90','91'], role: 'guard', cost: 2 },
  { id: 'onix', forms: ['95','208'], role: 'guard', cost: 3 },
  { id: 'voltorb', forms: ['100','101'], role: 'caster', cost: 2 },
  { id: 'rhyhorn', forms: ['111','112'], role: 'guard', cost: 3 },
  { id: 'chansey', forms: ['113','242'], role: 'caster', cost: 3 },
  { id: 'scyther', forms: ['123','212'], role: 'striker', cost: 4 },
  { id: 'lapras', forms: ['131'], role: 'guard', cost: 4 },
  { id: 'snorlax', forms: ['143'], role: 'guard', cost: 4 },
  { id: 'dratini', forms: ['147','148','149'], role: 'striker', cost: 4 },
  { id: 'chikorita', forms: ['152','153','154'], role: 'guard', cost: 2 },
  { id: 'cyndaquil', forms: ['155','156','157'], role: 'caster', cost: 2 },
  { id: 'totodile', forms: ['158','159','160'], role: 'striker', cost: 2 },
  { id: 'mareep', forms: ['179','180','181'], role: 'caster', cost: 2 },
  { id: 'marill', forms: ['183','184'], role: 'guard', cost: 2 },
  { id: 'hoppip', forms: ['187','188','189'], role: 'caster', cost: 1 },
  { id: 'wooper', forms: ['194','195'], role: 'guard', cost: 1 },
  { id: 'murkrow', forms: ['198'], role: 'striker', cost: 2 },
  { id: 'sneasel', forms: ['215'], role: 'striker', cost: 3 },
  { id: 'houndour', forms: ['228','229'], role: 'caster', cost: 3 },
  { id: 'larvitar', forms: ['246','247','248'], role: 'guard', cost: 4 },
]

const formMap = new Map(allPokemon.flatMap((species) => species.forms.map((form) => [form.id, form] as const)))
export const CHESS_FAMILY_MAP = new Map([...ACADEMY_FAMILIES, ...GENERATED_CHESS_FAMILIES].map((family) => [family.id, family]))

export function chessForm(familyId: string, rank: number): PokemonForm {
  const family = CHESS_FAMILY_MAP.get(familyId)
  if (!family) throw new Error('Unknown auto-chess family')
  const form = formMap.get(family.forms[Math.min(rank - 1, family.forms.length - 1)]!)
  if (!form) throw new Error('Missing auto-chess form')
  return form
}

export const CHESS_RULES = {
  columns: 6, rows: 6, playerRows: 3, startingCoins: 10, startingLives: 3,
  initialCapacity: 3, maxCapacity: 5, benchSize: 5, rerollCost: 1,
  rounds: 8, tickMs: 230, maxBeats: 100,
  shopSize: 5, roundCoins: 5, victoryCoins: 2,
} as const

export interface ChessEnemy {
  family: string
  rank: number
  col: number
  row: number
}

/** Signature attacks use the best native attacking type for regular hits,
 * but a Pokémon's primary type determines its predictable special power. */
export const CHESS_POWERS: Record<string, { name: string; effect: string; synergy: string }> = {
  normal: { name: 'Quick Attack', effect: 'Strike twice', synergy: 'Extra strikes' },
  fire: { name: 'Flame Burst', effect: 'Burn the target', synergy: 'Longer burns' },
  water: { name: 'Surf', effect: 'Splash nearby foes', synergy: 'Stronger splash' },
  electric: { name: 'Discharge', effect: 'Chain to another enemy', synergy: 'More chain damage' },
  grass: { name: 'Giga Drain', effect: 'Heal the weakest ally', synergy: 'Stronger healing' },
  ice: { name: 'Ice Beam', effect: 'Delay enemy attacks', synergy: 'Longer freeze' },
  fighting: { name: 'Brick Break', effect: 'Break shields and armour', synergy: 'More armour piercing' },
  poison: { name: 'Venoshock', effect: 'Poison the target', synergy: 'Longer poison' },
  ground: { name: 'Earthquake', effect: 'Damage adjacent enemies', synergy: 'Stronger shockwave' },
  flying: { name: 'Gust', effect: 'Quicken the next attack', synergy: 'Extra damage and speed' },
  psychic: { name: 'Psyshock', effect: 'Pierce armour', synergy: 'More psychic damage' },
  bug: { name: 'Fury Cutter', effect: 'Successive attacks grow stronger', synergy: 'Stronger combo' },
  rock: { name: 'Rock Slide', effect: 'Shield self and stagger target', synergy: 'Stronger shields' },
  ghost: { name: 'Shadow Ball', effect: 'Extra damage to weakened enemies', synergy: 'Stronger finishing blow' },
  dragon: { name: 'Dragon Pulse', effect: 'Heavy energy burst', synergy: 'Stronger burst' },
  dark: { name: 'Night Slash', effect: 'Extra damage to weakened enemies', synergy: 'Stronger finishing blow' },
  steel: { name: 'Iron Defense', effect: 'Shield the weakest ally', synergy: 'Stronger shields' },
  fairy: { name: 'Life Dew', effect: 'Heal multiple allies', synergy: 'Stronger healing' },
}

export const CHESS_WAVES: ChessEnemy[][] = [
  [{ family: 'oddish', rank: 1, col: 1, row: 2 }, { family: 'pidgey', rank: 1, col: 4, row: 1 }],
  [{ family: 'squirtle', rank: 1, col: 2, row: 2 }, { family: 'pikachu', rank: 1, col: 4, row: 0 }, { family: 'caterpie', rank: 1, col: 0, row: 1 }],
  [{ family: 'geodude', rank: 2, col: 2, row: 2 }, { family: 'bulbasaur', rank: 1, col: 0, row: 0 }, { family: 'vulpix', rank: 1, col: 4, row: 0 }],
  [{ family: 'machop', rank: 2, col: 0, row: 2 }, { family: 'poliwag', rank: 2, col: 4, row: 2 }, { family: 'abra', rank: 1, col: 2, row: 0 }, { family: 'pidgey', rank: 1, col: 5, row: 1 }],
  [{ family: 'squirtle', rank: 2, col: 2, row: 2 }, { family: 'magnemite', rank: 2, col: 0, row: 0 }, { family: 'gastly', rank: 1, col: 5, row: 0 }, { family: 'oddish', rank: 2, col: 4, row: 1 }],
  [{ family: 'geodude', rank: 2, col: 1, row: 2 }, { family: 'charmander', rank: 3, col: 4, row: 2 }, { family: 'pikachu', rank: 2, col: 3, row: 0 }, { family: 'pidgey', rank: 2, col: 5, row: 1 }],
  [{ family: 'machop', rank: 3, col: 2, row: 2 }, { family: 'poliwag', rank: 2, col: 4, row: 2 }, { family: 'bulbasaur', rank: 2, col: 0, row: 0 }, { family: 'gastly', rank: 2, col: 5, row: 0 }, { family: 'caterpie', rank: 2, col: 1, row: 0 }],
  [{ family: 'squirtle', rank: 3, col: 2, row: 2 }, { family: 'growlithe', rank: 2, col: 4, row: 2 }, { family: 'abra', rank: 3, col: 3, row: 0 }, { family: 'pikachu', rank: 2, col: 5, row: 0 }, { family: 'oddish', rank: 2, col: 0, row: 0 }],
]

import type { BaseGameConfig } from '../shared'

/** Versioned ruleset: the classic catalogue and eight fixed waves are immutable
 * for v1 transcripts. A future ruleset can add authored boards and waves. */
export interface AutoChessSettings {
  ruleset: ChessRuleset
  tutorial: boolean
  /** Academy tournaments can specify a shorter or longer run. Endless
   * uses an escalating survival ladder with a 100-round safety ceiling. */
  rounds?: number
  startingCoins?: number
  startingLives?: number
  initialCapacity?: number
  maxCapacity?: number
  /** Multiplier for the authored enemy curve, not the player's statistics. */
  difficulty?: number
  /** Fixed paths/form IDs or a seeded random, diverse catalogue roster. */
  roster?: ChessRosterConfig
  /** Legacy sessions merge copies; item progression levels 1–5 and evolves separately. */
  progression?: 'merge' | 'items'
}
export interface AutoChessGameConfig extends BaseGameConfig {
  gameType: 'auto-chess'
  settings: { autoChess: AutoChessSettings }
}
export const AUTO_CHESS_TEST_ID = 'auto-chess-practice'
export const autoChessGames: AutoChessGameConfig[] = [{
  id: AUTO_CHESS_TEST_ID, gameType: 'auto-chess',
  name: 'Pokémon Auto Chess',
  description: 'Recruit unevolved Pokémon, level them up and evolve them with catalysts to discover powerful type combinations. Survive eight increasingly tactical rounds. Recruits and coins are temporary.',
  category: 'Kanto', subCategory: 'Test',
  icon: { type: 'pokemon', id: '65' },
  background: '/backgrounds/forest.avif',
  requirements: [], rewards: [], isEligibleForReplay: true,
  settings: { autoChess: { ruleset: 'academy', tutorial: true, rounds: 8, roster: {mode:'all', recruitment:'unevolved'}, progression:'items' } },
}, {
  id: 'auto-chess-endless-practice', gameType: 'auto-chess',
  name: 'Pokémon Auto Chess (Endless)',
  description: 'Build your dream team as opponents become more powerful with every round. Keep going until your lives run out. Recruits and coins are temporary.',
  category: 'Kanto', subCategory: 'Test',
  icon: { type: 'pokemon', id: '149' },
  background: '/backgrounds/forest.avif',
  requirements: [], rewards: [], isEligibleForReplay: true,
  settings: { autoChess: { ruleset: 'endless', tutorial: false, roster: {mode:'all', recruitment:'unevolved'}, progression:'items' } },
}]
