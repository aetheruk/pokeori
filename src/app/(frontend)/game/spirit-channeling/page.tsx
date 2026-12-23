import { Suspense } from 'react'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { SpiritChannelingPanel } from '@/components/game/spirit-channeling/spirit-channeling-panel'

export default function SpiritChannelingPage() {
  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <Suspense
        fallback={<GameLoadingState label="Loading spirit channeling" />}
      >
        <SpiritChannelingPanel />
      </Suspense>
    </div>
  )
}
