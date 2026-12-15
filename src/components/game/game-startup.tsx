'use client'

import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import styles from './game-startup.module.css'

// The existing overworld Ditto, trimmed and inlined so it can dance before
// the artwork cache, image optimizer, or any separate image request is ready.
const DITTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAYAAACbU/80AAAACXBIWXMAAAsSAAALEgHS3X78AAAAxklEQVRIidWW2w2DMAxFM9odoaP0s2N4FD4ZhxG6gRFIlsglboC0dbB0fhJiH/KApFQPXQCQwQ8V+o3m0CgBXZDXsDLKlMEFud/GtYhoqAAo8TS8M6yAYe2e6K0EtDT1LMCFPK4shYYIgI6Pt/nOwgLukiBKAM4xej5khRPUCvILWB53c6JXAaFj1kq/AhbW4CUo/GSKnMiTB6IEUBnwK3Z7QKIEEh2bf7H9NGu0gMWhTfSFKXd/ShotkLbx4ZJ5iNolthuBGUfHxQTNg7JQAAAAAElFTkSuQmCC'
const SHOW_RELOAD_AFTER_MS = 12_000

// The shell can remount without a document reload. Don't bring Ditto back
// during the same visit just because a provider remounted the game tree.
let launchReady = false
const launchListeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  launchListeners.add(listener)
  return () => { launchListeners.delete(listener) }
}
const getReady = () => launchReady
const getServerReady = () => false
const markReady = () => {
  if (launchReady) return
  launchReady = true
  for (const listener of launchListeners) listener()
}

function Ready() {
  useEffect(markReady, [])
  return null
}

export function GameStartup({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(subscribe, getReady, getServerReady)
  const [takingLonger, setTakingLonger] = useState(false)

  useEffect(() => {
    if (ready) return
    const timer = window.setTimeout(() => setTakingLonger(true), SHOW_RELOAD_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [ready])

  return (
    <>
      {!ready && (
        <div className={styles.screen}>
          <div role="status">
            <div className={styles.stage} aria-hidden="true">
              <span className={styles.shadow} />
              {/* biome-ignore lint/performance/noImgElement: the launch artwork is a tiny inline sprite. */}
              <img className={styles.ditto} src={DITTO} width={96} height={72} alt="" />
            </div>
            <p className={styles.title}>Opening Pokeori…</p>
            {takingLonger && <p className={styles.detail}>This is taking a little longer than usual.</p>}
          </div>
          {takingLonger && (
            <button className={styles.retry} type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          )}
        </div>
      )}
      <div className={styles.content} inert={!ready}>
        <Suspense fallback={null}>
          {children}
          <Ready />
        </Suspense>
      </div>
    </>
  )
}
