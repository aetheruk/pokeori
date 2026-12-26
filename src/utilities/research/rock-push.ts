import type {
  RockPushGameConfig,
  RockPushPrizeSquare,
  RockPushPosition,
  RockPushScreenConfig,
  RockPushTeleporter,
  RockPushExit,
} from '@/data/games/rock-push/types'
import type { LocationReward } from '@/data/types'

export const getRockPushPositionKey = (position: RockPushPosition) =>
  `${position.x},${position.y}`

export const getRockPushPrizeId = (prize: RockPushPrizeSquare, index: number) =>
  prize.id || `prize-${index}`

export const getRockPushScopedPrizeId = (
  prize: RockPushPrizeSquare,
  index: number,
  screenId?: string,
) => {
  const prizeId = getRockPushPrizeId(prize, index)
  return screenId ? `${screenId}:${prizeId}` : prizeId
}

export const getRockPushPrizeReward = (
  prize: RockPushPrizeSquare,
): LocationReward => {
  if (prize.reward) return { ...prize.reward, dropChance: 100 }

  return {
    type: 'item',
    targetId: prize.itemId,
    quantity: prize.quantity || 1,
    dropChance: 100,
  }
}

export const getRockPushPrizeRewards = (prize: RockPushPrizeSquare): LocationReward[] => [
  getRockPushPrizeReward(prize),
  ...(prize.bonusRewards || []).map((reward) => ({ ...reward, dropChance: 100 })),
]

export function getCollectedRockPushPrizeRewards(
  settings: Pick<RockPushGameConfig['settings'], 'prizes' | 'screens'>,
  collectedPrizeIds: readonly string[],
): LocationReward[] {
  const collected = new Set(collectedPrizeIds)
  const rewardsFor = (prizes: RockPushPrizeSquare[] = [], screenId?: string) =>
    prizes.flatMap((prize, index) =>
      collected.has(getRockPushScopedPrizeId(prize, index, screenId))
        ? getRockPushPrizeRewards(prize)
        : [],
    )
  return [
    ...rewardsFor(settings.prizes),
    ...(settings.screens || []).flatMap((screen) => rewardsFor(screen.prizes, screen.id)),
  ]
}


/** Shared client/replay rule: only an outward step exactly at an authored side
 * doorway can leave the logical grid. Walking along that edge is ordinary movement.
 */
export function getRockPushSidePassage(
  screen: Pick<RockPushScreenConfig, 'winTiles' | 'teleporters'>,
  player: RockPushPosition,
  dx: number,
  dy: number,
  size: number,
): { kind: 'goal'; exit: RockPushExit } | { kind: 'teleporter'; exit: RockPushTeleporter } | undefined {
  if (dy !== 0 || player.y <= 0 || player.y >= size) return undefined
  const side = dx === -1 && player.x === 0 ? 'left' : dx === 1 && player.x === size - 1 ? 'right' : undefined
  if (!side) return undefined
  const matches = (exit: RockPushExit) =>
    exit.wallSide === side && exit.x === player.x && exit.y === player.y
  const goal = screen.winTiles?.find(matches)
  if (goal) return { kind: 'goal', exit: goal }
  const portal = screen.teleporters?.find(matches)
  if (portal) return { kind: 'teleporter', exit: portal }
}
