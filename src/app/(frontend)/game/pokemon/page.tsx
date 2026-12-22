import { Suspense } from 'react'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { GamePageSkeleton } from '@/components/game/shared/GamePageSkeleton'
import { PokemonList } from './_components/pokemon-list'

export default function PokemonPage() {
  return (
    <GameDomainGate scope="pokemon-box" skeleton="pokemon">
      <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
        <Suspense fallback={<GamePageSkeleton variant="pokemon" />}>
          <PokemonList />
        </Suspense>
      </div>
    </GameDomainGate>
  )
}
