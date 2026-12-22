import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import AbilityDexClient from './abilitydex-client'

export default function AbilityDexPage() {
  return (
    <GameDomainGate scope="abilitydex" skeleton="dex">
      <AbilityDexClient />
    </GameDomainGate>
  )
}
