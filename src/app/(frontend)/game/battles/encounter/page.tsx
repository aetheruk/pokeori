import { redirect } from 'next/navigation'
import { BattleErrorBoundary } from '@/app/(frontend)/game/battles/_components/battle-error-boundary'
import {
  BattleInterface,
  type BattleResultMeta,
} from '@/app/(frontend)/game/battles/_components/battle-interface'
import { getBattleState } from '@/app/(frontend)/game/battles/actions'
import { getBattleById } from '@/data/battles'
import { getTrainerBattleResultDialogue } from '@/data/battles/trainer-result-dialogue'

export const dynamic = 'force-dynamic'

export default async function BattleEncounterPage() {
  const battleState = await getBattleState()

  if (!battleState) {
    redirect('/game/explore')
  }

  const battleConfig =
    battleState.dynamicBattleConfig || getBattleById(battleState.battleId)
  const dialogue = getTrainerBattleResultDialogue(
    battleConfig,
    battleState.enemyName,
  )
  const initialBattleMeta: BattleResultMeta = {
    battleId: battleState.battleId,
    icon: battleConfig?.icon,
    dynamicOpponent: battleConfig?.dynamicOpponent,
    winMessage: dialogue.winMessage,
    loseMessage: dialogue.loseMessage,
  }

  if (battleState?.status !== 'ongoing') {
    if (
      battleState &&
      (battleState.status === 'won' || battleState.status === 'lost')
    ) {
      return (
        <div className="h-full game-night bg-game-night-canvas text-game-night-ink">
          <BattleErrorBoundary>
            <BattleInterface
              key={battleState.economyActionId || battleState.battleId}
              initialState={battleState}
              initialBattleMeta={initialBattleMeta}
            />
          </BattleErrorBoundary>
        </div>
      )
    }

    redirect('/game/battles')
  }

  return (
    <div className="game-night h-full bg-game-night-canvas text-game-night-ink">
      <BattleErrorBoundary>
        <BattleInterface
          key={battleState.economyActionId || battleState.battleId}
          initialState={battleState}
          initialBattleMeta={initialBattleMeta}
        />
      </BattleErrorBoundary>
    </div>
  )
}
