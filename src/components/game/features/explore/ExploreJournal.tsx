import { journalEntries } from '@/data/journal/journey-journal'

const firstJournalMessage =
  'First stop: Professor Oak’s lab in Pallet Town. I’ll find out what he has in mind.'

export function ExploreJournal({
  activeCategory,
  completedTasks,
}: {
  activeCategory: string
  completedTasks: readonly { taskId: string }[]
}) {
  if (activeCategory !== 'Dailies') return null

  const completedIds = new Set(completedTasks.map(({ taskId }) => taskId))
  let message = firstJournalMessage
  for (let index = journalEntries.length - 1; index >= 0; index--) {
    const entry = journalEntries[index]
    if (entry && completedIds.has(entry.taskId)) {
      message = entry.message
      break
    }
  }

  return (
    <section className="mb-5 rounded-md border border-game-border bg-game-surface px-4 py-3 text-game-ink">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-[0.08em]">
        My Journal
      </h2>
      <p className="whitespace-pre-line text-sm leading-relaxed">{message}</p>
    </section>
  )
}
