import {
  SPROUT_TOWER_BACKGROUND,
  SPROUT_TOWER_ENTRY_TASK_ID,
  SPROUT_TOWER_UNLOCK_REQUIREMENTS,
  VIOLET_CITY_GYM_TASK_ID,
  VIOLET_MYSTERIOUS_GIRL_TASK_ID,
  VIOLET_SWAYING_SAGE_TASK_ID,
} from '../../johto-sprout-tower'
import { EXPLORE_VIOLET_CITY_TASK_ID } from '../../violet-mart'
import type { Task, TaskEnterModalStep, TaskIcon } from '../types'

const violetBackground = '/backgrounds/johto-violet-city.avif'
const signIcon = { type: 'local', id: '/sprites/sign.avif' } satisfies TaskIcon
const kimonoGirlIcon = { type: 'trainer', id: 'kimono-girl' } satisfies TaskIcon
const sageIcon = { type: 'trainer', id: 'sage' } satisfies TaskIcon

const storyChat = {
  category: 'Johto',
  subCategory: 'Violet City',
  background: violetBackground,
  repeatable: false,
  secret: false,
  completionTrigger: 'manual',
  chat: true,
  criteria: [],
  rewards: [],
} satisfies Partial<Task>

function dialogue(
  title: string,
  icon: TaskIcon,
  lines: Array<[message: string, button: string]>,
  background = violetBackground,
): TaskEnterModalStep[] {
  return lines.map(([message, text], index) => ({
    id: index + 1,
    title,
    message,
    icon,
    background,
    buttons: [index === lines.length - 1 ? { text, type: 'success' } : { text, type: 'navigate', id: index + 2 }],
  }))
}

export const sproutTowerStoryTasks: Task[] = [
  {
    ...storyChat,
    id: VIOLET_CITY_GYM_TASK_ID,
    name: 'Violet City Gym',
    description: 'There’s something pinned to the door.',
    icon: signIcon,
    completeButtonText: 'Read',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_VIOLET_CITY_TASK_ID }],
    enterModal: dialogue('Note on the Gym Door', signIcon, [
      ['Gone fishing. Back later.\n\nFalkner', 'Continue'],
    ]),
    exitModal: {
      title: 'Violet City Gym',
      message: 'Well, that’s a terrible start. Guess I’ll see what else is around here and hope the Gym Leader comes back soon.',
      background: violetBackground,
      icon: signIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...storyChat,
    id: VIOLET_MYSTERIOUS_GIRL_TASK_ID,
    name: 'The Mysterious Girl',
    description: 'There’s a strange girl behind me. I swear she’s following me…',
    icon: kimonoGirlIcon,
    completeButtonText: 'Can I help?',
    requirements: [{ type: 'task_completed', targetId: VIOLET_CITY_GYM_TASK_ID }],
    enterModal: dialogue('Mysterious Girl', kimonoGirlIcon, [
      ['You’ve seen it, haven’t you?', 'Seen it?'],
      ['No, something more. You’ve been blessed. I can tell by your aura.', 'My aura?'],
      ['The spirit of the forest. It lingers on you like a divine fragrance.', 'I smell?'],
      ['Find me again, stranger. I wish to show you something.', 'Continue'],
    ]),
    exitModal: {
      title: 'The Mysterious Girl',
      message: 'The strange woman disappeared. Well, she walked off. It’s not like she vanished. Honestly, I have no intention of following her.',
      background: violetBackground,
      icon: kimonoGirlIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...storyChat,
    id: VIOLET_SWAYING_SAGE_TASK_ID,
    name: 'The Swaying Sage',
    description: 'This guy’s swaying more than the tower…',
    icon: sageIcon,
    completeButtonText: 'Hello…',
    requirements: [{ type: 'task_completed', targetId: VIOLET_MYSTERIOUS_GIRL_TASK_ID }],
    enterModal: dialogue('Sage', sageIcon, [
      ['*Hic* Trainer, this way! Sage training, yes? Become the best and all that?', 'Excuse me?'],
      ['Follow, follow. Tower training. No time to lose! Important for young Trainers.', 'Erm…'],
    ]),
    exitModal: {
      title: 'The Swaying Sage',
      message: 'Before you can walk away, the Sage grabs your arm and leads you towards the huge swaying tower.',
      background: violetBackground,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...storyChat,
    id: SPROUT_TOWER_ENTRY_TASK_ID,
    name: 'Sprout Tower',
    description: 'There’s a very long sign and a small box.',
    subCategory: 'Sprout Tower',
    background: SPROUT_TOWER_BACKGROUND,
    icon: signIcon,
    completeButtonText: 'Read',
    requirements: SPROUT_TOWER_UNLOCK_REQUIREMENTS,
    criteria: [{ type: 'currency_owned', targetId: 'pokedollars', count: 500, consume: true }],
    enterModalUnmetCriteriaText: 'You need 500 Pokédollars to enter.',
    enterModal: dialogue('Sprout Tower', signIcon, [
      ['Welcome to Sprout Tower, the famous swaying tower of Johto. Legend has it that this tower was once a 100-foot Bellsprout that turned into the building you see before you.\n\nSprout Tower is home to sages who have honed their craft over generations. Young Trainers can experience the natural wonders of Johto, take on challenges from our esteemed sages and grow like the mighty Bellsprout.\n\n500 Pokédollar entry fee. No concessions!', 'Pay 500 Pokédollars'],
    ], SPROUT_TOWER_BACKGROUND),
    exitModal: {
      title: 'Sprout Tower',
      message: 'Is this a scam? I feel like I’ve been scammed. The tower is pretty impressive, though.',
      background: SPROUT_TOWER_BACKGROUND,
      icon: signIcon,
      closeButtonText: 'Continue',
    },
  },
]
