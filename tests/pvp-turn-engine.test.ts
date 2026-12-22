import { describe, expect, test } from 'bun:test'
import { createInitialPowersState } from '@/data/powers'
import { getMove } from '@/data/moves'
import { items } from '@/data/items'
import researchRewards from '@/data/pokemon-research-level-rewards.json'
import { canPokemonUseMove } from '@/utilities/pokemon/pokemon-moves'
import { applyPveEnemyDamage } from '@/utilities/battle/engine/pve-turn'
import { applyRepeatedHitDamage } from '@/utilities/battle/multi-hit'
import {
  advancePvpPowerStateForTurn,
  applyDimensionalChargeForResult,
  consumeQueuedMovePowerUses,
  invertBattleResult,
  resolvePvpCombat,
  resolvePvpFaint,
  resolvePvpSwap,
} from '@/utilities/battle/engine/pvp-turn'
import { resolvePvpTurn } from '@/app/(frontend)/game/battles/pvp/resolution'
import { applySecondaryStatusesFromMove, processSecondaryStatusesForTurnEnd } from '@/utilities/battle/secondary-statuses'
import { applyHeldItemIfTriggered } from '@/utilities/battle/held-items'
import type { BattlePokemon, BattleState } from '@/utilities/battle/types'
import { getMoveHealAmount } from '@/utilities/battle/move-effects'

function makePokemon(overrides: Partial<BattlePokemon> = {}): BattlePokemon {
  return {
    id: 'pokemon-1',
    user: 'user-1',
    originalTrainer: 'user-1',
    speciesId: 1,
    formId: '1',
    level: 50,
    name: 'Bulbasaur',
    types: ['Grass'],
    stats: {
      hp: 100,
      attack: 50,
      defense: 50,
      specialAttack: 50,
      specialDefense: 50,
      speed: 50,
    },
    currentHp: 100,
    maxHp: 100,
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeBattleState(): BattleState {
  const playerPowers = createInitialPowersState()
  const enemyPowers = createInitialPowersState()

  return {
    playerTeam: [
      makePokemon({ id: 'player-1', user: 'player', name: 'Player One' }),
      makePokemon({ id: 'player-2', user: 'player', name: 'Player Two' }),
    ],
    enemyTeam: [
      makePokemon({ id: 'enemy-1', user: 'enemy', name: 'Enemy One' }),
      makePokemon({ id: 'enemy-2', user: 'enemy', name: 'Enemy Two' }),
    ],
    activePlayerIndex: 0,
    activeEnemyIndex: 0,
    turn: 1,
    history: [],
    status: 'ongoing',
    battleId: 'battle',
    playerName: 'Player',
    enemyName: 'Enemy',
    itemsUsedThisBattle: [],
    powers: playerPowers,
    pvpPowers: { player: playerPowers, enemy: enemyPowers },
  }
}

test('Shell Bell restores HP on a successful PvP attack, not an immune hit', () => {
  const state = makeBattleState()
  state.isPvp = true
  const [attacker] = state.playerTeam
  const [defender] = state.enemyTeam
  attacker.heldItemId = 'shell-bell'
  attacker.types = ['Normal']
  attacker.currentHp = 40
  defender.currentHp = 17
  defender.types = ['Normal']
  const move = { stance: 'power', selectedType: 'normal' } as const
  const hit = () => resolvePvpCombat({
    state, attacker, defender, move, attackerSide: 'player', attackerName: 'Player',
    playerMove: move, enemyMove: move, currentTurn: state.turn, random: () => 0,
  })
  const result = hit()
  expect(defender.currentHp).toBeLessThan(17)
  expect(attacker.currentHp).toBe(40 + Math.max(1, Math.floor((17 - defender.currentHp) / 8)))
  expect(result.message).toContain('Shell Bell')
  attacker.currentHp = 40
  defender.currentHp = 17
  defender.types = ['Ghost']
  expect(hit().dmg).toBe(0)
  expect(attacker.currentHp).toBe(40)
})

test('a Ground move cannot damage or apply its added effect through Air Balloon', () => {
  const state = makeBattleState()
  state.isPvp = true
  const attacker = state.playerTeam[0]
  const defender = state.enemyTeam[0]
  defender.heldItemId = 'air-balloon'
  const move = { stance: 'speed', specialMoveId: 'bulldoze', selectedType: 'ground' } as const
  const result = resolvePvpCombat({
    state, attacker, defender, move, attackerSide: 'player', attackerName: 'Player',
    playerMove: move, enemyMove: move, currentTurn: state.turn, random: () => 0,
  })
  expect(defender.currentHp).toBe(defender.maxHp)
  expect(result.message).toContain('Air Balloon')
  expect(defender.statStages?.speed ?? 0).toBe(0)
  expect(defender.itemCharge ?? 0).toBe(0)
})

describe('Mirror Wing', () => {
  const mirror = getMove('mirror-wing')!
  const tm = 'tm-mirror-wing'
  const activate = (state: BattleState, sourceSide: 'player' | 'enemy' = 'player') => {
    const [attacker, defender] = sourceSide === 'player'
      ? [state.playerTeam[0], state.enemyTeam[0]]
      : [state.enemyTeam[0], state.playerTeam[0]]
    const move = { stance: 'tech', specialMoveId: mirror.id } as const
    resolvePvpCombat({
      state, attacker, defender, move, attackerSide: sourceSide, attackerName: 'Trainer',
      playerMove: move, enemyMove: move, currentTurn: state.turn, random: () => 0,
    })
    expect(attacker.secondaryStatuses?.[0]).toMatchObject({ id: mirror.id, remainingTurns: 1 })
  }

  test('requires the Flying TM and supports only the authored regional bird families; Research never grants it', () => {
    expect(items.find(({ id }) => id === tm)).toMatchObject({ unique: true, spriteId: 'tm-flying', moveId: mirror.id })
    expect(JSON.stringify(researchRewards)).not.toContain(tm)
    expect(mirror.formId).toEqual([
      '16', '17', '18', '10073', '163', '164', '276', '277', '396', '397', '398',
      '519', '520', '521', '661', '662', '663', '731', '732', '733', '821', '822', '823', '940', '941',
    ])
    const canUse = (pokemonFormId: string, count: number) =>
      canPokemonUseMove({ move: mirror, pokemonFormId, pokemonTypes: ['flying'], inventory: { [tm]: count } })
    expect(mirror.formId?.every((form) => canUse(form, 1))).toBe(true)
    expect(canUse('940', 0)).toBe(false)
    expect(canUse('144', 1)).toBe(false)
  })

  test('returns Electric damage only on the activation turn, not other damage, and does not bounce twice', () => {
    const state = makeBattleState()
    const [bird, attacker] = [state.playerTeam[0], state.enemyTeam[0]]
    activate(state)
    activate(state, 'enemy')
    const attack = { state, attacker, defender: bird, defenderSide: 'player' as const, baseDamage: 13 }
    expect(applyRepeatedHitDamage({ ...attack, attackType: 'water' }).damage).toBe(13)
    expect(applyRepeatedHitDamage({ ...attack, attackType: 'electric', baseDamage: 0 }).reflected).toBeUndefined()
    expect(applyRepeatedHitDamage({ ...attack, attackType: 'Electric', hitCount: 3 })).toMatchObject({
      damage: 0, reflected: true,
    })
    expect(bird.currentHp).toBe(87)
    expect(attacker.currentHp).toBe(87)
    const messages = processSecondaryStatusesForTurnEnd(state)
    expect(messages.join(' ')).toContain("Enemy One's Defense fell!")
    expect(bird.statStages?.defense ?? 0).toBe(0)
    expect(attacker.statStages?.defense).toBe(-1)
    expect(bird.secondaryStatuses).toBeUndefined()
    expect(attacker.secondaryStatuses).toBeUndefined()
    state.turn++
    expect(applyRepeatedHitDamage({ ...attack, attackType: 'electric' }).damage).toBe(13)
    expect(bird.currentHp).toBe(74)
  })

  test('a missed prediction costs one Defense stage, never repeatedly after expiry', () => {
    const state = makeBattleState()
    const [bird, attacker] = [state.playerTeam[0], state.enemyTeam[0]]
    activate(state)
    expect(applyRepeatedHitDamage({ state, attacker, defender: bird, baseDamage: 0, attackType: 'electric' }).reflected).toBeUndefined()
    const messages = processSecondaryStatusesForTurnEnd(state)
    expect(messages.join(' ')).toContain('Mirror Wing failed to reflect')
    expect(bird.statStages?.defense).toBe(-1)
    expect(bird.secondaryStatuses).toBeUndefined()
    expect(processSecondaryStatusesForTurnEnd(state)).toEqual([])
    expect(bird.statStages?.defense).toBe(-1)
    activate(state)
    processSecondaryStatusesForTurnEnd(state)
    expect(bird.statStages?.defense).toBe(-2)
  })

  test('status-only Electric moves do not avert the Defense penalty', () => {
    const state = makeBattleState()
    const [bird, attacker] = [state.playerTeam[0], state.enemyTeam[0]]
    bird.types = ['Flying']
    activate(state)
    resolvePvpCombat({
      state, attacker, defender: bird, attackerSide: 'enemy', attackerName: 'Trainer',
      move: { stance: 'tech', specialMoveId: 'thunder-wave' }, playerMove: { stance: 'tech' },
      enemyMove: { stance: 'tech', specialMoveId: 'thunder-wave' }, currentTurn: state.turn, random: () => 0,
    })
    expect(bird.status?.id).toBe('paralysis')
    processSecondaryStatusesForTurnEnd(state)
    expect(bird.statStages?.defense).toBe(-1)
  })

  for (const faster of [true, false]) {
    for (const side of ['player', 'enemy'] as const) {
      test('PvP singles uses normal speed ordering: ' + side + ' Mirror Wing ' + (faster ? 'faster' : 'slower'), async () => {
        const state = makeBattleState()
        state.isPvp = true
        const bird = side === 'player' ? state.playerTeam[0] : state.enemyTeam[0]
        const attacker = side === 'player' ? state.enemyTeam[0] : state.playerTeam[0]
        bird.types = ['Flying']
        bird.stats.speed = faster ? 100 : 10
        attacker.types = ['Electric']
        attacker.stats.speed = 50
        bird.currentHp = bird.maxHp = attacker.currentHp = attacker.maxHp = 999
        const mirrorMove = { stance: 'tech', specialMoveId: mirror.id } as const
        const electric = { stance: 'tech', attackType: 'electric' } as const
        await resolvePvpTurn(state, side === 'player' ? mirrorMove : electric,
          side === 'enemy' ? mirrorMove : electric, { persist: false, random: () => 0.1 })
        expect(bird.secondaryStatuses).toBeUndefined()
        expect(bird.statStages?.defense ?? 0).toBe(faster ? 0 : -1)
        if (faster) {
          expect(bird.currentHp).toBe(999)
          expect(attacker.currentHp).toBeLessThan(999)
          expect(state.history[0].message).toContain('Mirror Wing reflected')
        } else {
          expect(bird.currentHp).toBeLessThan(999)
          expect(attacker.currentHp).toBe(999)
          expect(state.history[0].message).toContain('Mirror Wing failed to reflect')
        }
      })
    }
  }

  test('PvP reflects a damaging move without applying its status; a status-only move is not reflected', () => {
    const state = makeBattleState()
    const bird = state.playerTeam[0]
    bird.types = ['Flying']
    const attacker = state.enemyTeam[0]
    activate(state)
    const attack = (specialMoveId: string) => resolvePvpCombat({
      state, attacker, defender: bird, attackerSide: 'enemy', attackerName: 'Trainer',
      move: { stance: 'tech', specialMoveId }, playerMove: { stance: 'tech' },
      enemyMove: { stance: 'tech', specialMoveId }, currentTurn: state.turn, random: () => 0,
    })
    expect(attack('nuzzle')).toMatchObject({ dmg: 0, message: expect.stringContaining('Mirror Wing reflected') })
    expect(bird.status).toBeUndefined()
    expect(bird.currentHp).toBe(100)
    expect(attacker.currentHp).toBeLessThan(100)
    const hp = attacker.currentHp
    expect(attack('thunder-wave').message).not.toContain('reflected')
    expect(bird.status?.id).toBe('paralysis')
    expect(attacker.currentHp).toBe(hp)
  })

  test('PvE reflects an Electric stance hit and can knock out the original attacker', () => {
    const state = makeBattleState()
    const playerMon = state.playerTeam[0]
    const enemyMon = state.enemyTeam[0]
    enemyMon.currentHp = 9
    activate(state)
    expect(applyPveEnemyDamage({
      state, playerMon, enemyMon, enemyDamage: 21, enemyAttackType: 'electric',
      enemyStance: 'tech', random: () => 0.99,
    })).toMatchObject({ enemyDamage: 0, reflected: true })
    expect(enemyMon.currentHp).toBe(0)
    expect(playerMon.currentHp).toBe(100)
    expect(state.moveHistory?.damage?.lastTakenBySide?.enemy).toMatchObject({ moveId: mirror.id, damage: 9 })
    processSecondaryStatusesForTurnEnd(state)
    expect(playerMon.statStages?.defense ?? 0).toBe(0)
    expect(playerMon.secondaryStatuses).toBeUndefined()
  })
})

function withFailOnStance<T extends 'loss' | 'tie'>(
  moveId: string,
  failOnStance: T,
  run: () => void,
): void {
  const move = getMove(moveId)
  expect(move).toBeDefined()
  if (!move) return

  const originalFailOnStance = move.failOnStance
  move.failOnStance = failOnStance
  try {
    run()
  } finally {
    if (originalFailOnStance === undefined) {
      delete move.failOnStance
    } else {
      move.failOnStance = originalFailOnStance
    }
  }
}

describe('PVP turn engine helpers', () => {
  test('Mirror Move copies the opposing player’s last completed move in PvP singles', async () => {
    const state = makeBattleState()
    state.isPvp = true
    const player = state.playerTeam[0]
    const enemy = state.enemyTeam[0]
    player.currentHp = player.maxHp = 999
    enemy.currentHp = enemy.maxHp = 999
    const mirror = { stance: 'tech', specialMoveId: 'mirror-move' } as const
    const basic = { stance: 'tech', attackType: 'normal' } as const
    const options = { persist: false, random: () => 0.1 }

    await resolvePvpTurn(state, mirror, { stance: 'tech', specialMoveId: 'flamethrower' }, options)
    expect(state.history[0].message).toContain('Mirror Move failed')
    expect(enemy.currentHp).toBe(999)
    expect(state.moveHistory?.lastSuccessful?.enemy?.moveId).toBe('flamethrower')

    await resolvePvpTurn(state, mirror, basic, options)
    expect(state.history[0].message).toContain('Mirror Move called Flamethrower')
    expect(enemy.currentHp).toBeLessThan(999)
    expect(state.moveHistory?.lastSuccessful?.player?.moveId).toBe('flamethrower')

    const before = enemy.currentHp
    await resolvePvpTurn(state, mirror, basic, options)
    expect(state.history[0].message).toContain('Mirror Move failed')
    expect(enemy.currentHp).toBe(before)
  })

  test('Shadow Pokemon both act and take one eighth maximum HP damage at turn end', async () => {
    const state = makeBattleState()
    state.playerTeam[0].isShadow = true
    state.enemyTeam[0].isShadow = true

    const resolved = await resolvePvpTurn(
      state,
      { stance: 'power', attackType: 'normal' },
      { stance: 'tech', attackType: 'normal' },
      { persist: false, random: () => 0.99 },
    )

    expect(resolved.history[0].playerExecutedAttack).toBe(true)
    expect(resolved.history[0].enemyExecutedAttack).toBe(true)
    expect(resolved.history[0].message).toContain('Player One screams out in pain! [icon:damage:13]')
    expect(resolved.history[0].message).toContain('Enemy One screams out in pain! [icon:damage:13]')
  })

  test('basic stance attacks use accuracy and evasion stages when resolving hits', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      statStages: {
        attack: 0,
        defense: 0,
        specialAttack: 0,
        specialDefense: 0,
        speed: 0,
        crit: 0,
        accuracy: -1,
        evasion: 0,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      statStages: {
        attack: 0,
        defense: 0,
        specialAttack: 0,
        specialDefense: 0,
        speed: 0,
        crit: 0,
        accuracy: 0,
        evasion: 1,
      },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'normal' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', attackType: 'normal' },
      enemyMove: { stance: 'tech', attackType: 'normal' },
      random: () => 0.61,
    })

    expect(result.didAttack).toBe(false)
    expect(result.dmg).toBe(0)
    expect(defender.currentHp).toBe(100)
    expect(result.message).toContain('missed!')
  })

  test('a move that hits rolls status chance without a second accuracy check', () => {
    const attacker = makePokemon({ name: 'Attacker' })
    const defender = makePokemon({ name: 'Defender' })
    const rolls = [0.7, 0.99]

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'tech', specialMoveId: 'lovely-kiss' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'lovely-kiss' },
      enemyMove: { stance: 'power', attackType: 'normal' },
      random: () => rolls.shift() ?? 0.5,
    })

    expect(result.didAttack).toBe(true)
    expect(result.message).not.toContain('missed!')
    expect(defender.status?.id).toBe('sleep')
  })

  test('commits both attacks before KO and draws a tied simultaneous exhaustion', async () => {
    const state = makeBattleState()
    state.playerTeam[0].currentHp = 1
    state.enemyTeam[0].currentHp = 1
    state.playerTeam[1].currentHp = 0
    state.enemyTeam[1].currentHp = 0
    state.playerTeam[0].stats.speed = 100
    state.enemyTeam[0].stats.speed = 1

    await resolvePvpTurn(
      state,
      { stance: 'power', attackType: 'normal' },
      { stance: 'power', attackType: 'normal' },
      { persist: false, random: () => 0.5 },
    )

    expect(state.playerTeam[0].currentHp).toBe(0)
    expect(state.enemyTeam[0].currentHp).toBe(0)
    expect(state.status).toBe('draw')
    expect(state.history[0]?.message).toContain(
      'Both teams are out of Pokemon. The battle is a draw!',
    )
  })

  test('settles primary move healing against incoming damage as one HP pool', async () => {
    const state = makeBattleState()
    const recover = getMove('recover')!
    state.playerTeam[0].currentHp = 30
    state.playerTeam[0].maxHp = 100
    state.playerTeam[0].stats.speed = 100
    state.enemyTeam[0].stats.attack = 100

    await resolvePvpTurn(
      state,
      { stance: 'tech', specialMoveId: recover.id },
      { stance: 'tech', attackType: 'normal' },
      { persist: false, random: () => 0.5 },
    )

    const healing = getMoveHealAmount({
      move: recover,
      pokemon: state.playerTeam[0],
    })
    const incoming = state.history[0]?.damageTaken ?? 0
    expect(state.playerTeam[0].currentHp).toBe(
      Math.min(100, Math.max(0, 30 + healing - incoming)),
    )
  })

  test('Sketch reports an exhausted opposing move pool before its chance result', async () => {
    const state = makeBattleState()
    state.playerTeam[0] = makePokemon({
      id: 'player-smeargle',
      user: 'player',
      speciesId: 235,
      formId: '235',
      name: 'Smeargle',
      types: ['Normal'],
      battleMoveIds: ['sketch'],
    })
    state.enemyTeam[0].battleMoveIds = ['thunderbolt']
    state.pendingSketchedMoves = [
      {
        id: 'thunderbolt',
        name: 'Thunderbolt',
        userId: 'player',
        attackerName: 'Smeargle',
      },
    ]

    await resolvePvpTurn(
      state,
      { stance: 'tech', specialMoveId: 'sketch' },
      { stance: 'power', attackType: 'normal' },
      { persist: false, random: () => 0 },
    )

    expect(state.history[0]?.message).toContain(
      'Enemy One has no new move that can be sketched.',
    )
    expect(state.history[0]?.message).not.toContain('failed to capture a move')
    expect(state.history[0]?.message).not.toContain('found no new move')
  })

  test('initial powers default to trained move uses and one use per power system', () => {
    const powers = createInitialPowersState()

    expect(powers.moveUsesRemaining).toBe(2)
    expect(powers.teraUsesRemaining).toBe(1)
    expect(powers.megaUsesRemaining).toBe(1)
    expect(powers.zMoveUsesRemaining).toBe(1)
    expect(powers.dynamaxUsesRemaining).toBe(1)
    expect(powers.victoryUsesRemaining).toBe(1)
    expect(powers.weatherUsesRemaining).toBe(1)
    expect(powers.shoutUsesRemaining).toBe(1)
    expect(powers.circadianUsesRemaining).toBe(1)
  })

  test('inverts battle results from the opposing perspective', () => {
    expect(invertBattleResult('win')).toBe('loss')
    expect(invertBattleResult('loss')).toBe('win')
    expect(invertBattleResult('tie')).toBe('tie')
  })

  test('consumes queued special move uses only', () => {
    const powers = createInitialPowersState({
      movesPerBattle: 2,
      zMovesPerBattle: 1,
    })
    const move = { specialMoveId: 'test-move', powers: { zMove: true } }

    expect(consumeQueuedMovePowerUses(move, powers)).toEqual({
      specialMoveConsumed: true,
      zMoveConsumed: false,
    })
    expect(powers.moveUsesRemaining).toBe(1)
    expect(powers.zMoveUsesRemaining).toBe(1)
    expect(powers.zMoveUsed).toBe(false)

    expect(
      consumeQueuedMovePowerUses({ powers: { zMove: true } }, powers),
    ).toEqual({
      specialMoveConsumed: false,
      zMoveConsumed: false,
    })
  })

  test('consumes queued special move uses from the active Pokemon budget', () => {
    const powers = createInitialPowersState({
      movesPerBattle: 5,
      zMovesPerBattle: 1,
    })
    const firstPokemon = makePokemon({ id: 'first', moveUsesRemaining: 2 })
    const secondPokemon = makePokemon({ id: 'second', moveUsesRemaining: 5 })

    expect(
      consumeQueuedMovePowerUses(
        { specialMoveId: 'test-move', powers: {} },
        powers,
        firstPokemon,
      ),
    ).toEqual({
      specialMoveConsumed: true,
      zMoveConsumed: false,
    })
    expect(firstPokemon.moveUsesRemaining).toBe(1)
    expect(secondPokemon.moveUsesRemaining).toBe(5)
    expect(powers.moveUsesRemaining).toBe(1)
  })

  test('prepared Z-Move powers a normal stance once and clears the charge', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      zMoveReady: true,
      stats: {
        hp: 100,
        attack: 120,
        defense: 50,
        specialAttack: 120,
        specialDefense: 50,
        speed: 60,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 1000,
      maxHp: 1000,
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'grass', powers: { zMove: true } },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.dmg).toBeGreaterThan(0)
    expect(attacker.zMoveReady).toBeUndefined()
  })

  test('a missed stance leaves an armed Z-Move available', () => {
    const attacker = makePokemon({
      zMoveReady: true,
      statStages: { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0, accuracy: -6, evasion: 0, crit: 0 },
    })
    const defender = makePokemon({ id: 'defender' })
    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'grass', powers: { zMove: true } },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
      random: () => 0.9999,
    })
    expect(result.didAttack).toBe(false)
    expect(attacker.zMoveReady).toBe(true)
  })

  test('fused Necrozma becomes Ultra Necrozma when using a prepared Z-Move', () => {
    const attacker = makePokemon({
      name: 'Necrozma',
      speciesId: 800,
      formId: '10155',
      zMoveReady: true,
      level: 70,
      currentHp: 120,
      maxHp: 240,
      stats: {
        hp: 240,
        attack: 160,
        defense: 120,
        specialAttack: 130,
        specialDefense: 110,
        speed: 80,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 1000,
      maxHp: 1000,
    })

    resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'psychic', powers: { zMove: true } },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
    })

    expect(attacker.zMoveReady).toBeUndefined()
    expect(attacker.originalFormId).toBe('10155')
    expect(attacker.formId).toBe('10157')
    expect(attacker.types).toEqual(['Psychic', 'Dragon'])
    expect(attacker.currentHp / attacker.maxHp).toBeCloseTo(0.5, 1)
  })

  test('advances timed powers without expiring Mega Evolution', () => {
    const powers = createInitialPowersState()
    powers.turnsPlayedThisBattle = 4
    powers.megaEvolved = true

    const pokemon = makePokemon({
      isMega: true,
      originalFormId: '1',
      formId: '10033',
    })

    advancePvpPowerStateForTurn(pokemon, powers)

    expect(powers.dynamaxAvailable).toBe(true)
    expect(powers.megaEvolved).toBe(true)
    expect(pokemon.isMega).toBe(true)
    expect(pokemon.formId).toBe('10033')
  })

  test('advances active Tera duration after the activation turn', () => {
    const powers = createInitialPowersState()
    const pokemon = makePokemon({
      teraType: 'fire',
      teraTypeOverride: 'fire',
      teraTurnsRemaining: 3,
      teraActivatedTurn: 2,
      teraUsed: true,
    })

    advancePvpPowerStateForTurn(pokemon, powers, 2)
    expect(pokemon.teraTypeOverride).toBe('fire')
    expect(pokemon.teraTurnsRemaining).toBe(3)

    advancePvpPowerStateForTurn(pokemon, powers, 3)
    advancePvpPowerStateForTurn(pokemon, powers, 4)
    advancePvpPowerStateForTurn(pokemon, powers, 5)
    expect(pokemon.teraTypeOverride).toBeUndefined()
    expect(pokemon.teraTurnsRemaining).toBeUndefined()
  })

  test('applies dimensional shift charge by result', () => {
    const powers = createInitialPowersState()
    applyDimensionalChargeForResult(powers, 'win')
    applyDimensionalChargeForResult(powers, 'loss')
    applyDimensionalChargeForResult(powers, 'tie')

    expect(powers.dimensionalShift.charges).toEqual({
      wins: 1,
      losses: 1,
      draws: 1,
    })
  })

  test('resolves faint replacement and battle end state', () => {
    const state = {
      activePlayerIndex: 0,
      activeEnemyIndex: 0,
      playerName: 'Player',
      enemyName: 'Opponent',
      turn: 7,
      status: 'ongoing' as 'ongoing' | 'won' | 'lost',
    }

    const team = [
      makePokemon({ currentHp: 0 }),
      makePokemon({ id: 'pokemon-2', currentHp: 50 }),
    ]
    expect(resolvePvpFaint(state, team, 'player')).toEqual([
      'Bulbasaur fainted!',
      'Player sent out Bulbasaur!',
    ])
    expect(state.activePlayerIndex).toBe(1)
    expect(team[1].activeTurnStarted).toBe(8)

    team[1].currentHp = 0
    expect(resolvePvpFaint(state, team, 'player').at(-1)).toBe(
      'Player has no more Pokemon! Opponent wins!',
    )
    expect(state.status).toBe('lost')
  })

  test('resolves PVP swaps and victory swap status', () => {
    const state = makeBattleState()
    const playerPowers = state.pvpPowers!.player
    const enemyPowers = state.pvpPowers!.enemy
    playerPowers.stanceWinCharges = 3

    const result = resolvePvpSwap({
      state,
      team: state.playerTeam,
      move: { attackType: 'victory-swap:1' },
      side: 'player',
      playerPowers,
      enemyPowers,
    })

    expect(result).toEqual({ swapped: true, name: 'Player Two', messages: [] })
    expect(state.activePlayerIndex).toBe(1)
    expect(state.playerTeam[1].activeTurnStarted).toBe(state.turn + 1)
    expect(state.playerTeam[1].status).toEqual({ id: 'victory', counter: 0 })
    expect(playerPowers.stanceWinCharges).toBe(0)
    expect(playerPowers.victoryUsesRemaining).toBe(0)
  })

  test('PVP swaps process switch-out battle abilities', () => {
    const state = makeBattleState()
    state.playerTeam[0] = makePokemon({
      id: 'palafin',
      user: 'player',
      name: 'Palafin',
      speciesId: 964,
      formId: '964',
      ability: 'zero_to_hero',
      types: ['Water'],
    })
    const playerPowers = state.pvpPowers!.player
    const enemyPowers = state.pvpPowers!.enemy

    const result = resolvePvpSwap({
      state,
      team: state.playerTeam,
      move: { attackType: 'swap:1' },
      side: 'player',
      playerPowers,
      enemyPowers,
    })

    expect(result.swapped).toBe(true)
    expect(state.playerTeam[0].formId).toBe('10256')
    expect(result.messages).toEqual([
      "Palafin's Zero to Hero changed its form!",
    ])
  })

  test('blocks voluntary PVP swaps while trapped by a secondary status', () => {
    const state = makeBattleState()
    const playerPowers = state.pvpPowers!.player
    const enemyPowers = state.pvpPowers!.enemy

    applySecondaryStatusesFromMove({
      move: getMove('block')!,
      state,
      attacker: state.enemyTeam[0],
      defender: state.playerTeam[0],
      sourceSide: 'enemy',
      random: () => 0,
    })

    const result = resolvePvpSwap({
      state,
      team: state.playerTeam,
      move: { attackType: 'swap:1' },
      side: 'player',
      playerPowers,
      enemyPowers,
    })

    expect(result.swapped).toBe(false)
    expect(state.activePlayerIndex).toBe(0)
    expect(result.messages).toEqual([
      'Player One cannot switch out because of Blocked.',
    ])
  })

  test('blocks voluntary PVP swaps while trapped by an opposing ability', () => {
    const state = makeBattleState()
    state.enemyTeam[state.activeEnemyIndex] = makePokemon({
      name: 'Dugtrio',
      ability: 'arena_trap',
      types: ['Ground'],
    })
    state.playerTeam[state.activePlayerIndex] = makePokemon({
      name: 'Raichu',
      types: ['Electric'],
    })
    const playerPowers = state.pvpPowers!.player
    const enemyPowers = state.pvpPowers!.enemy

    const result = resolvePvpSwap({
      state,
      team: state.playerTeam,
      move: { attackType: 'swap:1' },
      side: 'player',
      playerPowers,
      enemyPowers,
    })

    expect(result.swapped).toBe(false)
    expect(state.activePlayerIndex).toBe(0)
    expect(result.messages).toEqual([
      "Raichu cannot switch out because of Dugtrio's Arena Trap.",
    ])
  })

  test('resolves PVP combat damage and result', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 120,
        defense: 50,
        specialAttack: 120,
        specialDefense: 50,
        speed: 60,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'grass' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.result).toBe('win')
    expect(result.dmg).toBeGreaterThan(0)
    expect(defender.currentHp).toBeLessThan(100)
    expect(result.message).toContain('Player: Attacker uses Grass Tackle!')
  })

  test('Parental Bond applies a second PVP hit and retriggers on-damaged hooks', () => {
    const attacker = makePokemon({
      name: 'Kangaskhan',
      ability: 'parental_bond',
      types: ['Normal'],
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 120,
        defense: 50,
        specialAttack: 120,
        specialDefense: 50,
        speed: 60,
      },
    })
    const defender = makePokemon({
      name: 'Rough Target',
      ability: 'rough_skin',
      types: ['Normal'],
      currentHp: 500,
      maxHp: 500,
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'normal' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.dmg).toBeGreaterThan(0)
    expect(attacker.currentHp).toBe(76)
    expect(result.message).toContain("Kangaskhan's Parental Bond struck again!")
    expect(
      result.message.match(
        /Kangaskhan was hurt by Rough Target's Rough Skin! \[icon:damage:12\]/g,
      ),
    ).toHaveLength(2)
  })

  test('low-HP self-switch abilities force PVP replacements and prevent counters', () => {
    const state = makeBattleState()
    state.playerTeam[0] = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 140,
        defense: 50,
        specialAttack: 140,
        specialDefense: 50,
        speed: 80,
      },
    })
    state.enemyTeam[0] = makePokemon({
      name: 'Golisopod',
      ability: 'emergency_exit',
      currentHp: 80,
      maxHp: 100,
    })
    state.enemyTeam[1] = makePokemon({
      id: 'enemy-bench',
      name: 'Bench Enemy',
    })

    const result = resolvePvpCombat({
      state,
      attacker: state.playerTeam[0],
      defender: state.enemyTeam[0],
      move: { stance: 'power', attackType: 'grass' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.preventsOpponentDamage).toBe(true)
    expect(state.activeEnemyIndex).toBe(1)
    expect(result.message).toContain(
      "Golisopod's Emergency Exit made it retreat!",
    )
    expect(result.message).toContain(
      'Golisopod went back, and Bench Enemy took its place.',
    )
  })

  test('captivate only lowers Special Attack against opposite gender targets', () => {
    const state = makeBattleState()
    const attacker = state.playerTeam[0]
    const defender = state.enemyTeam[0]
    attacker.gender = 'male'
    defender.gender = 'female'

    const applied = resolvePvpCombat({
      state,
      attacker,
      defender,
      move: { stance: 'tech', specialMoveId: 'captivate' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'captivate' },
      enemyMove: { stance: 'power' },
      random: () => 0,
    })

    expect(applied.didAttack).toBe(true)
    expect(defender.statStages?.specialAttack).toBe(-2)
    expect(applied.message).toContain("Enemy One's Special Attack fell!")

    defender.statStages = undefined
    defender.gender = 'male'
    const failed = resolvePvpCombat({
      state,
      attacker,
      defender,
      move: { stance: 'tech', specialMoveId: 'captivate' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'captivate' },
      enemyMove: { stance: 'power' },
      random: () => 0,
    })

    expect(failed.didAttack).toBe(false)
    expect(defender.statStages).toBeUndefined()
    expect(failed.message).toContain(
      'Captivate failed because the genders are not compatible.',
    )
  })

  test('Quick Attack uses effective Speed contest to hit and prevent counter damage', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 40,
      },
      statStages: {
        attack: 0,
        defense: 0,
        specialAttack: 0,
        specialDefense: 0,
        speed: 2,
        crit: 0,
        accuracy: 0,
        evasion: 0,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 60,
      },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'normal',
        specialMoveId: 'quick-attack',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'quick-attack' },
      enemyMove: { stance: 'power' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.result).toBe('win')
    expect(result.dmg).toBeGreaterThan(0)
    expect(result.preventsOpponentDamage).toBe(true)
    expect(defender.currentHp).toBeLessThan(100)
    expect(result.message).toContain('avoided the counterattack')
  })

  test('Quick Attack fails when the opponent counters its stance despite a Speed advantage', () => {
    const attacker = makePokemon({
      name: 'Fast Attacker',
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 100,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 10,
      },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'normal',
        specialMoveId: 'quick-attack',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'quick-attack' },
      enemyMove: { stance: 'tech' },
    })

    expect(result.didAttack).toBe(false)
    expect(result.result).toBe('loss')
    expect(result.dmg).toBe(0)
    expect(result.preventsOpponentDamage).toBe(false)
    expect(defender.currentHp).toBe(100)
    expect(result.message).toContain('countered by the opposing tech stance')
  })

  test('Stall prevents priority moves from avoiding counter damage', () => {
    const attacker = makePokemon({
      name: 'Sableye',
      ability: 'stall',
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 100,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 60,
      },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'normal',
        specialMoveId: 'quick-attack',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'quick-attack' },
      enemyMove: { stance: 'power' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.result).toBe('win')
    expect(result.dmg).toBeGreaterThan(0)
    expect(result.preventsOpponentDamage).toBe(false)
  })

  test('Quick Attack fails when the effective Speed contest is not won', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 50,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 50,
      },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'normal',
        specialMoveId: 'quick-attack',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'quick-attack' },
      enemyMove: { stance: 'power' },
    })

    expect(result.didAttack).toBe(false)
    expect(result.result).toBe('loss')
    expect(result.dmg).toBe(0)
    expect(result.preventsOpponentDamage).toBe(false)
    expect(defender.currentHp).toBe(100)
    expect(result.message).toContain('was not faster')
  })

  test('anti-priority abilities block PVP priority moves', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 80,
      },
    })
    const defender = makePokemon({
      name: 'Farigiraf',
      ability: 'armor_tail',
      currentHp: 100,
      maxHp: 100,
      stats: {
        hp: 100,
        attack: 50,
        defense: 50,
        specialAttack: 50,
        specialDefense: 50,
        speed: 60,
      },
    })

    const blocked = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'normal',
        specialMoveId: 'quick-attack',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'quick-attack' },
      enemyMove: { stance: 'power' },
      random: () => 0.99,
    })

    expect(blocked.didAttack).toBe(false)
    expect(blocked.dmg).toBe(0)
    expect(defender.currentHp).toBe(100)
    expect(blocked.message).toContain(
      "Farigiraf's Armor Tail blocked Quick Attack!",
    )
  })

  test('special move with failOnStance tie option fails on stance tie', () => {
    withFailOnStance('aerial-ace', 'tie', () => {
      const attacker = makePokemon({ name: 'Attacker' })
      const defender = makePokemon({
        name: 'Defender',
        currentHp: 100,
        maxHp: 100,
      })

      const result = resolvePvpCombat({
        attacker,
        defender,
        move: {
          stance: 'power',
          attackType: 'normal',
          specialMoveId: 'aerial-ace',
        },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'power', specialMoveId: 'aerial-ace' },
        enemyMove: { stance: 'power', attackType: 'normal' },
      })

      expect(result.didAttack).toBe(false)
      expect(result.result).toBe('tie')
      expect(result.dmg).toBe(0)
      expect(result.preventsOpponentDamage).toBe(false)
    })
  })

  test('special move with failOnStance loss option only fails on loss', () => {
    withFailOnStance('aerial-ace', 'loss', () => {
      const attacker = makePokemon({
        name: 'Attacker',
        stats: {
          hp: 100,
          attack: 50,
          defense: 50,
          specialAttack: 50,
          specialDefense: 50,
          speed: 40,
        },
      })
      const defender = makePokemon({
        name: 'Defender',
        currentHp: 100,
        maxHp: 100,
        stats: {
          hp: 100,
          attack: 50,
          defense: 50,
          specialAttack: 50,
          specialDefense: 50,
          speed: 80,
        },
      })

      const result = resolvePvpCombat({
        attacker,
        defender,
        move: {
          stance: 'power',
          attackType: 'normal',
          specialMoveId: 'aerial-ace',
        },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'power', specialMoveId: 'aerial-ace' },
        enemyMove: { stance: 'speed', attackType: 'normal' },
      })

      expect(result.didAttack).toBe(false)
      expect(result.result).toBe('loss')
      expect(result.dmg).toBe(0)
    })
  })

  test('special move with failOnStance loss option lands on tie', () => {
    withFailOnStance('aerial-ace', 'loss', () => {
      const attacker = makePokemon({
        name: 'Attacker',
        stats: {
          hp: 100,
          attack: 50,
          defense: 50,
          specialAttack: 50,
          specialDefense: 50,
          speed: 50,
        },
      })
      const defender = makePokemon({
        name: 'Defender',
        currentHp: 100,
        maxHp: 100,
        stats: {
          hp: 100,
          attack: 50,
          defense: 50,
          specialAttack: 50,
          specialDefense: 50,
          speed: 50,
        },
      })

      const result = resolvePvpCombat({
        attacker,
        defender,
        move: {
          stance: 'tech',
          attackType: 'normal',
          specialMoveId: 'aerial-ace',
        },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'tech', specialMoveId: 'aerial-ace' },
        enemyMove: { stance: 'tech', attackType: 'normal' },
      })

      expect(result.didAttack).toBe(true)
      expect(result.result).toBe('tie')
      expect(result.dmg).toBeGreaterThan(0)
    })
  })

  test('sucker punch prevents the opponent attack on a stance win', () => {
    const attacker = makePokemon({ name: 'Attacker' })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'dark',
        specialMoveId: 'sucker-punch',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'sucker-punch' },
      enemyMove: { stance: 'power', attackType: 'normal' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.result).toBe('win')
    expect(result.dmg).toBeGreaterThan(0)
    expect(result.preventsOpponentDamage).toBe(true)
  })

  test('sucker punch fails without a stance win', () => {
    const attacker = makePokemon({ name: 'Attacker' })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 100,
      maxHp: 100,
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: {
        stance: 'speed',
        attackType: 'dark',
        specialMoveId: 'sucker-punch',
      },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'speed', specialMoveId: 'sucker-punch' },
      enemyMove: { stance: 'tech', attackType: 'normal' },
    })

    expect(result.didAttack).toBe(false)
    expect(result.result).toBe('loss')
    expect(result.dmg).toBe(0)
    expect(result.preventsOpponentDamage).toBe(false)
  })

  test('PVP combat defers held HP berries until the held-item phase', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 120,
        defense: 50,
        specialAttack: 120,
        specialDefense: 50,
        speed: 60,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 55,
      maxHp: 100,
      heldItem: { id: 'oran-berry', name: 'Oran Berry' },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'grass' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
      random: () => 0.5,
    })

    expect(result.didAttack).toBe(true)
    expect(result.message).not.toContain('Defender used its Oran Berry!')
    expect(defender.heldItem?.id).toBe('oran-berry')

    const heldResult = applyHeldItemIfTriggered(defender, 'hp')
    expect(heldResult.message).toContain('Defender used its Oran Berry!')
    expect(defender.heldItem).toBeUndefined()
    expect(defender.consumedHeldItems).toEqual([
      { itemId: 'oran-berry', name: 'Oran Berry' },
    ])
  })

  test('PVP combat no longer treats Hard Stone as a damage block item', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      stats: {
        hp: 100,
        attack: 120,
        defense: 50,
        specialAttack: 120,
        specialDefense: 50,
        speed: 60,
      },
    })
    const defender = makePokemon({
      name: 'Defender',
      currentHp: 70,
      maxHp: 100,
      heldItem: { id: 'hard-stone', name: 'Hard Stone' },
    })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', attackType: 'grass' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power' },
      enemyMove: { stance: 'tech' },
      random: () => 0.5,
    })

    expect(result.didAttack).toBe(true)
    expect(result.message).not.toContain('blocked')
    expect(result.message).not.toContain('drops the stone')
    expect(defender.heldItem).toEqual({ id: 'hard-stone', name: 'Hard Stone' })
    expect(defender.consumedHeldItems).toBeUndefined()
  })

  test('PVP special moves can apply status effects', () => {
    const attacker = makePokemon({
      name: 'Farfetchd',
      speciesId: 83,
      formId: '83',
    })
    const defender = makePokemon({ name: 'Defender' })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'tech', specialMoveId: 'leek-spin' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'leek-spin' },
      enemyMove: { stance: 'power' },
    })

    expect(result.didAttack).toBe(true)
    expect(result.dmg).toBe(0)
    expect(defender.status?.id).toBe('confusion')
    expect(result.message).toContain('[icon:status:confusion]')
  })

  test('PVP special moves trigger Synchronize status reflection', () => {
    const attacker = makePokemon({ name: 'Attacker', types: ['Normal'] })
    const defender = makePokemon({
      name: 'Espeon',
      ability: 'synchronize',
      types: ['Normal'],
    })

    const originalRandom = Math.random
    try {
      Math.random = () => 0
      const result = resolvePvpCombat({
        attacker,
        defender,
        move: { stance: 'tech', specialMoveId: 'thunder-wave' },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'tech', specialMoveId: 'thunder-wave' },
        enemyMove: { stance: 'power' },
      })

      expect(result.didAttack).toBe(true)
      expect(defender.status?.id).toBe('paralysis')
      expect(attacker.status?.id).toBe('paralysis')
      expect(result.message).toContain("Espeon's Synchronize synchronized Attacker!")
    } finally {
      Math.random = originalRandom
    }
  })

  test('PVP special move self-damage can hurt the attacker', () => {
    const attacker = makePokemon({
      name: 'RockShieldUser',
      currentHp: 100,
      maxHp: 100,
    })
    const defender = makePokemon({ name: 'Defender' })

    const result = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', specialMoveId: 'rock-shield' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', specialMoveId: 'rock-shield' },
      enemyMove: { stance: 'tech' },
      random: () => 0,
    })

    expect(result.didAttack).toBe(true)
    expect(attacker.currentHp).toBe(50)
    expect(result.message).toContain(
      'RockShieldUser hurt itself! [icon:damage:50]',
    )
  })

  test('PVP recoil abilities prevent recoil without blocking HP-cost moves', () => {
    const rockHeadAttacker = makePokemon({
      name: 'RockHeadUser',
      ability: 'rock_head',
      currentHp: 100,
      maxHp: 100,
    })
    const defender = makePokemon({ name: 'Defender' })

    const recoilResult = resolvePvpCombat({
      attacker: rockHeadAttacker,
      defender,
      move: { stance: 'power', specialMoveId: 'double-edge' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', specialMoveId: 'double-edge' },
      enemyMove: { stance: 'tech' },
      random: () => 0.99,
    })

    expect(recoilResult.didAttack).toBe(true)
    expect(rockHeadAttacker.currentHp).toBe(100)
    expect(recoilResult.message).toContain(
      "RockHeadUser's Rock Head prevented recoil damage!",
    )

    const hpCostAttacker = makePokemon({
      name: 'HpCostUser',
      ability: 'rock_head',
      currentHp: 100,
      maxHp: 100,
    })
    const hpCostResult = resolvePvpCombat({
      attacker: hpCostAttacker,
      defender: makePokemon({ name: 'Defender' }),
      move: { stance: 'tech', specialMoveId: 'steel-beam' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'steel-beam' },
      enemyMove: { stance: 'power' },
      random: () => 0.5,
    })

    expect(hpCostResult.didAttack).toBe(true)
    expect(hpCostAttacker.currentHp).toBe(50)
    expect(hpCostResult.message).toContain(
      'HpCostUser hurt itself! [icon:damage:50]',
    )
  })

  test('PVP crash damage applies on a miss but not on a hit', () => {
    const missedAttacker = makePokemon({
      name: 'MissedKickUser',
      currentHp: 100,
      maxHp: 100,
    })
    const missed = resolvePvpCombat({
      attacker: missedAttacker,
      defender: makePokemon({ name: 'Defender' }),
      move: { stance: 'power', specialMoveId: 'jump-kick' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', specialMoveId: 'jump-kick' },
      enemyMove: { stance: 'tech' },
      random: () => 0.99,
    })

    expect(missed.didAttack).toBe(false)
    expect(missedAttacker.currentHp).toBe(50)
    expect(missed.message).toContain('hurt itself! [icon:damage:50]')

    const hitAttacker = makePokemon({
      name: 'LandedKickUser',
      currentHp: 100,
      maxHp: 100,
    })
    const hit = resolvePvpCombat({
      attacker: hitAttacker,
      defender: makePokemon({ name: 'Defender' }),
      move: { stance: 'power', specialMoveId: 'jump-kick' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', specialMoveId: 'jump-kick' },
      enemyMove: { stance: 'tech' },
      random: () => 0,
    })

    expect(hit.didAttack).toBe(true)
    expect(hitAttacker.currentHp).toBe(100)
  })

  test('PVP soundproof blocks incoming sound moves', () => {
    const attacker = makePokemon({
      name: 'Attacker',
      types: ['Normal'],
    })
    const defender = makePokemon({
      name: 'SoundproofTarget',
      ability: 'soundproof',
      currentHp: 100,
      maxHp: 100,
    })

    const blocked = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'tech', specialMoveId: 'hyper-voice' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'tech', specialMoveId: 'hyper-voice' },
      enemyMove: { stance: 'power' },
      random: () => 0.99,
    })

    expect(blocked.didAttack).toBe(false)
    expect(blocked.dmg).toBe(0)
    expect(defender.currentHp).toBe(100)
    expect(blocked.message).toContain(
      "SoundproofTarget's Soundproof blocked Hyper Voice!",
    )

    const notBlocked = resolvePvpCombat({
      attacker,
      defender,
      move: { stance: 'power', specialMoveId: 'double-edge' },
      attackerName: 'Player',
      attackerSide: 'player',
      playerMove: { stance: 'power', specialMoveId: 'double-edge' },
      enemyMove: { stance: 'tech' },
      random: () => 0.99,
    })

    expect(notBlocked.dmg).toBeGreaterThan(0)
  })

  test('PVP move-category abilities boost matching special moves', () => {
    const originalRandom = Math.random
    Math.random = () => 0.99
    try {
      const defender = makePokemon({ name: 'Defender' })
      const strongJaw = makePokemon({
        name: 'StrongJawUser',
        ability: 'strong_jaw',
        types: ['Dark'],
      })
      const baseline = makePokemon({
        name: 'Baseline',
        types: ['Dark'],
      })

      const boosted = resolvePvpCombat({
        attacker: strongJaw,
        defender: makePokemon({ name: 'Defender' }),
        move: { stance: 'power', specialMoveId: 'bite' },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'power', specialMoveId: 'bite' },
        enemyMove: { stance: 'tech' },
        random: () => 0.99,
      })
      const unboosted = resolvePvpCombat({
        attacker: baseline,
        defender,
        move: { stance: 'power', specialMoveId: 'bite' },
        attackerName: 'Player',
        attackerSide: 'player',
        playerMove: { stance: 'power', specialMoveId: 'bite' },
        enemyMove: { stance: 'tech' },
        random: () => 0.99,
      })

      expect(boosted.dmg).toBeGreaterThan(unboosted.dmg)
    } finally {
      Math.random = originalRandom
    }
  })

  test('PVP turn resolution applies scaling bad poison damage', async () => {
    const state = makeBattleState()
    state.playerTeam[0].currentHp = 100
    state.playerTeam[0].maxHp = 100
    state.playerTeam[0].status = { id: 'bad-poison', counter: 2 }

    const resolved = await resolvePvpTurn(
      state,
      { stance: 'speed', attackType: 'normal' },
      { stance: 'speed', attackType: 'normal' },
    )

    expect(resolved.playerTeam[0].currentHp).toBeLessThanOrEqual(87)
    expect(resolved.playerTeam[0].status?.counter).toBe(3)
    expect(resolved.history[0]?.message).toContain(
      '[icon:status:bad-poison][icon:damage:13]',
    )
  })
})
