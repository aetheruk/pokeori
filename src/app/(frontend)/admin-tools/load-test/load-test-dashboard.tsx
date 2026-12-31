'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  LOAD_TEST_MAX_USERS,
  LOAD_TEST_USER_PRESETS,
  LOAD_TEST_MAX_SECONDS,
  LOAD_TEST_BOX_SIZE,
  type LoadEvent,
  type LoadProfile,
  type LoadSnapshot,
} from '@/utilities/admin-load-test/model'

const profileOptions: { id: LoadProfile; title: string; detail: string }[] = [
  {
    id: 'mixed',
    title: 'Mixed players',
    detail: 'Browsing, actions and battle turns',
  },
  {
    id: 'browse',
    title: 'Browsing',
    detail: 'Account, inventory and Box reads',
  },
  {
    id: 'gameplay',
    title: 'Gameplay actions',
    detail: 'Mongo transactions and Redis sessions',
  },
  {
    id: 'battle',
    title: 'Battling',
    detail: 'Real non-persistent AI battle turns',
  },
]
const field =
  'min-h-11 w-full rounded-md border border-game-border-strong bg-game-surface px-3 py-2 text-game-ink focus-visible:ring-2 focus-visible:ring-game-teal'
const panel = 'rounded-xl border border-game-border bg-game-surface p-4 sm:p-5'
const endpoint = '/api/admin/load-test'
const requestHeaders = {
  'Content-Type': 'application/json',
  'x-pokeori-load-test': '1',
}
const format = (value: number | null | undefined, suffix = '') =>
  value == null ? '—' : Math.round(value).toLocaleString() + suffix

function Metric({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail?: string
}) {
  return (
    <div className={panel}>
      <p className="text-sm font-semibold text-game-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-xs text-game-muted">{detail}</p>}
    </div>
  )
}

export default function LoadTestDashboard() {
  const [users, setUsers] = useState(5)
  const [seconds, setSeconds] = useState(15)
  const [profile, setProfile] = useState<LoadProfile>('mixed')
  const [confirmed, setConfirmed] = useState(false)
  const [running, setRunning] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [status, setStatus] = useState('Ready')
  const [runId, setRunId] = useState<string | null>(null)
  const [setupMs, setSetupMs] = useState<number | null>(null)
  const [sample, setSample] = useState<LoadSnapshot | null>(null)
  const [history, setHistory] = useState<LoadSnapshot[]>([])
  const [cleanupOk, setCleanupOk] = useState<boolean | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [reportConfig, setReportConfig] = useState({ users, seconds, profile })

  useEffect(() => () => abortRef.current?.abort(), [])

  async function start() {
    if (abortRef.current || !confirmed) return
    const abort = new AbortController()
    abortRef.current = abort
    setRunning(true)
    setStopping(false)
    setStatus('Connecting…')
    setSample(null)
    setHistory([])
    setCleanupOk(null)
    setSetupMs(null)
    setRunId(null)
    setReportConfig({ users, seconds, profile })
    let finished = false
    function accept(event: LoadEvent) {
      switch (event.type) {
        case 'preparing':
          setStatus('Preparing isolated data…')
          setRunId(event.runId)
          break
        case 'started':
          setStatus('Running')
          setSetupMs(event.setupMs)
          break
        case 'sample':
          setSample(event.sample)
          setHistory((prev) => [...prev, event.sample].slice(-60))
          break
        case 'finished':
          finished = true
          setStatus(event.reason)
          setSample(event.sample)
          setHistory((prev) => [...prev, event.sample].slice(-60))
          setCleanupOk(event.cleanupOk)
          break
        case 'error':
          finished = true
          setStatus(event.message)
          break
      }
    }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: requestHeaders,
        signal: abort.signal,
        body: JSON.stringify({ users, seconds, profile, confirmed }),
        cache: 'no-store',
      })
      if (!response.ok || !response.body) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error || 'Unable to start load test')
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''
          for (const line of lines) if (line.trim()) accept(JSON.parse(line))
        }
        buffer += decoder.decode()
        if (buffer.trim()) accept(JSON.parse(buffer))
        if (!finished)
          setStatus(
            'Connection ended before confirmation. The bounded test will stop automatically.',
          )
      } finally {
        reader.releaseLock()
      }
    } catch (err) {
      if (!abort.signal.aborted)
        setStatus(
          err instanceof Error ? err.message : 'Load test request failed',
        )
    } finally {
      if (abortRef.current === abort) abortRef.current = null
      setRunning(false)
      setStopping(false)
      setConfirmed(false)
    }
  }

  async function stop() {
    if (!runId || stopping) return
    setStopping(true)
    setStatus('Stopping after in-flight actions…')
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify({ kind: 'stop', runId }),
        cache: 'no-store',
      })
      if (!response.ok && response.status !== 409)
        throw new Error('Stop request failed')
    } catch {
      setStatus('Stop request failed; the test still has a hard time limit.')
      setStopping(false)
    }
  }

  function download() {
    if (!sample) return
    const blob = new Blob(
      [
        JSON.stringify(
          { config: reportConfig, status, setupMs, sample, history, cleanupOk },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'pokeori-load-test.json'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const maxRate = Math.max(1, ...history.map((s) => s.actionsPerSecond))
  const elapsed = sample?.elapsed || 0
  return (
    <main className="mx-auto min-h-dvh max-w-5xl space-y-5 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-game-teal">
            Admin utilities
          </p>
          <h1 className="text-2xl font-bold">Capacity simulator</h1>
        </div>
        <Button variant="outline" asChild>
          <Link href="/game?section=events">Back to game</Link>
        </Button>
      </header>
      <div className={panel}>
        <h2 className="text-lg font-bold">Configure test</h2>
        <p className="mt-1 text-sm text-game-muted">
          Virtual players use isolated documents and sessions on the actual
          infrastructure. No real accounts, rewards or Pokédex records are
          modified.
        </p>
        <fieldset disabled={running} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm font-semibold">
              Simulated players
              <input
                aria-label="Simulated players"
                type="number"
                min={1}
                max={LOAD_TEST_MAX_USERS}
                step={1}
                className={field}
                value={users}
                onChange={(e) => setUsers(Number(e.target.value))}
              />
            </label>
            <label className="space-y-1 text-sm font-semibold">
              Duration
              <select
                aria-label="Duration"
                className={field}
                value={seconds}
                onChange={(e) => setSeconds(Number(e.target.value))}
              >
                {[5, 10, 15, 20, LOAD_TEST_MAX_SECONDS].map((n) => (
                  <option key={n} value={n}>
                    {n} seconds
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {LOAD_TEST_USER_PRESETS.map((n) => (
              <Button
                type="button"
                key={n}
                size="sm"
                variant={users === n ? 'default' : 'outline'}
                onClick={() => setUsers(n)}
              >
                {n}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {profileOptions.map((p) => (
              <button
                type="button"
                key={p.id}
                aria-pressed={profile === p.id}
                className={
                  'min-h-20 rounded-lg border p-3 text-left ' +
                  (profile === p.id
                    ? 'border-game-teal bg-game-teal/10'
                    : 'border-game-border bg-game-canvas')
                }
                onClick={() => setProfile(p.id)}
              >
                <span className="block text-sm font-bold">{p.title}</span>
                <span className="mt-1 block text-xs text-game-muted">
                  {p.detail}
                </span>
              </button>
            ))}
          </div>
          <p className="text-xs text-game-muted">
            Each virtual player attempts an action every four seconds, staggered
            to avoid artificial bursts ({users / 4} target actions/sec). Each synthetic Box contains{' '}
            {LOAD_TEST_BOX_SIZE} Pokémon.
          </p>
          {users > 100 && (
            <p className="rounded-lg border border-game-border p-3 text-sm text-game-muted">
              High-load test. Increase one tier at a time, ideally when the game is quiet. Setup can take up to a minute; the run stops if the server becomes overloaded.
            </p>
          )}
          <label className="flex items-start gap-2 rounded-lg border border-game-border bg-game-canvas p-3 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-1 size-4 accent-game-teal"
            />
            <span>
              I understand this runs real work on the server and may temporarily
              slow other players. Start small and increase gradually.
            </span>
          </label>
        </fieldset>
        <div className="mt-4 flex gap-2">
          <Button
            className="flex-1"
            disabled={
              running ||
              !confirmed ||
              !Number.isInteger(users) ||
              users < 1 ||
              users > LOAD_TEST_MAX_USERS
            }
            onClick={start}
          >
            Start load test
          </Button>
          {running && (
            <Button
              variant="destructive"
              disabled={!runId || stopping}
              onClick={stop}
            >
              Stop
            </Button>
          )}
        </div>
      </div>
      <section aria-label="Live test results" className="space-y-3">
        <div className={panel}>
          <div className="flex items-center justify-between gap-2">
            <span role="status" className="font-semibold">
              {status}
            </span>
            <span className="text-sm tabular-nums text-game-muted">
              {sample ? format(elapsed, 's') : '—'}
            </span>
          </div>
          <progress
            aria-label="Test progress"
            className="mt-2 h-2 w-full accent-game-teal"
            max={reportConfig.seconds}
            value={Math.min(elapsed, reportConfig.seconds)}
          />
          {setupMs !== null && (
            <p className="mt-1 text-xs text-game-muted">
              Setup: {format(setupMs, ' ms')}
            </p>
          )}
          {cleanupOk !== null && (
            <p className="mt-1 text-xs text-game-muted">
              {cleanupOk
                ? 'Temporary data cleared.'
                : 'Cleanup incomplete; temporary data expires automatically within 15 minutes.'}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric
            label="Actions / sec"
            value={sample ? sample.actionsPerSecond.toFixed(1) : '—'}
            detail="Successful actions"
          />
          <Metric
            label="Action p95"
            value={format(sample?.layers.action.p95, ' ms')}
            detail="95% complete within"
          />
          <Metric
            label="Actions"
            value={format(sample?.completed)}
            detail={sample ? sample.failed + ' failed' : undefined}
          />
          <Metric
            label="In flight"
            value={format(sample?.active)}
            detail={sample ? 'Peak ' + sample.peak : undefined}
          />
          <Metric
            label="Process CPU"
            value={format(sample?.cpuPercent, '%')}
            detail="100% = one CPU core"
          />
          <Metric
            label="Process memory"
            value={format(sample?.rssMb, ' MB')}
            detail={sample ? format(sample.heapMb, ' MB heap') : undefined}
          />
        </div>
        <div className={panel}>
          <h3 className="font-bold">Throughput history</h3>
          <div
            className="mt-3 flex h-24 items-end gap-1 overflow-hidden border-b border-game-border"
            role="img"
            aria-label="Successful actions per second"
          >
            {history.length ? (
              history.map((s, i) => (
                <div
                  key={i}
                  className="min-w-0 flex-1 rounded-t bg-game-teal"
                  style={{
                    height:
                      Math.max(2, (s.actionsPerSecond / maxRate) * 100) + '%',
                  }}
                  title={s.actionsPerSecond.toFixed(1) + ' actions/sec'}
                />
              ))
            ) : (
              <span className="self-center text-sm text-game-muted">
                Waiting for a run
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-game-muted">
            Latest event-loop delay: {format(sample?.loopDelayMs, ' ms')}
          </p>
        </div>
        <div className={panel}>
          <h3 className="font-bold">Latency by layer</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-xs tabular-nums sm:text-sm">
              <thead className="text-game-muted">
                <tr>
                  <th className="text-left">Layer</th>
                  <th>Count</th>
                  <th>p50</th>
                  <th>p95</th>
                  <th>Max</th>
                  <th>Errors</th>
                </tr>
              </thead>
              <tbody>
                {(['action', 'mongo', 'redis', 'battle'] as const).map(
                  (layer) => {
                    const m = sample?.layers[layer]
                    return (
                      <tr key={layer} className="border-t border-game-border">
                        <th scope="row" className="py-3 text-left capitalize">
                          {layer === 'action'
                            ? 'Total action'
                            : layer === 'mongo'
                              ? 'MongoDB'
                              : layer === 'redis'
                                ? 'Redis'
                                : 'Battle engine'}
                        </th>
                        <td>{format(m?.count)}</td>
                        <td>{format(m?.p50, ' ms')}</td>
                        <td>{format(m?.p95, ' ms')}</td>
                        <td>{format(m?.max, ' ms')}</td>
                        <td>{format(m?.errors)}</td>
                      </tr>
                    )
                  },
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-game-muted">
            Mongo timings include connection-pool wait and grouped queries or
            transactions. CPU and memory are for the app process, not the entire
            host. This is a server-side workload model, not a browser, CDN, or
            exact end-to-end player benchmark.
          </p>
          {sample?.mongoDiagnostics && (
            <div className="mt-4 border-t border-game-border pt-4">
              <h3 className="font-bold">MongoDB diagnostics</h3>
              <p className="mt-1 text-sm text-game-muted">
                Pool: {sample.mongoDiagnostics.maxPoolSize} maximum connections ·
                Peak pending checkouts: {sample.mongoDiagnostics.peakPendingCheckouts} ·
                Queue timeout: {format(sample.mongoDiagnostics.waitQueueTimeoutMs, ' ms')}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-right text-xs tabular-nums sm:text-sm">
                  <thead className="text-game-muted">
                    <tr>
                      <th className="text-left">Operation</th>
                      <th>Count</th><th>p50</th><th>p95</th><th>Max</th><th>Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {([
                      ['checkout', 'Pool checkout'],
                      ['reads', 'Read commands'],
                      ['writes', 'Write commands'],
                      ['commits', 'Transaction commit'],
                    ] as const).map(([key, label]) => {
                      const m = sample.mongoDiagnostics![key]
                      return (
                        <tr key={key} className="border-t border-game-border">
                          <th scope="row" className="py-3 text-left">{label}</th>
                          <td>{format(m.count)}</td>
                          <td>{format(m.p50, ' ms')}</td>
                          <td>{format(m.p95, ' ms')}</td>
                          <td>{format(m.max, ' ms')}</td>
                          <td>{format(m.errors)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-game-muted">
                Native driver timings cover the shared app pool during this run.
                Command durations exclude connection checkout but include database
                processing and network time. Compare with MongoDB CPU in Coolify.
              </p>
            </div>
          )}
          <Button
            className="mt-4 w-full"
            variant="outline"
            disabled={!sample || running}
            onClick={download}
          >
            Download report
          </Button>
        </div>
      </section>
    </main>
  )
}
