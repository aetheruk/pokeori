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
      ['Oh, you found one! Pop it on the cushion, would you?\n\nThe egg sinks into the cushion. You can just about see the top.', 'Can you see it?'],
      ['Not from where I’m standing. Have you got a slightly bigger one? I’ll keep this one safe.', 'I’ll look.'],
    ],
  },
  {
    name: 'The Close-Up',
    description: 'This one should sit a bit higher on the cushion.',
    lines: [
      ['There we go. How does it look on the monitor?\n\nYou can see the egg and the very top of Primo’s head.', 'I can see your hair.'],
      ['Right. Could we try one somewhere between those two?', 'Okay.'],
    ],
  },
  {
    name: 'Roll Camera',
    description: 'This egg’s about the right size. Probably.',
    lines: [
      ['That’s more like it. Right, roll camera.\n\nThe egg rolls off the cushion. Someone catches it just before it hits the floor.', 'Is it okay?'],
      ['The egg’s fine. I think we’d better use one that can sit still, though.', 'Back in a bit.'],
    ],
  },
  {
    name: 'The Good Side',
    description: 'I put this one down before I left. It didn’t move.',
    lines: [
      ['Good size, sits still… What’s that mark on it? Could you turn it round?\n\nYou turn the egg. The mark doesn’t move.', 'It’s on the lens.'],
      ['Oh. So it is. I don’t suppose you brought a spare? I can’t remember which of these I’ve already said no to.', 'One more.'],
    ],
  },
  {
    name: 'That’s a Wrap!',
    description: 'If this one doesn’t do it, I’m suggesting a segment on cushions.',
    lines: [
      ['That’ll do. Nobody touch anything. Ready?', 'Continue'],
      ['Hello, trainers! Now, the first thing you need when you’re looking after a Pokémon Egg is a little patience.\n\nBehind the camera, one of the crew quietly sits down.', 'Continue'],
      ['And that’s us done. Thanks, {Trainer}. Could you take the eggs with you? All six, even the funny-looking one the crew found. I’m filming a fishing segment tomorrow. I haven’t got time to raise one egg, never mind six.', 'I’ll take them.'],
    ],
  },
]

export const primoTvTasks: Task[] = [
  {
    ...base,
    id: PRIMO_TV_INTRO_ID,
    name: 'Quiet on Set',
    description: 'There’s a TV crew in here. They all seem to be staring at an egg.',
    completeButtonText: 'Go Inside',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_VIOLET_CITY_TASK_ID }],
    criteria: [],
    rewards: [],
    enterModal: dialogue('Primo', [
      ['Oh, hello! I’m Primo. We’re filming a segment on how to look after Pokémon Eggs. I asked the crew to find me one, but look at it on that screen. You can barely tell what it is.', 'Looks like an egg.'],
      ['It does from here, doesn’t it? Anyway, if you’ve got an egg to spare, could you bring it by? We only need to borrow it.', 'Sure.'],
    ]),
    exitModal: {
      title: 'Quiet on Set', message: 'I wasn’t expecting to lend anyone an egg today.',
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
