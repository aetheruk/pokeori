'use client'

import { useState } from 'react'
import type { RumbleDraw } from '@/data/items/entries/rumble-figures'
import { RumbleFigureSprite } from './RumbleFigureSprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { Button } from '@/components/ui/button'
import styles from './RumblePackReveal.module.css'

/** Reveals the server-committed draws. Animation cannot influence the roll. */
export function RumblePackReveal({
  draws,
  onComplete,
}: {
  draws: RumbleDraw[]
  onComplete: () => void
}) {
  const [opened, setOpened] = useState(0)
  const finished = opened >= draws.length
  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Rumble Pack"
    >
      <div className={styles.top}>
        Rumble Pack{' '}
        <span>
          {Math.min(opened, draws.length)}/{draws.length}
        </span>
      </div>
      {opened === 0 ? (
        <button
          className={styles.pack}
          onClick={() => setOpened(1)}
          aria-label="Reveal first figure"
        >
          <ItemSprite
            itemId="rumble-pack"
            width={210}
            height={210}
            alt="Rumble Pack"
          />
          <span>Tap to open</span>
        </button>
      ) : (
        <div
          className={styles.reveal}
          key={opened}
          data-tier={
            draws[Math.min(opened - 1, draws.length - 1)]!.figure.stars
          }
        >
          <div className={styles.rays} aria-hidden="true" />
          <RumbleFigureSprite
            formId={
              draws[Math.min(opened - 1, draws.length - 1)]!.figure.formId
            }
            size={220}
            alt={draws[Math.min(opened - 1, draws.length - 1)]!.figure.name}
          />
          <div
            role="img"
            className={styles.stars}
            aria-label={`${draws[Math.min(opened - 1, draws.length - 1)]!.figure.stars} stars`}
          >
            {Array.from(
              {
                length:
                  draws[Math.min(opened - 1, draws.length - 1)]!.figure.stars,
              },
              (_, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  style={{ animationDelay: `${0.12 + i * 0.12}s` }}
                >
                  ★
                </span>
              ),
            )}
          </div>
          <strong>
            {draws[Math.min(opened - 1, draws.length - 1)]!.figure.name}
          </strong>
          <span className={styles.badge}>
            {draws[Math.min(opened - 1, draws.length - 1)]!.duplicate
              ? 'Duplicate · discarded'
              : 'New figure'}
          </span>
        </div>
      )}
      <div className={styles.bottom}>
        <div className={styles.summary}>
          {draws.map((d, i) => (
            <div key={i} className={styles.slot} data-revealed={i < opened}>
              {i < opened ? (
                <>
                  <RumbleFigureSprite
                    formId={d.figure.formId}
                    stars={d.figure.stars}
                    size={65}
                    alt={d.figure.name}
                  />
                  <small>{d.duplicate ? 'Duplicate' : 'New'}</small>
                </>
              ) : (
                <span>?</span>
              )}
            </div>
          ))}
        </div>
        <Button
          className="w-full bg-game-charcoal text-game-cream"
          onClick={() => (finished ? onComplete() : setOpened((n) => n + 1))}
        >
          {finished ? 'Continue' : opened === 0 ? 'Open Pack' : 'Next Figure'}
        </Button>
        {!finished && (
          <button
            className={styles.skip}
            onClick={() => setOpened(draws.length)}
          >
            Reveal all
          </button>
        )}
      </div>
    </div>
  )
}
