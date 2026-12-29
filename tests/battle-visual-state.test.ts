import { describe, expect, test } from 'bun:test'
import {
  patchVisualHp,
  type VisualHpPatch,
} from '@/utilities/battle/engine/visual-state'
import {
  makeBattlePokemon,
  makePveBattleState,
} from './helpers/battle-fixtures'

describe('battle animation HP patches', () => {
  test('copies only changed battlers and never mutates snapshots, history or other teams', () => {
    const state = makePveBattleState({
      playerTeam: [makeBattlePokemon(), makeBattlePokemon({ id: 'reserve' })],
    })
    const next = patchVisualHp(state, [
      { side: 'player', index: 0, hp: (mon) => mon.currentHp - 20 },
    ])
    expect(next).not.toBe(state)
    expect(next.playerTeam).not.toBe(state.playerTeam)
    expect(next.playerTeam[0]).not.toBe(state.playerTeam[0])
    expect(next.playerTeam[0].currentHp).toBe(100)
    expect(state.playerTeam[0].currentHp).toBe(120)
    expect(next.playerTeam[1]).toBe(state.playerTeam[1])
    expect(next.enemyTeam).toBe(state.enemyTeam)
    expect(next.history).toBe(state.history)
    expect(next.powers).toBe(state.powers)
    expect(next.playerTeam[0].stats).toBe(state.playerTeam[0].stats)
  })

  test('simultaneous and repeated attacks apply in order with the same HP as the old deep-copy routine', () => {
    const state = makePveBattleState({
      format: 'double',
      activePlayerSlots: [0, 1],
      activeEnemySlots: [0, 1],
      playerTeam: [makeBattlePokemon(), makeBattlePokemon({ id: 'p2' })],
      enemyTeam: [
        makeBattlePokemon({ id: 'e1' }),
        makeBattlePokemon({ id: 'e2' }),
      ],
    })
    const patches: VisualHpPatch[] = [
      { side: 'player', index: 0, hp: () => 60 },
      { side: 'enemy', index: 1, hp: () => 0 },
      {
        side: 'player',
        index: 0,
        hp: (mon) => Math.min(mon.maxHp, mon.currentHp + 10),
      },
      { side: 'enemy', index: 7, hp: () => 0 },
    ]
    const legacy = structuredClone(state)
    for (const { side, index, hp } of patches) {
      const team = side === 'player' ? legacy.playerTeam : legacy.enemyTeam
      if (team[index]) team[index].currentHp = hp(team[index])
    }
    const next = patchVisualHp(state, patches)
    expect(next).toEqual(legacy)
    expect(next.activePlayerSlots).toBe(state.activePlayerSlots)
    expect(next.activeEnemySlots).toBe(state.activeEnemySlots)
    expect(state.enemyTeam[1].currentHp).toBe(120)
  })

  test('missing or unchanged HP updates preserve the original state', () => {
    const state = makePveBattleState()
    expect(patchVisualHp(state, [])).toBe(state)
    expect(
      patchVisualHp(state, [{ side: 'player', index: 8, hp: () => 0 }]),
    ).toBe(state)
    expect(
      patchVisualHp(state, [
        { side: 'enemy', index: 0, hp: (mon) => mon.currentHp },
      ]),
    ).toBe(state)
  })
})
