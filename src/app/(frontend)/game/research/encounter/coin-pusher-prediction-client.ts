import type { CoinPusherSettings } from '@/data/games/coin-pusher/types'
import type { CoinPusherBoard } from '@/utilities/research/coin-pusher-simulation'
import type { CoinPusherTimeline } from '@/utilities/research/coin-pusher-protocol'
import { CoinPusherPrediction } from '@/utilities/research/coin-pusher-timeline'
import type {
  PredictionWorkerRequest,
  PredictionWorkerResponse,
} from './coin-pusher-prediction.worker'

type Window = ReturnType<CoinPusherPrediction['next']>

/**
 * Keeps Cannon's contact solver off the rendering thread. A small rolling
 * buffer prevents occasional expensive solves or authoritative replays from
 * starving playback. The fallback still predicts locally if Worker is unavailable.
 */
export class CoinPusherPredictionClient {
  pending: CoinPusherTimeline = []
  private checkpoint: CoinPusherBoard
  private worker?: Worker
  private local?: CoinPusherPrediction
  private prepared: Window[] = []
  private generating = false
  private generation = 0
  private disposed = false

  constructor(
    board: CoinPusherBoard,
    private readonly settings: CoinPusherSettings,
  ) {
    this.checkpoint = board
    try {
      this.worker = new Worker(
        new URL('./coin-pusher-prediction.worker.ts', import.meta.url),
        { type: 'module' },
      )
      this.worker.onmessage = (
        event: MessageEvent<PredictionWorkerResponse>,
      ) => {
        if (this.disposed || event.data.id !== this.generation) return
        this.prepared.push(event.data.simulation)
        this.generating = false
      }
      this.worker.onerror = () => this.activateLocalFallback()
      this.post({ type: 'init', board, settings })
    } catch {
      this.activateLocalFallback()
    }
  }

  private post(message: PredictionWorkerRequest) {
    this.worker?.postMessage(message)
  }

  private activateLocalFallback() {
    if (this.disposed) return
    this.worker?.terminate()
    this.worker = undefined
    this.local = new CoinPusherPrediction(this.checkpoint, this.settings)
    let last: Window | undefined
    for (const drop of this.pending) last = this.local.next(drop)
    if (this.generating && last) this.prepared.push(last)
    this.generating = false
  }

  get backend() {
    return this.worker ? 'worker' : 'local'
  }

  get canPrepare() {
    return (
      !this.disposed &&
      !this.generating &&
      this.prepared.length < (this.worker ? 2 : 1)
    )
  }

  prepare(drop: number | null) {
    if (!this.canPrepare) return
    this.pending.push(drop)
    this.generating = true
    const id = ++this.generation
    if (this.local) {
      this.prepared.push(this.local.next(drop))
      this.generating = false
    } else {
      this.post({ type: 'next', drop, id })
    }
  }

  consume(): Window | undefined {
    return this.prepared.shift()
  }

  acknowledge(board: CoinPusherBoard, windows: number) {
    this.checkpoint = board
    this.pending = this.pending.slice(windows)
    if (this.local) this.local.acknowledge(board, windows)
    else this.post({ type: 'ack', board, windows })
  }

  reset(board: CoinPusherBoard) {
    this.generation++
    this.prepared = []
    this.generating = false
    this.pending = []
    this.checkpoint = board
    if (this.local) this.local = new CoinPusherPrediction(board, this.settings)
    else this.post({ type: 'init', board, settings: this.settings })
  }

  dispose() {
    this.disposed = true
    this.worker?.terminate()
    this.worker = undefined
  }
}
