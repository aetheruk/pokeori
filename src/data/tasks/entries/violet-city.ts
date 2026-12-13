import { roadToVioletCityTaskId, route31Activity, route31WadeWin } from '../../route-31'
import { RAPID_JIM_ID } from '../../named-pokemon'
import {
  EXPLORE_VIOLET_CITY_TASK_ID,
  VIOLET_BARE_SHELVES_TASK_ID,
  VIOLET_MART_BACKGROUND,
  VIOLET_MART_CLERK_ICON,
} from '../../violet-mart'
import type { Task, TaskEnterModalStep, TaskIcon } from '../types'
import { primoTvTasks } from './primo-tv'
import { route31RogerTasks } from './ruinous-roger'

const VIOLET_TRAINER_ACADEMY = 'violet-trainer-academy'
const academyBackground = '/backgrounds/pewter-school.avif'
const earlIcon = { type: 'trainer', id: 'earl-dervish' } satisfies TaskIcon

function earlStep(
  id: number,
  message: string,
  text: string,
  finish = false,
  title = 'Earl',
): TaskEnterModalStep {
  return {
    id,
    title,
    message,
    background: academyBackground,
    icon: earlIcon,
    buttons: [finish ? { text, type: 'success' } : { text, type: 'navigate', id: id + 1 }],
  }
}

export const violetCityTasks: Task[] = [
  ...primoTvTasks,
  ...route31RogerTasks,
  {
    ...route31Activity,
    id: roadToVioletCityTaskId,
    name: 'The Road to Violet City',
    description: 'Follow Route 31 into Violet City.',
    background: '/backgrounds/johto-violet-city.avif',
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [...route31Activity.requirements, route31WadeWin],
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'The Road to Violet City',
      message: 'Oh, that wasn’t too far away at all!',
      background: '/backgrounds/johto-violet-city.avif',
      icon: route31Activity.icon,
      closeButtonText: 'Continue',
    },
  },
  {
    id: EXPLORE_VIOLET_CITY_TASK_ID,
    name: 'Explore Violet City',
    description: 'I’ve made it!',
    category: 'Johto',
    subCategory: 'Violet City',
    background: '/backgrounds/johto-violet-city.avif',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Explore',
    requirements: [{ type: 'task_completed', targetId: roadToVioletCityTaskId }],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Violet City',
      message: 'Wow, Violet City has a completely different feel to anywhere in Kanto. There’s a huge tower here… but it doesn’t look particularly stable.',
      background: '/backgrounds/johto-violet-city.avif',
      icon: { type: 'local', id: '/sprites/sign.avif' },
      closeButtonText: 'Continue',
    },
  },
  {
    id: VIOLET_BARE_SHELVES_TASK_ID,
    name: 'Bare Shelves',
    description: 'Wow, there’s really not a lot on sale here.',
    category: 'Johto',
    subCategory: 'Violet City',
    background: VIOLET_MART_BACKGROUND,
    icon: VIOLET_MART_CLERK_ICON,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Talk',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_VIOLET_CITY_TASK_ID }],
    criteria: [],
    rewards: [],
    enterModal: [{
      id: 1,
      title: 'Poké Mart Clerk',
      icon: VIOLET_MART_CLERK_ICON,
      background: VIOLET_MART_BACKGROUND,
      message: 'Hey, {Trainer}! Sorry there’s not much choice. We’ve been having trouble with deliveries lately, so we’re down to our last few Poké Balls. We do have some delicious berries, though!',
      buttons: [{ text: 'Thanks!', type: 'success' }],
    }],
    exitModal: {
      title: 'Bare Shelves',
      message: 'I wonder if this has anything to do with what’s happening at Silph Co…',
      background: VIOLET_MART_BACKGROUND,
      icon: VIOLET_MART_CLERK_ICON,
      closeButtonText: 'Continue',
    },
  },
  {
    id: VIOLET_TRAINER_ACADEMY,
    name: 'Violet Trainer Academy',
    description: 'I wonder if there’s anything for me to learn in here.',
    category: 'Johto',
    subCategory: 'Violet City',
    background: academyBackground,
    icon: earlIcon,
    repeatable: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Walk In',
    requirements: [
      { type: 'task_completed', targetId: EXPLORE_VIOLET_CITY_TASK_ID },
      { type: 'item_owned', targetId: 'magical-lamp', count: 1 },
      { type: 'battle_result', targetId: 'hoopa-unbound-battle', count: 1, battleStatus: 'loss' },
    ],
    criteria: [],
    rewards: [],
    enterModal: [
      earlStep(1, 'Well, howdy there, Trainer! Come to learn all there is to know about Pokémon? You’ve come to the right place!', 'Pewter’s got me covered.'),
      earlStep(2, 'Oh-ho-ho! You studied in Pewter, did you? Let me guess. They’re still handing out lamps at graduation?', 'Yeah! What’s up with that?'),
      earlStep(3, 'Quite a fright, isn’t it? They mix Butterfree Sleep Powder into the metal. Give it a rub and the dust makes you see the wildest things! Irresponsible, if you ask me. Still a good’un, though.', 'You’re joking?'),
      earlStep(4, 'Ha! Let me guess. You came face to face with an impossibly powerful Pokémon? Quite the imagination you’ve got there.', 'I don’t believe it.'),
      earlStep(5, 'Well, there’s one thing they don’t teach you in Pewter. Have you heard of EVs?', 'Of course. Touch one with a stone…'),
      earlStep(6, '…and it evolves! Very good. But have you ever noticed how two Pokémon of the same species can be trained in completely different ways? One might be quicker, while the other can take a harder hit. Those are Effort Values, or EVs. What your Pokémon battles affects which stats it trains. You can use special feathers to train them without battling, too.', 'Go on.'),
      earlStep(7, 'Tell you what. Call it a student exchange, but you’ll have to pass my trial first. There’s a Bellsprout on Route 31 unlike any other. You’ll know him when you see him. Bring him here as your partner and I’ll show you just how powerful your Pokémon can be.', 'I’ll find him.', true),
    ],
  },
  {
    id: 'violet-rapid-jim-returns',
    name: 'Rapid Jim Returns',
    description: 'I wonder what Earl’s going to teach me.',
    category: 'Johto',
    subCategory: 'Violet City',
    background: academyBackground,
    icon: earlIcon,
    repeatable: false,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Talk to Earl',
    requirements: [{ type: 'task_completed', targetId: VIOLET_TRAINER_ACADEMY }],
    criteria: [
      { type: 'item_owned', targetId: 'magical-lamp', count: 1, consume: true },
      {
        type: 'companion',
        companionCheck: { speciesId: 69, namedPokemonId: RAPID_JIM_ID },
        label: 'Set Rapid Jim as your partner',
      },
    ],
    rewards: [{ type: 'item', targetId: 'ev-scanner', quantity: 1 }],
    enterModal: [
      earlStep(1, 'By the heavens, that’s Rapid Jim all right! You’re right, there’s not much my academy can teach you. But a deal’s a deal. Pass me your Pokédex for a second?', 'Sure.'),
      {
        ...earlStep(2, 'Earl tinkers with your Pokédex for a moment, then hands it back.', 'Continue', false, 'Rapid Jim Returns'),
        icon: { type: 'pokemon', id: '69' },
      },
      earlStep(3, 'There we go! I’ve installed an EV Scanner. Now you can see exactly how your Pokémon have been trained. Go on, try it on Rapid Jim. You’ll see how he got his name.', 'Thanks!'),
      earlStep(4, 'Oh, one more thing. Mind handing over that lamp from Pewter? It’s a funny trick, sure, but it’s dangerous. Poisoning kids just doesn’t sit right with me.', 'I guess.', true),
    ],
    exitModal: {
      title: 'Rapid Jim Returns',
      message: 'Earl’s a pretty sweet guy. He upgraded my Pokédex so I can see exactly how my Pokémon are trained. I still can’t believe that thing with the lamp, though…',
      background: academyBackground,
      icon: earlIcon,
      closeButtonText: 'Continue',
    },
  },
]
