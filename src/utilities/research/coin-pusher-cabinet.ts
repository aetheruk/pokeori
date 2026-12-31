/**
 * Tuning shared by the lightweight renderer and the authoritative/predicted
 * physics. At full retraction the shelf retains substantially more room for staggered coins.
 */
export const COIN_PUSHER_CABINET = {
  pusherRetractedZ: -0.86,
  pusherExtendedZ: 0.82,
  payoutLipDepth: 0.24,
  payoutLipRise: 0.025,
  payoutLipThickness: 0.05,
} as const

/** Thin sloped brass ridge. Its top starts flush with the deck and rises toward
 * the front, so a coin needs pressure to crest it rather than hitting a wall. */
export function getCoinPusherPayoutLip(deckTopY: number, deckFrontZ: number) {
  const {
    payoutLipDepth: depth,
    payoutLipRise: rise,
    payoutLipThickness: thickness,
  } = COIN_PUSHER_CABINET
  const slope = Math.atan2(rise, depth)
  return {
    depth,
    rise,
    thickness,
    length: Math.hypot(depth, rise),
    rotationX: -slope,
    centerY: deckTopY + rise / 2 - (thickness / 2) * Math.cos(slope),
    centerZ: deckFrontZ - depth / 2 + (thickness / 2) * Math.sin(slope),
  }
}
