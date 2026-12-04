import type { Task } from '../../types'
import { lyraChallengeTaskId, route29Background, route29MarillTaskId, route29Requirements } from '../../route-29'
import {
  STAMP_RALLY_BACKGROUND,
  STAMP_RALLY_ICON,
  STAMP_RALLY_INTRO_ID,
} from '../../stamp-rally'

const newBarkBackground = '/backgrounds/johto-new-bark-town.avif'
const elmLabBackground = '/backgrounds/lab.avif'
const elmIcon = { type: 'trainer', id: 'elm' } as const
const chooIcon = { type: 'trainer', id: 'detective' } as const
const marillIcon = { type: 'pokemon', id: '183' } as const
const ethanIcon = { type: 'trainer', id: 'ethan' } as const
const lyraIcon = { type: 'trainer', id: 'lyra' } as const
const attendantIcon = { type: 'trainer', id: 'nurse' } as const
const ethanTaskId = 'new-bark-ethans-adventure'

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
  {
    id: STAMP_RALLY_INTRO_ID,
    name: 'The Stamp Rally',
    description: 'The attendant at the Pokémon Center is setting out a stack of little cards.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: STAMP_RALLY_BACKGROUND,
    icon: STAMP_RALLY_ICON,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    requirements: route29Requirements,
    criteria: [],
    rewards: [],
    enterModal: [
      {
        id: 1,
        title: 'Pokémon Center Attendant',
        background: STAMP_RALLY_BACKGROUND,
        icon: attendantIcon,
        message: 'Got a minute? We’ve started a stamp rally. Someone came in yesterday just to see if they’d get another Wooper. They did, actually.',
        buttons: [{ text: 'How does it work?', type: 'navigate', id: 2 }],
      },
      {
        id: 2,
        title: 'Pokémon Center Attendant',
        background: STAMP_RALLY_BACKGROUND,
        icon: attendantIcon,
        message: 'Pick up a card here and we’ll put a random Pokémon you’ve seen on it, one stamp a day. Five stamps gets you PokéMiles. Matching types and shiny stamps are worth a little extra. No rush, though. The card won’t run out.',
        buttons: [{ text: 'I’ll give it a go', type: 'success' }],
      },
    ],
  },
  {
    id: route29MarillTaskId,
    name: 'Not My Pokémon',
    description: 'A Marill mistakes you for its trainer on Route 29.',
    category: 'Secret',
    subCategory: 'New Bark Town',
    background: route29Background,
    icon: marillIcon,
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [],
    criteria: [],
    rewards: [],
    exitModal: {
      background: route29Background,
      title: 'Not My Pokémon',
      icon: marillIcon,
      message:
        'A Marill runs right up to you. Then it looks up, realises you’re not its trainer and darts off towards New Bark Town.',
      closeButtonText: 'Back to New Bark Town',
    },
  },
  {
    id: ethanTaskId,
    name: 'Ethan’s Adventure',
    description: 'Ah, the Marill found its trainer!',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: newBarkBackground,
    icon: ethanIcon,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Say Hi',
    requirements: [{ type: 'task_completed', targetId: route29MarillTaskId }],
    criteria: [],
    rewards: [],
    enterModal: [
      {
        id: 1,
        background: newBarkBackground,
        title: 'Ethan',
        icon: ethanIcon,
        message: 'Hey there! Sorry if my Marill caused you any bother.',
        buttons: [{ text: 'Not at all', type: 'navigate', id: 2 }],
      },
      {
        id: 2,
        background: newBarkBackground,
        title: 'Ethan',
        icon: ethanIcon,
        message:
          'Hey, are you a Trainer too? I got my last Johto badge a while back. I thought I’d take on the Elite Four next, but have you seen how far away the League is?',
        buttons: [{ text: 'Continue', type: 'navigate', id: 3 }],
      },
      {
        id: 3,
        background: newBarkBackground,
        title: 'Ethan',
        icon: ethanIcon,
        message:
          'Besides, there’s still loads I want to see in Johto. If I could do one thing, I’d fly with Ho-Oh. Of course, I’d have to find it first. Assuming it’s even real.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 4 }],
      },
      {
        id: 4,
        background: newBarkBackground,
        title: 'Ethan',
        icon: ethanIcon,
        message: 'Sorry, I get a bit carried away. Come on, Marill. Good luck on your journey!',
        buttons: [{ text: 'You too!', type: 'success' }],
      },
    ],
    exitModal: {
      background: newBarkBackground,
      title: 'Ho-Oh',
      icon: { type: 'pokemon', id: '250' },
      message:
        'I think I’ve heard of Ho-Oh. The stories say it can bring Pokémon back from the dead. I wonder where Ethan’s going to look for it.',
      closeButtonText: 'Continue',
    },
  },
  {
    id: lyraChallengeTaskId,
    name: 'Lyra’s Late Appearance!',
    description: 'There’s a girl looking around like she’s lost something. I wonder if she needs help.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    background: newBarkBackground,
    icon: lyraIcon,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Hello, need help?',
    requirements: [{ type: 'task_completed', targetId: ethanTaskId }],
    criteria: [],
    rewards: [],
    enterModal: [
      {
        id: 1,
        background: newBarkBackground,
        title: 'Lyra',
        icon: lyraIcon,
        message:
          'Oh, hey! I’m fine, thanks. I’m supposed to meet my friend Ethan. I’m a bit late, though. You haven’t seen him, have you?',
        buttons: [{ text: 'Erm… he just left', type: 'navigate', id: 2 }],
      },
      {
        id: 2,
        background: newBarkBackground,
        title: 'Lyra',
        icon: lyraIcon,
        message:
          'He left?! Of course he did. We were meant to get a practice battle in before I leave for Victory Road. Hang on, you’re a Trainer. Fancy a battle? League rules. Three Pokémon each.',
        buttons: [{ text: 'You’re on!', type: 'success' }],
      },
    ],
    exitModal: {
      background: newBarkBackground,
      title: 'A Challenge from Lyra',
      icon: lyraIcon,
      message: 'My first trainer battle in Johto! If Lyra’s headed for Victory Road, she’s already got eight badges. This could be tough.',
      closeButtonText: 'Get Ready',
    },
  },
]
