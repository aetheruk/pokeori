import type { CSSProperties } from 'react'
import styles from './rock-smash-chips.module.css'

// A burst lasts 360 ms. Eight bursts cover that window even at the
// fastest tap rate without keeping old animation nodes around indefinitely.
const MAX_BURSTS = 8
const TRAJECTORIES = [
  { apexX: 18, endX: 23, lift: -33, fall: 12, spin: -135, size: 3.2 },
  { apexX: 20, endX: 28, lift: -21, fall: 20, spin: 160, size: 2.6 },
  { apexX: 16, endX: 25, lift: -11, fall: 28, spin: 95, size: 2.1 },
]
// These points sit just inside the boulder sprite's outer facets.
const IMPACTS = [
  { left: 22, top: 39, direction: -1 },
  { left: 79, top: 36, direction: 1 },
  { left: 18, top: 51, direction: -1 },
  { left: 84, top: 48, direction: 1 },
]

export function RockSmashChips({ taps }: { taps: number }) {
  if (taps <= 0) return null
  const count = Math.min(MAX_BURSTS, taps)

  return (
    <span className={styles.chips} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const tap = taps - count + i + 1
        const { left, top, direction } = IMPACTS[(tap - 1) % IMPACTS.length]
        return (
          <span key={tap} className={styles.burst} style={{ left: `${left}%`, top: `${top}%` }}>
            {TRAJECTORIES.map(({ apexX, endX, lift, fall, spin, size }, j) => (
              <span
                key={apexX}
                className={styles.chip}
                style={{
                  '--apex-x': `${apexX * direction}cqw`,
                  '--end-x': `${endX * direction}cqw`,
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
