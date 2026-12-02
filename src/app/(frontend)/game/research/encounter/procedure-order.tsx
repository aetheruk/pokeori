'use client'

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { GameDataKeys } from '@/utilities/requirements/analysis'

import {
  CircleAlert,
  CircleHelp,
  GripVertical,
  ListChecks,
  ListOrdered,
} from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  completeGame,
  startGame,
  submitGameAnswer,
} from '@/utilities/games/client-action-recovery'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GameProgressChip } from '@/components/game/shared/game-progress-chip'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAudio } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import type {
  ProcedureOrderCard,
  ProcedureOrderGameConfig,
} from '@/data/games/procedure-order'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'

interface ProcedureOrderGameProps {
  encounter: ProcedureOrderGameConfig & { isEligibleForReplay?: boolean }
  initialState?: any
}

const procedureTileClass = 'min-h-12 h-auto w-full justify-start gap-2.5 whitespace-normal px-3 py-1.5 text-left'

function ProcedureTile({ card }: { card: ProcedureOrderCard }) {
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center" aria-hidden="true">
        {card.icon ? (
          <TaskIconDisplay icon={card.icon} className="size-8" />
        ) : (
          <ListOrdered className="size-5 text-game-muted" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight sm:text-base">{card.label}</span>
        {card.description ? (
          <span className="mt-0.5 block text-xs leading-snug text-game-muted">{card.description}</span>
        ) : null}
      </span>
      <GripVertical className="size-4 shrink-0 text-game-muted" aria-hidden="true" />
    </>
  )
}

function SortableProcedureTile({
  card,
  disabled,
  reduceMotion,
}: {
  card: ProcedureOrderCard
  disabled: boolean
  reduceMotion: boolean
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, disabled })

  return (
    <li
      ref={setNodeRef}
      className={cn(isDragging && 'opacity-25')}
      style={{ transform: CSS.Transform.toString(transform), transition: reduceMotion ? undefined : transition }}
    >
      <Button
        {...attributes}
        {...listeners}
        ref={setActivatorNodeRef}
        type="button"
        variant="outline"
        disabled={disabled}
        className={cn(procedureTileClass, 'touch-pan-y select-none bg-game-surface-raised enabled:cursor-grab [-webkit-touch-callout:none] [&_img]:pointer-events-none')}
      >
        <ProcedureTile card={card} />
      </Button>
    </li>
  )
}

export function ProcedureOrderGame({
  encounter,
  initialState,
}: ProcedureOrderGameProps) {
  useGameMusic(encounter)
  const reduceMotion = useReducedMotion()
  const { playSfx } = useAudio()
  const { refreshUser } = useUser()
  const completionInvalidatesRef = useRef<GameDataKeys[] | undefined>(undefined)
  const router = useRouter()
  const completionRef = useRef(false)
  const timeLimit = encounter.settings.timeLimit ?? 90
  const maxSubmissions = encounter.settings.maxSubmissions ?? 3

  const [cards, setCards] = useState<ProcedureOrderCard[]>(
    initialState?.roundData?.cards || encounter.settings.cards,
  )
  const [timeLeft, setTimeLeft] = useState(initialState?.timeLeft ?? timeLimit)
  const [submissions, setSubmissions] = useState(
    initialState?.roundData?.submissions || 0,
  )
  const [gameStarted, setGameStarted] = useState(!!initialState)
  const [gameEnded, setGameEnded] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [result, setResult] = useState<any | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [activeCardId, setActiveCardId] = useState<string | null>(null)
  const canReorder = gameStarted && !gameEnded && !isSubmitting
  const remainingChecks = Math.max(0, maxSubmissions - submissions)
  const cardIds = cards.map((card) => card.id)
  const activeCard = cards.find((card) => card.id === activeCardId)
  const cardLabel = (id: UniqueIdentifier) => cards.find((card) => card.id === id)?.label ?? 'Step'
  const cardPosition = (id: UniqueIdentifier) => cardIds.indexOf(String(id)) + 1
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold distinguishes a reorder from scrolling on compact screens.
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const finish = useCallback(
    async (success: boolean, message: string) => {
      if (completionRef.current) return
      completionRef.current = true
      setGameEnded(true)
      const completion = await completeGame(encounter.id, success)
      completionInvalidatesRef.current = completion.invalidates
      const finalSuccess = success && completion.success
      setResult({
        success: finalSuccess,
        message: finalSuccess
          ? 'The sequence holds together.'
          : completion.error || message,
        rewards: completion.summary,
      })
      playSfx(finalSuccess ? 'good' : 'bad')
    },
    [encounter.id, playSfx],
  )

  const initialise = useCallback(async () => {
    if (gameStarted) return
    const start = await startGame(encounter.id)
    if (!start.success) {
      setResult({
        success: false,
        message: start.error || 'Could not begin this procedure.',
      })
      return
    }
    setCards(start.roundData?.cards || encounter.settings.cards)
    setSubmissions(start.roundData?.submissions || 0)
    setTimeLeft(
      start.restored && start.expiry
        ? Math.max(0, Math.floor((start.expiry - Date.now()) / 1000))
        : timeLimit,
    )
    setGameStarted(true)
  }, [encounter.id, encounter.settings.cards, gameStarted, timeLimit])

  useEffect(() => {
    void initialise()
  }, [initialise])

  useEffect(() => {
    if (!gameStarted || gameEnded) return
    const timer = window.setInterval(() => {
      setTimeLeft((current: number) => {
        if (current <= 1) {
          void finish(false, 'Time ran out before the sequence was complete.')
          return 0
        }
        return current - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [finish, gameEnded, gameStarted])

  const submit = useCallback(async () => {
    if (!canReorder || activeCardId !== null) return
    setIsSubmitting(true)
    setFeedback(null)
    const answer = await submitGameAnswer({
      cardIds: cards.map((card) => card.id),
    })
    setIsSubmitting(false)

    if (!answer.success) {
      setFeedback(answer.error || 'That sequence could not be checked.')
      return
    }

    const nextSubmissions = Number(answer.submissions || submissions + 1)
    setSubmissions(nextSubmissions)
    if (answer.correct) {
      await finish(true, 'The sequence is complete.')
      return
    }
    if (answer.gameOver) {
      await finish(false, 'The safe sequence was not completed.')
      return
    }
    setFeedback(
      answer.message || 'That order leaves an important dependency unresolved.',
    )
    playSfx('bad')
  }, [activeCardId, canReorder, cards, finish, playSfx, submissions])

  const dropCard = ({ active, over }: DragEndEvent) => {
    setActiveCardId(null)
    if (!canReorder || !over || active.id === over.id) return
    const fromIndex = cardIds.indexOf(String(active.id))
    const toIndex = cardIds.indexOf(String(over.id))
    if (fromIndex < 0 || toIndex < 0) return

    setCards(arrayMove(cards, fromIndex, toIndex))
    setFeedback(null)
    playSfx('select')
  }

  return (
    <div className="game-activity-chrome relative h-dvh min-h-0 overflow-hidden bg-game-canvas text-game-ink">
      <Image
        src={encounter.background || '/backgrounds/forest.avif'}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-game-canvas/40" />

      <main className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-lg flex-col px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 md:pt-6">
        <h1 className="sr-only">{encounter.name}</h1>
        <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-1 pb-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 rounded-full border-game-border bg-game-surface-raised/95 shadow-sm"
            onClick={() => setHelpOpen(true)}
            aria-label="How to play"
          >
            <CircleHelp className="size-5" aria-hidden="true" />
          </Button>
          <GameProgressChip remaining={remainingChecks} total={maxSubmissions} />
          <GameTimer timeLeft={timeLeft} totalTime={timeLimit} className="justify-self-end" />
        </header>

        <section className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-2" aria-label="Sequence puzzle">
          {!gameStarted ? (
            <p className="p-3 text-sm text-game-ink" role="status">Getting the steps ready…</p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis]}
              onDragStart={({ active }) => setActiveCardId(String(active.id))}
              onDragCancel={() => setActiveCardId(null)}
              onDragEnd={dropCard}
              accessibility={{
                screenReaderInstructions: {
                  draggable: 'Press Space to pick up a step. Use the arrow keys to move it, then press Space to drop it, or Escape to cancel.',
                },
                announcements: {
                  onDragStart: ({ active }) => `Picked up ${cardLabel(active.id)}.`,
                  onDragOver: ({ active, over }) => over && active.id !== over.id
                    ? `${cardLabel(active.id)} over position ${cardPosition(over.id)}.`
                    : undefined,
                  onDragEnd: ({ active, over }) => over && active.id !== over.id
                    ? `${cardLabel(active.id)} moved to position ${cardPosition(over.id)}.`
                    : `${cardLabel(active.id)} was not moved.`,
                  onDragCancel: () => 'Move cancelled.',
                },
              }}
            >
              <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
                <div className="flex min-h-full flex-col">
                  <ol className="my-auto space-y-2" aria-label="Ordered procedure steps">
                    {cards.map((card) => <SortableProcedureTile key={card.id} card={card} disabled={!canReorder} reduceMotion={!!reduceMotion} />)}
                  </ol>
                </div>
              </SortableContext>
              <DragOverlay adjustScale={false} dropAnimation={null}>
                {activeCard ? (
                  <Button asChild variant="outline" className={cn(procedureTileClass, 'border-game-border-strong bg-game-surface-raised shadow-lg')}>
                    <div aria-hidden="true"><ProcedureTile card={activeCard} /></div>
                  </Button>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </section>

        <footer className="shrink-0 px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:pb-6">
          {feedback ? (
            <p className="mb-2 flex items-start gap-2 rounded-md border border-game-border bg-game-surface-raised px-3 py-2 text-xs leading-snug text-game-danger sm:text-sm" role="status">
              <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          ) : null}
          <Button
            type="button"
            size="lg"
            onClick={() => void submit()}
            disabled={!canReorder || activeCardId !== null}
            className="w-full"
          >
            <ListChecks className="size-4" aria-hidden="true" />
            {isSubmitting ? 'Checking…' : 'Check order'}
          </Button>
        </footer>
      </main>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>How to play {encounter.name}</DialogTitle>
            <DialogDescription>{encounter.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm leading-relaxed text-game-ink">
            <p>
              Put steps that depend on each other in order. Independent steps can
              go in either order.
            </p>
            <p>
              Hold and drag a step on touch, or drag it with a mouse. On a
              keyboard, press Space to pick it up, use the arrow keys to
              move it, and press Space to drop it.
            </p>
            <p>
              You have <strong>{maxSubmissions} guesses</strong>. Dragging a step
              doesn’t use a guess.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {result ? (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          onClose={async () => {
            if (result.success) await refreshUser(true, completionInvalidatesRef.current)
            router.push('/game/explore')
          }}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title={result.success ? 'Success' : 'Fail'}
        />
      ) : null}
    </div>
  )
}
