import 'server-only'
import type { Payload } from 'payload'
import { latency, type MongoDiagnostics } from './model'

type Client = ReturnType<Payload['db']['connection']['getClient']>
type Timing = { durationMS: number }
type CommandTiming = { commandName: string; duration: number }
type Bucket = { values: number[]; errors: number }
const bucket = (): Bucket => ({ values: [], errors: 0 })
const MAX_SAMPLES = 80_000

/** Native driver timings, taken only during an authorized capacity run.
 * A shared pool includes concurrent app traffic. No command, reply, user ID,
 * connection address or error details are recorded; just numeric aggregates.
 */
export function startMongoDiagnostics(client: Client) {
  const checkout = bucket()
  const reads = bucket()
  const writes = bucket()
  const commits = bucket()
  let pending = 0
  let peakPending = 0
  let stopped = false
  const checkoutStarted = () => {
    pending++
    peakPending = Math.max(peakPending, pending)
  }
  const record = (target: Bucket, ms: number, failed: boolean) => {
    if (Number.isFinite(ms) && ms >= 0 && target.values.length < MAX_SAMPLES)
      target.values.push(ms)
    if (failed) target.errors++
  }
  const checkedOut = (event: Timing) => {
    pending = Math.max(0, pending - 1)
    record(checkout, event.durationMS, false)
  }
  const checkoutFailed = (event: Timing) => {
    pending = Math.max(0, pending - 1)
    record(checkout, event.durationMS, true)
  }
  const command = (event: CommandTiming, failed: boolean) => {
    const target =
      event.commandName === 'commitTransaction' ? commits :
      ['find', 'getMore', 'aggregate', 'count', 'distinct'].includes(event.commandName) ? reads :
      ['insert', 'update', 'delete', 'findAndModify', 'bulkWrite'].includes(event.commandName) ? writes :
      undefined
    if (target) record(target, event.duration, failed)
  }
  const succeeded = (event: CommandTiming) => command(event, false)
  const failed = (event: CommandTiming) => command(event, true)
  client.on('connectionCheckOutStarted', checkoutStarted)
  client.on('connectionCheckedOut', checkedOut)
  client.on('connectionCheckOutFailed', checkoutFailed)
  client.on('commandSucceeded', succeeded)
  client.on('commandFailed', failed)
  const snapshot = (): MongoDiagnostics => ({
    maxPoolSize: client.options.maxPoolSize,
    waitQueueTimeoutMs: client.options.waitQueueTimeoutMS,
    peakPendingCheckouts: peakPending,
    checkout: latency(checkout.values, checkout.errors),
    reads: latency(reads.values, reads.errors),
    writes: latency(writes.values, writes.errors),
    commits: latency(commits.values, commits.errors),
  })
  const stop = () => {
    if (stopped) return
    stopped = true
    client.off('connectionCheckOutStarted', checkoutStarted)
    client.off('connectionCheckedOut', checkedOut)
    client.off('connectionCheckOutFailed', checkoutFailed)
    client.off('commandSucceeded', succeeded)
    client.off('commandFailed', failed)
  }
  return { snapshot, stop }
}
