import { route32Activity } from '../../route-32'
import { route32TrainerWin } from '../../route-32-trainers'
import {
  ALPH_OPPORTUNIST_ARTIST_TASK_ID,
  ALPH_RESEARCH_RUINED_TASK_ID,
  ALPH_RELIEVED_RESEARCHER_TASK_ID,
  alphArtistCaught,
  alphOutsideActivity,
  alphOutsideItemDiscoveries,
  alphResearchMilestone,
} from '../../ruins-of-alph'
import type { Task, TaskEnterModalStep, TaskIcon } from '../types'

const researcher = { type: 'trainer', id: 'ruin-maniac' } satisfies TaskIcon
const smeargle = { type: 'pokemon', id: '235' } satisfies TaskIcon

function dialogue(background: string, steps: [string, string, string?][]): TaskEnterModalStep[] {
  return steps.map(([message, text, narrator], index) => ({
    id: index + 1,
    title: narrator || 'Researcher',
    message,
    icon: narrator ? smeargle : researcher,
    background,
    buttons: [index === steps.length - 1
      ? { text, type: 'success' }
      : { text, type: 'navigate', id: index + 2 }],
  }))
}

export const ruinsOfAlphTasks: Task[] = [
  ...alphOutsideItemDiscoveries.tasks,
  {
    ...route32Activity,
    id: ALPH_RESEARCH_RUINED_TASK_ID,
    name: 'Research RUINED!',
    description: 'There’s a guy over there screaming and chasing something. Maybe I should step in?',
    icon: researcher,
    requirements: [...route32Activity.requirements, route32TrainerWin('route-32-camper-roland')],
    criteria: [],
    repeatable: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Where’s the fire?',
    rewards: [{ type: 'xp', skill: 'catching', quantity: 500 }],
    enterModal: dialogue(route32Activity.background, [
      ['Oh, *pant*… sorry if I alarmed you!', 'Nope, just nosey.'],
      ['Oh… well, I’ll do you a deal. I’ll satisfy your curiosity if you help me out here.', 'Hmm… deal!'],
      ['I need you to catch a Pokémon.', 'You’ve found the right trainer.'],
      ['Quite. Let me explain! I’m part of a research team investigating the Ruins of Alph. We believe it may have connections to the origins of everything.', 'Everything?'],
      ['Yes, everything. Anyway, although we haven’t found anything particularly conclusive in solving “everything” yet, we’ve run into a spot of trouble.', 'Maybe solve something smaller?'],
      ['Please, please, I beg of you, stop interrupting. You see, the Ruins of Alph are home to a few Pokémon, but it’s one in particular we’re having trouble with. Smeargle. Well, one specific Smeargle. The ruins are ancient, and even though they’re quite well preserved, every day that passes there’s a chance we lose something forever.', 'Because of Smeargle?'],
      ['Well, no, mostly because of time. But this Smeargle is actively vandalising the ruins. Most of them respect the history, but this one has been painting graffiti on the ruins, on our tents… he even gave Wilson a tiny moustache while he was sleeping.', 'Hilarious.'],
      ['Well, yes, that last one was quite funny, but that’s beside the point. Could you do me a favour and catch the Smeargle? Take him with you on your travels so we can get back to work.', 'Sure, why not.'],
      ['You see Smeargle dart out of the tall grass and run towards the ruins off Route 32.', 'Continue', 'Route 32'],
    ]),
    exitModal: {
      title: 'Research RUINED!',
      message: 'I’ve never actually seen a Smeargle. Sounds like a fun Pokémon, though. He should make a good addition to my team.',
      background: route32Activity.background,
      icon: smeargle,
      closeButtonText: 'Continue',
    },
  },
  {
    ...alphOutsideActivity,
    id: ALPH_OPPORTUNIST_ARTIST_TASK_ID,
    name: 'The Opportunist Artist',
    description: 'There it is! I should hopefully be able to catch it!',
    icon: smeargle,
    requirements: [...alphOutsideActivity.requirements, alphResearchMilestone],
    criteria: [],
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    rewards: [],
    exitModal: {
      title: 'The Opportunist Artist',
      message: 'There it is! I should hopefully be able to catch it!',
      background: alphOutsideActivity.background,
      icon: smeargle,
      closeButtonText: 'Continue',
    },
  },
  {
    ...alphOutsideActivity,
    id: ALPH_RELIEVED_RESEARCHER_TASK_ID,
    name: 'Relieved Researcher',
    description: 'I should let that researcher know his graffiti problem is no more.',
    icon: researcher,
    requirements: [...alphOutsideActivity.requirements, alphArtistCaught],
    criteria: [],
    repeatable: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Report back',
    rewards: [{ type: 'currency', targetId: 'pokedollars', quantity: 5_000, secret: true }],
    enterModal: dialogue(alphOutsideActivity.background, [
      ['Thank you so much! Now we can get back to solving the mystery of everything!', 'Good luck with that.'],
    ]),
    exitModal: {
      title: 'Relieved Researcher',
      message: 'Nice! He gave me 5,000 Pokédollars for catching a Pokémon. I would’ve done that for free.',
      background: alphOutsideActivity.background,
      icon: researcher,
      closeButtonText: 'Continue',
    },
  },
]
