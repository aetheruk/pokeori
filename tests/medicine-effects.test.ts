import {describe, expect, test} from 'bun:test'
import {getItemById} from '@/data/items'
import {getItemSkillLockReason} from '@/utilities/skills/unlocks'
import {applyBattleMedicineEffect, getMoveUseRestorePlan} from '@/utilities/battle/item-effects'
import {makeBattlePokemon, makePveBattleState} from './helpers/battle-fixtures'

describe('authored battle medicines', () => {
  const setup = () => {
    const a = makeBattlePokemon({id:'a',moveUsesRemaining:1})
    const b = makeBattlePokemon({id:'b',currentHp:0,moveUsesRemaining:0})
    const c = makeBattlePokemon({id:'c',moveUsesRemaining:6})
    const state = makePveBattleState({playerTeam:[a,b,c],config:{movesPerBattle:5}})
    state.powers!.moveUsesRemaining = 1
    return {a,b,c,state}
  }
  test('Ether restores two active move uses up to the encounter cap and mirrors HUD', () => {
    const {a,b,state} = setup()
    const battleEffect = getItemById('ether')!.battleEffect!
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect}).applied).toBe(true)
    expect([a.moveUsesRemaining,b.moveUsesRemaining,state.powers!.moveUsesRemaining]).toEqual([3,0,3])
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect}).applied).toBe(true)
    expect(a.moveUsesRemaining).toBe(5)
    expect(getMoveUseRestorePlan(state,a,battleEffect)).toEqual([])
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect}).applied).toBe(false)
  })
  test('Max Ether fully restores active only; Elixir includes reserves, no overfill', () => {
    const {a,b,c,state} = setup()
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('high-ether')!.battleEffect!}).applied).toBe(true)
    expect([a.moveUsesRemaining,b.moveUsesRemaining,c.moveUsesRemaining]).toEqual([5,0,6])
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('elixir')!.battleEffect!}).applied).toBe(true)
    expect([a.moveUsesRemaining,b.moveUsesRemaining,c.moveUsesRemaining,b.currentHp]).toEqual([5,2,6,0])
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('max-elixir')!.battleEffect!}).applied).toBe(true)
    expect([a.moveUsesRemaining,b.moveUsesRemaining,c.moveUsesRemaining]).toEqual([5,5,6])
  })
  test('Doubles chooses correct active lane and preserves first-lane mirror', () => {
    const {a,b,state} = setup()
    b.currentHp = 100
    state.format = 'double'; state.activePlayerSlots = [0,1]
    expect(applyBattleMedicineEffect({state,pokemon:b,battleEffect:getItemById('ether')!.battleEffect!}).applied).toBe(true)
    expect([a.moveUsesRemaining,b.moveUsesRemaining,state.powers!.moveUsesRemaining]).toEqual([1,2,1])
  })
  test('herbs use canonical healing/revival and only successful treatment lowers friendship', () => {
    const {a,state} = setup()
    a.friendship = 210; a.currentHp = 10
    let result = applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('energy-powder')!.battleEffect!})
    expect(result.friendshipPenalty).toBe(10)
    expect([a.currentHp,a.friendship]).toEqual([70,200])
    result = applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('energy-root')!.battleEffect!})
    expect([a.currentHp,a.friendship]).toEqual([120,190])
    result = applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('energy-root')!.battleEffect!})
    expect(result.applied).toBe(false); expect(a.friendship).toBe(190)
    a.currentHp = 0
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('remedy')!.battleEffect!}).applied).toBe(false)
    expect(applyBattleMedicineEffect({state,pokemon:a,battleEffect:getItemById('revival-herb')!.battleEffect!}).applied).toBe(true)
    expect([a.currentHp,a.friendship]).toEqual([120,185])
  })
})

test('server medicine actions settle inventory and friendship without consuming no-op items', () => {
  const result = Bun.spawnSync({
    cmd: ['bun', 'tests/fixtures/medicine-battle-use.ts'],
    cwd: process.cwd(),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(new TextDecoder().decode(result.stderr)).toBe('')
  expect(result.exitCode).toBe(0)
  expect(new TextDecoder().decode(result.stdout)).toContain('medicine server action passed')
})

test('medicines unlock at their exact Trainer skill thresholds', () => {
  for (const [id, level] of [['ether',39],['high-ether',56],['elixir',70],['max-elixir',99],['max-revive',65],['battle-full-restore',75]] as const) {
    const item = getItemById(id)!
    expect(item.skillRequirements?.battling).toBe(level)
    expect(getItemSkillLockReason(item, { battling: { level: level - 1 } })).toContain(`Level ${level}`)
    expect(getItemSkillLockReason(item, { battling: { level } })).toBeNull()
  }
  expect(getItemById('high-ether')?.name).toBe('Max Ether')
})
