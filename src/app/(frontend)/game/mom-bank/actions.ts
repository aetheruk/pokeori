'use server'

import { headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import { MOM_BANK_TASK_ID } from '@/data/mom-bank'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { getMomBankState, getMomBankWithdrawal } from '@/utilities/economy/mom-bank'
import { getEconomyActionErrorMessage, isValidEconomyActionToken, runEconomyAction } from '@/utilities/economy/transactions'

class BankUnavailable extends Error {}

async function authorizeBank() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) throw new BankUnavailable('Sign in to visit the bank.')
  if (!(await checkActionRateLimit(user.id, 'mom-bank', 20, 60)).allowed) {
    throw new BankUnavailable('Please wait a moment and try again.')
  }
  return { payload, userId: user.id }
}

async function readBank(payload: Payload, userId: string) {
  const progress = await payload.find({
    collection: 'user-task-progress',
    where: { and: [
      { user: { equals: userId } },
      { taskId: { equals: MOM_BANK_TASK_ID } },
      { count: { greater_than: 0 } },
    ] },
    depth: 0,
    limit: 1,
  })
  if (!progress.docs.length) throw new BankUnavailable('Visit the Bank of M.O.M. in New Bark Town first.')
  return payload.findByID({ collection: 'users', id: userId, depth: 0 })
}

function failure(error: unknown) {
  return {
    ok: false,
    error: error instanceof BankUnavailable ? error.message : getEconomyActionErrorMessage(error),
  } as const
}

export async function loadMomBank() {
  try {
    const { payload, userId } = await authorizeBank()
    const user = await readBank(payload, userId)
    return { ok: true, bank: getMomBankState(user) } as const
  } catch (error) { return failure(error) }
}

export async function setMomBankAutoDeposit(enabled: boolean, requestId: string) {
  try {
    if (typeof enabled !== 'boolean' || !isValidEconomyActionToken(requestId)) {
      throw new BankUnavailable('That setting couldn’t be changed.')
    }
    const context = await authorizeBank()
    return await runEconomyAction({ ...context, action: 'mom-bank-settings', requestId },
      async ({ payload, req, userId }) => {
        const user = await readBank(payload, userId)
        const bank = { ...getMomBankState(user), autoDeposit: enabled }
        await payload.update({ collection: 'users', id: userId, data: { momBank: bank }, req })
        return { ok: true, bank } as const
      })
  } catch (error) { return failure(error) }
}

export async function withdrawMomBank(amount: number | 'all', requestId: string) {
  try {
    if ((amount !== 'all' && (!Number.isSafeInteger(amount) || amount < 1)) ||
      !isValidEconomyActionToken(requestId)) {
      throw new BankUnavailable('Enter a whole number of Pokédollars to withdraw.')
    }
    const context = await authorizeBank()
    return await runEconomyAction({ ...context, action: 'mom-bank-withdraw', requestId },
      async ({ payload, req, userId }) => {
        const user = await readBank(payload, userId)
        const withdrawal = getMomBankWithdrawal(user, amount)
        if (!withdrawal) throw new BankUnavailable('That amount isn’t available to withdraw.')
        const { bank, wallet, withdrawn } = withdrawal
        await payload.update({
          collection: 'users',
          id: userId,
          data: { momBank: bank, currency: { ...user.currency, pokedollars: wallet } },
          req,
        })
        return { ok: true, bank, withdrawn } as const
      })
  } catch (error) { return failure(error) }
}
