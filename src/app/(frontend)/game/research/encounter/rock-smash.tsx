'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  beginRockSmash,
  enterRockSmashCatch,
  finishRockSmash,
} from '@/app/(frontend)/game/research/games/rock-smash'
import { GameTimer } from '@/components/game/shared/game-timer'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { Button } from '@/components/ui/button'
import { useAudio } from '@/context/AudioContext'
import type { BaseGameConfig } from '@/data/games/shared'
import {
  JOHTO_ROCK_SMASH_TAPS,
  JOHTO_ROCK_SMASH_TIME_SECONDS,
} from '@/data/johto-crystal-investigation'
import type { TaskExitModal } from '@/data/tasks'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import { startGame } from '@/utilities/games/client-action-recovery'
import { ACTIVITY_SETTLED_EVENT } from '@/utilities/games/update-safety'
import { ROCK_SMASH_MIN_TAP_SPACING_MS } from '@/utilities/research/rock-smash'

const ROCK_IMAGE = '/games/grid-tiles/basic-cave/floor/blockers/large.png'
const ROUND_MS = JOHTO_ROCK_SMASH_TIME_SECONDS * 1_000
const CRACKS = [
  'M52 31 L42 43 L48 51 L37 63 L40 73',
  'M48 51 L59 52 L64 66 L77 72 M64 66 L60 76',
  'M42 43 L32 39 L27 46 L20 46 M59 52 L68 43 L76 42',
]

type Phase =
  | 'ready'
  | 'starting'
  | 'playing'
  | 'expired'
  | 'finishing'
  | 'broken'
  | 'entering'
type Round = { startTime: number; openedAt: number; tapOffsetsMs: number[] }

type RockSmashGameProps = {
  encounter: Pick<
    BaseGameConfig,
    'id' | 'name' | 'background' | 'music' | 'subCategory'
  >
  initialState?: unknown
}

export function RockSmashGame({ encounter }: RockSmashGameProps) {
  useGameMusic(encounter)
  const { playSfx } = useAudio()
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('ready')
  const [taps, setTaps] = useState(0)
  const [seconds, setSeconds] = useState(JOHTO_ROCK_SMASH_TIME_SECONDS)
  const [notice, setNotice] = useState('')
  const [milestone, setMilestone] = useState<TaskExitModal | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const round = useRef<Round | null>(null)

  const transition = (next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }

  useEffect(() => {
    if (phase !== 'playing') return
    const updateClock = () => {
      if (!round.current || phaseRef.current !== 'playing') return
      const msLeft = Math.max(
        0,
        ROUND_MS - (performance.now() - round.current.openedAt),
      )
      setSeconds(Math.ceil(msLeft / 1_000))
      if (!msLeft) {
        transition('expired')
        setNotice('The rock held. Give it another go!')
        playSfx('bad')
        window.dispatchEvent(new Event(ACTIVITY_SETTLED_EVENT))
      }
    }
    updateClock()
    const timer = window.setInterval(updateClock, 50)
    return () => window.clearInterval(timer)
  }, [phase, playSfx])

  const enterCatch = async () => {
    if (phaseRef.current !== 'broken' || !round.current) return
    transition('entering')
    setNotice('')
    const startTime = round.current.startTime
    const result = await recoverGameAction(
      () => enterRockSmashCatch({ startTime }),
      'The encounter could not be opened. Retry to continue.',
    )
    if (!result.success) {
      setNotice(result.error || 'The encounter could not be opened.')
      transition('broken')
      return
    }
    window.dispatchEvent(new Event(ACTIVITY_SETTLED_EVENT))
    router.push('/game/locations/encounter')
  }

  const begin = async () => {
    if (phaseRef.current !== 'ready' && phaseRef.current !== 'expired') return
    transition('starting')
    setNotice('')
    const activity = await startGame(encounter.id)
    if (!activity.success) {
      setNotice(activity.error || 'The game could not be started.')
      transition('expired')
      return
    }
    const result = await recoverGameAction(
      () => beginRockSmash(),
      'The round could not be started. Retry to connect.',
    )
    if (!result.success || result.startTime === undefined) {
      setNotice(result.error || 'The round could not be started.')
      transition('expired')
      return
    }

    round.current = {
      startTime: result.startTime,
      openedAt: performance.now(),
      tapOffsetsMs: [],
    }
    if (result.completed) {
      setTaps(JOHTO_ROCK_SMASH_TAPS)
      transition('broken')
      await enterCatch()
      return
    }
    setTaps(0)
    setSeconds(JOHTO_ROCK_SMASH_TIME_SECONDS)
    transition('playing')
  }

  const chipRock = async () => {
    if (phaseRef.current !== 'playing' || !round.current) return
    const { startTime, openedAt, tapOffsetsMs } = round.current
    const elapsed = Math.floor(performance.now() - openedAt)
    const lastTap = tapOffsetsMs[tapOffsetsMs.length - 1]
    if (
      elapsed >= ROUND_MS ||
      (lastTap !== undefined &&
        elapsed - lastTap < ROCK_SMASH_MIN_TAP_SPACING_MS)
    )
      return
    tapOffsetsMs.push(elapsed)
    setTaps(tapOffsetsMs.length)
    if (tapOffsetsMs.length < JOHTO_ROCK_SMASH_TAPS) return

    transition('finishing')
    const result = await recoverGameAction(
      () => finishRockSmash({ startTime, tapOffsetsMs }),
      'The result could not be confirmed. Retry to save this same round.',
      (response) => !response.success && response.retryable ? response.error : undefined,
    )

    if (!result.success) {
      setNotice(result.error || 'The rock held. Give it another go!')
      transition('expired')
      playSfx('bad')
      window.dispatchEvent(new Event(ACTIVITY_SETTLED_EVENT))
      return
    }

    playSfx('good')
    transition('broken')
    if (result.taskExitModal) {
      setMilestone({ ...result.taskExitModal, closeButtonText: 'Continue' })
    } else {
      await enterCatch()
    }
  }

  const busy =
    phase === 'starting' || phase === 'finishing' || phase === 'entering'
  const label = {
    ready: 'Start',
    starting: 'Getting ready…',
    playing: 'Tap the rock!',
    expired: 'Try again',
    finishing: 'Breaking through…',
    broken: 'See what’s inside',
    entering: 'Something stirred…',
  }[phase]

  return (
    <main className="relative isolate flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-stone-900 p-4 sm:p-6">
      {encounter.background && (
        <Image
          src={encounter.background}
          alt=""
          fill
          className="-z-20 object-cover"
          unoptimized
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-stone-950/45"
      />
      <section className="w-full max-w-sm rounded-2xl border border-game-border-strong bg-game-surface-raised p-4 text-game-ink shadow-xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">{encounter.name}</h1>
          <GameTimer
            timeLeft={seconds}
            totalTime={JOHTO_ROCK_SMASH_TIME_SECONDS}
            colorOverride={seconds > 2 ? 'text-game-moss' : undefined}
          />
        </div>

        <p className="mt-2 text-sm">
          Tap the rock {JOHTO_ROCK_SMASH_TAPS} times before the timer runs out.
        </p>

        <Button
          type="button"
          variant="outline"
          aria-disabled={busy}
          className="group mt-4 flex h-auto min-h-44 w-full touch-manipulation select-none flex-col justify-center gap-1 rounded-xl border border-game-border-strong bg-game-canvas/65 px-4 py-2 text-game-ink hover:bg-game-canvas focus-visible:ring-2 focus-visible:ring-game-ink aria-disabled:cursor-wait"
          onKeyDown={(event) => {
            if (event.repeat && (event.key === ' ' || event.key === 'Enter'))
              event.preventDefault()
          }}
          onClick={() => {
            if (phaseRef.current === 'playing') void chipRock()
            else if (phaseRef.current === 'broken') void enterCatch()
            else void begin()
          }}
        >
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none relative block size-32 drop-shadow-md motion-safe:transition-transform',
              phase === 'playing' && 'motion-safe:group-active:scale-95',
              taps >= JOHTO_ROCK_SMASH_TAPS && 'opacity-25',
            )}
          >
            <Image
              src={ROCK_IMAGE}
              alt=""
              fill
              className="object-contain [image-rendering:pixelated]"
              unoptimized
              draggable={false}
            />
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 size-full"
              fill="none"
            >
              {CRACKS.map(
                (path, index) =>
                  taps >=
                    Math.ceil((JOHTO_ROCK_SMASH_TAPS * (index + 1)) / 4) && (
                    <g key={path} strokeLinecap="round" strokeLinejoin="round">
                      <path d={path} stroke="#ead1aa" strokeWidth={3} />
                      <path d={path} stroke="#362820" strokeWidth={1.5} />
                    </g>
                  ),
              )}
            </svg>
          </span>
          <span className="font-semibold">{label}</span>
        </Button>

        <div className="mt-3 flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Rock damage"
            aria-valuemin={0}
            aria-valuenow={taps}
            aria-valuemax={JOHTO_ROCK_SMASH_TAPS}
            className="h-2 flex-1 overflow-hidden rounded-full bg-game-border"
          >
            <div
              className="h-full rounded-full bg-game-moss motion-safe:transition-[width]"
              style={{ width: `${(taps / JOHTO_ROCK_SMASH_TAPS) * 100}%` }}
            />
          </div>
          <span aria-hidden="true" className="font-mono text-sm tabular-nums">
            {taps}/{JOHTO_ROCK_SMASH_TAPS}
          </span>
        </div>
        <div
          role="status"
          className={cn(notice && 'mt-3 text-sm font-medium text-game-danger')}
        >
          {notice}
        </div>
        <Button
          asChild
          variant="ghost"
          className={cn('mt-2 w-full', busy && 'invisible')}
        >
          <Link href="/game/explore">Leave</Link>
        </Button>
      </section>
      <TaskExitDialog
        data={milestone}
        open={milestone !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMilestone(null)
            void enterCatch()
          }
        }}
      />
    </main>
  )
}
