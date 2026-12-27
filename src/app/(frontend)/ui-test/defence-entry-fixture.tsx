'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { ExploreCard } from '@/components/game/features/explore/ExploreCard'
import { ExploreDetailsModal } from '@/components/game/features/explore/ExploreDetailsModal'
import type { ExploreItem } from '@/components/game/features/explore/types'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { ringBattleGames } from '@/data/games/ring-battle'
import type { RingBattleGameConfig } from '@/data/games/ring-battle/types'
import { withRumbleFigureRoster, withRingRoster } from '@/utilities/research/ring-battle-roster'
import { RingBattleFixture } from './ring-battle-fixture'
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
const ringGame = ringBattleGames[0]!
const paidRingGame: RingBattleGameConfig = {
  ...ringGame,
  id: 'ring-paid-fixture',
  name: 'Paid Ring Battle Fixture',
  settings: {
    ...ringGame.settings,
    ringBattle: {
      ...ringGame.settings.ringBattle,
      rosterSelection: { count: 3, consume: true },
    },
  },
}
const ringEntries: ExploreItem[] = [...ringBattleGames, paidRingGame].map((game) => ({
  ...game,
  type: 'game',
  originalData: game.id===ringGame.id?{...game,settings:{},deferredActivity:true}:game,
}))
const ringData = {
  ...data,
  inventory: ['25','1','74','7','150','151'].map(formId=>({itemId:'rumble-fig-'+formId,quantity:1})),
  user: { ...data.user, maxPokemon: pokemon.length },
} as RequirementData
export function DefenceEntryFixture({ ring = false }: { ring?: boolean } = {}) {
  const [item, setItem] = useState<ExploreItem | null>(null)
  const [ids, setIds] = useState<string[]>([])
  const [entered, setEntered] = useState<RingBattleGameConfig | null>(null)
  const visibleEntries = ring ? ringEntries : entries
  const visibleData = ring ? ringData : data
  if (entered)
    return <RingBattleFixture fixtureEncounter={entered} selectedIds={ids} />
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider initialGameData={visibleData}>
        <AudioProvider>
          <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
            {visibleEntries.map((entry) => (
              <ExploreCard
                key={entry.id}
                entry={{ kind: 'single', item: entry }}
                trainerName="Test trainer"
                userData={visibleData}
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
              userData={visibleData}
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
              handleConfirmEncounterWithSelection={
                ring
                  ? (e,_count,_type,_confirmed,explicit) => {
                      const encounter = e as RingBattleGameConfig
                      const choice=explicit??ids
                      if(explicit)setIds(explicit)
                      const selected = choice.map(
                        (id) => pokemon.find((p) => p.id === id)!,
                      )
                      const rules = encounter.settings.ringBattle.rosterSelection?.figures ? withRumbleFigureRoster(encounter.settings.ringBattle,Object.fromEntries(ringData.inventory.map(i=>[i.itemId,i.quantity])),choice) : withRingRoster(encounter.settings.ringBattle,selected)
                      if (rules)
                        setEntered({
                          ...encounter,
                          settings: {
                            ...encounter.settings,
                            ringBattle: rules,
                          },
                        })
                    }
                  : noop
              }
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
