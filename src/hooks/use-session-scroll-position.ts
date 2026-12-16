'use client'

import { type RefObject, useLayoutEffect } from 'react'

// Only view position is retained, never player data. This clears on document reload.
const positions = new Map<string, number>()
const MAX_POSITIONS = 40

export function useSessionScrollPosition(ref: RefObject<HTMLElement | null>, key: string | null) {
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || key === null) return

    const saved = positions.get(key) ?? 0
    node.scrollTop = saved

    const remember = () => {
      positions.delete(key)
      positions.set(key, node.scrollTop)
      if (positions.size > MAX_POSITIONS) {
        const oldest = positions.keys().next().value
        if (oldest !== undefined) positions.delete(oldest)
      }
    }

    node.addEventListener('scroll', remember, { passive: true })
    return () => node.removeEventListener('scroll', remember)
  }, [key, ref])
}
