'use client'

import { useRef, useState } from 'react'
import { PokemonList } from '../../game/pokemon/_components/pokemon-list'
import { AudioProvider } from '@/context/AudioContext'
import { GameAccountCache } from '@/components/game/shared/GameAccountCache'
import { UserProvider, useUser } from '@/context/UserContext'
import { useSessionScrollPosition } from '@/hooks/use-session-scroll-position'
import type { Pokemon } from '@/payload-types'
import type { RequirementData } from '@/utilities/requirements'

const initialData = {
  snapshotAt: '2026-01-01T00:00:00.000Z',
  user: { id: 'navigation-fixture', boxes: [{ id: 'box-a', name: 'Box A' }, { id: 'box-b', name: 'Box B' }] },
  inventory: [],
  pokedex: [],
} as unknown as RequirementData

const initialBox = {
  docs: [{ id: 'default', name: 'Original Box Pokémon', speciesId: 25, formId: '25', level: 3, identified: false } as Pokemon],
  eggs: [],
  battleTeam: [],
  companion: null,
  hasNextPage: false,
  nextPage: null,
  totalPokemonCount: 1,
}

function ScrollFixture({ area }: { area: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useSessionScrollPosition(ref, `synthetic-area-${area}`)
  return <div ref={ref} data-testid="area-scroll" className="h-60 overflow-y-auto">
    {Array.from({ length: 40 }, (_, i) => <p key={i} className="h-12">{area} activity {i + 1}</p>)}
  </div>
}

function Wallet() {
  const { user } = useUser()
  return <output aria-label="Visible account wallet">{user?.currency?.pokedollars ?? 'loading'}</output>
}

export function PreGameFixture() {
  const [tab, setTab] = useState('Area A')
  const [account, setAccount] = useState('trainer-a')
  return <div className="flex h-dvh flex-col">
    <div className="flex gap-3">
      {['Area A', 'Area B', 'Box', 'Account'].map((option) => (
        <button key={option} type="button" onClick={() => setTab(option)}>{option}</button>
      ))}
    </div>
    {tab === 'Box' ? (
      <div className="relative min-h-0 flex-1">
        <UserProvider initialGameData={initialData} scopeOverride="pokemon-box">
          <AudioProvider><PokemonList initialBoxState={initialBox} /></AudioProvider>
        </UserProvider>
      </div>
    ) : tab === 'Account' ? (
      <>
        <button type="button" onClick={() => setAccount('trainer-b')}>Switch fixture account</button>
        <GameAccountCache accountId={account}>
          <UserProvider scopeOverride="core" initialGameData={{
            ...initialData,
            user: { ...initialData.user, id: account, currency: { pokedollars: account === 'trainer-a' ? 20 : 70 } },
          }}>
            <Wallet />
          </UserProvider>
        </GameAccountCache>
      </>
    ) : <ScrollFixture area={tab} />}
  </div>
}
