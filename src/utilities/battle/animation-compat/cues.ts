import type { BattlePresentationEvent, BattleStance } from '../types'
export type AnimationCue = {
  actorSide: 'player' | 'enemy'
  actorIndex: number
  targetSide: 'player' | 'enemy'
  targetIndex: number
  moveId?: string
  attackType?: string
  stance?: BattleStance
}
export function attackAnimationCues(
  events: Extract<BattlePresentationEvent, { type: 'attack' }>[],
): AnimationCue[] {
  return events
    .filter(
      (e) =>
        e.animateActor !== false &&
        !e.visualMissed &&
        (e.moveId || e.attackType),
    )
    .map((e) => ({
      actorSide: e.actorSide,
      actorIndex: e.actorIndex,
      targetSide: e.visualTargetSelf ? e.actorSide : e.targetSide,
      targetIndex: e.visualTargetSelf ? e.actorIndex : e.targetIndex,
      moveId: e.moveId,
      attackType: e.attackType,
      stance: e.stance,
    }))
}

/** Map the authored hit to the existing HP-impact window without slowing turns. */
export function frameAtBattleTime(
  progress: number,
  frames: number,
  impactFrame: number,
): number {
  const hit = Math.min(frames * 0.9, Math.max(frames * 0.1, impactFrame))
  const p = Math.min(1, Math.max(0, progress))
  const impactTime = 300 / 700
  return p < impactTime
    ? (hit * p) / impactTime
    : hit + ((frames - hit) * (p - impactTime)) / (1 - impactTime)
}
