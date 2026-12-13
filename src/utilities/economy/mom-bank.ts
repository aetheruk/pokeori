import { MOM_BANK_ICON, MOM_DEPOSIT_PERCENT } from '@/data/mom-bank'
import type { User } from '@/payload-types'

type BankUser = Pick<User, 'momBank' | 'currency'>

export function getMomBankState(user: BankUser) {
  return {
    balance: user.momBank?.balance ?? 0,
    autoDeposit: user.momBank?.autoDeposit !== false,
  }
}

/** Split earned Pokédollars only. Purchases, costs and withdrawals don't come through here. */
export function splitMomBankPayout(user: BankUser, unlocked: boolean, earned: number) {
  const bank = getMomBankState(user)
  const saved = unlocked && bank.autoDeposit && earned > 0
    ? Math.floor(earned * (MOM_DEPOSIT_PERCENT / 100))
    : 0
  return { saved, walletPayout: earned - saved, bank: { ...bank, balance: bank.balance + saved } }
}

export function momBankDepositNotice(saved: number) {
  return {
    id: 'mom-bank-deposit',
    title: 'Bank of M.O.M.',
    message: `₽${saved.toLocaleString('en-GB')} went into your savings.`,
    icon: MOM_BANK_ICON,
  }
}

export function getMomBankWithdrawal(user: BankUser, amount: number | 'all') {
  const bank = getMomBankState(user)
  const withdrawn = amount === 'all' ? bank.balance : amount
  const wallet = (user.currency?.pokedollars ?? 0) + withdrawn
  if (!Number.isSafeInteger(withdrawn) || withdrawn < 1 || withdrawn > bank.balance ||
    !Number.isSafeInteger(wallet)) return null
  return { withdrawn, wallet, bank: { ...bank, balance: bank.balance - withdrawn } }
}
