'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { loadMomBank, setMomBankAutoDeposit, withdrawMomBank } from '@/app/(frontend)/game/mom-bank/actions'
import { ActivityCardBackdrop, activityCardChip, activityCardFrame, activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { Input } from '@/components/ui/input'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { Switch } from '@/components/ui/switch'
import { MOM_BANK_BACKGROUND, MOM_BANK_ICON, MOM_BANK_NAME, MOM_DEPOSIT_PERCENT } from '@/data/mom-bank'
import { cn } from '@/lib/utils'

type BankState = { balance: number; autoDeposit: boolean }
type BankChange = { withdraw: number | 'all' } | { autoDeposit: boolean }
const formatMoney = (value: number) => `₽${value.toLocaleString('en-GB')}`

export function MomBankModal({ onClose, onChanged }: {
  onClose: () => void
  onChanged: () => void
}) {
  const [bank, setBank] = useState<BankState | null>(null)
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string>()
  const [message, setMessage] = useState<string>()
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const retry = useRef<{ key: string; token: string } | null>(null)
  const switchId = useId()
  const amountId = useId()

  useEffect(() => {
    let ignore = false
    void loadMomBank().then((result) => {
      if (ignore) return
      if (result.ok) setBank(result.bank)
      else setError(result.error)
    }).catch(() => {
      if (!ignore) setError('Couldn’t load your savings. Please reopen the bank to try again.')
    })
    return () => { ignore = true }
  }, [])

  async function change(intent: BankChange) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    setError(undefined)
    setMessage(undefined)
    try {
      const key = JSON.stringify(intent)
      const token = retry.current?.key === key ? retry.current.token : crypto.randomUUID()
      retry.current = { key, token }
      if ('withdraw' in intent) {
        const result = await withdrawMomBank(intent.withdraw, token)
        if (!result.ok) return setError(result.error)
        setBank(result.bank)
        setAmount('')
        setMessage(`${formatMoney(result.withdrawn)} moved to your wallet.`)
      } else {
        const result = await setMomBankAutoDeposit(intent.autoDeposit, token)
        if (!result.ok) return setError(result.error)
        setBank(result.bank)
      }
      retry.current = null
      onChanged()
    } catch {
      setError('Couldn’t confirm the update. Please try again.')
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  const requested = Number(amount)
  const canWithdraw = !!bank && Number.isSafeInteger(requested) && requested > 0 && requested <= bank.balance

  return (
    <ResponsivePanel
      open
      title={MOM_BANK_NAME}
      background={MOM_BANK_BACKGROUND}
      heroLabel="New Bark Town"
      icon={<TaskIconDisplay icon={MOM_BANK_ICON} className="size-8" normalizeVisibleBounds outlineVisiblePixels priority />}
      dismissible={!pending}
      onOpenChange={(open) => { if (!open && !pending) onClose() }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[34rem] space-y-3 px-4 pb-6 pt-3 sm:px-6">
            {error && <p role="alert" className="rounded-xl border border-game-danger/30 px-3 py-2 text-sm text-game-danger">{error}</p>}
            {message && <p role="status" className="text-center text-sm text-game-muted">{message}</p>}
            {bank ? (
              <>
                <SectionDivider textClassName="font-medium">Your savings</SectionDivider>
                <div className={cn(activityCardFrame, 'flex min-h-24 items-center gap-3 p-4')}>
                  <ActivityCardBackdrop background={MOM_BANK_BACKGROUND} />
                  <CurrencySprite currencyId="pokedollars" className="relative z-10 size-12 object-contain" normalizeVisibleBounds />
                  <span className={cn(activityCardRibbon, 'absolute right-0 top-0 z-10')}>Balance</span>
                  <p className={cn(activityCardChip, 'relative z-10 text-2xl')}>{formatMoney(bank.balance)}</p>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-game-border bg-game-surface-raised px-4 py-3">
                  <div>
                    <label htmlFor={switchId} className="font-semibold text-game-ink">Auto-deposit</label>
                    <p className="text-sm text-game-muted">Save {MOM_DEPOSIT_PERCENT}% of earned Pokédollars.</p>
                  </div>
                  <Switch id={switchId} checked={bank.autoDeposit} disabled={pending} onCheckedChange={(autoDeposit) => { void change({ autoDeposit }) }} />
                </div>
                <form className="space-y-2" onSubmit={(event) => {
                  event.preventDefault()
                  if (canWithdraw) void change({ withdraw: requested })
                }}>
                  <label htmlFor={amountId} className="sr-only">Amount in Pokédollars</label>
                  <div className="flex items-stretch gap-2">
                    <Input id={amountId} inputMode="numeric" pattern="[0-9]*" value={amount}
                      placeholder="Amount to withdraw" className="h-11 min-w-0 flex-1"
                      disabled={pending || bank.balance === 0}
                      onChange={(event) => setAmount(event.target.value.replace(/[^0-9]/g, ''))} />
                    <Button type="submit" className="min-h-11" disabled={pending || !canWithdraw}>Withdraw</Button>
                  </div>
                  <Button type="button" variant="outline" className="min-h-11 w-full" disabled={pending || bank.balance === 0}
                    onClick={() => { void change({ withdraw: 'all' }) }}>Withdraw all</Button>
                </form>
              </>
            ) : !error && <p role="status" className="py-6 text-center text-sm text-game-muted">Loading your savings…</p>}
          </div>
        </div>
        <div className="border-t border-game-border bg-game-surface p-4">
          <Button type="button" onClick={onClose} disabled={pending}
            className="min-h-12 w-full rounded-xl bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong">Leave</Button>
        </div>
      </div>
    </ResponsivePanel>
  )
}
