'use client'

import { useMemo, useRef, useState } from 'react'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { journalEntries } from '@/data/journal/journey-journal'
import type { TaskIcon } from '@/data/tasks/types'
import type { RequirementData } from '@/utilities/requirements'
import { ExploreCard } from './ExploreCard'
import type { ExploreDisplayItem } from './types'

const firstJournalMessage =
  'First stop: Professor Oak’s lab in Pallet Town. I’ll find out what he has in mind.'

export function getJournalMessage(
  completedTasks: readonly { taskId: string }[],
) {
  const completedIds = new Set(completedTasks.map(({ taskId }) => taskId))
  for (let index = journalEntries.length - 1; index >= 0; index--) {
    const entry = journalEntries[index]
    if (entry && completedIds.has(entry.taskId)) return entry.message
  }
  return firstJournalMessage
}

interface ExploreJournalProps {
  userData: RequirementData
  trainerName: string
  trainerBackground: string
  trainerIcon: TaskIcon
  playSelectSfx: () => void
}

export function ExploreJournal({
  activeCategory,
  ...props
}: ExploreJournalProps & { activeCategory: string }) {
  if (activeCategory !== 'Dailies') return null
  return <JournalActivity {...props} />
}

function JournalActivity({
  userData,
  trainerName,
  trainerBackground,
  trainerIcon,
  playSelectSfx,
}: ExploreJournalProps) {
  const [open, setOpen] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  // This is a local display item only; it never enters the task action flow.
  const entry = useMemo<ExploreDisplayItem>(
    () => ({
      kind: 'single',
      item: {
        id: 'my-journey-journal',
        type: 'task',
        name: 'My Journal',
        description: 'Read the latest note from your journey.',
        category: 'Dailies',
        icon: trainerIcon,
        originalData: { background: trainerBackground },
      },
    }),
    [trainerBackground, trainerIcon],
  )
  const showJournal = () => setOpen(true)

  return (
    <>
      <div
        ref={card}
        className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      >
        <ExploreCard
          entry={entry}
          trainerName={trainerName}
          userData={userData}
          activeVoyages={[]}
          activeExpedition={null}
          onAction={showJournal}
          playSelectSfx={playSelectSfx}
          setActiveShop={() => {}}
          setSelectedItem={showJournal}
        />
      </div>
      {open && (
        <GameInfoModal
          open={open}
          onOpenChange={setOpen}
          onCloseAutoFocus={(event) => {
            const button = card.current?.querySelector('button')
            if (button) {
              event.preventDefault()
              button.focus({ preventScroll: true })
            }
          }}
          title="My Journal"
          description={
            <p className="whitespace-pre-line">
              {getJournalMessage(userData.completedTasks)}
            </p>
          }
          background={trainerBackground}
          icon={
            <TaskIconDisplay
              icon={trainerIcon}
              normalizeVisibleBounds
              outlineVisiblePixels
              priority
              className="h-20 w-20 text-white md:h-24 md:w-24"
            />
          }
          resultLayout
          actionButton={
            <Button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
            >
              Back to Dailies
            </Button>
          }
        />
      )}
    </>
  )
}
