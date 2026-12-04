import type { Task } from '../../types'

const newBarkBackground = '/backgrounds/johto-new-bark-town.avif'
const elmLabBackground = '/backgrounds/lab.avif'
const elmIcon = { type: 'trainer', id: 'elm' } as const
const chooIcon = { type: 'trainer', id: 'detective' } as const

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
  {
    id: 'new-bark-the-pokemon-professor',
    name: 'The Pokémon Professor',
    description:
      'That guy was right. This wasn’t hard to find at all. Now we can finally tell the Professor what’s been happening.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: elmLabBackground,
    icon: elmIcon,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Speak to Professor Elm',
    requirements: [{ type: 'task_completed', targetId: 'new-bark-a-whole-new-world' }],
    criteria: [],
    rewards: [],
    enterModal: [
      {
        id: 1,
        background: elmLabBackground,
        title: 'Professor Elm',
        icon: elmIcon,
        message: 'Oh, hello! Are you a new trainer looking for your first Pokémon?',
        buttons: [{ text: 'Continue', type: 'navigate', id: 2 }],
      },
      {
        id: 2,
        background: elmLabBackground,
        title: 'Detective Choo',
        icon: chooIcon,
        message:
          'You must be Professor Elm. A pleasure to meet you, but I’m afraid not. My companion and I need to speak to Professor Oak. It’s urgent. His staff in Pallet said we could find him here.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 3 }],
      },
      {
        id: 3,
        background: elmLabBackground,
        title: 'Professor Elm',
        icon: elmIcon,
        message:
          'All the way from Pallet? Oh my. Next time, try calling him on your Pokégear. It would’ve saved you quite a trip!',
        buttons: [{ text: 'Pokégear?', type: 'navigate', id: 4 }],
      },
      {
        id: 4,
        background: elmLabBackground,
        title: 'Professor Elm',
        icon: elmIcon,
        message:
          'Little device? Every trainer gets one. Long-distance calls are free. You really haven’t heard of them? Oh, but Oak. He’s staying here, yes, but he’s out visiting a friend of ours, Mr. Pokémon.',
        buttons: [{ text: 'Mr. Pokémon?', type: 'navigate', id: 5 }],
      },
      {
        id: 5,
        background: elmLabBackground,
        title: 'Professor Elm',
        icon: elmIcon,
        message:
          'John to his friends, but he prefers Mr. Pokémon. Take Route 29 to Cherrygrove. His house is just north of town. If it’s urgent, I’m sure they won’t mind you dropping by.',
        buttons: [{ text: 'Thanks, Professor', type: 'success' }],
      },
    ],
    exitModal: {
      background: newBarkBackground,
      title: 'Oak’s Just Up the Road',
      icon: { type: 'trainer', id: 'oak' },
      message:
        'So much for finding Oak at the lab. At least he’s nearby. It’s quieter out here than it was in Kanto. For the first time in a while, I don’t feel like I have to keep looking over my shoulder.',
      closeButtonText: 'On to Route 29',
    },
  },
]
