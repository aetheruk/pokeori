import type { CSSProperties } from 'react'
import type {
  DefenceHit,
  DefenceType,
} from '@/utilities/research/tower-defence'
import styles from './tower-defence.module.css'

export interface DefenceVisualHit extends DefenceHit {
  key: string
  tick: number
  intensity?: number
}

/** All effects are purely visual. Keep a small bounded history across ticks so
 * attacks remain readable at both speeds without changing the verified round. */
export function retainDefenceVisualHits(
  previous: DefenceVisualHit[],
  hits: DefenceHit[],
  tick: number,
): DefenceVisualHit[] {
  return [
    ...previous.filter((hit) => hit.tick > tick - 10 && hit.tick < tick),
    ...hits.map((hit, index) => ({ ...hit, tick, key: `${tick}:${index}` })),
  ].slice(-72)
}

export const ELEMENT_COLOURS: Record<DefenceType, string> = {
  normal: '#fff3d6',
  fighting: '#f46347',
  flying: '#d9f7ff',
  poison: '#c96be7',
  ground: '#c28b43',
  rock: '#b99b73',
  bug: '#badb4c',
  ghost: '#b99cf2',
  steel: '#d7e3ed',
  fire: '#ff8538',
  water: '#56beff',
  grass: '#74d950',
  electric: '#ffe352',
  psychic: '#f68eca',
  ice: '#b7f1ff',
  dragon: '#987cf5',
  dark: '#665386',
  fairy: '#ffb8e6',
}

/** Small hand-authored effects in local coordinates, facing right. Each type
 * has its own silhouette as well as colour, rather than a recoloured beam. */
export function ElementArt({ type }: { type: DefenceType }) {
  const color = ELEMENT_COLOURS[type]
  switch (type) {
    case 'normal':
      return (
        <g fill={color} stroke="#75684d" strokeWidth="2.5">
          <path d="M-25 -8 H-4 L4 -16 24 0 4 16 -4 8 H-25 L-13 0 Z" />
          <path
            d="M-29 -18 H-13 M-33 18 H-13"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )
    case 'fighting':
      return (
        <g stroke="#8c3529" strokeWidth="2.5" strokeLinejoin="round">
          <path
            fill={color}
            d="M-19 -10 -5 -10 -5 -20 3 -22 8 -16 15 -19 22 -12 20 9 7 20 -8 16 -19 9 Z"
          />
          <path
            d="M-5 -10 6 -5 7 5 -3 9 M8 -16 8 -7 M15 -16 15 -5"
            stroke="#ffcb8d"
            fill="none"
            strokeWidth="3"
          />
          <path
            d="M-33 -10 H-24 M-38 0 H-24 M-30 10 H-24"
            stroke="#fff2b1"
            fill="none"
            strokeWidth="4"
          />
        </g>
      )
    case 'flying':
      return (
        <g fill="none" strokeLinecap="round">
          <path
            d="M-35 -13 Q-9 -13 6 -24 Q25 -33 25 -17 Q25 -8 11 -10 M-45 0 Q-13 0 21 -3 Q37 -2 25 11 Q16 18 5 8 M-30 14 Q-8 14 3 24 Q14 28 16 18"
            stroke="#6cabb6"
            strokeWidth="8"
          />
          <path
            d="M-35 -13 Q-9 -13 6 -24 Q25 -33 25 -17 Q25 -8 11 -10 M-45 0 Q-13 0 21 -3 Q37 -2 25 11 Q16 18 5 8 M-30 14 Q-8 14 3 24 Q14 28 16 18"
            stroke={color}
            strokeWidth="4"
          />
        </g>
      )
    case 'poison':
      return (
        <g fill={color} stroke="#71308a" strokeWidth="2">
          <path d="M-10 13 Q-26 3 -13 -11 Q-4 -26 12 -13 Q35 5 15 16 Q2 24 -10 13Z" />
          <circle cx="-20" cy="-17" r="6" />
          <circle cx="21" cy="-22" r="5" />
          <circle cx="-30" cy="9" r="4" />
          <circle cx="2" cy="-7" r="5" fill="#efb3ff" stroke="none" />
        </g>
      )
    case 'ground':
      return (
        <g fill="none" strokeLinecap="round">
          <path
            d="M-36 19 Q-14 5 -4 15 L9 2 22 12 35 0"
            stroke="#744d27"
            strokeWidth="7"
          />
          <path
            d="M-36 17 Q-14 3 -4 13 L9 0 22 10 35 -2"
            stroke={color}
            strokeWidth="4"
          />
          <path
            d="M-20 10 -13 -8 -6 10Z M5 5 14 -17 25 4Z"
            fill="#e4bc7f"
            stroke="#805935"
            strokeWidth="2"
          />
        </g>
      )
    case 'rock':
      return (
        <g
          fill={color}
          stroke="#73583d"
          strokeWidth="2.5"
          strokeLinejoin="round"
        >
          <path d="M-22 4 -13 -17 7 -22 24 -4 15 17 -7 21Z" />
          <path
            d="M-13 -17 -1 -3 24 -4 M-1 -3 -7 21"
            fill="none"
            stroke="#e2cbaa"
          />
          <path d="M-36 -13 -28 -17 -23 -9 -30 -5Z M-33 13 -25 9 -20 17 -30 20Z" />
        </g>
      )
    case 'bug':
      return (
        <g fill={color} stroke="#60772a" strokeWidth="2">
          <path d="M-25 -11 Q-34 -32 -10 -25 Q10 -20 5 -8 Q-8 5 -25 -11Z M-25 11 Q-34 32 -10 25 Q10 20 5 8 Q-8 -5 -25 11Z M5 -9 Q15 -15 25 0 Q15 15 5 9Z" />
          <path
            d="M14 -9 22 -19 M14 9 22 19"
            fill="none"
            stroke="#e1ff9b"
            strokeWidth="3"
          />
        </g>
      )
    case 'ghost':
      return (
        <g stroke="#674e9f" strokeWidth="2" strokeLinejoin="round">
          <path
            d="M23 0 Q22 -21 3 -19 Q-12 -22 -22 -10 Q-35 -3 -20 0 L-36 12 -11 9 -18 20 Q4 17 17 12 Q23 8 23 0Z"
            fill={color}
          />
          <ellipse
            cx="10"
            cy="-4"
            rx="11"
            ry="9"
            fill="#6d4ca9"
            stroke="none"
          />
          <circle cx="13" cy="-6" r="2.5" fill="#fff" stroke="none" />
          <circle cx="5" cy="-6" r="2.5" fill="#fff" stroke="none" />
        </g>
      )
    case 'steel':
      return (
        <g stroke="#626b79" strokeWidth="2" strokeLinejoin="round">
          <path d="M-23 0 -10 -11 15 -11 30 0 15 11 -10 11Z" fill={color} />
          <path d="M-23 0 H30 L15 11 H-10Z" fill="#8598aa" />
          <path
            d="M-15 -18 5 -18 17 -13 M-15 18 5 18 17 13"
            fill="none"
            stroke="#f4fcff"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )
    case 'fire':
      return (
        <g stroke="#ba452a" strokeWidth="2" strokeLinejoin="round">
          <path
            d="M25 0 Q21 -24 -5 -23 L0 -11 Q-18 -25 -37 -16 L-24 -4 -42 0 -24 8 -34 20 Q-15 22 -1 12 L-4 23 Q22 21 25 0Z"
            fill={color}
          />
          <path
            d="M18 0 Q12 -12 -8 -8 L-2 -3 -20 0 -2 6 Q10 13 18 0Z"
            fill="#fff1a0"
            stroke="none"
          />
        </g>
      )
    case 'water':
      return (
        <g stroke="#2676ab" strokeWidth="2.5" strokeLinejoin="round">
          <path
            d="M-31 9 Q-12 -22 10 -17 Q31 -12 22 6 Q16 16 4 8 Q14 10 14 -3 Q13 -12 -2 -4 Q-15 1 -20 16Z"
            fill={color}
          />
          <path
            d="M-26 4 Q-9 -18 8 -14 Q20 -12 20 -3"
            fill="none"
            stroke="#d7faff"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M-22 -21 Q-9 -28 -8 -16 Q-11 -9 -22 -21Z" fill="#80d9ff" />
          <circle cx="-33" cy="-7" r="4" fill="#80d9ff" />
        </g>
      )
    case 'grass':
      return (
        <g fill={color} stroke="#326f33" strokeWidth="2.5">
          <path d="M-25 12 Q-27 -21 24 -16 Q13 14 -25 12Z M-6 16 Q-8 3 22 4 Q12 25 -6 16Z" />
          <path
            d="M-22 11 14 -12 M-3 15 16 8"
            fill="none"
            stroke="#dbfbb1"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      )
    case 'electric':
      return (
        <g stroke="#9c6c15" strokeWidth="2" strokeLinejoin="round">
          <path
            d="M-29 -18 -5 -19 -11 -5 14 -10 8 -3 32 -3 0 23 5 8 -18 12 -12 0 -35 2Z"
            fill={color}
          />
          <path
            d="M-23 -11 -13 -13 -19 0 12 -4 -2 5"
            fill="none"
            stroke="#fffbe0"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M-32 -22 -39 -27 M18 15 25 21"
            stroke="#fff3a2"
            strokeWidth="4"
          />
        </g>
      )
    case 'psychic':
      return (
        <g fill="none" strokeLinecap="round">
          <circle r="22" stroke="#9c407c" strokeWidth="8" />
          <path
            d="M-15 -10 Q0 -28 17 -7 Q26 10 5 14 Q-10 17 -12 3 Q-12 -6 0 -6 Q10 -6 8 3"
            stroke={color}
            strokeWidth="5"
          />
          <circle r="3" fill="#ffebf9" stroke="none" />
          <path
            d="M-31 -17 -38 -20 M-31 17 -38 20"
            stroke="#fbc4ed"
            strokeWidth="4"
          />
        </g>
      )
    case 'ice':
      return (
        <g fill={color} stroke="#518da9" strokeWidth="2" strokeLinejoin="round">
          <path d="M-25 0 -8 -15 11 -24 27 0 11 24 -8 15Z" />
          <path
            d="M-25 0 H27 M-8 -15 11 24 M-8 15 11 -24"
            fill="none"
            stroke="#f3ffff"
            strokeWidth="3"
          />
          <path d="M-33 -18 -39 -12 -33 -6 -27 -12Z M-33 7 -39 13 -33 19 -27 13Z" />
        </g>
      )
    case 'dragon':
      return (
        <g stroke="#514197" strokeWidth="2.5" strokeLinejoin="round">
          <path
            d="M-38 0 -18 -14 -4 -8 2 -22 13 -12 25 -15 30 0 25 15 13 12 2 22 -4 8 -18 14Z"
            fill={color}
          />
          <path
            d="M-35 0 -13 -5 -4 0 9 -10 24 0 9 10 -4 0 -13 5Z"
            fill="#c5ecff"
            stroke="none"
          />
          <circle cx="18" cy="-5" r="2.5" fill="#fff28d" stroke="none" />
        </g>
      )
    case 'dark':
      return (
        <g fill={color} stroke="#322741" strokeWidth="2">
          <path d="M19 -24 Q-29 -17 -21 9 Q-13 30 22 18 Q-2 18 -2 0 Q-2 -14 19 -24Z" />
          <path
            d="M-29 -22 -18 -17 -28 -10Z M-36 17 -25 14 -27 25Z"
            fill="#bba7d6"
          />
          <path
            d="M-15 11 Q-2 26 18 19"
            stroke="#d1b8e8"
            fill="none"
            strokeWidth="3"
          />
        </g>
      )
    case 'fairy':
      return (
        <g fill={color} stroke="#af5890" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 -22 10 -7 26 0 10 7 4 22 -2 7 -18 0 -2 -7Z" />
          <path d="M-22 -24 -18 -15 -9 -12 -18 -9 -22 0 -26 -9 -35 -12 -26 -15Z M-21 10 -17 18 -9 22 -17 26 -21 34 -25 26 -33 22 -25 18Z" />
          <path
            d="M4 -10 7 -3 14 0 7 3 4 10 1 3 -6 0 1 -3Z"
            fill="#fff5e7"
            stroke="none"
          />
        </g>
      )
  }
}

export function DefenceAttackEffects({
  hits,
  size,
  rows = size,
}: {
  hits: DefenceVisualHit[]
  size: number
  rows?: number
}) {
  return (
    <svg
      aria-hidden
      className={styles.effects}
      viewBox={`0 0 ${size * 100} ${rows * 100}`}
    >
      {hits.map((hit) => {
        const sx = (hit.from.x + 0.5) * 100,
          sy = (hit.from.y + 0.5) * 100
        const x = (hit.target.x + 0.5) * 100,
          y = (hit.target.y + 0.5) * 100
        const distance = Math.hypot(x - sx, y - sy)
        const angle = (Math.atan2(y - sy, x - sx) * 180) / Math.PI
        return (
          <g key={hit.key} data-defence-effect={hit.type}>
            <g transform={`translate(${sx} ${sy}) rotate(${angle})`}>
              <g
                className={styles.attackFlight}
                style={{ '--travel': `${distance}px` } as CSSProperties}
              >
                <g className={styles.attackArt}>
                  <g transform={`scale(${hit.intensity ?? 1})`}>
                    <ElementArt type={hit.type} />
                  </g>
                </g>
              </g>
            </g>
            <g transform={`translate(${x} ${y}) rotate(${angle})`}>
              <g className={styles.attackImpact}>
                <g transform={`scale(${hit.intensity ?? 1})`}>
                  <circle
                    r="22"
                    stroke={ELEMENT_COLOURS[hit.type]}
                    strokeWidth="4"
                    fill="none"
                    opacity=".8"
                  />
                  <ElementArt type={hit.type} />
                </g>
              </g>
            </g>
            <g transform={`translate(${x + 12} ${y - 20})`}>
              <text
                className={styles.attackDamage}
                fontSize="24"
                fontWeight="700"
                fill="white"
                stroke="#24302a"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {hit.damage}
              </text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}
