import { TrainerCollection } from '@/components/game/trainer/trainer-collection'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { getDexCollectionSummary } from '@/utilities/dex/collection-summary'

export default function DexPage() {
  const summary = getDexCollectionSummary()
  return (
    <GameDomainGate scope="trainer-collection" skeleton="collection">
      <div className="game-paper-first game-paper-background h-full overflow-hidden bg-game-canvas text-game-ink">
        <TrainerCollection summary={summary} />
      </div>
    </GameDomainGate>
  )
}
