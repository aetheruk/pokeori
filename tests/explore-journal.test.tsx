import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ExploreJournal } from '@/components/game/features/explore/ExploreJournal'
import { journalEntries } from '@/data/journal/journey-journal'
import { tasks } from '@/data/tasks'

const renderJournal = (activeCategory: string, ...taskIds: string[]) =>
  renderToStaticMarkup(
    <ExploreJournal
      activeCategory={activeCategory}
      completedTasks={taskIds.map((taskId) => ({ taskId }))}
    />,
  )

describe('Explore My Journal', () => {
  test('renders a heading and the opening note in Dailies only', () => {
    expect(renderJournal('Dailies')).toContain('My Journal</h2>')
    expect(renderJournal('Dailies')).toContain('First stop: Professor Oak’s lab')
    for (const category of ['Kanto', 'Johto', '???', '']) {
      expect(renderJournal(category, 'tutorial-1')).toBe('')
    }
  })

  test('uses authored story order regardless of the order of completed tasks', () => {
    const markup = renderJournal(
      'Dailies',
      'new-bark-a-whole-new-world',
      'tag-team',
      'tutorial-1',
    )
    expect(markup).toContain('We made it to New Bark Town.')
    expect(markup).not.toContain('Oak gave me a Starter Ball')
  })

  test('keeps the Celadon briefing until Regroup is completed', () => {
    const leads = [
      'rooftop-mysterious-offer',
      'a-craftsmans-secret',
      'erikas-gossip',
      'corporate-takeover',
    ]
    const briefing = renderJournal('Dailies', 'tag-team', ...leads)
    expect(briefing).toBe(renderJournal('Dailies', 'tag-team'))
    for (const label of ['Department Store:', 'The mansion up north:', 'Erika:', 'Game Corner:']) {
      expect(briefing).toContain(label)
    }
    expect(renderJournal('Dailies', 'regroup-effort', ...leads, 'tag-team')).toContain(
      'The leads fit together.',
    )
  })

  test('maps nonempty entries to unique one-time tasks', () => {
    const tasksById = new Map(tasks.map((task) => [task.id, task]))
    const seen = new Set<string>()
    for (const { taskId, message } of journalEntries) {
      expect(seen.has(taskId)).toBe(false)
      expect(tasksById.get(taskId)?.repeatable).toBe(false)
      expect(message.trim()).not.toBe('')
      seen.add(taskId)
    }
  })
})
