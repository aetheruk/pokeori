'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { InventoryList } from '@/app/(frontend)/game/inventory/_components/inventory-list'
import { ArtisanPanel } from '@/components/game/artisan/artisan-panel'
import { UserProvider } from '@/context/UserContext'
import type { RequirementData } from '@/utilities/requirements'

const data = {
  user: { id: 'collection-pockets-test', trainerName: 'Trainer', skills: {}, currency: {} },
  inventory: [
    { itemId: 'binder-base1', quantity: 1 },
    { itemId: 'pack-base1', quantity: 2 },
    { itemId: 'rumble-pack', quantity: 2 },
    { itemId: 'rumble-fig-1', quantity: 1 },
    { itemId: 'empty-foil-pack', quantity: 3 },
    { itemId: 'kanto-badge-case', quantity: 1 },
  ],
  pokemon: [], pokedex: [], tcg: [], currency: {},
  completedTasks: [{ taskId: 'underground-tcg-my-very-own-set', count: 1, completedAt: '2026-12-27T00:00:00Z' }],
  battleResults: [], locationEncounterResults: [], gameResults: [],
} as unknown as RequirementData

export function CollectionPocketsFixture() {
  const [artisan, setArtisan] = useState(false)
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider initialGameData={data}>
        <div className="flex h-dvh flex-col">
          <button type="button" onClick={() => setArtisan((current) => !current)}>
            {artisan ? 'Test Inventory' : 'Test Artisan'}
          </button>
          {artisan ? <ArtisanPanel initialIngredientId={null} /> : <InventoryList />}
        </div>
      </UserProvider>
    </SWRConfig>
  )
}
