'use client'
import { useEffect, useRef } from 'react'
import type { BattleState } from '@/utilities/battle/types'
import type { AnimationState } from '@/utilities/battle/engine/types'
import { AnimationCanvas } from '@/utilities/battle/animation-compat/canvas'
import {
  loadClip,
  loadManifest,
} from '@/utilities/battle/animation-compat/catalogue'
import { sampleV22 } from '@/utilities/battle/animation-compat/essentials-v22'
import {
  sampleLegacy,
  legacyImpactFrame,
} from '@/utilities/battle/animation-compat/legacy'
import {
  frameAtBattleTime,
  type AnimationCue,
} from '@/utilities/battle/animation-compat/cues'
import { getDoublesSlots } from '@/utilities/battle/doubles-state'

const DURATION = 700
const WIDTH = 512,
  HEIGHT = 384
export function BattleMoveAnimationOverlay({
  state,
  animation,
}: {
  state: BattleState
  animation: AnimationState['moveAnimation']
}) {
  const behind = useRef<HTMLCanvasElement>(null),
    front = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  // Keep initial route bundle small and prefetch only the active Pokémon's available moves.
  const playerId = state.playerTeam[state.activePlayerIndex]?.id,
    enemyId = state.enemyTeam[state.activeEnemyIndex]?.id
  const playerSlotKey = state.activePlayerSlots?.join(','),
    enemySlotKey = state.activeEnemySlots?.join(',')
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cancelled = false
    void (async () => {
      try {
        await loadManifest()
        const s = stateRef.current
        for (const side of ['player', 'enemy'] as const) {
          const team = side === 'player' ? s.playerTeam : s.enemyTeam
          const indices =
            s.format === 'double'
              ? getDoublesSlots(s, side)
              : [side === 'player' ? s.activePlayerIndex : s.activeEnemyIndex]
          const mons = indices.flatMap((i) =>
            i === null || i === undefined ? [] : team[i] ? [team[i]] : [],
          )
          const ids = [
            ...new Set(
              mons.flatMap((m) => [
                ...(m.battleMoveIds ?? []),
                ...(m.aiMoveLoadout ?? []),
                ...(m.aiMoves ?? []),
              ]),
            ),
          ].slice(0, 6)
          const types = [...new Set(mons.flatMap((m) => m.types ?? []))].slice(
            0,
            2,
          )
          for (const cue of [
            ...ids.map((moveId) => ({ moveId })),
            ...types.flatMap((attackType) =>
              (['power', 'speed', 'tech'] as const).map((stance) => ({
                attackType,
                stance,
              })),
            ),
          ]) {
            if (cancelled) return
            await loadClip(cue, side === 'enemy').catch(() => null)
          }
        }
      } catch {
        /* Existing battle visuals remain available offline. */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [playerId, enemyId, playerSlotKey, enemySlotKey])
  useEffect(() => {
    if (
      !animation?.cues.length ||
      !front.current ||
      !behind.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const start = performance.now(),
      upper = front.current,
      lower = behind.current,
      stage = upper.parentElement
    if (!stage) return
    const uc = upper.getContext('2d'),
      lc = lower.getContext('2d')
    if (!uc || !lc) return
    const rect = stage.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    // Fixed logical arena bounds memory/CPU on DPR3 phones.
    const scaleX = rect.width / WIDTH,
      scaleY = rect.height / HEIGHT
    let disposed = false,
      raf = 0
    const touched = new Set<HTMLElement>()
    const getActor = (cue: AnimationCue, actor: boolean) => {
      const side = actor ? cue.actorSide : cue.targetSide,
        index = actor ? cue.actorIndex : cue.targetIndex
      const mon = (
        side === 'player'
          ? stateRef.current.playerTeam
          : stateRef.current.enemyTeam
      )[index]
      if (!mon) return undefined
      return [
        ...stage.querySelectorAll<HTMLElement>(
          '[data-battle-animation-anchor]',
        ),
      ].find((el) => el.dataset.battleAnimationAnchor === side + ':' + mon.id)
    }
    const anchor = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return {
        x: (r.left + r.width / 2 - rect.left) / scaleX,
        y: (r.top + r.height / 2 - rect.top) / scaleY,
      }
    }
    const reset = () => {
      for (const el of touched) {
        el.removeAttribute('data-move-animation-active')
        el.style.removeProperty('--move-animation-x')
        el.style.removeProperty('--move-animation-y')
        el.style.removeProperty('--move-animation-opacity')
      }
      uc.clearRect(0, 0, WIDTH, HEIGHT)
      lc.clearRect(0, 0, WIDTH, HEIGHT)
    }
    void Promise.all(
      animation.cues.slice(0, 4).map(async (cue) => {
        const actor = getActor(cue, true),
          target = getActor(cue, false)
        if (!actor || !target) return null
        // Capture stable layout before the queue's transform animation progresses.
        const user = anchor(actor),
          enemy = anchor(target)
        const loaded = await loadClip(cue, cue.actorSide === 'enemy').catch(
          () => null,
        )
        if (!loaded) return null
        const { file, assets } = loaded
        const explicitLegacyOpponent =
          cue.actorSide === 'enemy' &&
          file.format === 'legacy' &&
          !!file.opponent
        const map = new Map(assets)
        for (const [key, el] of [
          ['USER', explicitLegacyOpponent ? target : actor],
          ['TARGET', explicitLegacyOpponent ? actor : target],
        ] as const) {
          const im = el.querySelector('img')
          if (im?.complete && im.naturalWidth)
            map.set(key, {
              image: im,
              width: im.naturalWidth,
              height: im.naturalHeight,
            })
        }
        const solid = document.createElement('canvas')
        solid.width = solid.height = 1
        const solidContext = solid.getContext('2d')!
        solidContext.fillStyle = '#fff'
        solidContext.fillRect(0, 0, 1, 1)
        map.set('SOLID', { image: solid, width: 1, height: 1 })
        const clip =
          cue.actorSide === 'enemy'
            ? (file.opponent ?? file.player)
            : file.player
        const hitByMove: Record<string, number> = {
          FLAMETHROWER: 29,
          QUICKATTACK: 14,
          DRAGONPULSE: 30,
          THUNDERSHOCK: 10,
          WATERGUN: 9,
          SURF: 35,
          AGILITY: 13,
        }
        const impactFrame =
          file.format === 'legacy'
            ? legacyImpactFrame(
                clip as typeof file.player,
                explicitLegacyOpponent,
              )
            : (hitByMove[(clip as typeof file.player).id] ??
              (clip as typeof file.player).frames * 0.5)
        return {
          impactFrame,
          cue,
          actor,
          target,
          user,
          enemy,
          file,
          clip,
          map,
          explicitLegacyOpponent,
          lower: new AnimationCanvas(lc, (k) => map.get(k)),
          upper: new AnimationCanvas(uc, (k) => map.get(k)),
        }
      }),
    )
      .then((loaded) => {
        const runs = loaded.filter((x): x is NonNullable<typeof x> => !!x)
        // Never delay battle settlement or start effects halfway through an impact.
        if (disposed || !runs.length || performance.now() - start > 230) return
        for (const r of runs) {
          touched.add(r.actor)
          touched.add(r.target)
        }
        for (const el of touched)
          el.setAttribute('data-move-animation-active', 'true')
        const applyPose = (
          el: HTMLElement,
          base: { x: number; y: number },
          next: { x: number; y: number; opacity: number },
        ) => {
          el.style.setProperty(
            '--move-animation-x',
            (next.x - base.x) * scaleX + 'px',
          )
          el.style.setProperty(
            '--move-animation-y',
            (next.y - base.y) * scaleY + 'px',
          )
          el.style.setProperty('--move-animation-opacity', String(next.opacity))
        }
        let lastDraw = -Infinity
        const tick = (now: number) => {
          if (disposed) return
          if (now - start < DURATION && now - lastDraw < 31) {
            raf = requestAnimationFrame(tick)
            return
          }
          lastDraw = now
          const progress = Math.min(1, (now - start) / DURATION)
          uc.clearRect(0, 0, WIDTH, HEIGHT)
          lc.clearRect(0, 0, WIDTH, HEIGHT)
          for (const r of runs) {
            const reverse = r.cue.actorSide === 'enemy' && !r.file.opponent
            let frame
            if (r.file.format === 'legacy') {
              const clip = r.clip as typeof r.file.player
              frame = sampleLegacy(
                clip,
                frameAtBattleTime(
                  progress,
                  clip.frames.length - 1,
                  r.impactFrame,
                ),
                r.explicitLegacyOpponent ? r.enemy : r.user,
                r.explicitLegacyOpponent ? r.user : r.enemy,
                reverse,
              )
            } else {
              const clip = r.clip as typeof r.file.player
              frame = sampleV22(
                clip,
                frameAtBattleTime(progress, clip.frames, r.impactFrame),
                r.user,
                r.enemy,
                r.cue.actorSide === 'enemy',
              )
            }
            applyPose(
              r.actor,
              r.user,
              r.explicitLegacyOpponent ? frame.target : frame.user,
            )
            if (r.target !== r.actor)
              applyPose(
                r.target,
                r.enemy,
                r.explicitLegacyOpponent ? frame.user : frame.target,
              )
            for (const p of frame.particles) {
              ;(p.z < 0 ? r.lower : r.upper).particle(p)
            }
          }
          if (progress < 1) raf = requestAnimationFrame(tick)
          else reset()
        }
        raf = requestAnimationFrame(tick)
      })
      .catch(() => reset())
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      reset()
    }
  }, [animation])
  return (
    <>
      <canvas
        ref={behind}
        width={WIDTH}
        height={HEIGHT}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
      />
      <canvas
        ref={front}
        width={WIDTH}
        height={HEIGHT}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
      />
    </>
  )
}
