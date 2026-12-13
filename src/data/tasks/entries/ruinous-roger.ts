import {
  darkCaveEastActivity,
  JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
  JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID,
} from '../../dark-cave-east'
import { oddlyDressedManTaskId, rogerOfTheRuinsTaskId, route31Activity } from '../../route-31'
import type { Task, TaskEnterModalStep } from '../types'

const icon = { type: 'trainer', id: 'ruin-maniac' } as const
const base = { icon, repeatable: false, criteria: [] }
const discovery = 'You bump into a stranger on Route 31 wearing the strangest getup.'

function rogerSteps(background: string, lines: [string, string][]): TaskEnterModalStep[] {
  return lines.map(([message, text], index) => ({
    id: index + 1,
    title: 'Roger',
    message,
    icon,
    background,
    buttons: [index === lines.length - 1
      ? { text, type: 'success' }
      : { text, type: 'navigate', id: index + 2 }],
  }))
}

export const route31RogerTasks: Task[] = [
  {
    ...route31Activity,
    ...base,
    id: oddlyDressedManTaskId,
    name: 'An Oddly Dressed Man',
    description: discovery,
    secret: true,
    completionTrigger: 'auto',
    rewards: [],
    exitModal: {
      title: 'An Oddly Dressed Man', message: discovery, icon,
      background: route31Activity.background, closeButtonText: 'Continue',
    },
  },
  {
    ...route31Activity,
    ...base,
    id: rogerOfTheRuinsTaskId,
    name: 'Roger of the Ruins',
    description: 'This guy looks… erm, unique.',
    secret: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Say Hi',
    requirements: [{ type: 'task_completed', targetId: oddlyDressedManTaskId }],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1_000 }],
    enterModal: rogerSteps(route31Activity.background, [
      ['Oh, hey there, Trainer! Don’t suppose you know of any ruins around here?', '’Fraid not.'],
      ['Ah, that’s a darn shame. I’m going solo now. Freelance, if you will. I was part of a survey over at the Ruins of Alph, but you know how it is. One thing leads to another, you accidentally destroy ₽500,000 worth of valuable artefacts, and suddenly nobody wants to work with you anymore.', 'Riiight.'],
      ['Oh yeah, I’ve got quite the reputation. Ruinous Roger, they call me. Anyway, I’ll be on my way. “No ruin is safe from Roger,” as my old crew always says.', 'Nice to meet you.'],
    ]),
    exitModal: {
      title: 'Roger of the Ruins', message: 'Well, he sure was quite the character.', icon,
      background: route31Activity.background, closeButtonText: 'Continue',
    },
  },
]

export const darkCaveRogerTasks: Task[] = [
  {
    ...darkCaveEastActivity,
    ...base,
    id: JOHTO_DARK_CAVE_RUINOUS_ROGER_TASK_ID,
    name: 'Ruinous Roger',
    description: 'Oh, it’s that guy again!',
    secret: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Hey, Roger',
    requirements: [
      ...darkCaveEastActivity.requirements,
      { type: 'task_completed', targetId: JOHTO_DARK_CAVE_GLIMMER_TASK_ID },
      { type: 'task_completed', targetId: rogerOfTheRuinsTaskId },
    ],
    rewards: [],
    enterModal: rogerSteps(darkCaveEastActivity.background, [
      ['Oh, you! Hey! Sorry, I didn’t catch your name earlier.', '{Trainer}'],
      ['Well, it’s good to see you, {Trainer}. Very good, in fact. Perhaps you could help me with a little something?', 'What’s up?'],
      ['Have you seen those little colourful shards glinting in the rocks? My instinct says they’re important, but they’re tricky to get out of the wall. Fancy giving me a hand? I can pay you for any you dig out. Well, I say pay. I’ve got some stuff I can trade you. A few hundred of these and I’ll be back in the guild in no time!', 'Sure, why not?'],
    ]),
    exitModal: {
      title: 'Ruinous Roger',
      message: 'I’m sure I can help Roger out with some shiny rocks. Maybe he has something good to trade.',
      background: darkCaveEastActivity.background, icon, closeButtonText: 'Continue',
    },
  },
]
