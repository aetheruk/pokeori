import { rockSmashGames } from '@/data/games/rock-smash'

/**
 * Called inside the normal capture settlement. The caller records the win
 * in the same transaction that will evaluate and grant the authored rewards.
 */
export async function getRockSmashCaptureRewards(
  rockSmashGameId: string | undefined,
  caught: boolean,
  recordWin: (gameId: string) => Promise<unknown>,
) {
  if (!caught || !rockSmashGameId) return []

  const game = rockSmashGames.find(({ id }) => id === rockSmashGameId)
  if (!game) return []

  await recordWin(game.id)
  return game.rewards ?? []
}
