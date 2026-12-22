// biome-ignore-all lint/performance/noImgElement: Tiny pre-optimized local arcade sprites must reuse the exact cached URL without on-demand image resizing.
'use client'

import type { CSSProperties } from 'react'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'
import type { DiglettSpawn } from '@/utilities/research/diglett-authority'
import styles from './diglett-playfield.module.css'

export type TunnelImpact = {
  slot: number
  key: number
  type: 'strike' | 'hit' | 'hazard' | 'miss' | 'late'
  points?: number
  kind?: DiglettSpawn['kind']
}

export interface DiglettPlayfieldProps {
  cols: number
  rows: number
  background: string
  hazardPokemonId: string
  hazardName: string
  score: number
  targetScore: number
  diglettScore: number
  hazardPenalty: number
  lives: number
  maxLives: number
  timeLeft: number
  totalTime: number
  activeMole: DiglettSpawn | null
  impact: TunnelImpact | null
  busy: boolean
  phase: 'loading' | 'ready' | 'playing' | 'finished'
  onHoleTap: (slot: number) => void
}

const mallet = '/sprites/items/rubber-mallet.avif'
const diglett = getBundledPokemonSpriteUrl({ formId: '50', family: 'home' })

export function DiglettPlayfield({
  cols,
  rows,
  background,
  hazardPokemonId,
  hazardName,
  score,
  targetScore,
  diglettScore,
  hazardPenalty,
  lives,
  maxLives,
  timeLeft,
  totalTime,
  activeMole,
  impact,
  busy,
  phase,
  onHoleTap,
}: DiglettPlayfieldProps) {
  const hazard = getBundledPokemonSpriteUrl({
    formId: hazardPokemonId,
    family: 'home',
  })
  const percent = Math.min(100, (score / Math.max(1, targetScore)) * 100)
  const timePercent = Math.min(100, (timeLeft / Math.max(1, totalTime)) * 100)
  const playing = phase === 'playing'
  return (
    <main
      className={styles.scene}
      style={
        {
          '--cols': cols,
          '--rows': rows,
          '--cave-texture': `url("${background}")`,
        } as CSSProperties
      }
      data-diglett-phase={phase}
    >
      <div
        className={styles.backdrop}
        style={{ backgroundImage: `url("${background}")` }}
        aria-hidden="true"
      />
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <div className={styles.title}>
            <img src={mallet} alt="" />
            <div>
              <span className={styles.eyebrow}>DIGLETT'S CAVE</span>
              <h1>Whack-a-Diglett</h1>
            </div>
          </div>
          <div
            className={styles.timer}
            data-low={timeLeft <= 5}
            role="timer"
            aria-label={`${timeLeft} seconds remaining`}
          >
            <strong>{String(timeLeft).padStart(2, '0')}</strong>
            <span>SEC</span>
          </div>
        </div>
        <div className={styles.hud}>
          <div className={styles.score}>
            <span className={styles.caption}>SCORE</span>
            <div className={styles.scoreLine}>
              <strong>{score}</strong>
              <span>/ {targetScore}</span>
            </div>
            <div
              className={styles.progress}
              role="progressbar"
              aria-label="Target score"
              aria-valuemin={0}
              aria-valuemax={targetScore}
              aria-valuenow={Math.min(score, targetScore)}
            >
              <i style={{ width: `${percent}%` }} />
            </div>
          </div>
          <div className={styles.health}>
            <span className={styles.caption}>LIVES</span>
            <div
              className={styles.hearts}
              role="img"
              aria-label={`${lives} of ${maxLives} lives`}
            >
              {Array.from({ length: maxLives }, (_, i) => (
                <span
                  className={i < lives ? styles.fullHeart : styles.emptyHeart}
                  key={i}
                >
                  ♥
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.timeTrack} aria-hidden="true">
          <i data-low={timeLeft <= 5} style={{ width: `${timePercent}%` }} />
        </div>
      </header>
      <div className={styles.stage}>
        <section className={styles.board} aria-label="Tunnel playfield">
          {Array.from({ length: cols * rows }, (_, slot) => {
            const mole = activeMole?.slot === slot ? activeMole : null
            const effect = impact?.slot === slot ? impact : null
            const isHazard = mole?.kind === 'dugtrio'
            return (
              <button
                type="button"
                key={slot}
                data-slot={slot}
                data-active={mole ? mole.kind : undefined}
                data-haptic-disabled="true"
                disabled={!playing}
                aria-label={
                  mole
                    ? isHazard
                      ? `Avoid ${hazardName}`
                      : 'Whack Diglett'
                    : 'Empty tunnel hole'
                }
                onPointerDown={(event) => {
                  if (event.isPrimary && event.button === 0) {
                    event.preventDefault()
                    onHoleTap(slot)
                  }
                }}
                onClick={(event) => {
                  if (event.detail === 0) onHoleTap(slot)
                }}
                className={styles.holeButton}
              >
                <span className={styles.hole} aria-hidden="true" />
                {mole && (
                  <span
                    key={mole.key}
                    className={styles.spriteWindow}
                    aria-hidden="true"
                  >
                    <img
                      draggable={false}
                      src={isHazard ? hazard : diglett}
                      alt=""
                      className={`${styles.pokemon} ${isHazard ? styles.hazard : styles.diglett}`}
                    />
                  </span>
                )}
                <span className={styles.lip} aria-hidden="true" />
                {effect?.kind && !mole && (
                  <span
                    key={`struck-${effect.key}`}
                    className={styles.spriteWindow}
                    aria-hidden="true"
                  >
                    <img
                      src={effect.kind === 'dugtrio' ? hazard : diglett}
                      alt=""
                      className={`${styles.pokemon} ${effect.kind === 'dugtrio' ? styles.hazard : styles.diglett} ${styles.struck}`}
                      draggable={false}
                    />
                  </span>
                )}
                {effect && (
                  <span
                    key={effect.key}
                    data-impact={effect.type}
                    className={styles.impact}
                    aria-hidden="true"
                  >
                    <img
                      src={mallet}
                      alt=""
                      className={styles.mallet}
                      draggable={false}
                    />
                    <span className={styles.burst} />
                    {effect.type === 'hit' && (
                      <b className={styles.points}>+{effect.points}</b>
                    )}
                    {effect.type === 'hazard' && (
                      <b className={styles.penalty}>−1 ♥</b>
                    )}
                    {effect.type === 'late' && (
                      <b className={styles.missed}>Too slow!</b>
                    )}
                  </span>
                )}
              </button>
            )
          })}
          {phase !== 'playing' && (
            <div
              className={styles.stageOverlay}
              data-finished={phase === 'finished'}
            >
              <span>
                {phase === 'loading'
                  ? 'Entering the tunnel…'
                  : phase === 'ready'
                    ? 'Get ready!'
                    : 'Finishing…'}
              </span>
            </div>
          )}
        </section>
      </div>
      <footer className={styles.guide}>
        <div>
          <img src={diglett} alt="" />
          <span>
            <b>Whack Diglett</b>
            <small>
              +{diglettScore} {diglettScore === 1 ? 'point' : 'points'}
            </small>
          </span>
        </div>
        <div>
          <img src={hazard} alt="" />
          <span>
            <b>Avoid {hazardName}</b>
            <small>−{hazardPenalty} points · −1 life</small>
          </span>
        </div>
      </footer>
      <span className={styles.status} role="status">
        {busy ? 'Confirming tap' : ''}
      </span>
    </main>
  )
}
