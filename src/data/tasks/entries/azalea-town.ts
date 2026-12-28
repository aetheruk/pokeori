import {
  EXPLORE_AZALEA_TOWN_TASK_ID, AZALEA_EAVESDROPPING_TASK_ID, AZALEA_SILVER_TASK_ID, AZALEA_IMPRESSED_ONLOOKER_TASK_ID,
  azaleaStory, azaleaSilverWin, route33Activity, route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID,
} from '../../route-33'
import type { Task } from '../types'
import {
  AZALEA_SLOWPOKE_SOLUTION_TASK_ID, AZALEA_SLOW_SUCCESS_TASK_ID,
  SLOWPOKE_CHASING_TAIL_TASK_ID, slowpokeRoundupWin,
} from '../../slowpoke-well'

const silverIcon = { type: 'trainer', id: 'chronicle-silver' } as const
const protonIcon = { type: 'trainer', id: 'proton' } as const
const kurtIcon = { type: 'trainer', id: 'kurt' } as const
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
  {
    ...storyTask,
    id: AZALEA_IMPRESSED_ONLOOKER_TASK_ID,
    name: 'An Impressed Onlooker',
    description: 'There’s an old man in traditional clothes coming over, I wonder what he wants.',
    icon: kurtIcon,
    completeButtonText: 'Hello?',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SILVER_TASK_ID }],
    rewards: [],
    enterModal: [
      {
        id: 1, background, title: 'Kurt', icon: kurtIcon,
        message: 'Wow! It’s been a long time since I’ve seen a battle as impressive as that!',
        buttons: [{ text: 'Thanks!', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Kurt', icon: kurtIcon,
        message: 'You look like you can really handle yourself and your Pokémon, I wonder, do you feel like looking into something for me?',
        buttons: [{ text: 'Sure.', type: 'navigate', id: 3 }],
      },
      {
        id: 3, background, title: 'Kurt', icon: kurtIcon,
        message: 'Oh, I haven’t told you what it is yet, you’re certainly keen. Keen as Mustard, as a friend always says.',
        buttons: [{ text: 'How can I help?', type: 'navigate', id: 4 }],
      },
      {
        id: 4, background, title: 'Kurt', icon: kurtIcon,
        message: 'Well, you may have noticed the large amount of Slowpoke around town?',
        buttons: [{ text: 'I sure have.', type: 'navigate', id: 5 }],
      },
      {
        id: 5, background, title: 'Kurt', icon: kurtIcon,
        message: 'Well, there’s something a tad off with them at the moment. They seem, erm, what’s the word… sprightly.',
        buttons: [{ text: 'Isn’t that good?', type: 'navigate', id: 6 }],
      },
      {
        id: 6, background, title: 'Kurt', icon: kurtIcon,
        message: 'No, not at all! Slowpoke don’t tend to move much at all, but lately they’re all over the place. I even saw one get up to a slow crawl the other day.',
        buttons: [{ text: 'Huh.', type: 'navigate', id: 7 }],
      },
      {
        id: 7, background, title: 'Kurt', icon: kurtIcon,
        message: 'Anyway, could you check out Slowpoke Well for me? I’d go myself, but I’m not much of a trainer, craftsman by trade. If you’d be so kind as to look into it for me, I’ll make it worth your while with a special Poké Ball. I know how hard they are to get hold of these days.',
        buttons: [{ text: 'Actually, I just make my own.', type: 'navigate', id: 8 }],
      },
      {
        id: 8, background, title: 'Kurt', icon: kurtIcon,
        message: 'Ahh, a fellow Artisan, even better! That changes things. No Poké Ball for you, I’ve got something much better in mind!',
        buttons: [{ text: 'Sweet!', type: 'success' }],
      },
    ],
    exitModal: {
      title: 'An Impressed Onlooker', background, icon: kurtIcon, closeButtonText: 'Continue',
      message: 'Guess I’ll go down into the wet, slimy well to find out why the Slowpoke are moving slightly faster than usual. I wonder what he’s going to give me. Something better than a Poké Ball? That could be pretty much just about everything.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_SLOWPOKE_SOLUTION_TASK_ID,
    name: 'A Slowpoke Solution',
    description: 'I should let Kurt know about the Shellder issue in Slowpoke Well.',
    icon: kurtIcon,
    completeButtonText: 'Explain',
    requirements: [{ type: 'task_completed', targetId: SLOWPOKE_CHASING_TAIL_TASK_ID }],
    rewards: [],
    enterModal: [
      {
        id: 1, background, title: 'Kurt', icon: kurtIcon,
        message: 'Ooh, so a bunch of Shellder have made their home in the well. That explains why they’re more agitated than usual.',
        buttons: [{ text: 'Mention the trainers', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Kurt', icon: kurtIcon,
        message: 'Oh yeah, there’s no problem there as long as they left some tails for the rest of us! They’re amazing on a BBQ! I heard in the Galar region they’re quite popular in curries as well!',
        buttons: [{ text: 'I don’t believe it.', type: 'navigate', id: 3 }],
      },
      {
        id: 3, background, title: 'Kurt', icon: kurtIcon,
        message: 'Say, since you found the problem, I don’t suppose you could do me one more favour?',
        buttons: [{ text: 'Go on…', type: 'navigate', id: 4 }],
      },
      {
        id: 4, background, title: 'Kurt', icon: kurtIcon,
        message: 'Could you help round up the Slowpoke in the well and move them away from the Shellder pools? I’d be awfully grateful!',
        buttons: [{ text: 'I guess.', type: 'success' }],
      },
    ],
    exitModal: {
      title: 'A Slowpoke Solution', background, icon: kurtIcon, closeButtonText: 'Continue',
      message: 'Looks like I’m a Slowpoke rancher now. Still, this could be fun, their derpy faces do make me laugh.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_SLOW_SUCCESS_TASK_ID,
    name: 'Slow Success',
    description: 'Well, that’s the Slowpoke rounded up!',
    icon: kurtIcon,
    completeButtonText: 'Talk to Kurt',
    requirements: [slowpokeRoundupWin],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Kurt', background, icon: kurtIcon, closeButtonText: 'Continue',
      message: 'Nice work, I really appreciate your help with all this. Come by my workshop when you get a chance so I can give you something to say thanks. Those trainers you met in the well were asking where you’d got to as well. It might be worth hearing them out.',
    },
  },
]
