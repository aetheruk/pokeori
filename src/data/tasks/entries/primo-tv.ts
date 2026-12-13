import {
  PRIMO_TV_BACKGROUND, PRIMO_TV_BANNER_ID, PRIMO_TV_HANDOVER_IDS, PRIMO_TV_INTRO_ID,
} from '../../primo-tv'
import { EXPLORE_VIOLET_CITY_TASK_ID } from '../../violet-mart'
import type { Task, TaskEnterModalStep } from '../types'

const icon = { type: 'trainer', id: 'primo' } as const
const base = {
  category: 'Johto', subCategory: 'Violet City', background: PRIMO_TV_BACKGROUND,
  icon, repeatable: false, completionTrigger: 'manual', chat: true,
} as const

function dialogue(title: string, lines: [string, string][]): TaskEnterModalStep[] {
  return lines.map(([message, text], i) => ({
    id: i + 1, title, message, icon, background: PRIMO_TV_BACKGROUND,
    buttons: [i + 1 === lines.length
      ? { text, type: 'success' }
      : { text, type: 'navigate', id: i + 2 }],
  }))
}

const takes: { name: string; description: string; lines: [string, string][] }[] = [
  {
    name: 'A Little Too Little',
    description: 'I’ve got an egg for Primo.',
    lines: [
      ['“Lovely. Let’s see how it looks.” A crew member sets the egg on the cushion. It sinks out of sight. “I can see the cushion beautifully.”', 'A bigger one?'],
      ['Just a little bigger. Don’t go mad.', 'I’ll look.'],
    ],
  },
  {
    name: 'The Close-Up',
    description: 'This one won’t disappear into the cushion.',
    lines: [
      ['“That’ll do. How are we looking?” You glance at the monitor. There’s an egg and the top of Primo’s hair. “Can we pull back? …No, now you can see the laundry.”', 'Back in a bit.'],
    ],
  },
  {
    name: 'Roll Camera',
    description: 'This one’s somewhere between the first two.',
    lines: [
      ['“Good size. A little round, maybe, but we can work with that. Roll camera.” The egg rolls. A crew member catches it without looking up. “I meant the camera.”', 'Of course.'],
    ],
  },
  {
    name: 'The Good Side',
    description: 'I picked one that sits still.',
    lines: [
      ['“Nearly. See that little mark? Can you turn it to face the other way?” The crew turns the egg. The mark is on the monitor in exactly the same spot. “…Someone clean the lens. And if you’ve got one more egg in you, Trainer, I’d be very grateful.”', 'One more.'],
    ],
  },
  {
    name: 'That’s a Wrap!',
    description: 'I’ll hand him this one as long as nobody says “roll”.',
    lines: [
      ['“Leave it right there. We’re live. Hello, trainers! The first thing you need when raising a Pokémon Egg is patience.” Behind the camera, a crew member sits down on the floor.', 'Cut!'],
      ['You saved my segment. Do me one last favour? Take the eggs with you. All six, including the funny-looking one we started with. I’ve got to film a piece on fishing tomorrow and I barely have time to feed myself.', 'I’ll take them.'],
    ],
  },
]

export const primoTvTasks: Task[] = [
  {
    ...base,
    id: PRIMO_TV_INTRO_ID,
    name: 'Quiet on Set',
    description: 'There’s a camera pointed at an egg. Nobody looks happy about it.',
    completeButtonText: 'Go Inside',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_VIOLET_CITY_TASK_ID }],
    criteria: [],
    rewards: [],
    enterModal: dialogue('Primo', [
      ['Oh, good. A trainer. We’re filming a piece about how to look after Pokémon Eggs. The crew got me this one, but it looks all wrong on the monitor. Would you mind bringing me another? Just a nice, ordinary egg.', 'I’ll look.'],
    ]),
    exitModal: {
      title: 'Quiet on Set', message: 'It looked like an egg to me. I suppose I’m not the one making television.',
      icon, background: PRIMO_TV_BACKGROUND, closeButtonText: 'Continue',
    },
  },
  ...takes.map(({ name, description, lines }, i): Task => {
    const finale = i === PRIMO_TV_HANDOVER_IDS.length - 1
    return {
      ...base,
      id: PRIMO_TV_HANDOVER_IDS[i],
      name, description,
      completeButtonText: 'Hand Over Egg',
      requirements: [{ type: 'task_completed', targetId: PRIMO_TV_HANDOVER_IDS[i - 1] ?? PRIMO_TV_INTRO_ID }],
      criteria: [{ type: 'egg_owned', count: 1, consume: true }],
      enterModal: dialogue('Primo', lines),
      // The crew’s egg is settled server-side with the five original rows
      // and is deliberately not advertised in the task’s preview.
      rewards: finale ? [{ type: 'banner', targetId: PRIMO_TV_BANNER_ID, quantity: 1 }] : [],
      showCompletionResults: finale,
      ...(finale ? { exitModal: {
        title: 'That’s a Wrap!', message: 'I came in to help with one egg. I’m leaving with six.',
        icon, background: PRIMO_TV_BACKGROUND, closeButtonText: 'Continue',
      } } : {}),
    }
  }),
]
