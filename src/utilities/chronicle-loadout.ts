import type { ExpeditionChronicleConfig } from '@/data/expeditions/types'

/** Only the active Chronicle step may override the historical viewpoint or loaned supplies. */
export function resolveChronicleActivityLoadout(
  chronicle: ExpeditionChronicleConfig,
  activityId: string,
): ExpeditionChronicleConfig {
  const loadout = chronicle.activityLoadouts?.[activityId]
  if (!loadout) return chronicle
  return {
    ...chronicle,
    playerName: loadout.playerName ?? chronicle.playerName,
    playerIcon: loadout.playerIcon ?? chronicle.playerIcon,
    playerIconId: loadout.playerIconId ?? chronicle.playerIconId,
    playerTitle: loadout.playerTitle ?? chronicle.playerTitle,
    battleTeam: loadout.battleTeam ?? chronicle.battleTeam,
    battleItems: loadout.battleItems ?? chronicle.battleItems,
    balls: loadout.balls ?? chronicle.balls,
  }
}
