import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import MoveDexClient from './movedex-client'

export default function MoveDexPage() {
  return (
    <GameDomainGate scope="movedex" skeleton="dex">
      <MoveDexClient />
    </GameDomainGate>
  )
}
