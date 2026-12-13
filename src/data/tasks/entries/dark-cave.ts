import { darkCaveEastActivity, JOHTO_DARK_CAVE_GLIMMER_TASK_ID } from '../../dark-cave-east'
import { darkCaveWestActivity, JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID } from '../../dark-cave-west'
import {
  JOHTO_AQUATIC_MELODY_TASK_ID,
  JOHTO_DARK_CAVE_BAG_TASK_ID,
  JOHTO_DARK_CAVE_BOY_BATTLE_ID,
  JOHTO_DARK_CAVE_BOY_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_2_ID,
  JOHTO_DARK_CAVE_FLASH_3_ID,
  JOHTO_DARK_CAVE_FLASH_4_ID,
  JOHTO_DARK_CAVE_GOLEM_TASK_ID,
  JOHTO_DARK_CAVE_RETURN_TASK_ID,
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '../../johto-crystal-investigation'
import type { Task } from '../types'
import { darkCaveRogerTasks } from './ruinous-roger'

const icon = { type: 'local', id: '/games/rockpush/boulder.avif' } as const
const background = darkCaveWestActivity.background
const crumbling = 'The cave wall is crumbling here, and I can hear something moving inside. A Pokémon could probably break through it.'
const breakthrough = 'Oh wow, the cave opens up even more through here!'
const glimmer = 'I swear I just saw something glint in a few different colours on that far wall… I should smash it.'
const shardIcon = { type: 'item', id: 'blue-shard' } as const
const memoryIcon = { type: 'item', id: 'innate-memory' } as const
const slightGlimmer = 'Is that a TM? Hmm, no, it looks slightly different.'

const golemIcon = { type: 'pokemon', id: '76' } as const
const boyIcon = { type: 'trainer', id: 'chronicle-silver' } as const
const chooIcon = { type: 'trainer', id: 'detective' } as const
const bagIcon = { type: 'trainer', id: 'camper' } as const
const storyTask = {
  category: 'Johto', subCategory: 'Dark Cave', background,
  repeatable: false, secret: false, completionTrigger: 'manual' as const, criteria: [], rewards: [],
}
const flashWin = (targetId: string) => ({ type: 'game_result' as const, targetId, battleStatus: 'win' as const, count: 1 })

const melodyIcon = { type: 'item', id: 'clear-bell' } as const

export const darkCaveTasks: Task[] = [
  ...darkCaveRogerTasks,
  {
    id: JOHTO_AQUATIC_MELODY_TASK_ID,
    name: 'Aquatic Melody',
    description: 'It’s so dark in here, but I can hear something singing in the distance.',
    category: darkCaveWestActivity.category,
    subCategory: darkCaveWestActivity.subCategory,
    background,
    icon: melodyIcon,
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Listen',
    requirements: darkCaveWestActivity.requirements,
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'Aquatic Melody',
      message: 'The singing seems to be coming from deeper in the cave, past the deep pools. It’s too dark to make out what it is, even with Flash, and I really don’t fancy a swim.',
      closeButtonText: 'Continue',
      icon: melodyIcon,
      background,
    },
  },
  {
    ...storyTask,
    id: JOHTO_DARK_CAVE_GOLEM_TASK_ID,
    name: 'A Rude Awakening',
    description: 'No sign of the boy. Something up ahead just moved.',
    icon: golemIcon,
    completeButtonText: 'Look closer',
    requirements: [flashWin(JOHTO_DARK_CAVE_FLASH_2_ID)],
    exitModal: { title: 'A Rude Awakening', message: 'The Flash caught a Golem square in the face. It’s on its feet now, and it’s not letting us past.', closeButtonText: 'Continue', icon: golemIcon, background },
  },
  {
    ...storyTask,
    id: JOHTO_DARK_CAVE_BAG_TASK_ID,
    name: 'The Missing Bag',
    description: 'There’s a bag wedged between two rocks.',
    icon: bagIcon,
    completeButtonText: 'Check the bag',
    requirements: [flashWin(JOHTO_DARK_CAVE_FLASH_3_ID)],
    exitModal: { title: 'The Missing Bag', message: 'This looks like the camper’s bag. The pockets have been turned inside out. I pick it up just as a stone skitters across the floor further in. Something’s still down here.', closeButtonText: 'Continue', icon: bagIcon, background },
  },
  {
    ...storyTask,
    id: JOHTO_DARK_CAVE_BOY_TASK_ID,
    name: 'The Red-Haired Boy',
    description: 'A silhouette moves at the edge of the light. When I get closer, I can make out the red hair.',
    icon: boyIcon,
    chat: true,
    completeButtonText: 'Hey!',
    requirements: [flashWin(JOHTO_DARK_CAVE_FLASH_4_ID)],
    enterModal: [
      {
        id: 1, background, title: 'Red-Haired Boy', icon: boyIcon,
        message: 'If you’re looking for the lab, you’ve gone a bit far.',
        buttons: [{ text: 'You went through my bag.', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Red-Haired Boy', icon: boyIcon,
        message: 'You came all this way for that? I got a rock. I thought you’d have something worth taking.',
        buttons: [{ text: 'Give it back.', type: 'navigate', id: 3 }],
      },
      {
        id: 3, background, title: 'Red-Haired Boy', icon: boyIcon,
        message: 'You could’ve bought a better one by now. You always this cheap?',
        buttons: [{ text: 'It’s not yours.', type: 'navigate', id: 4 }],
      },
      {
        id: 4, background, title: 'Red-Haired Boy', icon: boyIcon,
        message: 'Fine. Beat me and you can have it.',
        buttons: [{ text: 'You’re on.', type: 'success' }],
      },
    ],
  },
  {
    ...storyTask,
    id: JOHTO_DARK_CAVE_RETURN_TASK_ID,
    name: 'Back to the Lab',
    description: 'The boy’s gone. At least we’ve got the Crystal back.',
    icon: chooIcon,
    chat: true,
    completeButtonText: 'Talk to Choo',
    requirements: [{ type: 'battle_result', targetId: JOHTO_DARK_CAVE_BOY_BATTLE_ID, battleStatus: 'win', count: 1 }],
    enterModal: [
      {
        id: 1, background, title: 'Detective Choo', icon: chooIcon,
        message: 'Let me see. …Yeah, that’s ours. Put it in my inside pocket this time.',
        buttons: [{ text: 'And the bag?', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Detective Choo', icon: chooIcon,
        message: 'We’ll drop it off with the trainer at the harbour on our way to Elm’s. Oak’s probably still there. I’d rather not find out he’s gone somewhere else again.',
        buttons: [{ text: 'Let’s go.', type: 'success' }],
      },
    ],
    exitModal: { title: 'Back to the Lab', message: 'We’ve got the Crystal back, and the camper’s bag is coming with us. Time to get out of this cave.', closeButtonText: 'Continue', icon: chooIcon, background },
  },
  {
    id: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
    name: 'Crumbling Rocks',
    description: crumbling,
    category: 'Johto',
    subCategory: 'Dark Cave',
    background,
    icon,
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [{ type: 'game_result', targetId: JOHTO_DARK_CAVE_FLASH_GAME_ID, battleStatus: 'win', count: 1 }],
    criteria: [],
    rewards: [],
    exitModal: { title: 'Crumbling Rocks', message: crumbling, closeButtonText: 'Continue', icon, background },
  },
  {
    id: JOHTO_DARK_CAVE_SLIGHT_GLIMMER_TASK_ID,
    name: 'Slight Glimmer',
    description: slightGlimmer,
    category: 'Johto',
    subCategory: 'Dark Cave',
    background,
    icon: memoryIcon,
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: darkCaveWestActivity.requirements,
    criteria: [],
    rewards: [{ type: 'item', targetId: 'innate-memory', quantity: 1 }],
    exitModal: {
      title: 'Slight Glimmer',
      message: slightGlimmer,
      closeButtonText: 'Continue',
      icon: memoryIcon,
      background,
    },
  },
  {
    id: JOHTO_DARK_CAVE_GLIMMER_TASK_ID,
    name: 'Glimmer in the Wall!',
    description: glimmer,
    category: 'Johto',
    subCategory: 'Dark Cave',
    background,
    icon: shardIcon,
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: darkCaveEastActivity.requirements,
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'Glimmer in the Wall!',
      message: glimmer,
      closeButtonText: 'Continue',
      icon: shardIcon,
      background,
    },
  },
  {
    id: JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
    name: 'Break Through',
    description: breakthrough,
    category: 'Johto',
    subCategory: 'Dark Cave',
    background,
    icon,
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [
      { type: 'task_completed', targetId: JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID },
      { type: 'game_result', targetId: JOHTO_ROCK_SMASH_GAME_ID, battleStatus: 'win', count: JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS },
    ],
    criteria: [],
    rewards: [],
    exitModal: { title: 'Break Through', message: breakthrough, closeButtonText: 'Continue', icon, background },
  },
]
