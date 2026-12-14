import {
  DETERMINATION_TASK_ID,
  EXPLORE_SPROUT_TOWER_TASK_ID,
  LOSS_OF_AN_ONIX_TASK_ID,
  SAGE_NEALS_TRIAL_TASK_ID,
  SAGE_TROYS_TRIAL_TASK_ID,
  SPROUT_TOWER_2F_BATTLE_ID,
  SPROUT_TOWER_BACKGROUND,
  SPROUT_TOWER_ENTRY_TASK_ID,
  SPROUT_TOWER_UNLOCK_REQUIREMENTS,
  TRAINING_WITH_SIX_SAGES_TASK_ID,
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

const towerChat = {
  ...storyChat,
  subCategory: 'Sprout Tower',
  background: SPROUT_TOWER_BACKGROUND,
} satisfies Partial<Task>

function dialogue(
  title: string,
  icon: TaskIcon,
  lines: Array<[message: string, button: string]>,
  background = violetBackground,
  firstStepId = 1,
): TaskEnterModalStep[] {
  return lines.map(([message, text], index) => ({
    id: firstStepId + index,
    title,
    message,
    icon,
    background,
    buttons: [index === lines.length - 1 ? { text, type: 'success' } : { text, type: 'navigate', id: firstStepId + index + 1 }],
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
  {
    ...towerChat,
    id: EXPLORE_SPROUT_TOWER_TASK_ID,
    name: 'Explore Sprout Tower',
    description: 'May as well have a look around while I’m here. I’ve got time to kill, after all…',
    icon: sageIcon,
    completeButtonText: 'Wander around',
    requirements: [{ type: 'task_completed', targetId: SPROUT_TOWER_ENTRY_TASK_ID }],
    enterModal: [
      {
        id: 1,
        title: 'Sprout Tower',
        message: 'There’s a huge wooden bowl in the centre of the room with what looks like berry residue, and a hole leading underground. Other than that, there are a few scrolls on the wall with the names of what I assume are important people.',
        background: SPROUT_TOWER_BACKGROUND,
        buttons: [{ text: 'Continue', type: 'navigate', id: 2 }],
      },
      ...dialogue('Sage Troy', sageIcon, [
        ['A Trainer! Excellent!', 'Me?'],
        ['Yeah, of course you. You’ll do perfectly. Sorry, I mean, a Trainer of your high standing is here to take on the Trial of the Six Sages, obviously. Why else would you be here?', 'I was kinda just looking around.'],
        ['Yes, yes. We humbly accept your challenge, oh great Trainer. Obviously, to support the running costs, there is a nominal fee.', 'I already paid.'],
        ['Oh no, you paid for the tourist pass. That’s for the general public, not for great Trainers like you who wish to learn the ways of the Six Sages.', 'Hmm'],
        ['Great, then it’s settled! Hand over 5,000 Pokédollars and we can begin your training immediately!', '5,000?!'],
      ], SPROUT_TOWER_BACKGROUND, 2),
    ],
    exitModal: {
      title: 'Explore Sprout Tower',
      message: 'I honestly can’t see why I’m paying 5,000 Pokédollars to get training from the Six Sages. There’s a lot of history here, though, so I’m guessing there must be a link to the past.',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...towerChat,
    id: TRAINING_WITH_SIX_SAGES_TASK_ID,
    name: 'Training with Six Sages',
    description: 'Something doesn’t seem right here, but I’ve never had sage-based Pokémon training, so who am I to judge whether it’s worthwhile?',
    icon: sageIcon,
    completeButtonText: 'Accept Training',
    requirements: [{ type: 'task_completed', targetId: EXPLORE_SPROUT_TOWER_TASK_ID }],
    criteria: [{ type: 'currency_owned', targetId: 'pokedollars', count: 5_000, consume: true }],
    enterModalUnmetCriteriaText: 'You need 5,000 Pokédollars to begin training.',
    enterModal: dialogue('Sage Troy', sageIcon, [
      ['Excellent, so you’re in. First off, please place the money in this box. It gets jammed sometimes. If it does, try force.', 'Seriously?'],
      ['Excellent! So there will be six trials in total, one from each of the Sages of Sprout Tower, before taking the final test with the Master of the Tower.\n\nHe points up at a scroll about 20 feet in the air.\n\nFor further details, you can see a list of terms and conditions up there.', 'That’s some High Rules'],
      ['Training fee: 5,000 Pokédollars.', 'Pay 5,000 Pokédollars'],
    ], SPROUT_TOWER_BACKGROUND),
    exitModal: {
      title: 'Training with Six Sages',
      message: 'My training with the Six Sages begins now! This is definitely a good idea. Probably.',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...towerChat,
    id: SAGE_TROYS_TRIAL_TASK_ID,
    name: 'Sage Troy’s Trial',
    description: 'I bet it’s going to be a battle. And probably with a Bellsprout.',
    icon: sageIcon,
    completeButtonText: 'Speak to Troy',
    requirements: [{ type: 'task_completed', targetId: TRAINING_WITH_SIX_SAGES_TASK_ID }],
    enterModal: dialogue('Sage Troy', sageIcon, [
      ['Are you ready for your first trial? To truly channel your thoughts and feelings in the way of a sage, you must experience loss.', 'Loss?'],
      ['Yes, loss. And to prove this, you must give up a valued Pokémon.', 'Go on…'],
      ['But not just any Pokémon. An Onix.', 'An Onix?'],
      ['Did I stutter? Yes, an Onix. Erm, its tough, rocky body symbolises, erm, courage and, erm, hardship.', 'Really?'],
      ['Yes, really! Your trial is to bring an Onix here. No further questions. Your trial begins now.', 'Continue'],
    ], SPROUT_TOWER_BACKGROUND),
    exitModal: {
      title: 'Sage Troy’s Trial',
      message: 'My first trial is to bring an Onix to Troy to learn about loss. I’m not sure I have any particularly deep connections with Onix, but who am I to argue with the teachings?',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...towerChat,
    id: LOSS_OF_AN_ONIX_TASK_ID,
    name: 'Loss of an Onix',
    description: 'I’m ready for Loss!',
    icon: sageIcon,
    completeButtonText: 'Hand Over Onix',
    requirements: [{ type: 'task_completed', targetId: SAGE_TROYS_TRIAL_TASK_ID }],
    criteria: [{ type: 'pokemon_owned', targetId: '95', count: 1, consume: true }],
    exitModal: {
      title: 'Loss of an Onix',
      prelude: [
        { title: 'Sage Troy', message: 'Perfect! Nice work, Trainer. I knew this would work!', buttonText: 'Huh?' },
        { title: 'Sage Troy', message: 'Oh, sorry, excuse me. By giving up the Onix, you can now reflect on what it once was to be the owner of an Onix. Please think hard on this and prepare for the second trial.', buttonText: 'Continue' },
      ],
      message: 'I’m currently 5,500 Pokédollars and an Onix down. You know what? I am feeling a sense of loss.',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...towerChat,
    id: SAGE_NEALS_TRIAL_TASK_ID,
    name: 'Sage Neal’s Trial',
    description: 'Time for my second trial. Apparently the second Sage is called Neal… That doesn’t sound particularly Sagey.',
    icon: sageIcon,
    completeButtonText: 'Start Trial',
    requirements: [{ type: 'task_completed', targetId: LOSS_OF_AN_ONIX_TASK_ID }],
    enterModal: dialogue('Sage Neal', sageIcon, [
      ['Determination! A Sage must have it in spades. Are you ready for your trial, Trainer?', 'I sure am.'],
      ['Great. As I said, determination. Are you feeling determined? Sprout Tower has become home to unfavourables, and using your determination, you’ll need to chase them out.', 'Pest Control?'],
      ['No, not Pest Control. Determination Training. Specifically, I’d like you to clear out the pests on the second floor.', 'So Pest Control'],
    ], SPROUT_TOWER_BACKGROUND),
    exitModal: {
      title: 'Sage Neal’s Trial',
      message: 'To hone my determination, I need to clear out some pests infesting Sprout Tower.',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
  {
    ...towerChat,
    id: DETERMINATION_TASK_ID,
    name: 'Determination!',
    description: 'So determined!',
    icon: sageIcon,
    completeButtonText: 'Speak to Neal',
    requirements: [{ type: 'task_completed', targetId: SAGE_NEALS_TRIAL_TASK_ID }],
    criteria: [{ type: 'battle_result', targetId: SPROUT_TOWER_2F_BATTLE_ID, battleStatus: 'win', count: 25 }],
    enterModal: dialogue('Sage Neal', sageIcon, [
      ['Nice work, Trainer. The tower’s looking much fresher now! That should stop them interfering. Sorry, forget I said that! Well done, you have proven yourself determined!', 'Thanks?'],
    ], SPROUT_TOWER_BACKGROUND),
    exitModal: {
      title: 'Determination!',
      message: 'Well, there’s far fewer Rattata about now, I guess. Do I feel more determined? I certainly feel irritated. Is that the same thing?',
      background: SPROUT_TOWER_BACKGROUND,
      icon: sageIcon,
      closeButtonText: 'Continue',
    },
  },
]
