// Wait for the previous request to settle before scheduling another. A
// foreground transition during a request queues just one immediate follow-up.
export function visiblePoll(
  request: () => Promise<undefined | 'stop'>,
  initialMs: number,
  delay: (attempt: number) => number,
) {
  let stopped = false
  let busy = false
  let pending = false
  let attempts = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function schedule(ms: number) {
    clearTimeout(timer)
    if (stopped || document.hidden) return
    if (busy) { pending = true; return }
    timer = setTimeout(tick, ms)
  }
  async function tick() {
    if (stopped || document.hidden || busy) return
    busy = true
    try {
      if (await request() === 'stop') stop()
    } catch {
      // A transient disconnection shouldn't leave a waiting screen stuck.
    } finally {
      busy = false
      schedule(pending ? 0 : delay(++attempts))
      pending = false
    }
  }
  function visibility() {
    attempts = 0
    schedule(0)
  }
  function stop() {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', visibility)
  }
  document.addEventListener('visibilitychange', visibility)
  schedule(initialMs)
  return stop
}
