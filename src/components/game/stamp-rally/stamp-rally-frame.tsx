'use client'

import type { ReactNode } from 'react'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { POKE_MILES_ID, STAMP_RALLY_BACKGROUND, STAMP_RALLY_ICON, type StampCard } from '@/data/stamp-rally'
import { StampCardView } from './stamp-card'

export function StampRallyFrame({
  title,
  description,
  onClose,
  dismissible = true,
  children,
  footer,
}: {
  title: string
  description: string
  onClose: () => void
  dismissible?: boolean
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <ResponsivePanel
      open
      title={title}
      background={STAMP_RALLY_BACKGROUND}
      icon={
        <TaskIconDisplay
          icon={STAMP_RALLY_ICON}
          className="size-8"
          normalizeVisibleBounds
          outlineVisiblePixels
          priority
        />
      }
      heroLabel="Pokémon Center"
      dismissible={dismissible}
      onOpenChange={(open) => { if (!open && dismissible) onClose() }}
    >
      <DialogDescription className="sr-only">{description}</DialogDescription>
      <div className="flex min-h-0 flex-1 flex-col bg-game-canvas">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[36rem] space-y-4 px-4 pb-5 pt-4 sm:px-6 sm:pt-6">
            {children}
          </div>
        </div>
        <div className="shrink-0 border-t border-game-card-border bg-game-surface-raised/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto max-w-[33rem]">{footer}</div>
        </div>
      </div>
    </ResponsivePanel>
  )
}

export function StampRallyBalance({ balance }: { balance: number }) {
  return (
    <p className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-game-muted">
      <CurrencySprite currencyId={POKE_MILES_ID} width={19} height={19} alt=" " />
      <span>Balance <strong className="ml-0.5 text-game-ink">{balance.toLocaleString()} PokéMiles</strong></span>
    </p>
  )
}

export function StampCardInventoryModal({
  card,
  balance,
  onClose,
}: {
  card: StampCard | null
  balance: number
  onClose: () => void
}) {
  return (
    <StampRallyFrame
      title="Stamp Card"
      description="View the Pokémon stamps you’ve collected in New Bark Town."
      onClose={onClose}
      footer={<Button type="button" onClick={onClose} className="min-h-11 w-full bg-game-charcoal font-bold text-game-cream hover:bg-game-charcoal-strong">Back to Key Items</Button>}
    >
      <StampCardView card={card} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-xs text-game-muted">Collect your next stamp at the Pokémon Center.</p>
        <StampRallyBalance balance={balance} />
      </div>
    </StampRallyFrame>
  )
}
