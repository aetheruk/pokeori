'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { prefetchRouteIntent } from '@/app/(frontend)/store/game-account-store'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { cn } from '@/lib/utils'

export function DexPageShell({
  title,
  subtitle,
  icon,
  backHref = '/game/dex',
  backLabel = 'Collections',
  children,
  className,
  contentClassName,
}: {
  title: string
  subtitle?: ReactNode
  icon?: ReactNode
  backHref?: string | null
  backLabel?: string
  children: ReactNode
  className?: string
  contentClassName?: string
}) {
  const headerSubtitle = backHref ? (
    <span className="inline-flex min-w-0 max-w-full items-center gap-2">
      <Link
        href={backHref}
        onPointerEnter={() => prefetchRouteIntent(backHref)}
        onFocus={() => prefetchRouteIntent(backHref)}
        className="game-focus-ring inline-flex shrink-0 items-center gap-1 rounded-sm text-game-moss-strong transition-colors hover:text-game-ink"
      >
        <ArrowLeft className="size-3 shrink-0" aria-hidden="true" />
        <span>{backLabel}</span>
      </Link>
      {subtitle ? (
        <>
          <span aria-hidden="true" className="text-game-border-strong">
            /
          </span>
          <span className="truncate">{subtitle}</span>
        </>
      ) : null}
    </span>
  ) : (
    subtitle
  )

  return (
    <div
      className={cn(
        'game-paper-first game-paper-background flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-hidden bg-game-canvas text-game-ink',
        className,
      )}
    >
      <PremiumHeader title={title} subtitle={headerSubtitle} icon={icon} />
      <div
        className={cn(
          'game-desktop-workspace flex min-h-0 min-w-0 w-full flex-1 flex-col px-4 pb-3 pt-4 md:px-6',
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}
