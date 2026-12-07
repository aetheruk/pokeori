import type { CSSProperties } from 'react'
import styles from './rock-smash-chips.module.css'

// A burst lasts 320 ms. Eight bursts cover that window even at the
// fastest tap rate without keeping old animation nodes around indefinitely.
const MAX_BURSTS = 8
const TRAJECTORIES = [
  { x: -19, lift: -14, fall: 15, spin: -135, size: 2.1 },
  { x: 17, lift: -19, fall: 11, spin: 160, size: 1.7 },
  { x: 23, lift: -9, fall: 22, spin: 95, size: 1.3 },
]
const IMPACTS = [[47, 34], [50, 38], [45, 39], [53, 42]]

export function RockSmashChips({ taps }: { taps: number }) {
  if (taps <= 0) return null
  const count = Math.min(MAX_BURSTS, taps)

  return (
    <span className={styles.chips} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const tap = taps - count + i + 1
        const [left, top] = IMPACTS[(tap - 1) % IMPACTS.length]
        const direction = tap % 2 === 0 ? -1 : 1
        return (
          <span key={tap} className={styles.burst} style={{ left: `${left}%`, top: `${top}%` }}>
            {TRAJECTORIES.map(({ x, lift, fall, spin, size }, j) => (
              <span
                key={x}
                className={styles.chip}
                style={{
                  '--apex-x': `${x * direction * 0.62}cqw`,
                  '--end-x': `${x * direction}cqw`,
                  '--lift': `${lift}cqw`,
                  '--fall': `${fall}cqw`,
                  '--turn': `${spin * direction}deg`,
                  '--size': `${size}cqw`,
                  '--tone': ['#e0a655', '#bd7b42', '#9a6039'][j],
                } as CSSProperties}
              />
            ))}
          </span>
        )
      })}
    </span>
  )
}
