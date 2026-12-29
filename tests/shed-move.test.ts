import { describe, expect, test } from 'bun:test'
import { getMove } from '@/data/moves'
import { items } from '@/data/items'
import { allPokemon } from '@/data/pokemon'
import { canPokemonUseMove } from '@/utilities/pokemon/pokemon-moves'
import { applyMoveRuntimeEffects } from '@/utilities/battle/move-effects'
import { resolveBeforeMoveStatus } from '@/utilities/battle/status-effects-logic'
import { resolvePvpCombat } from '@/utilities/battle/engine/pvp-turn'
import { resolveDoublesTurn, type DoublesAction } from '@/utilities/battle/doubles'
import { applyEnemyAiMoveEffects, chooseEnemyAiMove } from '@/utilities/battle/enemy-ai'
import type { BattlePokemon, BattleState } from '@/utilities/battle/types'

const shed = getMove('shed')!
const afflictions = ['burn', 'frostbite', 'paralysis', 'poison', 'bad-poison', 'sleep', 'confusion', 'freeze']

function mon(id: string, side: 'player' | 'enemy', status?: string): BattlePokemon {
  return {
    id, user: side, originalTrainer: side, speciesId: 123, formId: '123',
    level: 50, name: id, types: ['bug', 'flying'],
    stats: { hp: 100, attack: 50, defense: 50, specialAttack: 50, specialDefense: 50, speed: 50 },
    currentHp: 22, maxHp: 100, moveUsesRemaining: 3, battleMoveIds: ['shed'],
    status: status ? { id: status, counter: 3 } : undefined,
    updatedAt: '2026-01-01', createdAt: '2026-01-01',
  }
}

function state(status?: string, isPvp = false): BattleState {
  return {
    playerTeam: [mon('P', 'player', status), mon('P2', 'player')],
    enemyTeam: [mon('E', 'enemy', status), mon('E2', 'enemy')],
    activePlayerIndex: 0, activeEnemyIndex: 0,
    turn: 1, history: [], status: 'ongoing', battleId: 'test',
    playerName: 'Player', enemyName: 'Enemy', itemsUsedThisBattle: [], isPvp,
  }
}

function pvp(s: BattleState, side: 'player' | 'enemy' = 'player') {
  const [attacker, defender] = side === 'player' ? [s.playerTeam[0],s.enemyTeam[0]] : [s.enemyTeam[0],s.playerTeam[0]]
  const move = { stance: 'tech', specialMoveId: shed.id } as const
  return resolvePvpCombat({ state: s, attacker, defender, move, attackerSide: side, attackerName: 'Trainer', playerMove: move, enemyMove: move, currentTurn: s.turn, random: () => 0 })
}

function expectShed(pokemon: BattlePokemon) {
  expect(pokemon.status).toBeUndefined()
  expect(pokemon.currentHp).toBe(pokemon.maxHp)
  expect(pokemon.statStages?.speed).toBe(2)
  expect(pokemon.statStages?.defense).toBe(-1)
}

describe('Shed', () => {
  test('has a unique Bug TM, and every authored Bug form can learn it; healthy non-Bug forms cannot', () => {
    expect(items.find(item => item.id === 'tm-shed')).toMatchObject({ unique: true, spriteId: 'tm-bug', moveId: 'shed' })
    const bugForms = allPokemon.flatMap(species => species.forms).filter(form => form.types.some(type => type.toLowerCase() === 'bug'))
    expect(new Set(shed.formId)).toEqual(new Set(bugForms.map(form => form.id)))
    for (const pokemonFormId of ['123', '12', '15']) {
      expect(canPokemonUseMove({ move: shed, pokemonFormId, pokemonTypes: ['bug'], inventory: {'tm-shed': 1} })).toBe(true)
    }
    expect(canPokemonUseMove({ move: shed, pokemonFormId: '1', pokemonTypes: ['grass'], inventory: {'tm-shed': 1} })).toBe(false)
  })

  for (const status of afflictions) {
    test(`cures ${status} in the real PvP combat resolver, bypassing move-blocking afflictions`, () => {
      const s = state(status, true)
      const result = pvp(s)
      expectShed(s.playerTeam[0])
      expect(result.dmg).toBe(0)
      expect(s.enemyTeam[0].status?.id).toBe(status)
    })

    test(`cures ${status} for an enemy in PvE shared move execution`, () => {
      const s = state(status)
      const self = s.enemyTeam[0], opponent = s.playerTeam[0]
      expect(resolveBeforeMoveStatus(self, shed).canMove).toBe(true)
      applyEnemyAiMoveEffects({ move: shed, self, opponent, state: s })
      expectShed(self)
      expect(opponent.status?.id).toBe(status)
    })
  }

  for (const status of [undefined, 'shield', 'regen', 'veil', 'victory']) {
    test(`does nothing to healthy or beneficial-status (${status}) users`, () => {
      const s = state(status, true)
      const attacker = s.playerTeam[0]
      const result = pvp(s)
      expect(result.message).toContain('failed')
      expect(attacker.currentHp).toBe(22)
      expect(attacker.statStages?.speed ?? 0).toBe(0)
      expect(attacker.statStages?.defense ?? 0).toBe(0)
      expect(attacker.status?.id).toBe(status)
      const runtime = applyMoveRuntimeEffects({state:s, move:shed, side:'player', attacker, defender:s.enemyTeam[0]})
      expect(runtime.failed).toBeTruthy()
      expect(attacker.currentHp).toBe(22)
    })
  }

  test('Shed bypass does not permit an ordinary attack through sleep', () => {
    expect(resolveBeforeMoveStatus(mon('P', 'player', 'sleep'), getMove('bug-bite')).canMove).toBe(false)
  })

  test('self-cure works in doubles against the selected user, including freeze', () => {
    const s = state('freeze')
    s.format='double'
    s.activePlayerSlots=[0,1]; s.activeEnemySlots=[0,1]
    const action = (slot: 0 | 1): DoublesAction => ({slot,kind:'move',moveId:'shed'})
    const next = resolveDoublesTurn(s,[action(0),action(1)],[action(0),action(1)],()=>0)
    expectShed(next.playerTeam[0])
    expectShed(next.enemyTeam[0])
    expect(next.playerTeam[1].currentHp).toBe(22)
    expect(next.enemyTeam[1].currentHp).toBe(22)
  })

  test('the AI chooses Shed when afflicted and never picks it when healthy', () => {
    const s = state('sleep')
    s.enemyTeam[0].aiMoves = ['shed']
    s.enemyTeam[0].aiMoveLoadout = ['shed']
    const choose = () => chooseEnemyAiMove({state:s, enemyMon:s.enemyTeam[0], playerMon:s.playerTeam[0], random:()=>0})
    expect(choose()?.move.id).toBe('shed')
    s.enemyTeam[0].status = undefined
    expect(choose()).toBeUndefined()
  })

  test('stat changes clamp within legal stages', () => {
    const s = state('burn', true)
    const attacker = s.playerTeam[0]
    attacker.statStages={attack:0,defense:-6,specialAttack:0,specialDefense:0,speed:5,crit:0,accuracy:0,evasion:0}
    pvp(s)
    expect(attacker.statStages.speed).toBe(6)
    expect(attacker.statStages.defense).toBe(-6)
  })
})
