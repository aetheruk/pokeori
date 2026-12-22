import { redirect } from 'next/navigation'
import { PokemonList } from './_components/pokemon-list'
import { GameSyncNotice } from '@/components/game/shared/GameSyncNotice'
import { UserProvider } from '@/context/UserContext'
import { getGameRouteDataForUser } from '@/utilities/game-route-data'
import { getGameRequestContext } from '@/utilities/game-request-context'
import { loadPokemonBoxInitialStateForUser } from '@/utilities/pokemon/box-read'

export default async function PokemonPage() {
  const { payload, user, readStartedAt } = await getGameRequestContext()
  if (!user) redirect('/auth')
  const [initialGameData, initialBoxState] = await Promise.all([
    getGameRouteDataForUser('pokemon-box', payload, user, readStartedAt),
    loadPokemonBoxInitialStateForUser(payload, user.id),
  ])

  return (
    <UserProvider initialGameData={initialGameData} scopeOverride="pokemon-box">
      <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
        <PokemonList
          initialBoxState={{ ...initialBoxState, readStartedAt }}
        />
      </div>
      <GameSyncNotice />
    </UserProvider>
  )
}
