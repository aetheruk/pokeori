'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { ExploreCard } from '@/components/game/features/explore/ExploreCard'
import { ExploreDetailsModal } from '@/components/game/features/explore/ExploreDetailsModal'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { towerDefenceGames } from '@/data/games/tower-defence'
import type { RequirementData } from '@/utilities/requirements'

const names = [
  'Pikachu',
  'Bulbasaur',
  'Geodude',
  'Pidgeotto',
  'Charmander',
  'Butterfree',
  'Rattata',
  'Magikarp',
  'Locked Squirtle',
]
const pokemon = ['25', '1', '74', '17', '4', '12', '19', '129', '7'].map(
  (id, i) => ({
    id: `fixture-${i}`,
    speciesId: Number(id),
    formId: id,
    name: names[i],
    level: 15 + i,
    identified: true,
    locked: i === 8,
  }),
)
const data = {
  user: { id: 'ui-test', trainerName: 'Test trainer', maxPokemon: 100 },
  inventory: [],
  pokemon,
  tcg: [],
  pokedex: [],
  completedTasks: [],
  battleResults: [],
  locationEncounterResults: [],
  gameResults: [],
  fieldResearchResults: [],
} as unknown as RequirementData
const entries: ExploreItem[] = towerDefenceGames.map((game) => ({
  ...game,
  type: 'game',
  originalData: game,
}))
const noop = () => {}

/** Local-only actual Explore cards and entry modal; no account or start action. */
export function DefenceEntryFixture() {
  const [item, setItem] = useState<ExploreItem | null>(null)
  const [ids, setIds] = useState<string[]>([])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider initialGameData={data}>
        <AudioProvider>
          <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
            {entries.map((entry) => (
              <ExploreCard
                key={entry.id}
                entry={{ kind: 'single', item: entry }}
                trainerName="Test trainer"
                userData={data}
                activeVoyages={[]}
                activeExpedition={null}
                onAction={noop}
                playSelectSfx={noop}
                setActiveShop={noop}
                setSelectedItem={(selected) => {
                  setIds([])
                  setItem(selected)
                }}
              />
            ))}
          </main>
          {item && (
            <ExploreDetailsModal
              open={true}
              onOpenChange={(open) => {
                if (!open) setItem(null)
              }}
              item={item}
              userData={data}
              trainerName="Test trainer"
              activeVoyages={[]}
              activeExpedition={null}
              selectedPokemonIds={ids}
              togglePokemonSelection={(id, max) =>
                setIds((current) =>
                  current.includes(id)
                    ? current.filter((value) => value !== id)
                    : current.length < max
                      ? [...current, id]
                      : current,
                )
              }
              selectedEncounterItemId={null}
              setSelectedEncounterItemId={noop}
              handleConfirmTaskWithSelection={noop}
              handleConfirmEncounterWithSelection={noop}
              loadingId={null}
              handleAction={noop}
              handleCompleteVoyage={noop}
              handleClaimExpeditionRewards={noop}
              completingTaskId={null}
            />
          )}
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
