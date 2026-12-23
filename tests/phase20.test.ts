import { expect, test } from 'bun:test'
import { getAllowedTcgBattleAttackCost, getNextTcgBattleTurnNumber, hasTcgBattleReachedFinalAttackAllowance } from '@/utilities/tcg/turn-rules'
import { getAllowedTcgBattleAttackCost as engineAllowance } from '@/utilities/tcg/tcg-battle'
import { getAttackCost, getProjectedDamage } from '@/utilities/tcg/visual-board'
import { normalizeTcgAttackText } from '@/utilities/tcg/attack-text'

test('client and server share attack and turn boundaries', () => {
  expect(getAllowedTcgBattleAttackCost).toBe(engineAllowance)
  expect(Array.from({ length: 11 }, (_, i) => engineAllowance(i + 1)))
    .toEqual([1, 1, 2, 2, 3, 3, 4, 4, 4, Infinity, Infinity])
  expect(hasTcgBattleReachedFinalAttackAllowance(9)).toBe(false)
  expect(hasTcgBattleReachedFinalAttackAllowance(10)).toBe(true)
  expect(getNextTcgBattleTurnNumber(4, 'player', 'opponent')).toBe(4)
  expect(getNextTcgBattleTurnNumber(4, 'opponent', 'player')).toBe(5)
})

test('card text, attack costs and incomplete target previews retain their semantics', () => {
  const attack = { name: 'Test', cost: ['Fire', 'Fire'], convertedEnergyCost: 0, damage: '20', text: '' }
  expect(getAttackCost(attack)).toBe(0)
  expect(getProjectedDamage(undefined, attack, undefined)).toBe(0)
  expect(normalizeTcgAttackText('  <b>Pokémon’s</b>   10× ')).toBe("pokemon's 10x")
})
