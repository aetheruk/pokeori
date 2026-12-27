import { gen1Data } from '@/data/pokemon'
import type { PokemonForm } from '@/data/pokemon/types'

export type ChessRole = 'guard' | 'striker' | 'caster'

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

const formMap = new Map(gen1Data.flatMap((species) => species.forms.map((form) => [form.id, form] as const)))
export const CHESS_FAMILY_MAP = new Map(CHESS_FAMILIES.map((family) => [family.id, family]))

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
  ruleset: 'classic'
  tutorial: boolean
}
export interface AutoChessGameConfig extends BaseGameConfig {
  gameType: 'auto-chess'
  settings: { autoChess: AutoChessSettings }
}
export const AUTO_CHESS_TEST_ID = 'auto-chess-practice'
export const autoChessGames: AutoChessGameConfig[] = [{
  id: AUTO_CHESS_TEST_ID, gameType: 'auto-chess',
  name: 'Pokémon Auto Chess',
  description: 'Recruit Pokémon, evolve three matching recruits and position your team. Battles play automatically. Survive eight rounds using type synergies and clever formations. This practice challenge uses temporary coins and Pokémon only.',
  category: 'Kanto', subCategory: 'Test',
  icon: { type: 'pokemon', id: '65' },
  background: '/backgrounds/forest.avif',
  requirements: [], rewards: [], isEligibleForReplay: true,
  settings: { autoChess: { ruleset: 'classic', tutorial: true } },
}]
