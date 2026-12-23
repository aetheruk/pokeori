'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type UIEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import { useGameAccountStore } from '@/app/(frontend)/store/game-account-store'
import { useSessionScrollPosition } from './use-session-scroll-position'

export function useMenuField<T extends string | boolean>(key: string, initial: T) {
  const menu = useGameAccountStore(state => state.menu)
  const [owner, setOwner] = useState(menu)
  const [value, setValue] = useState<T>(() => menu.read(key, initial))
  if (owner !== menu) {
    setOwner(menu)
    setValue(menu.read(key, initial))
  }
  useLayoutEffect(() => { menu.write(key, value) }, [menu, key, value])
  return [value, setValue] as const
}

export function useMenuScroll(...parts: unknown[]) {
  const ref = useRef<HTMLDivElement>(null)
  const account = useGameAccountStore(state => state.accountId)
  const generation = useGameAccountStore(state => state.generation)
  useSessionScrollPosition(ref, account ? JSON.stringify([account, generation, ...parts]) : null)
  return ref
}

export function useVirtualMenu(...parts: unknown[]) {
  const menu = useGameAccountStore(state => state.menu)
  const key = JSON.stringify(parts)
  // react-window reads the default on mount. Remount only for a different filter.
  return useMemo(() => ({
    key,
    offset: menu.offset(key),
    onScroll: (event: UIEvent<HTMLDivElement>) => menu.remember(key, event.currentTarget.scrollTop),
  }), [key, menu])
}

export function useDexEntry() {
  const id = useSearchParams().get('entry')
  const open = useCallback((entry: string) => {
    const url = new URL(location.href)
    url.searchParams.set('entry', entry)
    history.pushState({ dexEntry: entry }, '', url)
  }, [])
  const close = useCallback(() => {
    if (id && history.state?.dexEntry === id) {
      history.back()
    } else {
      const url = new URL(location.href)
      url.searchParams.delete('entry')
      history.replaceState(null, '', url)
    }
  }, [id])
  return { id, open, close }
}
