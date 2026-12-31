/**
 * Tuning shared by the lightweight renderer and the authoritative/predicted
 * physics. At full retraction the shelf retains substantially more room for staggered coins.
 */
export const COIN_PUSHER_CABINET = {
  // Rear pegboard moved back, so even full retraction leaves two coin rows.
  deckBackZ: -2.4,
  backWallFrontZ: -2.15,
  deflectorGlassZ: -1.86,
  dropZ: -2.02,
  dropY: 4.55,
  pins: [
    { y: 3.85, xs: [-2.2, -1.1, 0, 1.1, 2.2] },
    { y: 3.05, xs: [-1.65, -0.55, 0.55, 1.65] },
  ],
  pusherRetractedZ: -0.66,
  pusherExtendedZ: 0.7,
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
