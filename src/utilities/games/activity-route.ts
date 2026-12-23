import type { GameType } from '@/data/games'

export function getGameActivityRoute(gameType: GameType): string {
  return gameType === 'field-observation'
    ? '/game/field-research'
    : `/game/games/${gameType}`
}
