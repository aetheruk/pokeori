import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import PokedexClient from './pokedex-client'

export default function PokedexPage() {
  return (
    <GameDomainGate scope="pokedex" skeleton="dex">
      <PokedexClient />
    </GameDomainGate>
  )
}
