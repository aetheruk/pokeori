import { alphArtistCaught } from '../../ruins-of-alph'
import type { Task, TaskCondition, TaskEnterModalStep, TaskIcon } from '../types'

export const VIOLET_ARTIST_TASK_ID = 'violet-city-unappreciated-art'

const artist = { type: 'trainer', id: 'artist' } satisfies TaskIcon
const background = '/backgrounds/johto-violet-city.avif'
const location = { category: 'Johto', subCategory: 'Violet City', background }
const completed = (targetId: string): TaskCondition => ({ type: 'task_completed', targetId })

// Normal is the down payment. The other 17 brushes are spaced every 25
// distinct moves in the permanent Sketch collection, ending at 425.
export const PAINTBRUSH_MILESTONES = [
  'bug', 'rock', 'grass', 'poison', 'ice', 'fighting', 'flying', 'ground',
  'electric', 'psychic', 'water', 'fire', 'ghost', 'dark', 'steel', 'fairy', 'dragon',
].map((type, index) => ({
  type,
  count: (index + 1) * 25,
  taskId: `violet-city-artistic-mastery-${(index + 1) * 25}`,
  itemId: `${type}-paintbrush`,
}))

const dialogue = (steps: [string, string][]): TaskEnterModalStep[] =>
  steps.map(([message, text], index) => ({
    id: index + 1,
    title: 'Artist',
    message,
    icon: artist,
    background,
    buttons: [index === steps.length - 1
      ? { text, type: 'success' }
      : { text, type: 'navigate', id: index + 2 }],
  }))

export const violetArtistTasks: Task[] = [
  {
    ...location,
    id: VIOLET_ARTIST_TASK_ID,
    name: 'Unappreciated Art',
    description: 'This person really wants to talk.',
    icon: artist,
    requirements: [alphArtistCaught],
    criteria: [],
    repeatable: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Hey.',
    rewards: [{ type: 'item', targetId: 'normal-paintbrush', quantity: 1 }],
    enterModal: dialogue([
      ['Magnificent! You’re the one! I saw you! You captured my muse! That beautiful Smeargle!', 'Oh yeah, that was me.'],
      ['The pain I feel in my soul, knowing Smeargle won’t be around anymore, but alas, no! An opportunity! Travel the world with Smeargle, then show me the results of Smeargle’s artistic mastery.', 'Artistic mastery?'],
      ['Yes, you Philistine, artistic mastery! Smeargle is capable of bringing to life any Pokémon move you can imagine, from a strong shot to a Fire Blast. With a simple Sketch, Smeargle can bring it to life!', 'Neat!'],
      ['Neat? Not the word I would use. Magnificent, incredible, beautiful! So will you do it?', 'What?'],
      ['What do you mean, what? I’ve explained very clearly. Travel with Smeargle, let them Sketch to their heart’s content and show me the results.', 'Sure.'],
      ['For every 25 new pieces you show me, I’ll reward you with something from my personal collection. Here, take this one to start, consider it a down payment.', 'Thanks!'],
    ]),
  },
  ...PAINTBRUSH_MILESTONES.map(({ type, count, taskId, itemId }, index): Task => {
    const typeName = type[0].toUpperCase() + type.slice(1)
    const final = index === PAINTBRUSH_MILESTONES.length - 1
    return {
      ...location,
      id: taskId,
      name: `Artistic Mastery: ${count}`,
      description: `I’ve got ${count} different moves in my Sketch collection to show the Artist.`,
      icon: artist,
      requirements: [
        completed(index === 0 ? VIOLET_ARTIST_TASK_ID : PAINTBRUSH_MILESTONES[index - 1].taskId),
        { type: 'sketched_moves_total', count },
      ],
      criteria: [],
      repeatable: false,
      chat: true,
      completionTrigger: 'manual',
      completeButtonText: 'Show Sketches',
      rewards: [{ type: 'item', targetId: itemId, quantity: 1 }],
      enterModal: dialogue([[
        final
          ? `Four hundred and twenty-five works! Magnificent! To think it all began with a little moustache. My final brush, the ${typeName} Paintbrush, is yours. Never stop creating!`
          : `Magnificent! ${count} different works, each a little masterpiece. As promised, here’s the ${typeName} Paintbrush from my own collection. Now, go and create something extraordinary!`,
        'Thanks!',
      ]]),
    }
  }),
]
