'use client'

import { X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import {
  beginRockSmash,
  enterRockSmashCatch,
  finishRockSmash,
} from '@/app/(frontend)/game/research/games/rock-smash'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { useAudio } from '@/context/AudioContext'
import type { BaseGameConfig } from '@/data/games/shared'
import type { TaskExitModal } from '@/data/tasks'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import { startGame } from '@/utilities/games/client-action-recovery'
import { ACTIVITY_SETTLED_EVENT } from '@/utilities/games/update-safety'
import { ROCK_SMASH_MIN_TAP_SPACING_MS } from '@/utilities/research/rock-smash'

const ROCK_IMAGE = '/games/grid-tiles/basic-cave/floor/blockers/large.png'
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
type Round = { startTime: number; openedAt: number; requiredTaps: number; tapOffsetsMs: number[] }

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
  const [notice, setNotice] = useState('')
  const [milestone, setMilestone] = useState<TaskExitModal | null>(null)
  const phaseRef = useRef<Phase>('ready')
  const round = useRef<Round | null>(null)

  const transition = (next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }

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
      requiredTaps: result.requiredTaps,
      tapOffsetsMs: [],
    }
    if (result.completed) {
      setTaps(result.requiredTaps)
      transition('broken')
      if (result.taskExitModal) {
        setMilestone({ ...result.taskExitModal, closeButtonText: 'Continue' })
      } else {
        await enterCatch()
      }
      return
    }
    setTaps(0)
    transition('playing')
    await chipRock()
  }

  const chipRock = async () => {
    if (phaseRef.current !== 'playing' || !round.current) return
    const { startTime, openedAt, requiredTaps, tapOffsetsMs } = round.current
    const elapsed = Math.floor(performance.now() - openedAt)
    const lastTap = tapOffsetsMs[tapOffsetsMs.length - 1]
    if (
      lastTap !== undefined &&
      elapsed - lastTap < ROCK_SMASH_MIN_TAP_SPACING_MS
    )
      return
    tapOffsetsMs.push(elapsed)
    setTaps(tapOffsetsMs.length)
    if (tapOffsetsMs.length < requiredTaps) return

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
  const requiredTaps = round.current?.requiredTaps
  const rockBroke = phase === 'finishing' || phase === 'broken' || phase === 'entering'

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
      {!busy && (
        <Link
          href="/game/explore"
          aria-label="Leave"
          className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] grid size-10 place-items-center rounded-full bg-stone-950/65 text-white focus-visible:ring-2 focus-visible:ring-white"
        >
          <X aria-hidden="true" className="size-5" />
        </Link>
      )}
      <button
        type="button"
        aria-label={phase === 'broken' ? 'Open Pokémon encounter' : 'Chip away at the rock'}
        aria-disabled={busy}
        aria-busy={busy}
        className="group relative block aspect-square w-[min(80vw,55dvh,30rem)] touch-manipulation select-none rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white aria-disabled:cursor-wait"
        onKeyDown={(event) => {
          if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault()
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
            'pointer-events-none absolute inset-0 drop-shadow-xl motion-safe:transition-[transform,opacity] motion-safe:group-active:scale-95',
            rockBroke && 'opacity-25',
          )}
        >
          <Image
            src={ROCK_IMAGE}
            alt=""
            fill
            className="object-contain"
            sizes="(max-width: 600px) 80vw, 480px"
            unoptimized
            draggable={false}
          />
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none">
            {CRACKS.map((path, index) =>
              requiredTaps && taps >= Math.ceil((requiredTaps * (index + 1)) / 4) ? (
                <g key={path} strokeLinecap="round" strokeLinejoin="round">
                  <path d={path} stroke="#ead1aa" strokeWidth={2.2} />
                  <path d={path} stroke="#362820" strokeWidth={1.15} />
                </g>
              ) : null,
            )}
          </svg>
        </span>
      </button>
      <div
        role="status"
        className={cn(notice && 'absolute inset-x-4 bottom-6 mx-auto w-fit rounded-lg bg-stone-950/85 px-4 py-2 text-center text-sm font-medium text-white')}
      >
        {notice}
      </div>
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
