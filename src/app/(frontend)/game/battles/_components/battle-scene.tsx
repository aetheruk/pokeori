import { BattleMoveAnimationOverlay } from './battle-move-animation-overlay'
import type { BattleState } from '@/utilities/battle/types'
import type { AnimationState } from '@/utilities/battle/engine/types'
import type { DoublesTarget } from '@/utilities/battle/doubles-state'
import { BattleHeader } from './battle-header'
import { PokemonSpriteDisplay } from './pokemon-sprite-display'
import { DoubleBattleScene } from './double-battle-scene'

interface BattleSceneProps {
  battleState: BattleState
  anim: AnimationState
  isWaitingForOpponent?: boolean
  selectedDoublesSlot?: 0 | 1
  selectedDoublesTarget?: DoublesTarget
  onChooseDoublesTarget?: (target: DoublesTarget) => void
  selectableDoublesSlots?: (0 | 1)[]
  onChooseDoublesActor?: (slot: 0 | 1) => void
  disableDoublesTargetSelection?: boolean
  hidePlayer?: boolean
  playerHasTeraEffect?: boolean
  playerHasZPowerEffect?: boolean
  enemyHasTeraEffect?: boolean
  enemyHasZPowerEffect?: boolean
}

export function BattleScene({
  battleState,
  anim,
  isWaitingForOpponent = false,
  selectedDoublesSlot = 0,
  selectedDoublesTarget,
  onChooseDoublesTarget,
  selectableDoublesSlots,
  onChooseDoublesActor,
  disableDoublesTargetSelection = false,
  hidePlayer = false,
  playerHasTeraEffect,
  playerHasZPowerEffect,
  enemyHasTeraEffect,
  enemyHasZPowerEffect,
}: BattleSceneProps) {
  if (battleState.format === 'double')
    return (
      <DoubleBattleScene
        state={battleState}
        anim={anim}
        isWaitingForOpponent={isWaitingForOpponent}
        selectedSlot={selectedDoublesSlot}
        selectedTarget={selectedDoublesTarget}
        onChooseTarget={onChooseDoublesTarget}
        selectablePlayerSlots={selectableDoublesSlots}
        onChooseActor={onChooseDoublesActor}
        disableTargetSelection={disableDoublesTargetSelection}
      />
    )
  const activePlayerMon = battleState.playerTeam[battleState.activePlayerIndex]
  const activeEnemyMon = battleState.enemyTeam[battleState.activeEnemyIndex]

  if (!activePlayerMon || !activeEnemyMon) return null

  return (
    <div className="relative flex min-h-0 flex-[36] flex-col items-center justify-center bg-game-night-surface p-4">
      <BattleMoveAnimationOverlay state={battleState} animation={anim.moveAnimation} />
      <BattleHeader
        battleState={battleState}
        activePlayerMon={activePlayerMon}
        activeEnemyMon={activeEnemyMon}
        isWaitingForOpponent={isWaitingForOpponent}
      />
      <PokemonSpriteDisplay
        activePlayerMon={activePlayerMon}
        activeEnemyMon={activeEnemyMon}
        {...anim}
        playerHasTeraEffect={
          playerHasTeraEffect ?? !!activePlayerMon.teraTypeOverride
        }
        playerHasZPowerEffect={
          playerHasZPowerEffect ?? !!activePlayerMon.zMoveReady
        }
        playerTeraType={activePlayerMon.teraTypeOverride}
        enemyHasTeraEffect={
          enemyHasTeraEffect ?? !!activeEnemyMon.teraTypeOverride
        }
        enemyHasZPowerEffect={
          enemyHasZPowerEffect ?? !!activeEnemyMon.zMoveReady
        }
        enemyTeraType={activeEnemyMon.teraTypeOverride}
        hidePlayer={hidePlayer}
      />
    </div>
  )
}
