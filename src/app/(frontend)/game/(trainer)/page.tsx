import { Suspense } from 'react'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { TrainerDashboard } from '@/components/game/trainer/trainer-dashboard'

export default function GamePage() {
  return (
    <GameDomainGate scope="trainer" skeleton="trainer">
      <div className="h-full overflow-hidden">
        <Suspense fallback={<GamePageSkeleton variant="trainer-panel" />}>
          <TrainerDashboard />
        </Suspense>
      </div>
    </GameDomainGate>
  )
}
