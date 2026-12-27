import {
  EXPLORE_AZALEA_TOWN_TASK_ID, AZALEA_EAVESDROPPING_TASK_ID, AZALEA_SILVER_TASK_ID,
  azaleaStory, azaleaSilverWin, route33Activity, route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID,
} from '../../route-33'
import type { Task } from '../types'

const silverIcon = { type: 'trainer', id: 'chronicle-silver' } as const
const protonIcon = { type: 'trainer', id: 'proton' } as const
const { background } = azaleaStory
const storyTask = {
  ...azaleaStory, repeatable: false, secret: false, completionTrigger: 'manual' as const,
  chat: true, criteria: [], icon: silverIcon,
}
const continueListening = (id: number) => [{ text: 'Continue listening', type: 'navigate' as const, id }]

export const azaleaTownTasks: Task[] = [
  {
    ...route33Activity,
    id: ROUTE_33_ANTHONY_TASK_ID,
    name: 'A Trainer Approaches!',
    description: 'It looks like it’s time to battle.',
    icon: { type: 'trainer', id: 'hiker' },
    criteria: [],
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    rewards: [],
    exitModal: {
      title: 'A Trainer Approaches!',
      message: 'It looks like it’s time to battle.',
      background: route33Activity.background,
      icon: { type: 'trainer', id: 'hiker' },
      closeButtonText: 'Continue',
    },
  },
  {
    id: EXPLORE_AZALEA_TOWN_TASK_ID,
    name: 'Explore Azalea Town',
    description: 'Wow, Route 33 is incredibly short! Not even sure you can consider that a route.',
    category: 'Johto',
    subCategory: 'Azalea Town',
    background: '/backgrounds/johto-azalea-town.avif',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: [route33AnthonyWin],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Azalea Town',
      message: 'Wow, this town is like stepping back in time. It’s completely covered by trees and erm… Slowpoke? Wait a minute, is that…',
      background: '/backgrounds/johto-azalea-town.avif',
      icon: { type: 'local', id: '/sprites/sign.avif' },
      closeButtonText: 'Continue',
    },
  },
  {
    ...storyTask,
    id: AZALEA_EAVESDROPPING_TASK_ID,
    name: 'Eavesdropping',
    description: 'That’s the red-haired kid that robbed me before! Looks like he’s having a pretty heated chat with someone.',
    completeButtonText: 'Listen in',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_AZALEA_TOWN_TASK_ID }],
    rewards: [],
    enterModal: [
      {
        id: 1, background, title: 'Man', icon: protonIcon,
        message: '…Told you, I don’t know what happened to your old man.',
        buttons: continueListening(2),
      },
      {
        id: 2, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'You must have heard something, anything! You’ve got connections, right?!',
        buttons: continueListening(3),
      },
      {
        id: 3, background, title: 'Man', icon: protonIcon,
        message: 'I’m out. Out out. You know that. I don’t know anything more than what I told you last time.',
        buttons: continueListening(4),
      },
      {
        id: 4, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'Useless!',
        buttons: continueListening(5),
      },
      {
        id: 5, background, title: 'Eavesdropping', icon: silverIcon,
        message: 'The red-haired boy turns and spots you.',
        buttons: continueListening(6),
      },
      {
        id: 6, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'You! Are you following me?! I already gave you your dumb rock back. What’s your problem!',
        buttons: [{ text: 'Continue listening', type: 'success' }],
      },
    ],
    exitModal: {
      title: 'Eavesdropping', background, icon: silverIcon, closeButtonText: 'Continue',
      message: 'O-oh, he doesn’t look like he’s messing. I better get prepared to battle.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_SILVER_TASK_ID,
    name: 'Silver',
    description: 'That was an intense battle. He looks like he’s calmed down a bit now.',
    completeButtonText: 'You okay?',
    requirements: [azaleaSilverWin],
    rewards: [{ type: 'xp', skill: 'battling', quantity: 500 }],
    enterModal: [
      {
        id: 1, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'Damn, you’re tough! I’m sorry, alright? Clearly I stole from the wrong kid.',
        buttons: [{ text: 'Correct', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'But you got everything back, so we’re even. Look, don’t hold it against me, times are tough.',
        buttons: [{ text: 'Go on', type: 'navigate', id: 3 }],
      },
      {
        id: 3, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'Not that it’s any of your business, but I’m looking for my dad. Have been for a while, and living on the road isn’t cheap.',
        buttons: [{ text: 'Sorry to hear that.', type: 'navigate', id: 4 }],
      },
      {
        id: 4, background, title: 'Red-Haired Boy', icon: silverIcon,
        message: 'Like I said, it’s not your business. Don’t worry about it, nobody else is. I’m not gonna try to jack you again, so don’t worry about that. If I see you again though, I will battle you and I will win. One loss is luck, twice is on me. It won’t happen a third time. The name’s Silver, by the way. Cya later, kid.',
        buttons: [{ text: 'Continue', type: 'success' }],
      },
    ],
    exitModal: {
      title: 'Silver', background, icon: silverIcon, closeButtonText: 'Continue',
      message: 'I almost feel bad for him. Almost, but not quite.',
    },
  },
]
