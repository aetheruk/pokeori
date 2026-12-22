'use client'

import { useLinkStatus } from 'next/link'
import { cn } from '@/lib/utils'

export function NavigationPending({ mobile = false, showPending = true }: {
  mobile?: boolean
  showPending?: boolean
}) {
  const status = useLinkStatus()
  const pending = showPending && status.pending

  return (
    <span
      role="status"
      className={cn(
        'pointer-events-none absolute',
        mobile
          ? 'inset-x-1 inset-y-1 rounded-md border border-game-cream/25 bg-game-cream/10'
          : 'right-1 top-1 h-2 w-2 rounded-full bg-game-moss transition-opacity motion-reduce:transition-none',
        pending ? (mobile ? 'opacity-100' : 'opacity-100 delay-150') : 'opacity-0',
      )}
    >
      <span className="sr-only">{pending ? 'Opening section…' : ''}</span>
    </span>
  )
}
