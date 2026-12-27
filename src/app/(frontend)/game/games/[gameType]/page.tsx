import { redirect } from 'next/navigation'
import { recoverRingEntry } from '@/app/(frontend)/game/research/games/ring-battle'
import { recoverDefenceEntry } from '@/app/(frontend)/game/research/games/tower-defence'
import { isArcadeGameType } from '@/utilities/research/arcade-authority'
import { GameClient } from './game-client'
import { getBattleBetsState } from '@/app/(frontend)/game/games/battle-bets-actions'
import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { allGames, getGameById, type GameItem } from '@/data/games'
import { checkUserAuth } from '@/utilities/auth/server-auth'
import {
  getGameActivityRoute,
  getGameActivityRouteForId,
  getGridActivityRouteForId,
} from '@/utilities/games/activity-domain'
import {
  hasRockPushActivityTarget,
  hasRockPushMinigameTarget,
} from '@/utilities/research/rock-push-verification'
import {
  type GameState,
  getGameState,
  getGridAdventureState,
} from '../actions'
import { getGridMinigameState } from '../grid-minigame-actions'

export const dynamic = 'force-dynamic'

type GameStateWithEncounter = GameState & {
  timeLeft: number
  encounter: GameItem & { isEligibleForReplay: boolean }
}

export default async function GamePage({
  params,
  searchParams,
}: {
  params: Promise<{ gameType: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { gameType } = await params
  const query = await searchParams
  if (
    gameType === 'grid-puzzle' &&
    query.gridAdventure !== '1' &&
    query.gridReturn !== '1' &&
    query.gridMinigame !== '1' &&
    query.gridActivity !== '1'
  ) {
    const gridAdventure = await getGridAdventureState()
    if (gridAdventure?.encounter.gameType === 'grid-puzzle') {
      redirect('/game/games/grid-puzzle?gridAdventure=1')
    }
  }

  if (query.gridMinigame === '1') {
    const [state, parentState, authUser] = await Promise.all([
      getGridMinigameState(),
      getGridAdventureState(),
      checkUserAuth(),
    ])
    if (!authUser) redirect('/auth')
    if (!state || !parentState || !state.encounter) redirect('/game/explore')
    const parentEncounter = parentState.encounter
    if (
      parentEncounter.gameType !== 'grid-puzzle' ||
      parentEncounter.settings.variant !== 'rock-push' ||
      !hasRockPushMinigameTarget(
        parentEncounter.settings as any,
        state.encounter.id,
      )
    ) {
      redirect('/game/explore')
    }
    if (gameType !== 'underground-mining') {
      redirect('/game/games/underground-mining?gridMinigame=1')
    }
    const returnTo = `/game/games/grid-puzzle?gridReturn=1&gameId=${encodeURIComponent(parentEncounter.id)}`
    return (
      <GameDomainGate scope="inventory" skeleton="explore">
        <GameClient
          encounter={state.encounter}
          initialState={state}
          state={state}
          returnTo={returnTo}
          gridMinigame
        />
      </GameDomainGate>
    )
  }

  if (query.gridAdventure === '1' || query.gridReturn === '1') {
    const [state, authUser] = await Promise.all([
      getGridAdventureState(),
      checkUserAuth(),
    ])
    if (!authUser) redirect('/auth')
    if (
      state?.encounter.gameType !== 'grid-puzzle' ||
      state.encounter.settings.variant !== 'rock-push' ||
      (typeof query.gameId === 'string' &&
        query.gameId !== state.encounter.id)
    ) {
      redirect('/game/explore')
    }
    return (
      <GameDomainGate scope="inventory" skeleton="explore">
        <GameClient
          encounter={state.encounter}
          initialState={state}
          state={state}
        />
      </GameDomainGate>
    )
  }

  if (query.gridActivity === '1') {
    const [parentState, authUser, battleBetsState] = await Promise.all([
      getGridAdventureState(),
      checkUserAuth(),
      gameType === 'battle-bets' ? getBattleBetsState() : Promise.resolve(null),
    ])
    if (!authUser) redirect('/auth')
    const parentEncounter = parentState?.encounter
    const requestedTargetId =
      typeof query.gameId === 'string' ? query.gameId : undefined
    const battleBetsTargetId = 'celadon-high-stakes-battle-bets'
    // The child encounter id is resolved from its active session below. Battle Bets
    // has a dedicated session and therefore supplies its stable authored id here.
    const childState =
      gameType === 'battle-bets'
        ? null
        : await getGameState()
    const childId =
      gameType === 'battle-bets'
        ? battleBetsState
          ? battleBetsTargetId
          : undefined
        : childState?.encounter.id
    if (
      parentEncounter?.gameType !== 'grid-puzzle' ||
      parentEncounter.settings.variant !== 'rock-push' ||
      !childId ||
      (requestedTargetId && requestedTargetId !== childId) ||
      !hasRockPushActivityTarget(
        parentEncounter.settings as any,
        'minigame',
        childId,
      )
    ) {
      redirect('/game/explore')
    }
    const returnTo = `/game/games/grid-puzzle?gridReturn=1&gameId=${encodeURIComponent(parentEncounter.id)}`
    if (gameType === 'battle-bets') {
      if (!battleBetsState) redirect('/game/explore')
      const encounter = getGameById(battleBetsTargetId)
      if (!encounter) redirect('/game/explore')
      return (
        <GameDomainGate scope="inventory" skeleton="explore">
          <GameClient
            encounter={encounter}
            initialState={battleBetsState}
            returnTo={returnTo}
          />
        </GameDomainGate>
      )
    }
    if (!childState) redirect('/game/explore')
    const encounter = childState.encounter as GameStateWithEncounter['encounter']
    if (gameType !== encounter.gameType) {
      redirect(
        getGridActivityRouteForId(encounter.id) ||
          getGameActivityRouteForId(encounter.id) ||
          getGameActivityRoute(encounter.gameType),
      )
    }
    return (
      <GameDomainGate scope="inventory" skeleton="explore">
        <GameClient
          key={`${encounter.id}:${childState.startTime}`}
          encounter={encounter}
          initialState={childState}
          state={childState}
          returnTo={returnTo}
        />
      </GameDomainGate>
    )
  }

  if (gameType === 'battle-bets') {
    const [authUser, battleBetsState] = await Promise.all([
      checkUserAuth(),
      getBattleBetsState(),
    ])
    if (!authUser) redirect('/auth')
    const encounter = allGames.find(
      (entry) => entry.gameType === 'battle-bets',
    )
    if (!encounter || !battleBetsState) redirect('/game/explore')
    return (
      <GameDomainGate scope="inventory" skeleton="explore">
        <GameClient encounter={encounter} initialState={battleBetsState} />
      </GameDomainGate>
    )
  }

  const scope = isArcadeGameType(gameType) ? 'core' : 'inventory'
  let [state, authUser] = await Promise.all([
    getGameState(),
    checkUserAuth(),
  ])
  if (!authUser) redirect('/auth')
  if ((gameType === 'tower-defence'||gameType==='ring-battle'||gameType==='auto-chess') && state && state.expiry <= Date.now()) state = null
  if (!state && gameType === 'tower-defence' && await recoverDefenceEntry()) state = await getGameState()
  if (!state && gameType === 'ring-battle' && await recoverRingEntry()) state = await getGameState()
  if (!state) redirect('/game/explore')
  const gameState = state as GameStateWithEncounter
  const encounter = gameState.encounter as GameStateWithEncounter['encounter']
  const canonicalRoute =
    getGameActivityRouteForId(encounter.id) ||
    getGameActivityRoute(encounter.gameType)
  if (gameType !== encounter.gameType) redirect(canonicalRoute)

  return (
    <GameDomainGate scope={scope} skeleton="explore">
      <GameClient
        key={`${encounter.id}:${gameState.startTime}`}
        encounter={encounter}
        initialState={gameState}
        state={gameState}
      />
    </GameDomainGate>
  )
}
