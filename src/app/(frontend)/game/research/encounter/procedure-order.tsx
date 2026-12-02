'use client'

import type { GameDataKeys } from '@/utilities/requirements/analysis'

import {
  CircleAlert,
  CircleHelp,
  GripVertical,
  ListChecks,
  ListOrdered,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  completeGame,
  startGame,
  submitGameAnswer,
} from '@/utilities/games/client-action-recovery'
import { GameTimer } from '@/components/game/shared/game-timer'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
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

function moveCard(
  cards: ProcedureOrderCard[],
  fromIndex: number,
  toIndex: number,
) {
  if (toIndex < 0 || toIndex >= cards.length || fromIndex === toIndex) {
    return cards
  }
  const next = [...cards]
  const [card] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, card)
  return next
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
  const dragCardIdRef = useRef<string | null>(null)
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
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const canReorder = gameStarted && !gameEnded && !isSubmitting
  const remainingChecks = Math.max(0, maxSubmissions - submissions)
  const selectedCard = cards.find((card) => card.id === selectedCardId)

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
    if (!canReorder) return
    setSelectedCardId(null)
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
  }, [canReorder, cards, finish, playSfx, submissions])

  const placeCard = (id: string, toIndex: number) => {
    const fromIndex = cards.findIndex((card) => card.id === id)
    if (!canReorder || fromIndex < 0 || toIndex < 0 || toIndex >= cards.length) return
    setSelectedCardId(null)
    if (fromIndex === toIndex) return

    setCards(moveCard(cards, fromIndex, toIndex))
    setFeedback(null)
    setAnnouncement(`${cards[fromIndex].label} moved to position ${toIndex + 1}.`)
    playSfx('select')
  }

  const choosePosition = (id: string, index: number) => {
    if (!canReorder) return
    if (selectedCardId && selectedCardId !== id) {
      placeCard(selectedCardId, index)
      return
    }
    setSelectedCardId(selectedCardId === id ? null : id)
    setAnnouncement(selectedCardId === id ? 'Selection cleared.' : `${cards[index].label} selected. Choose a position, or press Up or Down to move it one step.`)
  }

  const clearDrag = () => {
    dragCardIdRef.current = null
    setDragOverId(null)
  }

  return (
    <div className="relative h-dvh min-h-0 overflow-hidden bg-game-night-canvas text-game-night-ink">
      <Image
        src={encounter.background || '/backgrounds/forest.avif'}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-linear-to-b from-[#172733]/35 via-[#172733]/8 to-[#172733]/65" />

      <main className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-lg flex-col px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 md:py-6">
        <h1 className="sr-only">{encounter.name}</h1>
        <header className="flex shrink-0 items-center justify-between px-1 pb-3">
          <GameTimer timeLeft={timeLeft} totalTime={timeLimit} tone="scene" colorOverride={timeLeft <= 5 ? 'text-red-300' : 'text-white'} />
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-full border border-white/30 bg-[#1b2628]/90 text-white transition-colors hover:bg-[#29393c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            onClick={() => setHelpOpen(true)}
            aria-label="How to play"
          >
            <CircleHelp className="size-5" aria-hidden="true" />
          </button>
        </header>

        <section className="my-auto flex min-h-0 shrink flex-col" aria-label="Sequence puzzle">
          <p className="sr-only" role="status">{announcement}</p>
          <div className="custom-scrollbar min-h-0 flex-auto overflow-y-auto overscroll-contain px-1 py-1.5">
            {!gameStarted ? (
              <p className="p-3 text-sm text-white" role="status">Getting the steps ready…</p>
            ) : (
              <ol className="space-y-1.5" aria-label="Ordered procedure steps" aria-describedby="procedure-instructions">
                {cards.map((card, index) => {
                  const picked = card.id === selectedCardId
                  const dragOver = dragOverId === card.id && dragCardIdRef.current !== card.id
                  return (
                    <motion.li
                      key={card.id}
                      layout={reduceMotion ? false : 'position'}
                      transition={{ layout: { duration: 0.18, ease: 'easeOut' } }}
                      className={cn(
                        'group flex min-h-12 items-stretch rounded-lg border text-[#fcf4e4] shadow-[0_2px_5px_#0e171a66]',
                        picked || dragOver
                          ? 'border-[#b8dfc7] bg-[#24473e]/95'
                          : 'border-[#e9d5ac]/25 bg-[#1b2628]/92',
                      )}
                      onDragOver={(event) => {
                        if (!canReorder || dragCardIdRef.current === null) return
                        event.preventDefault()
                        event.dataTransfer.dropEffect = 'move'
                        setDragOverId(card.id)
                      }}
                      onDrop={(event) => {
                        const draggedCardId = dragCardIdRef.current
                        if (!canReorder || draggedCardId === null) return
                        event.preventDefault()
                        clearDrag()
                        placeCard(draggedCardId, index)
                      }}
                    >
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg pr-2 text-left transition-colors enabled:hover:bg-white/8 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#d1e9d2] sm:gap-3"
                        aria-label={selectedCard && !picked
                          ? `Move ${selectedCard.label} to position ${index + 1} (${card.label})`
                          : `${card.label}, position ${index + 1}`}
                        aria-pressed={selectedCard && !picked ? undefined : picked}
                        aria-describedby={card.description ? `procedure-card-${card.id}` : undefined}
                        onClick={() => choosePosition(card.id, index)}
                        onKeyDown={(event) => {
                          if (!picked) return
                          if (event.key === 'Escape') {
                            event.preventDefault()
                            choosePosition(card.id, index)
                          } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                            event.preventDefault()
                            placeCard(card.id, index + (event.key === 'ArrowUp' ? -1 : 1))
                          }
                        }}
                        disabled={!canReorder}
                      >
                        <span className={cn(
                          'flex w-9 shrink-0 self-stretch items-center justify-center rounded-l-[7px] font-mono text-xs font-bold tabular-nums sm:w-10',
                          picked ? 'bg-[#b8dfc7] text-[#1b362e]' : 'bg-[#38352e] text-[#f2e4ca]',
                        )} aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#f4dbab]/30 bg-[#dac69e]" aria-hidden="true">
                          {card.icon ? (
                            <TaskIconDisplay icon={card.icon} className="size-7" />
                          ) : (
                            <ListOrdered className="size-4 text-[#263332]" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 py-1.5">
                          <span className="block text-sm font-semibold leading-tight">{card.label}</span>
                          {card.description ? (
                            <span id={`procedure-card-${card.id}`} className="mt-0.5 block text-xs leading-snug text-[#e7d7b7]">{card.description}</span>
                          ) : null}
                        </span>
                        {picked ? (
                          <span className="shrink-0 rounded bg-[#b8dfc7]/15 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-[#d1e9d2]" aria-hidden="true">Moving</span>
                        ) : null}
                      </button>
                      <span
                        className={cn(
                          'hidden w-11 shrink-0 select-none items-center justify-center rounded-r-lg text-[#e7d7b7] [@media(pointer:fine)]:flex',
                          canReorder && 'cursor-grab active:cursor-grabbing',
                        )}
                        draggable={canReorder}
                        aria-hidden="true"
                        onDragStart={(event) => {
                          if (!canReorder) return
                          dragCardIdRef.current = card.id
                          setSelectedCardId(null)
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', card.label)
                          if (event.currentTarget.parentElement) {
                            event.dataTransfer.setDragImage(event.currentTarget.parentElement, 28, 22)
                          }
                        }}
                        onDragEnd={clearDrag}
                      >
                        <GripVertical className="size-4" />
                      </span>
                    </motion.li>
                  )
                })}
              </ol>
            )}
          </div>

          <footer className="shrink-0 px-1 pt-2">
            {feedback ? (
              <p className="mb-2 flex items-start gap-2 rounded-lg border border-[#dc957f]/50 bg-[#30211c]/95 px-3 py-2 text-xs leading-snug text-[#ffcfba] sm:text-sm" role="status">
                <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
                <span>{feedback}</span>
              </p>
            ) : null}
            <div className="mb-2 flex min-h-7 items-center justify-between gap-2 rounded-lg bg-[#1b2628]/95 px-2.5 py-1 text-xs text-[#f2e4ca] sm:px-3">
              <p id="procedure-instructions" className="leading-snug">
                {selectedCard ? 'Choose its new slot.' : 'Choose a step, then its slot.'}
              </p>
              <span className="shrink-0 tabular-nums">
                {remainingChecks} {remainingChecks === 1 ? 'check' : 'checks'} left
              </span>
            </div>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!canReorder}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#fbebc9]/55 bg-[#e7d7b7] px-3 text-sm font-bold text-[#263332] shadow-[0_3px_8px_#0e171a66] transition-colors enabled:hover:bg-[#f6e9cb] enabled:active:bg-[#dac69e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b8dfc7] disabled:opacity-60"
            >
              <ListChecks className="size-4" aria-hidden="true" />
              {isSubmitting ? 'Checking…' : 'Check sequence'}
            </button>
          </footer>
        </section>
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
              Choose a step, then choose its new position. Choose the same step
              again to cancel. On desktop you can also drag the grip, or select a
              step and press the Up or Down arrow key.
            </p>
            <p>
              You have <strong>{maxSubmissions} checks</strong>. Moving a step
              doesn’t use a check.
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
