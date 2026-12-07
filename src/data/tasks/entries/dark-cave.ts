import { darkCaveEastActivity, JOHTO_DARK_CAVE_GLIMMER_TASK_ID } from '../../dark-cave-east'
import { darkCaveWestActivity } from '../../dark-cave-west'
import {
  JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID,
  JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID,
  JOHTO_DARK_CAVE_FLASH_GAME_ID,
  JOHTO_ROCK_SMASH_BREAK_THROUGH_WINS,
  JOHTO_ROCK_SMASH_GAME_ID,
} from '../../johto-crystal-investigation'
import type { Task } from '../types'

const icon = { type: 'local', id: '/games/rockpush/boulder.avif' } as const
const background = darkCaveWestActivity.background
const crumbling = 'The cave wall is crumbling here, and I can hear something moving inside. A Pokémon could probably break through it.'
const breakthrough = 'Oh wow, the cave opens up even more through here!'
const glimmer = 'I swear I just saw something glint in a few different colours on that far wall… I should smash it.'
const shardIcon = { type: 'item', id: 'blue-shard' } as const

const melodyIcon = { type: 'item', id: 'clear-bell' } as const

export const darkCaveTasks: Task[] = [
  {
    id: 'dark-cave-aquatic-melody',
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
