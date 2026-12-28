'use client'

import { Heart, RotateCcw } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { completeFieldResearch, startFieldResearch, type FieldResearchCompletionResult } from '@/app/(frontend)/game/field-research/actions'
import { FieldResearchShinyCatchChoice } from '@/app/(frontend)/game/field-research/shiny-catch-choice'
import { activityCardRibbon } from '@/components/game/shared/activity-card-style'
import { GameTimer } from '@/components/game/shared/game-timer'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useGameActions } from '@/context/UserContext'
import type { GameItem } from '@/data/games'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { getPokemonForm, getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import {
  advanceInvestigation,
  applyInvestigationEvent,
  createInvestigationState,
  getInvestigationDropStart,
  investigationBody,
  INVESTIGATION_EVENT_LIMIT,
  INVESTIGATION_HEIGHT,
  INVESTIGATION_WIDTH,
  type InvestigationEvent,
  type InvestigationRound,
} from '@/utilities/research/field-investigation'
import { FieldDropButton } from './field-observation'

const chipClass = 'flex min-h-8 items-center gap-1.5 rounded-full border border-game-border bg-game-surface-raised/95 px-3 py-1 text-xs font-bold text-game-ink shadow-sm'

export function FieldInvestigationGame({
  encounter, round, startTime,
}: {
  encounter: GameItem
  round: InvestigationRound
  startTime: number
}) {
  useGameMusic(encounter)
  const router = useRouter()
  const gridReturn = useGridActivityReturn()
  const { refreshUser } = useGameActions()
  const { playSfx } = useAudioActions()
  const [view, setView] = useState(() => createInvestigationState(round))
  const live = useRef(createInvestigationState(round))
  const spriteRefs = useRef<(HTMLDivElement | null)[]>([])
  const glowRef = useRef<HTMLDivElement>(null)
  const outerLine = useRef<SVGPolylineElement>(null)
  const innerLine = useRef<SVGPolylineElement>(null)
  const brokenLine = useRef<SVGPolylineElement>(null)
  const lineTip = useRef<SVGCircleElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const boardBounds = useRef<DOMRect | null>(null)
  const paintedStroke = useRef<{ path: typeof live.current.path; length: number } | null>(null)
  const paintedBrokenStroke = useRef<typeof live.current.brokenPath | null>(null)
  const lastHudTime = useRef(-100)
  const events = useRef<InvestigationEvent[]>([])
  const pointer = useRef<number | null>(null)
  const claims = useRef(new Map<string, number>())
  const request = useRef<{ won: boolean; message: string } | null>(null)
  const submitting = useRef(false)
  const [completion, setCompletion] = useState<FieldResearchCompletionResult>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [showCatch, setShowCatch] = useState(false)
  const limit = round.settings.timeLimit * 1000
  const name = (index: number) => getPokemonForm(round.specimens[index]?.formId)?.name ?? 'Pokémon'
  const [subject] = round.specimens
  const subjectName = name(0)

  // React owns the HUD, rewards and controls; the tiny moving scene is painted
  // once per animation frame without reconciling all of its image and SVG nodes.
  const paintScene = useCallback(() => {
    const state = live.current
    for (let index = 0; index < round.specimens.length; index++) {
      const node = spriteRefs.current[index]
      if (!node) continue
      const body = investigationBody(round, index, state.time)
      node.style.transform = `translate3d(${body.x / INVESTIGATION_WIDTH * 100}%,${body.y / INVESTIGATION_HEIGHT * 100}%,0)`
      if (!index && glowRef.current) {
        glowRef.current.classList.toggle('bg-amber-200/80', body.windingUp)
        glowRef.current.classList.toggle('bg-emerald-200/35', !body.windingUp)
      }
    }
    const path = state.path
    if (paintedStroke.current?.path !== path || paintedStroke.current?.length !== path.length) {
      paintedStroke.current = { path, length: path.length }
      const points = path.map(({ x, y }) => `${x},${y}`).join(' ')
      outerLine.current?.setAttribute('points', points)
      innerLine.current?.setAttribute('points', points)
      const last = path.at(-1)
      if (lineTip.current) {
        lineTip.current.style.visibility = last ? 'visible' : 'hidden'
        if (last) {
          lineTip.current.setAttribute('cx', String(last.x))
          lineTip.current.setAttribute('cy', String(last.y))
        }
      }
    }
    const broken = state.time - state.hitAt < 240 ? state.brokenPath : null
    if (paintedBrokenStroke.current !== broken) {
      paintedBrokenStroke.current = broken
      brokenLine.current?.setAttribute('points', broken?.map(({ x, y }) => `${x},${y}`).join(' ') ?? '')
    }
  }, [round])

  const publish = useCallback(() => {
    const state = live.current
    lastHudTime.current = state.time
    // The live stroke is drawn imperatively, never copied into React state.
    setView({ ...state, path: [], brokenPath: [], loopTimes: [...state.loopTimes] })
  }, [])

  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    const measure = () => { boardBounds.current = board.getBoundingClientRect() }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const finish = useCallback(async (won: boolean, message: string) => {
    if (submitting.current) return
    if (!request.current) {
      request.current = { won, message }
      pointer.current = null
      live.current.path = []
      paintScene()
      publish()
      playSfx(won ? 'good' : 'bad')
    }
    submitting.current = true
    setSaving(true)
    setSaveError(false)
    try {
      const response = await completeFieldResearch(
        encounter.id,
        request.current.won,
        Array.from(claims.current, ([id, elapsedMs]) => ({ id, elapsedMs })),
        { startedAt: startTime, events: events.current },
      )
      setCompletion(response)
    } catch {
      setSaveError(true)
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }, [encounter.id, paintScene, playSfx, publish, startTime])

  useEffect(() => {
    let animation = 0
    const tick = () => {
      if (request.current) return
      const now = Math.max(0, Date.now() - startTime)
      const before = live.current.lives
      advanceInvestigation(round, live.current, now)
      if (live.current.lives !== before && live.current.lives) playSfx('bad')
      if (!live.current.lives || now >= limit) {
        void finish(false, live.current.lives ? 'Time is up.' : 'No hearts left.')
        return
      }
      paintScene()
      // HUD timing and legacy timed bubbles only need 10 updates/second;
      // hit, loop and collection changes publish immediately.
      if (now - lastHudTime.current >= 100 || live.current.lives !== before) publish()
      animation = requestAnimationFrame(tick)
    }
    animation = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animation)
  }, [finish, limit, paintScene, playSfx, publish, round, startTime])

  const record = (event: InvestigationEvent) => {
    if (request.current || events.current.length >= INVESTIGATION_EVENT_LIMIT) return
    const before = live.current.lives
    const progress = live.current.loops
    const lineTooLongAt = live.current.lineTooLongAt
    events.current.push(event)
    applyInvestigationEvent(round, live.current, event)
    if (event.type !== 'move' || live.current.loops !== progress ||
        live.current.lives !== before || live.current.lineTooLongAt !== lineTooLongAt) publish()
    if (live.current.won) void finish(true, 'Investigation complete.')
    else if (!live.current.lives) void finish(false, 'No hearts left.')
    else if (live.current.lives !== before) playSfx('bad')
    else if (live.current.loops !== progress) playSfx('good')
  }

  const draw = (event: PointerEvent<HTMLDivElement>, type: 'down' | 'move') => {
    if (request.current || !event.isPrimary) return
    if (type === 'down' ? event.button !== 0 : event.pointerId !== pointer.current) return
    if (type === 'move' && !live.current.path.length) return
    const t = Math.max(live.current.time, Date.now() - startTime)
    if (t >= limit || events.current.length >= INVESTIGATION_EVENT_LIMIT - 1) return
    if (type === 'move') {
      const last = events.current.at(-1)
      if (last && t - last.t < 13) return
    }
    // No forced layout per pointer move. ResizeObserver and a new press
    // refresh the bounds if the viewport or device orientation changes.
    if (type === 'down' || !boardBounds.current) boardBounds.current = event.currentTarget.getBoundingClientRect()
    const bounds = boardBounds.current
    const x = Math.max(0, Math.min(INVESTIGATION_WIDTH, Math.round((event.clientX - bounds.left) / bounds.width * INVESTIGATION_WIDTH)))
    const y = Math.max(0, Math.min(INVESTIGATION_HEIGHT, Math.round((event.clientY - bounds.top) / bounds.height * INVESTIGATION_HEIGHT)))
    if (type === 'down') {
      if (pointer.current !== null) {
        if (event.currentTarget.hasPointerCapture(pointer.current)) return
        // Recover if a browser released capture without delivering the previous end event.
        // Close the old stroke in the replay log before recording the new one.
        pointer.current = null
        record({ type: 'up', t })
        if (request.current || events.current.length >= INVESTIGATION_EVENT_LIMIT - 1) return
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // The pointer may have been canceled before capture could be acquired.
        return
      }
      pointer.current = event.pointerId
    }
    record({ type, t, x, y })
  }

  const lift = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    pointer.current = null
    const t = Math.min(limit, Math.max(live.current.time, Date.now() - startTime))
    record({ type: 'up', t })
  }

  const close = () => {
    refreshUser(true, completion?.invalidates)
    if (gridReturn) gridReturn.returnFromActivity(completion?.activitySuccess === true)
    else router.push('/game/explore')
  }

  const activeDrops = !request.current && view.time < limit
    ? round.collectibleDrops.filter((drop, index) => {
        const startsAt = getInvestigationDropStart(round, index, view.loopTimes)
        return !claims.current.has(drop.id) && startsAt !== undefined && view.time >= startsAt &&
          (round.dropsOnLoops || view.time <= startsAt + drop.durationMs)
      })
    : []
  const struck = view.time - view.hitAt < 850
  const lineTooLong = view.time - view.lineTooLongAt < 1_300
  const result = completion && {
    success: completion.success && completion.activitySuccess === true,
    rewards: completion.summary,
    expeditionProgress: completion.expeditionProgress,
    message: completion.error ?? completion.message ?? request.current?.message,
  }

  return (
    <main className="game-night flex h-dvh flex-col overflow-hidden bg-game-night-canvas">
      <div className="relative h-[61dvh] shrink-0 overflow-hidden bg-game-night-surface bg-cover bg-center"
        style={encounter.background ? { backgroundImage: `url(${encounter.background})` } : undefined}>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35" />
        <div className="absolute inset-0 mx-auto max-w-[32rem]">
        {round.specimens.map((specimen, index) => {
          const body = investigationBody(round, index, 0)
          const size = body.size / INVESTIGATION_WIDTH * 100
          return (
            <div key={specimen.formId} ref={node => { spriteRefs.current[index] = node }}
              className="pointer-events-none absolute inset-0 will-change-transform"
              style={{ transform: `translate3d(${body.x / INVESTIGATION_WIDTH * 100}%,${body.y / INVESTIGATION_HEIGHT * 100}%,0)` }}>
              <div className="absolute left-0 top-0 aspect-square -translate-x-1/2 -translate-y-1/2"
                style={{ width: `${size}%`, maxWidth: body.size * 1.45 }}>
                {!index && <div ref={glowRef} className={cn('absolute inset-x-[20%] bottom-[15%] h-[12%] rounded-[100%] blur-sm', body.windingUp ? 'bg-amber-200/80' : 'bg-emerald-200/35')} />}
                <Image src={getPokemonImageUrl(specimen.formId, 'sprite', specimen.shiny)} alt={name(index)} fill sizes="25vw"
                  className="object-contain drop-shadow-md [image-rendering:pixelated]" priority />
              </div>
            </div>
          )
        })}
        <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${INVESTIGATION_WIDTH} ${INVESTIGATION_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          <g strokeLinecap="round" strokeLinejoin="round">
            <polyline ref={outerLine} points="" fill="none" stroke="#234c43" strokeWidth="7" />
            <polyline ref={innerLine} points="" fill="none" stroke="#b9ffe4" strokeWidth="3.5" />
            <circle ref={lineTip} cx="0" cy="0" r="7" fill="#f2fff8" stroke="#234c43" strokeWidth="2" style={{ visibility: 'hidden' }} />
          </g>
          <polyline ref={brokenLine} points="" fill="none" stroke="#ffc2a2" strokeWidth="4" strokeDasharray="11 7" strokeLinecap="round" />
        </svg>
        <div ref={boardRef} data-investigation-board className="absolute inset-0 cursor-crosshair touch-none select-none"
          onPointerDown={(event) => draw(event, 'down')}
          onPointerMove={(event) => draw(event, 'move')}
          onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift} />
        <div className="pointer-events-none absolute inset-0">
          {activeDrops.map((drop) => (
            <div key={drop.id} className={cn('absolute inset-0', pointer.current === null ? '[&>button]:pointer-events-auto' : '[&>button]:pointer-events-none')}>
              <FieldDropButton drop={drop} collecting={false} collectOnRelease onCollect={() => {
                if (pointer.current !== null || request.current || claims.current.has(drop.id)) return
                const elapsed = Date.now() - startTime
                const startsAt = getInvestigationDropStart(
                  round, round.collectibleDrops.indexOf(drop), live.current.loopTimes,
                )
                if (startsAt === undefined || elapsed < startsAt || elapsed >= limit ||
                    (!round.dropsOnLoops && elapsed > startsAt + drop.durationMs)) return
                claims.current.set(drop.id, elapsed)
                playSfx('good')
                publish()
              }} />
            </div>
          ))}
        </div>
        </div>
        <div className="pointer-events-none absolute inset-x-4 top-4 z-[230] flex items-start gap-2">
          <div className={chipClass} role="status">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span aria-hidden="true">{view.loops} / {round.settings.loops}</span>
            <span className="sr-only">{view.loops} of {round.settings.loops} loops</span>
          </div>
          <div className={chipClass} role="status">
            <Heart className="size-3.5 fill-current text-game-danger" aria-hidden="true" />
            <span aria-hidden="true">{view.lives}</span>
            <span className="sr-only">{view.lives} hearts left</span>
          </div>
          <div className="ml-auto">
            <GameTimer timeLeft={Math.ceil((limit - view.time) / 1000)} totalTime={round.settings.timeLimit} />
          </div>
        </div>
      </div>
      <div className="game-paper-background relative grid min-h-0 flex-1 place-items-center border-t border-game-border bg-game-surface text-game-ink">
        <h1 className={cn(activityCardRibbon, 'absolute right-0 top-0')}>Circle {subjectName}</h1>
        {subject && <div className="relative aspect-square w-24 max-h-[20dvh] max-w-[20dvh] motion-safe:animate-pulse">
          <Image src={getPokemonImageUrl(subject.formId, 'sprite', subject.shiny)} alt="" fill sizes="96px"
            className="object-contain [image-rendering:pixelated]" />
        </div>}
        <p aria-live="polite" className="sr-only">
          {saving ? 'Saving your field notes…' : lineTooLong
            ? 'Line too long. Lift and draw a closer loop.'
            : struck ? `${name(view.hitBy)} broke the line. Completed loops still count.`
              : 'Cross your own line to close a loop. Lift to clear it.'}
        </p>
        {saveError && <Button className="absolute bottom-4" onClick={() => void finish(false, '')}>Retry saving</Button>}
      </div>
      {showCatch && completion?.snapCatch && <FieldResearchShinyCatchChoice
        activityId={encounter.id} startedAt={startTime} formId={completion.snapCatch.formId}
        onRefresh={() => refreshUser(true, completion.invalidates)} />}
      {result && !showCatch && <RewardResultOverlay
        result={result} background={encounter.background} icon={encounter.icon} iconAlt={encounter.name}
        title={result.success ? 'Investigation complete' : 'Investigation incomplete'}
        onClose={close}
        onFollowUp={completion?.snapCatch ? () => setShowCatch(true) : undefined}
        secondaryAction={encounter.isEligibleForReplay && !gridReturn && !completion?.snapCatch ? (
          <Button className="w-full" onClick={async () => {
            refreshUser(true, completion?.invalidates)
            const replay = await startFieldResearch(encounter.id, true)
            if (replay.success) router.refresh()
            else close()
          }}>Play Again</Button>
        ) : undefined}
      />}
    </main>
  )
}
