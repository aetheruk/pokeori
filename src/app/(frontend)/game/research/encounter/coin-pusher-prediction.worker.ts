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
self.onmessage = (event: MessageEvent<PredictionWorkerRequest>) => {
  const message = event.data
  if (message.type === 'init') {
    predictor = new CoinPusherPrediction(message.board, message.settings)
  } else if (message.type === 'ack') {
    predictor?.acknowledge(message.board, message.windows)
  } else if (predictor) {
    const response: PredictionWorkerResponse = {
      type: 'window',
      id: message.id,
      simulation: predictor.next(message.drop),
    }
    self.postMessage(response)
  }
}
