import { type Histogram, type Metric, recordDuration } from '@/utilities/performance-samples'

const tabs = new Map<string, [Metric, string]>([
  ['/game/explore', ['tabExplore', '[data-explore-ready="true"]']],
  ['/game/pokemon', ['tabBox', '[data-box-ready="true"]']],
  ['/game/inventory', ['tabInventory', '[data-inventory-ready="true"]']],
])

export function monitorPerformance() {
  let batch: Histogram = {}
  const observe = (metric: Metric, ms: number) => {
    if (!document.hidden) recordDuration(batch, metric, ms)
  }
  const flush = () => {
    if (!Object.keys(batch).length) return
    const body = JSON.stringify(batch)
    batch = {}
    void fetch('/api/game/performance', {
      method: 'POST', body, keepalive: true, credentials: 'same-origin',
      referrerPolicy: 'no-referrer', headers: { 'content-type': 'application/json' },
    }).catch(() => {})
  }

  // Watch only while a measured navigation is outstanding. Wait for the
  // destination content and one paint opportunity, including cached revisits.
  let cancelNavigation = () => {}
  const timeNavigation = (path: string, started: number, cold = false) => {
    cancelNavigation()
    const tab = tabs.get(path)
    if (!tab || document.hidden) return
    const [metric, selector] = tab
    let frame = 0
    const ready = () => location.pathname === path && document.querySelector(selector)?.getClientRects().length
    const check = () => {
      if (frame || !ready()) return
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = 0
          if (!ready()) return
          observe(cold ? 'openExplore' : metric, performance.now() - started)
          cancelNavigation()
        })
      })
    }
    const watcher = new MutationObserver(check)
    const timeout = window.setTimeout(() => cancelNavigation(), 30_000)
    cancelNavigation = () => {
      clearTimeout(timeout)
      cancelAnimationFrame(frame)
      watcher.disconnect()
    }
    watcher.observe(document.body, {
      subtree: true, childList: true,
      attributeFilter: ['data-explore-ready', 'data-inventory-ready', 'data-box-ready', 'aria-current'],
    })
    check()
  }

  const click = (event: MouseEvent) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (!(event.target instanceof Element)) return
    const link = event.target.closest<HTMLAnchorElement>('nav[aria-label="Game sections"] a')
    if (link && link.origin === location.origin && link.pathname !== location.pathname) {
      timeNavigation(link.pathname, performance.now())
    }
  }
  const onSetup = (event: Event) => observe('arcadeSetup', (event as CustomEvent<number>).detail)
  const observers: PerformanceObserver[] = []
  for (const type of ['resource', 'longtask', 'event']) {
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes(type)) continue
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (type === 'resource') {
          if (entry.name.split('?')[0] === `${location.origin}/api/game/sync`) observe('sync', entry.duration)
        } else if (type === 'longtask') observe('longTask', entry.duration)
        else if ((entry as PerformanceEventTiming).interactionId) observe('interactionEvent', entry.duration)
      }
    })
    observer.observe({ type, ...(type === 'event' ? { durationThreshold: 16 } : {}) })
    observers.push(observer)
  }

  // Sample the first ten visible seconds of each battle without updating React.
  let battleFrame = 0
  const route = (path: string) => {
    cancelAnimationFrame(battleFrame)
    if (document.hidden) return
    const tcg = path === '/game/games/tcg-battle'
    if (!tcg && !path.startsWith('/game/battles/encounter')) return
    const start = performance.now()
    let last = 0
    const frame = (now: number) => {
      if (last) observe(tcg ? 'tcgFrame' : 'battleFrame', now - last)
      last = now
      if (now - start < 10_000) battleFrame = requestAnimationFrame(frame)
    }
    battleFrame = requestAnimationFrame(frame)
  }
  const visibility = () => {
    if (document.hidden) {
      cancelNavigation()
      cancelAnimationFrame(battleFrame)
      flush()
    } else route(location.pathname)
  }

  if (location.pathname === '/game/explore' && performance.getEntriesByType('navigation')[0]?.name === location.href) {
    timeNavigation(location.pathname, 0, true)
  }
  route(location.pathname)
  const interval = window.setInterval(flush, 60_000)
  document.addEventListener('click', click, true)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pokeori:arcade-setup', onSetup)
  return {
    route,
    stop() {
      clearInterval(interval)
      cancelNavigation()
      cancelAnimationFrame(battleFrame)
      observers.forEach(observer => observer.disconnect())
      document.removeEventListener('click', click, true)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pokeori:arcade-setup', onSetup)
    },
  }
}
