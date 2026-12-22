import { InventoryList } from './_components/inventory-list'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'

export default function InventoryPage() {
  return (
    <GameDomainGate scope="inventory" skeleton="inventory">
      <div data-inventory-ready="true" className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
        <InventoryList />
      </div>
    </GameDomainGate>
  )
}
