import type { RockTunnelEchoPosition } from '@/data/games/rock-tunnel-echo-map/types'

export function getEchoMapTileLight(
  tile: RockTunnelEchoPosition,
  player: RockTunnelEchoPosition,
  {
    introBlocksMap,
    revealActive,
    light = false,
  }: { introBlocksMap: boolean; revealActive: boolean; light?: boolean },
): 0 | 0.5 | 1 {
  if (introBlocksMap) return 0
  const distance = Math.max(Math.abs(tile.x - player.x), Math.abs(tile.y - player.y))
  if (revealActive || distance === 0) return 1
  return light && distance === 1 ? 0.5 : 0
}
