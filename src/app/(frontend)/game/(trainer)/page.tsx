import { Suspense } from 'react'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { GameRouteDataBoundary } from '@/components/game/shared/GameRouteDataBoundary'
import { TrainerDashboard } from '@/components/game/trainer/trainer-dashboard'

export default function GamePage() {
  return (
    <GameRouteDataBoundary scope="trainer">
      <div className="h-full overflow-hidden">
        <Suspense fallback={<GamePageSkeleton variant="trainer-panel" />}>
          <TrainerDashboard />
        </Suspense>
      </div>
    </GameRouteDataBoundary>
  )
}
