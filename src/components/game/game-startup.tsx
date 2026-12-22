'use client'

import { useEffect, useSyncExternalStore } from 'react'
import styles from './game-startup.module.css'

// The existing overworld Ditto, trimmed and inlined so it can dance before
// the artwork cache, image optimizer, or any separate image request is ready.
const DITTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAYAAACbU/80AAAACXBIWXMAAAsSAAALEgHS3X78AAAAxklEQVRIidWW2w2DMAxFM9odoaP0s2N4FD4ZhxG6gRFIlsglboC0dbB0fhJiH/KApFQPXQCQwQ8V+o3m0CgBXZDXsDLKlMEFud/GtYhoqAAo8TS8M6yAYe2e6K0EtDT1LMCFPK4shYYIgI6Pt/nOwgLukiBKAM4xej5khRPUCvILWB53c6JXAaFj1kq/AhbW4CUo/GSKnMiTB6IEUBnwK3Z7QKIEEh2bf7H9NGu0gMWhTfSFKXd/ShotkLbx4ZJ5iNolthuBGUfHxQTNg7JQAAAAAElFTkSuQmCC'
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

export function useGameStartupReady() {
  const ready = useSyncExternalStore(subscribe, getReady, getServerReady)
  useEffect(markReady, [])
  return ready
}

export function GameStartupScreen({ stalledReload = false }: { stalledReload?: boolean }) {
  return (
    <>
      <div className={styles.screen} role="status" data-game-startup>
        <div className={styles.stage} aria-hidden="true">
          <span className={styles.shadow} />
          {/* biome-ignore lint/performance/noImgElement: the launch artwork is a tiny inline sprite. */}
          <img className={styles.ditto} src={DITTO} width={96} height={72} alt="" />
        </div>
        <span className={styles.chip}>Loading</span>
      </div>
      {stalledReload && (
        // biome-ignore lint/a11y/useValidAnchor: an empty URL reloads the current document and preserves its query even without JavaScript.
        <a className={`${styles.chip} ${styles.retry}`} href="">
          Reload
        </a>
      )}
    </>
  )
}
