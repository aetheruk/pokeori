import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { BASE_BATTLE_POWER } from '@/utilities/battle/constants'
import {
  getMovePresentation,
  getMoveTypeSpriteItemId,
} from '@/utilities/pokemon/move-display'
import { ALL_MOVE_DEX_ENTRIES } from '@/utilities/pokemon/movedex'
import MoveDexClient, {
  type MoveDexEffectRole,
  type MoveDexSummaryEntry,
} from './movedex-client'
import type { MoveConfig } from '@/data/moves/types'

function getMoveEffectRoles(move: MoveConfig): MoveDexEffectRole[] {
  const roles: MoveDexEffectRole[] = []
  if (
    move.damage > 0 ||
    move.damageRange ||
    move.damageRule ||
    move.delayedDamage
  )
    roles.push('damage')
  if (
    move.heal ||
    move.healFull ||
    move.weatherHeal ||
    move.absorb ||
    move.partyRevive
  )
    roles.push('healing')
  if (
    move.status ||
    move.additionalStatuses?.length ||
    move.randomStatuses?.options.length ||
    move.secondaryStatuses?.length ||
    move.statusTransfer
  )
    roles.push('status')
  if (
    move.buffs?.length ||
    move.debuffs?.length ||
    move.onUserDamagedSameTurn?.length ||
    move.statStageEffect
  )
    roles.push('setup')
  return roles.length ? roles : ['utility']
}

const MOVE_DEX_SUMMARY_ENTRIES: MoveDexSummaryEntry[] =
  ALL_MOVE_DEX_ENTRIES.map((entry) => ({
    itemId: entry.itemId,
    itemName: entry.item.name,
    moveId: entry.move.id,
    moveName: entry.move.name,
    moveType: entry.moveType,
    stance: entry.move.stance,
    damage: entry.move.damage,
    accuracy: entry.move.accuracy,
    alwaysHits: Boolean(entry.move.alwaysHits),
    basePower:
      entry.move.damage <= 0
        ? 0
        : Math.round(entry.move.damage * BASE_BATTLE_POWER),
    roles: getMoveEffectRoles(entry.move),
    typeSpriteItemId: getMoveTypeSpriteItemId(entry.move),
    summary: getMovePresentation(entry.move).summary,
  }))

export default function MoveDexPage() {
  return (
    <GameDomainGate scope="movedex" skeleton="dex">
      <MoveDexClient entries={MOVE_DEX_SUMMARY_ENTRIES} />
    </GameDomainGate>
  )
}
