'use client'

import { type RefObject, useLayoutEffect } from 'react'

// Only view position is retained, never player data. This clears on document reload.
type Position = { top: number; anchor?: string; offset?: number }
const positions = new Map<string, Position>()
const MAX_POSITIONS = 40

export function useSessionScrollPosition(ref: RefObject<HTMLElement | null>, key: string | null) {
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || key === null) return

    const saved = positions.get(key)
    node.scrollTop = saved?.top ?? 0
    if (saved?.anchor && saved.offset !== undefined) {
      const card = node.querySelector<HTMLElement>(
        `[data-scroll-anchor="${CSS.escape(saved.anchor)}"]`,
      )
      if (card) {
        node.scrollTop += card.getBoundingClientRect().top -
          node.getBoundingClientRect().top - saved.offset
      }
    }

    const remember = () => {
      positions.delete(key)
      positions.set(key, { top: node.scrollTop })
      if (positions.size > MAX_POSITIONS) {
        const oldest = positions.keys().next().value
        if (oldest !== undefined) positions.delete(oldest)
      }
    }

    const rememberCard = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      const card = event.target.closest<HTMLElement>('[data-scroll-anchor]')
      if (!card) return
      remember()
      positions.set(key, {
        top: node.scrollTop,
        anchor: card.dataset.scrollAnchor,
        offset: card.getBoundingClientRect().top - node.getBoundingClientRect().top,
      })
    }
    node.addEventListener('click', rememberCard, true)
    node.addEventListener('scroll', remember, { passive: true })
    return () => {
      node.removeEventListener('click', rememberCard, true)
      node.removeEventListener('scroll', remember)
    }
  }, [key, ref])
}
