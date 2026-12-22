import { Suspense } from 'react'
import { ArtisanPanel } from '@/components/game/artisan/artisan-panel'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'

export default function ArtisanPage() {
  return (
    <GameDomainGate scope="artisan" skeleton="artisan">
      <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
        <Suspense fallback={<GamePageSkeleton variant="artisan" />}>
          <ArtisanPanel />
        </Suspense>
      </div>
    </GameDomainGate>
  )
}
