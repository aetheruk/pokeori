import type { Task } from '../../types'

const newBarkBackground = '/backgrounds/johto-new-bark-town.avif'

export const newBarkTownTasks: Task[] = [
  {
    id: 'new-bark-a-whole-new-world',
    name: 'A Whole New World',
    description:
      'We made it, I can’t help but think I’m in an entirely different world, but really it’s actually not that far away at all.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: newBarkBackground,
    icon: { type: 'trainer', id: 'chronicle-silver' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Head to Elm’s Lab',
    requirements: [
      {
        type: 'game_result',
        targetId: 'pallet-johto-journey',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [
      {
        type: 'item_owned',
        targetId: 'shadow-crystal',
        count: 1,
        consume: true,
        secret: true,
      },
    ],
    rewards: [],
    enterModal: [
      {
        id: 1,
        background: newBarkBackground,
        title: 'Detective Choo',
        icon: { type: 'trainer', id: 'detective' },
        message:
          'Hello there, young chap. I don’t suppose you could point us in the direction of Elm’s Lab, could you?',
        buttons: [{ text: 'Continue', type: 'navigate', id: 2 }],
      },
      {
        id: 2,
        background: newBarkBackground,
        title: 'Stranger',
        icon: { type: 'trainer', id: 'chronicle-silver' },
        message:
          'Erm, sure. It’s the biggest building in town. If you leave the port and head past the Pokémon Centre, it’s the third building on the right. You really can’t miss it. Do you have business with the Professor?',
        buttons: [{ text: 'Continue', type: 'navigate', id: 3 }],
      },
      {
        id: 3,
        background: newBarkBackground,
        title: 'Detective Choo',
        icon: { type: 'trainer', id: 'detective' },
        message:
          'Indeed we do. Thank you kindly for your help, friend, but we really must be off.',
        buttons: [{ text: 'Continue', type: 'success' }],
      },
    ],
    exitModal: {
      background: newBarkBackground,
      title: 'On to Elm’s Lab',
      icon: { type: 'trainer', id: 'detective' },
      message: 'Well, he seemed friendly enough. Onwards to Elm’s Lab!',
      closeButtonText: 'Let’s go',
    },
  },
]
