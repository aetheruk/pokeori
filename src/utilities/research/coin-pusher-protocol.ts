/** One 1/6-second local simulation window, with at most one aimed drop. */
export const COIN_PUSHER_WINDOW_TICKS = 6
export const COIN_PUSHER_SYNC_WINDOWS = 8
// Allow a catch-up batch after a slow response, without increasing the
// normal 8-window paid / 12-window idle cadence or server elapsed-time lead.
export const COIN_PUSHER_IDLE_SYNC_WINDOWS = 12
export const COIN_PUSHER_MAX_WINDOWS = 24
export const COIN_PUSHER_MAX_PENDING_WINDOWS = 60

export type CoinPusherTimeline = (number | null)[]

/** No client-provided board, reward, elapsed time or RNG is accepted. */
export function isCoinPusherTimeline(
  timeline: unknown,
  drops: unknown,
): timeline is CoinPusherTimeline {
  if (
    !Array.isArray(timeline) ||
    timeline.length < 1 ||
    timeline.length > COIN_PUSHER_MAX_WINDOWS ||
    !Array.isArray(drops)
  )
    return false
  if (
    timeline.some(
      (x) =>
        x !== null &&
        (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1),
    )
  )
    return false
  const actual = timeline.filter((x) => x !== null)
  return (
    actual.length === drops.length && actual.every((x, i) => x === drops[i])
  )
}
