import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ExploreJournal,
  getJournalMessage,
} from '@/components/game/features/explore/ExploreJournal'
import { journalEntries } from '@/data/journal/journey-journal'
import { JOHTO_BOY_AT_HARBOUR_TASK_ID, JOHTO_ON_HIS_TRAIL_TASK_ID, JOHTO_TRACING_STEPS_TASK_ID } from '@/data/johto-crystal-investigation'
import { route30FlyingFishTaskId, route30JohnPokemonTaskId, route30MrPokemonHouseTaskId } from '@/data/route-30'
import { tasks } from '@/data/tasks'
import type { RequirementData } from '@/utilities/requirements'

const userData = {
  user: { id: 'journal-test' },
  completedTasks: [{ taskId: 'tag-team' }],
} as RequirementData

const renderJournal = (activeCategory: string) =>
  renderToStaticMarkup(
    <ExploreJournal
      activeCategory={activeCategory}
      userData={userData}
      trainerName="Test Trainer"
      trainerBackground="/backgrounds/chansey.avif"
      trainerIcon={{ type: 'lucide', id: 'MapPin' }}
      playSelectSfx={() => {}}
    />,
  )

const getMessage = (...taskIds: string[]) =>
  getJournalMessage(taskIds.map((taskId) => ({ taskId })))

describe('Explore My Journal', () => {
  test('remembers the Crystal was safe on landing after speaking to Ray', () => {
    expect(getMessage(JOHTO_TRACING_STEPS_TASK_ID, 'new-bark-whats-in-the-case'))
      .toContain('We still had the Crystal when we landed.')
  })

  test('points back to the harbour after Elm recognises the boy', () => {
    expect(getMessage(JOHTO_BOY_AT_HARBOUR_TASK_ID, JOHTO_TRACING_STEPS_TASK_ID))
      .toContain('ask at the harbour')
  })

  test('points to the cave off Route 31 after getting the witness’s lead', () => {
    expect(getMessage(JOHTO_ON_HIS_TRAIL_TASK_ID, JOHTO_BOY_AT_HARBOUR_TASK_ID))
      .toContain('cave off Route 31')
  })

  test('renders a normal task card only in Dailies and keeps its note behind the button', () => {
    const markup = renderJournal('Dailies')
    expect(markup).toContain('My Journal</h3>')
    expect(markup).toContain('View task:')
    expect(markup).toContain('/backgrounds/chansey.avif')
    expect(markup).not.toContain('Choo gave me four leads')
    for (const category of ['Kanto', 'Johto', '???', '']) {
      expect(renderJournal(category)).toBe('')
    }
  })

  test('has an opening note before any mapped task is completed', () => {
    expect(getMessage()).toContain('First stop: Professor Oak’s lab')
  })

  test('uses authored story order regardless of the order of completed tasks', () => {
    const message = getMessage(
      'new-bark-a-whole-new-world',
      'tag-team',
      'tutorial-1',
    )
    expect(message).toContain('We made it to New Bark Town.')
    expect(message).not.toContain('Oak gave me a Starter Ball')
  })

  test('keeps the Celadon briefing until Regroup is completed', () => {
    const leads = [
      'rooftop-mysterious-offer',
      'a-craftsmans-secret',
      'erikas-gossip',
      'corporate-takeover',
    ]
    const briefing = getMessage('tag-team', ...leads)
    expect(briefing).toBe(getMessage('tag-team'))
    for (const label of ['Department Store:', 'The mansion up north:', 'Erika:', 'Game Corner:']) {
      expect(briefing).toContain(label)
    }
    expect(getMessage('regroup-effort', ...leads, 'tag-team')).toContain(
      'The leads fit together.',
    )
  })

  test('points the player to Route 29 only after speaking to Elm', () => {
    expect(getMessage('new-bark-a-whole-new-world')).not.toContain('Mr. Pokémon')
    expect(getMessage('new-bark-the-pokemon-professor', 'new-bark-a-whole-new-world')).toContain(
      'take Route 29 west to Cherrygrove',
    )
  })

  test('follows the road to Cherrygrove and then the arrival without spoiling it', () => {
    expect(getMessage('the-road-to-cherrygrove', 'new-bark-the-pokemon-professor')).toContain(
      'Cherrygrove is just ahead',
    )
    expect(getMessage('the-road-to-cherrygrove')).not.toContain('old man')
    expect(getMessage('explore-cherrygrove', 'the-road-to-cherrygrove')).toContain('old man')
    expect(getMessage('cherrygrove-showing-you-the-ropes', 'explore-cherrygrove')).toContain(
      'guide saw Oak take the north road',
    )
  })

  test('updates when the player reaches the house, not when they find the Flying Fish secret', () => {
    const guide = 'cherrygrove-showing-you-the-ropes'
    expect(getMessage(guide, route30FlyingFishTaskId)).toBe(getMessage(guide))
    expect(getMessage(route30JohnPokemonTaskId, guide)).toContain('made it to Mr. Pokémon’s house')
  })

  test('points to Elm’s Lab after meeting Oak without spoiling the case', () => {
    const message = getMessage(route30MrPokemonHouseTaskId, route30JohnPokemonTaskId)
    expect(message).toContain('Elm’s Lab in New Bark Town')
    expect(message).not.toContain('egg')
  })

  test('moves the journal to Oak’s energy explanation after the lab conversation', () => {
    const message = getMessage('new-bark-a-common-frequency', route30MrPokemonHouseTaskId)
    expect(message).toContain('every Pokémon gives off the same kind of energy')
    expect(message).not.toContain('egg')
  })

  test('records the egg and Crystal theft only after the case is opened', () => {
    expect(getMessage('new-bark-a-common-frequency')).not.toContain('took it')
    const message = getMessage('new-bark-whats-in-the-case', 'new-bark-a-common-frequency')
    expect(message).toContain('John’s egg')
    expect(message).toContain('someone cut into my bag and took it')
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
