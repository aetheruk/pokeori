import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import {
  advanceCoinPusher,
  type CoinPusherBoard,
} from './coin-pusher-simulation'

import {
  COIN_PUSHER_WINDOW_TICKS,
  isCoinPusherTimeline,
  type CoinPusherTimeline,
} from './coin-pusher-protocol'

/** The same fixed windows are replayed independently against a trusted board.
 * Before the first paid drop, idle windows cannot award anything.
 * Server-only random rolls decide new prize capsules. */
export function advanceCoinPusherTimeline(
  board: CoinPusherBoard,
  settings: CoinPusherSettings,
  timeline: CoinPusherTimeline,
  random: () => number,
  alreadyPaid: boolean,
) {
  const drops = timeline.filter((x): x is number => x !== null)
  if (!isCoinPusherTimeline(timeline, drops))
    throw new Error('Invalid coin pusher timeline')
  let coinsWon = 0
  let coinPayout = 0
  const prizesWon: string[] = []
  let sideLosses = 0
  let hasMotion = false
  let paid = alreadyPaid
  for (const drop of timeline) {
    const next = advanceCoinPusher(
      board,
      settings,
      drop === null ? [] : [drop],
      random,
      COIN_PUSHER_WINDOW_TICKS,
      'authoritative',
    )
    board = next.board
    paid ||= drop !== null
    if (paid) {
      coinsWon += next.coinsWon
      coinPayout += next.coinPayout
      prizesWon.push(...next.prizesWon)
    }
    sideLosses += next.sideLosses
    hasMotion = next.hasMotion
  }
  // Hybrid clients already played these windows. Only the trusted checkpoint
  // and settled account changes need to cross the network.
  return {
    board,
    coinsWon,
    coinPayout,
    prizesWon,
    sideLosses,
    hasMotion,
    frames: [],
  }
}

/** A browser-only speculative cursor. Never supplies payout amounts to the API. */
export class CoinPusherPrediction {
  board: CoinPusherBoard
  pending: CoinPusherTimeline = []
  private checkpoints: CoinPusherBoard[] = []
  constructor(
    board: CoinPusherBoard,
    private readonly settings: CoinPusherSettings,
  ) {
    this.board = board
  }

  next(drop: number | null, captureFrames = true) {
    const startBoard = this.board
    const simulation = advanceCoinPusher(
      startBoard,
      this.settings,
      drop === null ? [] : [drop],
      () => 0.5,
      COIN_PUSHER_WINDOW_TICKS,
      'prediction',
      captureFrames,
    )
    this.board = simulation.board
    this.pending.push(drop)
    this.checkpoints.push(this.board)
    return { startBoard, ...simulation }
  }

  /** Retain input made during network latency and replay it over the verified
   * checkpoint. Client-only predictions are never credited as winnings. */
  acknowledge(board: CoinPusherBoard, windows: number) {
    const outstanding = this.pending.slice(windows)
    const checkpoint = this.checkpoints[windows - 1]
    if (checkpoint && JSON.stringify(checkpoint) === JSON.stringify(board)) {
      this.pending = outstanding
      this.checkpoints = this.checkpoints.slice(windows)
      if (!outstanding.length) this.board = board
      return
    }
    this.pending = []
    this.checkpoints = []
    this.board = board
    for (const drop of outstanding) this.next(drop, false)
  }
}
