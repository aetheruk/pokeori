import 'server-only'
import {
  latency,
  LOAD_TEST_THINK_MS,
  LOAD_TEST_MAX_IN_FLIGHT,
  selectAction,
  type LoadAction,
  type LoadLayer,
  type LoadSnapshot,
  type LoadTestConfig,
} from './model'

export type Measure = <T>(
  layer: LoadLayer,
  task: () => Promise<T> | T,
) => Promise<T>
export type LoadWorkload = (
  actor: number,
  action: LoadAction,
  measure: Measure,
) => Promise<void>
/** Never move a scheduled action forward to the run deadline. */
export function nextActionStart(actionStart: number, thinkMs: number, deadline: number): number | null {
  const next = actionStart + thinkMs
  return next < deadline ? next : null
}

/** One paced worker per synthetic player; all workers drain before cleanup. */
export async function runLoadTest(
  config: LoadTestConfig,
  workload: LoadWorkload,
  report: (snapshot: LoadSnapshot) => void,
  shouldStop: () => Promise<boolean>,
  options: {
    thinkMs?: number
    durationMs?: number
    sampleMs?: number
    maxInFlight?: number
  } = {},
): Promise<{ reason: string; sample: LoadSnapshot }> {
  const thinkMs = options.thinkMs ?? LOAD_TEST_THINK_MS
  const durationMs = options.durationMs ?? config.seconds * 1000
  const sampleMs = options.sampleMs ?? 1000
  const maxInFlight = options.maxInFlight ?? LOAD_TEST_MAX_IN_FLIGHT
  const started = performance.now()
  const deadline = started + durationMs
  const cpuStart = process.cpuUsage()
  const samples: Record<LoadLayer, number[]> = {
    action: [],
    mongo: [],
    redis: [],
    battle: [],
  }
  const errors: Record<LoadLayer, number> = {
    action: 0,
    mongo: 0,
    redis: 0,
    battle: 0,
  }
  let active = 0,
    peak = 0,
    completed = 0,
    failed = 0
  let loopDelay = 0,
    lastTick = started
  let reason = 'Completed'
  let stopped = false
  const slow: number[] = []
  const waiters = new Set<() => void>()
  async function waitUntil(target: number) {
    // Timers can fire fractionally early; always re-check the monotonic clock.
    while (!stopped && performance.now() < target) {
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer)
          waiters.delete(wake)
          resolve()
        }
        const timer = setTimeout(wake, Math.max(1, Math.ceil(target - performance.now())))
        waiters.add(wake)
      })
    }
  }
  function stop(message: string) {
    if (!stopped) {
      stopped = true
      reason = message
      // Wake idle workers immediately, but let launched actions drain normally.
      for (const wake of waiters) wake()
    }
  }
  const measure: Measure = async (layer, task) => {
    const start = performance.now()
    try {
      return await task()
    } catch (error) {
      errors[layer]++
      throw error
    } finally {
      const ms = performance.now() - start
      // Inputs and pacing cap total events; keep a defensive upper bound.
      if (samples[layer].length < 40_000) samples[layer].push(ms)
      if (layer === 'action') {
        slow.push(ms)
        if (slow.length > 8) slow.shift()
        if (slow.filter((n) => n > 2000).length >= 4)
          stop('Safety stop: sustained action latency above 2 seconds')
      }
    }
  }
  function snapshot(): LoadSnapshot {
    const elapsed = Math.max(1, performance.now() - started)
    const cpu = process.cpuUsage(cpuStart)
    const mem = process.memoryUsage()
    return {
      elapsed: elapsed / 1000,
      active,
      peak,
      completed,
      failed,
      actionsPerSecond: completed / (elapsed / 1000),
      cpuPercent: (cpu.user + cpu.system) / (elapsed * 10),
      rssMb: mem.rss / 1048576,
      heapMb: mem.heapUsed / 1048576,
      loopDelayMs: loopDelay,
      layers: {
        action: latency(samples.action, errors.action),
        mongo: latency(samples.mongo, errors.mongo),
        redis: latency(samples.redis, errors.redis),
        battle: latency(samples.battle, errors.battle),
      },
    }
  }
  let monitoring = false
  const timer = setInterval(async () => {
    const now = performance.now()
    loopDelay = Math.max(0, now - lastTick - sampleMs)
    lastTick = now
    if (loopDelay > 1000)
      stop('Safety stop: application event loop delayed by over 1 second')
    report(snapshot())
    if (monitoring || stopped) return
    monitoring = true
    try {
      if (await shouldStop()) stop('Stopped by administrator')
    } catch {
      stop('Safety stop: control connection unavailable')
    } finally {
      monitoring = false
    }
  }, sampleMs)
  try {
    if (await shouldStop()) stop('Stopped by administrator')
    await Promise.all(
      Array.from({ length: config.users }, async (_, actor) => {
        // Spread initial users over a full think interval, not a synchronized burst.
        await waitUntil(started + (Math.min(thinkMs, durationMs) * actor) / config.users)
        let step = 0
        while (!stopped && performance.now() < deadline) {
          if (active >= maxInFlight) {
            stop(`Safety stop: ${maxInFlight} actions in flight (concurrency ceiling)`)
            break
          }
          const actionStart = performance.now()
          active++
          peak = Math.max(peak, active)
          try {
            await measure('action', () =>
              workload(
                actor,
                selectAction(config.profile, actor, step++),
                measure,
              ),
            )
            completed++
          } catch {
            failed++
            if (failed >= 3) stop('Safety stop: three failed actions')
          } finally {
            active--
          }
          const next = nextActionStart(actionStart, thinkMs, deadline)
          if (stopped || next === null) break
          await waitUntil(next)
        }
      }),
    )
    // Keep the planned measurement window even if the last scheduled action
    // finishes early. An overload stop wakes sleepers and ends after draining.
    if (!stopped) await waitUntil(deadline)
  } finally {
    clearInterval(timer)
  }
  return { reason, sample: snapshot() }
}
