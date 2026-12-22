'use client'

import { type ReactNode, useLayoutEffect, useMemo } from 'react'
import { SWRConfig } from 'swr'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { useInventoryStore } from '@/app/(frontend)/store/inventory-store'

let lastAccountId: string | undefined

export function GameAccountCache({ accountId, children }: { accountId?: string; children: ReactNode }) {
  return <AccountCache key={accountId ?? 'anonymous'} accountId={accountId}>{children}</AccountCache>
}

function AccountCache({ accountId, children }: { accountId?: string; children: ReactNode }) {
  useLayoutEffect(() => {
    if (lastAccountId !== accountId) {
      lastAccountId = accountId
      useInventoryStore.getState().setInventory({})
      useGameAccountStore.getState().resetForAccount(accountId ?? null)
    }
  }, [accountId])
  const configuration = useMemo(() => ({ provider: () => new Map() }), [])
  return <SWRConfig value={configuration}>{children}</SWRConfig>
}
