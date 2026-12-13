import { describe, expect, test } from 'bun:test'
import { JOHTO_IT_HATCHED_TASK_ID } from '@/data/johto-crystal-investigation'
import { MOM_BANK_TASK_ID } from '@/data/mom-bank'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import { getMomBankState, getMomBankWithdrawal, splitMomBankPayout } from '@/utilities/economy/mom-bank'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'

describe('The Bank of M.O.M.', () => {
  test('is a one-time optional introduction after It Hatched!', () => {
    const task = newBarkTownTasks.find(({ id }) => id === MOM_BANK_TASK_ID)!
    const data = { completedTasks: [] } as unknown as Parameters<typeof checkTaskRequirements>[0]
    expect(task).toMatchObject({
      category: 'Johto', subCategory: 'New Bark Town', repeatable: false,
      completeButtonText: 'Walk In', icon: { type: 'trainer', id: 'pokefan-f' },
    })
    expect(checkTaskRequirements(data, task)).toBe(false)
    expect(checkTaskRequirements({
      ...data,
      completedTasks: [{ taskId: JOHTO_IT_HATCHED_TASK_ID, count: 1, completedAt: '2026-12-13' }],
    }, task)).toBe(true)
    expect(task.enterModal?.at(-1)?.buttons).toContainEqual(expect.objectContaining({ type: 'success' }))
  })

  test('enrollment starts at zero; only active auto-deposit saves anything', () => {
    expect(getMomBankState({})).toEqual({ balance: 0, autoDeposit: true })
    expect(splitMomBankPayout({}, false, 500).saved).toBe(0)
    expect(splitMomBankPayout({ momBank: { balance: 500, autoDeposit: false } }, true, 50))
      .toEqual({ bank: { balance: 500, autoDeposit: false }, saved: 0, walletPayout: 50 })
    expect(splitMomBankPayout({}, true, 99))
      .toEqual({ bank: { balance: 24, autoDeposit: true }, saved: 24, walletPayout: 75 })
    expect(splitMomBankPayout({}, true, -25).walletPayout).toBe(-25)
    expect(splitMomBankPayout({}, true, 3).saved).toBe(0)
  })

  test('partial and full withdrawals are exact and cannot exceed savings', () => {
    const user = { currency: { pokedollars: 900 }, momBank: { balance: 200, autoDeposit: true } }
    expect(getMomBankWithdrawal(user, 125)).toEqual({
      withdrawn: 125, wallet: 1025, bank: { balance: 75, autoDeposit: true },
    })
    expect(getMomBankWithdrawal(user, 'all')?.wallet).toBe(1100)
    for (const excess of [201, 0, -1, 1.5, NaN, Infinity]) {
      expect(getMomBankWithdrawal(user, excess)).toBeNull()
    }
    expect(getMomBankWithdrawal({}, 'all')).toBeNull()
  })
})
