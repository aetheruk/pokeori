// biome-ignore-all lint/performance/noImgElement: Tiny pre-optimized local arcade sprites must reuse the exact cached URL without on-demand image resizing.
'use client'

import { Heart, Trophy } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { cn } from '@/lib/utils'
import { getBundledPokemonSpriteUrl } from '@/utilities/pokemon/local-sprites'
import type { DiglettSpawn } from '@/utilities/research/diglett-authority'
import styles from './diglett-playfield.module.css'
import { Diglett3D, type Diglett3DStatus } from './diglett-3d'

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

const chipClass =
  'flex min-h-8 items-center gap-1.5 rounded-full border border-game-border bg-game-surface-raised/95 px-3 py-1 text-xs font-bold text-game-ink shadow-sm'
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
  const playing = phase === 'playing'
  const supports3D = hazardPokemonId === '95'
  const [threeStatus, setThreeStatus] = useState<Diglett3DStatus>(() =>
    supports3D ? 'loading' : 'fallback',
  )
  const threeReady = supports3D && threeStatus === 'ready'
  const threeLoading = supports3D && threeStatus === 'loading'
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
      <header className="pointer-events-none relative z-10 flex items-start gap-2 px-4 pt-4">
        <div
          className={chipClass}
          role="progressbar"
          aria-label="Target score"
          aria-valuemin={0}
          aria-valuemax={targetScore}
          aria-valuenow={Math.min(score, targetScore)}
        >
          <Trophy className="size-3.5 text-game-ochre" aria-hidden="true" />
          <span aria-hidden="true">
            {score} / {targetScore}
          </span>
        </div>
        <div
          className={cn(chipClass, lives <= 1 && 'border-game-danger/60')}
          role="status"
        >
          <Heart
            className="size-3.5 fill-current text-game-danger"
            aria-hidden="true"
          />
          <span aria-hidden="true">{lives}</span>
          <span className="sr-only">
            {lives} of {maxLives} lives
          </span>
        </div>
        <div className="ml-auto">
          <GameTimer timeLeft={timeLeft} totalTime={totalTime} />
        </div>
      </header>
      <div className={styles.stage}>
        <section
          className={styles.board}
          data-three-ready={threeReady}
          data-three-status={supports3D ? threeStatus : 'fallback'}
          aria-label="Tunnel playfield"
        >
          <Diglett3D
            cols={cols}
            rows={rows}
            hazardPokemonId={hazardPokemonId}
            activeMole={activeMole}
            impact={impact}
            onStatusChange={setThreeStatus}
          />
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
                data-impacting={effect ? true : undefined}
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
          {!threeLoading && phase !== 'playing' && (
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
      {threeLoading ? (
        <GameLoadingState
          fullscreen
          overlay
          label="Entering the tunnel"
          className="z-[60]"
        />
      ) : null}
      <span className={styles.status} role="status">
        {busy ? 'Confirming tap' : ''}
      </span>
    </main>
  )
}
