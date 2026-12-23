'use client'

import { useEffect, useSyncExternalStore } from 'react'
import styles from './game-startup.module.css'

import { DittoLoadingArtwork } from './game-loading-artwork'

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
        <DittoLoadingArtwork />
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
