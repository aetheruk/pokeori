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
import { SectionDivider } from '@/components/ui/section-divider'
import { useAudio } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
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
  const { refreshUser } = useUser()
  const { playSfx } = useAudio()
  const [view, setView] = useState(() => createInvestigationState(round))
  const live = useRef(createInvestigationState(round))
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
  const subjectName = name(0)

  const publish = useCallback(() => {
    setView({ ...live.current, path: [...live.current.path], loopTimes: [...live.current.loopTimes] })
  }, [])

  const finish = useCallback(async (won: boolean, message: string) => {
    if (submitting.current) return
    if (!request.current) {
      request.current = { won, message }
      pointer.current = null
      live.current.path = []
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
  }, [encounter.id, playSfx, publish, startTime])

  useEffect(() => {
    let animation = 0
    let renderedAt = -40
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
      if (now - renderedAt >= 32) {
        publish()
        renderedAt = now
      }
      animation = requestAnimationFrame(tick)
    }
    animation = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animation)
  }, [finish, limit, playSfx, publish, round, startTime])

  const record = (event: InvestigationEvent) => {
    if (request.current || events.current.length >= INVESTIGATION_EVENT_LIMIT) return
    const before = live.current.lives
    const progress = live.current.loops
    events.current.push(event)
    applyInvestigationEvent(round, live.current, event)
    publish()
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
    const bounds = event.currentTarget.getBoundingClientRect()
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
    } else {
      const last = events.current.at(-1)
      if (last && t - last.t < 13) return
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
  const drawPath = view.path.map(({ x, y }) => `${x},${y}`).join(' ')
  const brokenPath = view.time - view.hitAt < 240
    ? view.brokenPath.map(({ x, y }) => `${x},${y}`).join(' ') : ''
  const last = view.path.at(-1)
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
          const body = investigationBody(round, index, view.time)
          const size = body.size / INVESTIGATION_WIDTH * 100
          return (
            <div key={specimen.formId} className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${body.x / INVESTIGATION_WIDTH * 100}%`, top: `${body.y / INVESTIGATION_HEIGHT * 100}%`, width: `${size}%`, maxWidth: body.size * 1.45 }}>
              {!index && <div className={cn('absolute inset-x-[20%] bottom-[15%] h-[12%] rounded-[100%] bg-emerald-200/35 blur-sm', body.windingUp && 'bg-amber-200/80')} />}
              <Image src={getPokemonImageUrl(specimen.formId, 'sprite', specimen.shiny)} alt={name(index)} fill sizes="25vw"
                className="object-contain drop-shadow-md [image-rendering:pixelated]" priority />
            </div>
          )
        })}
        <svg className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${INVESTIGATION_WIDTH} ${INVESTIGATION_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {drawPath && <g strokeLinecap="round" strokeLinejoin="round">
            <polyline points={drawPath} fill="none" stroke="#234c43" strokeWidth="7" />
            <polyline points={drawPath} fill="none" stroke="#b9ffe4" strokeWidth="3.5" />
            {last && <circle cx={last.x} cy={last.y} r="7" fill="#f2fff8" stroke="#234c43" strokeWidth="2" />}
          </g>}
          {brokenPath && <polyline points={brokenPath} fill="none" stroke="#ffc0a2" strokeWidth="4" strokeDasharray="11 7" strokeLinecap="round" />}
        </svg>
        <div data-investigation-board className="absolute inset-0 cursor-crosshair touch-none select-none"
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
      <div className="game-paper-background relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto border-t border-game-border bg-game-surface px-5 pt-10 text-game-ink">
        <span className={cn(activityCardRibbon, 'absolute right-0 top-0')}>360 Investigation</span>
        <SectionDivider className="mt-3 w-full max-w-xl" textClassName="font-medium normal-case tracking-normal text-base sm:text-lg">
          <h1>{round.penalizeNonTargetLoops ? 'Circle only' : 'Circle'} {subjectName}</h1>
        </SectionDivider>
        <p aria-live="polite" className={cn('mt-3 max-w-sm text-center text-sm text-game-muted', struck && !lineTooLong && 'text-game-danger')}>
          {saving ? 'Saving your field notes…' : lineTooLong
            ? 'Line too long. Lift and draw a closer loop.'
            : struck ? `${name(view.hitBy)} broke the line. Completed loops still count.`
              : 'Cross your own line to close a loop. Lift to clear it.'}
        </p>
        <div aria-hidden="true" className="mt-3 flex w-full max-w-56 justify-center gap-1.5">
          {Array.from({ length: round.settings.loops }, (_, i) => <span key={i} className={cn('h-1.5 max-w-6 flex-1 rounded-full bg-game-border', i < view.loops && 'bg-game-moss-strong')} />)}
        </div>
        {saveError && <Button className="mt-3" onClick={() => void finish(false, '')}>Retry saving</Button>}
      </div>
      <div className="border-t border-game-border bg-game-surface px-4 py-3">
        <Button className="w-full" disabled={saving} onClick={() => request.current ? close() : void finish(false, 'Investigation ended.')}>Leave</Button>
      </div>
      {showCatch && completion?.snapCatch && <FieldResearchShinyCatchChoice
        activityId={encounter.id} startedAt={startTime} pokemonName={subjectName}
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
