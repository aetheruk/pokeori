import { redirect } from 'next/navigation'
import { getGridAdventureState } from '@/app/(frontend)/game/games/actions'
import { FieldObservationGame } from '@/app/(frontend)/game/research/encounter/field-observation'
import { CryRecognitionGame } from '@/app/(frontend)/game/research/encounter/cry-recognition'
import { PokemonSnapGame } from '@/app/(frontend)/game/research/encounter/pokemon-snap'
import { ResearchCompareGame } from '@/app/(frontend)/game/research/encounter/research-compare'
import { FieldInvestigationGame } from '@/app/(frontend)/game/research/encounter/field-investigation'
import { FieldGatherGame } from '@/app/(frontend)/game/research/encounter/field-gather'
import { GridActivityReturnProvider } from '@/components/game/shared/GridActivityReturnContext'
import { getFieldResearchState, type FieldResearchState } from './actions'
import type { GameItem } from '@/data/games'
import { hasRockPushActivityTarget } from '@/utilities/research/rock-push-verification'
import {
  FIELD_RESEARCH_SNAP_TIME_LIMIT,
  FIELD_RESEARCH_SNAP_WINDOW_MS,
  FIELD_RESEARCH_VARIANT_TIME_LIMIT,
  type FieldResearchSnapRound,
  type FieldResearchCryRound,
} from '@/utilities/research/field-research-snap'

export const dynamic = 'force-dynamic'

type FieldResearchStateWithEncounter = FieldResearchState & {
  timeLeft: number
  encounter: GameItem & { isEligibleForReplay: boolean }
}

export default async function FieldResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const query = await searchParams
  const isGridActivity = query.gridActivity === '1'
  const [state, parentState] = await Promise.all([
    getFieldResearchState(),
    isGridActivity ? getGridAdventureState() : Promise.resolve(null),
  ])
  if (state?.encounter.gameType !== 'field-observation') {
    redirect('/game/explore')
  }

  if (isGridActivity) {
    const parentEncounter = parentState?.encounter
    if (
      parentEncounter?.gameType !== 'grid-puzzle' ||
      parentEncounter.settings.variant !== 'rock-push' ||
      !hasRockPushActivityTarget(
        parentEncounter.settings as any,
        'field-research',
        state.encounter.id,
      ) ||
      (typeof query.gameId === 'string' && query.gameId !== state.encounter.id)
    ) {
      redirect('/game/explore')
    }
  }

  const returnTo = isGridActivity
    ? `/game/games/grid-puzzle?gridReturn=1&gameId=${encodeURIComponent(parentState!.encounter.id)}`
    : undefined

  const snapRound = state.roundData?.gameType === 'field-research-snap'
    ? state.roundData as FieldResearchSnapRound
    : undefined
  const cryRound = state.roundData?.gameType === 'field-research-cry'
    ? state.roundData as FieldResearchCryRound
    : undefined
  const game = state.roundData?.gameType === 'field-gather' ? (
    <FieldGatherGame key={state.startTime} encounter={state.encounter} round={state.roundData} startTime={state.startTime} />
  ) : state.roundData?.gameType === 'field-investigation' ? (
    <FieldInvestigationGame
      key={state.startTime}
      encounter={state.encounter}
      round={state.roundData}
      startTime={state.startTime}
    />
  ) : state.roundData?.gameType === 'field-research-compare' ? (
    <ResearchCompareGame
      key={state.startTime}
      fieldResearch
      encounter={{
        ...state.encounter,
        settings: { timeLimit: FIELD_RESEARCH_VARIANT_TIME_LIMIT, death: true, winRate: 1 },
      }}
      initialState={state}
    />
  ) : cryRound ? (
    <CryRecognitionGame
      key={state.startTime}
      fieldResearch
      encounter={{
        ...state.encounter,
        settings: { pokemonPool: cryRound.optionIds, timeLimit: FIELD_RESEARCH_VARIANT_TIME_LIMIT, death: true, winRate: 1 },
      }}
      initialState={state}
    />
  ) : snapRound ? (
    <PokemonSnapGame
      key={state.startTime}
      fieldResearch
      targetFormId={snapRound.targetFormId}
      encounter={{
        ...state.encounter,
        settings: {
          target: snapRound.snapTargetId,
          pokemonPool: snapRound.decoyIds,
          timeLimit: FIELD_RESEARCH_SNAP_TIME_LIMIT,
          successThreshold: FIELD_RESEARCH_SNAP_WINDOW_MS,
          death: true,
          winRate: 1,
        },
      }}
      initialState={state}
    />
  ) : (
    <FieldObservationGame
      key={state.startTime}
      encounter={state.encounter}
      initialState={state as FieldResearchStateWithEncounter}
    />
  )

  return returnTo ? (
    <GridActivityReturnProvider returnTo={returnTo}>
      {game}
    </GridActivityReturnProvider>
  ) : (
    game
  )
}
