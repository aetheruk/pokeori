import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import type { CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import { CoinPusherPrediction } from '@/utilities/research/coin-pusher-timeline'

export type PredictionWorkerRequest =
  | { type: 'init'; board: CoinPusherBoard; settings: CoinPusherSettings }
  | { type: 'next'; drop: number | null; id: number }
  | { type: 'ack'; board: CoinPusherBoard; windows: number }

export type PredictionWorkerResponse = {
  type: 'window'
  id: number
  simulation: ReturnType<CoinPusherPrediction['next']>
}

let predictor: CoinPusherPrediction | undefined
let rebase: ReturnType<CoinPusherPrediction['beginRebase']>
let replayTimer: ReturnType<typeof setTimeout> | undefined

const cancelReplay = () => {
  if (replayTimer !== undefined) clearTimeout(replayTimer)
  replayTimer = undefined
  rebase = undefined
}

const scheduleReplay = () => {
  if (!rebase || replayTimer !== undefined) return
  // Never replay a second of dense contacts in one worker message. Yield
  // after each six-tick window so drop/animation messages can still run.
  replayTimer = setTimeout(() => {
    replayTimer = undefined
    if (!rebase) return
    if (rebase.drops.length) {
      rebase.predictor.next(rebase.drops.shift() ?? null, false)
    }
    if (rebase.drops.length) {
      scheduleReplay()
    } else {
      // Both cursors now represent the same input boundary.
      predictor = rebase.predictor
      rebase = undefined
    }
  }, 0)
}

self.onmessage = (event: MessageEvent<PredictionWorkerRequest>) => {
  const message = event.data
  if (message.type === 'init') {
    cancelReplay()
    predictor = new CoinPusherPrediction(message.board, message.settings)
  } else if (message.type === 'ack') {
    // A newer authoritative checkpoint supersedes any older unfinished replay.
    cancelReplay()
    rebase = predictor?.beginRebase(message.board, message.windows)
    scheduleReplay()
  } else if (predictor) {
    const simulation = predictor.next(message.drop)
    if (rebase) rebase.drops.push(message.drop)
    const response: PredictionWorkerResponse = {
      type: 'window',
      id: message.id,
      simulation,
    }
    self.postMessage(response)
  }
}
