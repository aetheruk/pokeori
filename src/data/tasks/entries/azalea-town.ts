import {
  EXPLORE_AZALEA_TOWN_TASK_ID, AZALEA_MYSTERIOUS_GIRL_TASK_ID, AZALEA_EAVESDROPPING_TASK_ID, AZALEA_SILVER_TASK_ID, AZALEA_IMPRESSED_ONLOOKER_TASK_ID,
  azaleaStory, azaleaSilverWin, route33Activity, route33AnthonyWin, ROUTE_33_ANTHONY_TASK_ID,
} from '../../route-33'
import { GOLDEN_APRICORN_ID, SILVER_APRICORN_ID } from '@/data/headbutt'
import { GS_BALL_ITEM_ID, KURT_MYTHICAL_BALL_TASK_ID, KURT_WORKSHOP_BACKGROUND, KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import { AZALEA_BUGSY_ICON, AZALEA_SPINARAK_ICON_ID, AZALEA_TALK_OF_THE_TOWN_TASK_ID } from '@/data/johto-azalea-gym'
import type { Task } from '../types'
import { PROTON_DEPARTURE_ID } from '@/data/proton-departure-chronicle'
import { AZALEA_GIVING_TOWN_TASK_ID } from '@/data/azalea-harvest'
import {
  AZALEA_SLOWPOKE_SOLUTION_TASK_ID, AZALEA_SLOW_SUCCESS_TASK_ID,
  SLOWPOKE_CHASING_TAIL_TASK_ID, slowpokeRoundupWin,
} from '../../slowpoke-well'

const kimonoGirlIcon = { type: 'trainer', id: 'kimono-girl' } as const
const silverIcon = { type: 'trainer', id: 'chronicle-silver' } as const
const protonIcon = { type: 'trainer', id: 'proton' } as const
const kurtIcon = { type: 'trainer', id: 'kurt' } as const
const lassIcon = { type: 'trainer', id: 'lass' } as const
const azaleaResidentIcon = { type: 'trainer', id: 'expert-f' } as const
const charcoalMakerIcon = { type: 'trainer', id: 'firebreather' } as const
const charcoalIcon = { type: 'item', id: 'unstable-charcoal' } as const
const charcoalWorkshopBackground = KURT_WORKSHOP_BACKGROUND

export const AZALEA_BOSS_MAN_TASK_ID = 'azalea-the-boss-man'
export const AZALEA_FOREST_FIRES_TASK_ID = 'azalea-only-you-can-start-forest-fires'
export const AZALEA_CHARCOAL_EXCHANGE_TASK_ID = 'azalea-unstable-charcoal-exchange'
const { background } = azaleaStory
const storyTask = {
  ...azaleaStory, repeatable: false, secret: false, completionTrigger: 'manual' as const,
  chat: true, criteria: [], icon: silverIcon,
}
const workshopDialogue = (lines: ReadonlyArray<readonly [string, string]>) =>
  lines.map(([message, text], index) => ({
    id: index + 1,
    title: 'Kurt',
    background: KURT_WORKSHOP_BACKGROUND,
    icon: kurtIcon,
    message,
    buttons: index === lines.length - 1
      ? [{ text, type: 'success' as const }]
      : [{ text, type: 'navigate' as const, id: index + 2 }],
  }))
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
  {
    ...storyTask,
    id: AZALEA_GIVING_TOWN_TASK_ID,
    name: 'A Lucky Harvest',
    description: 'Hey, that’s strange. This town doesn’t have a Poké Mart.',
    icon: azaleaResidentIcon,
    completeButtonText: 'Ask around',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SLOW_SUCCESS_TASK_ID }],
    rewards: [],
    enterModal: [
      ['Looking for the Poké Mart, Trainer?', 'Sure am!'],
      ['You may be looking a while, I’m afraid. The Azalea Poké Mart shut down a few years back, not enough interest you see. We’re fairly self-sufficient here. We grow all our own herbs, berries and veggies. Not to mention the tasty Slowpoke Tails!', 'And Poké Balls?'],
      ['We’ve got a local expert in the village that crafts them for us! We really do love the good life! And any extra resources we keep for our Harvest Raffle.', 'Harvest Raffle?'],
      ['Oh yes, we pool all our harvest together as a town. Any leftover goes straight into the raffle. It’s our main source of Pokédollars for things we can’t grow ourselves.', 'How’s it work?'],
      ['It’s simple, nearly anyone in town will be able to sell you a ticket. Scratch it off and claim your prize, it’s that simple!', 'Why not just sell it?'],
      ['Well, the funny thing is, we did try to just sell our berries, herbs and Apricorns before, but we had very little interest. Quite amazing really. It was actually me neighbour that had the idea. Rather than selling it, we’ll sell tickets and you don’t even choose what you get. For some reason sales went through the roof! People love a mystery, I guess.', 'I do love surprises…'],
    ].map(([message, text], i, lines) => ({
      id: i + 1, background, title: 'Azalea Resident', icon: azaleaResidentIcon, message,
      buttons: i === lines.length - 1
        ? [{ text, type: 'success' as const }]
        : [{ text, type: 'navigate' as const, id: i + 2 }],
    })),
    exitModal: {
      title: 'A Lucky Harvest', background, icon: azaleaResidentIcon, closeButtonText: 'Continue',
      message: 'For only 500 Pokédollars I can try my luck in the Harvest Raffle, where I can walk away with berries, Apricorns and local herbs.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_BOSS_MAN_TASK_ID,
    name: 'The Boss Man',
    description: 'I should probably meet the boss, well, ex-boss of those trainers. I owe them that at least.',
    icon: protonIcon,
    completeButtonText: 'Hey, sorry about before.',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SLOW_SUCCESS_TASK_ID }],
    rewards: [],
    enterModal: [
      {
        id: 1, background, title: 'Lass Kera', icon: lassIcon,
        message: 'Water under the bridge, actually, I guess well.',
        buttons: [{ text: 'Good one.', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Lass Kera', icon: lassIcon,
        message: 'I’d like to introduce you to our boss, Proton! He can confirm everything we said before.',
        buttons: [{ text: 'Hello?', type: 'navigate', id: 3 }],
      },
      {
        id: 3, background, title: 'Proton', icon: protonIcon,
        message: 'I already told you I’m not your boss. It’s been years, although I appreciate your loyalty. There’s nothing to be loyal to, go live your life. Team Rocket is a distant, sour memory.',
        buttons: [{ text: 'Team Rocket?!', type: 'navigate', id: 4 }],
      },
      {
        id: 4, background, title: 'Proton', icon: protonIcon,
        message: 'Ex-Team Rocket. I want and have nothing to do with them now.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 5 }],
      },
      {
        id: 5, background, title: 'The Boss Man', icon: protonIcon,
        message: 'You strangely trust this man for no other reason than gut instinct and the fact you 100% believe what he’s saying. You briefly mention your run-in with Team Rocket and why you’re in Johto, omitting almost every specific detail. You trust him, but you’re not an idiot.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 6 }],
      },
      {
        id: 6, background, title: 'Proton', icon: protonIcon,
        message: 'Hiring kids and attempted murder? Doesn’t surprise me. It was heading that way when I left. Sure, you know, not all the decisions we made were entirely ethical or technically fully legal, but there was at least respect and honour when Giovanni was there?',
        buttons: [{ text: 'Was there?', type: 'navigate', id: 7 }],
      },
      {
        id: 7, background, title: 'Proton', icon: protonIcon,
        message: 'Oh, he’s gone. Gone gone. And he isn’t coming back. I don’t want to get into the details. But he’s gone. My ex-colleague, an Executive by the name of Ariana, is running the place now, but by the sounds of it you’ve already met.',
        buttons: [{ text: 'Erm, actually no.', type: 'navigate', id: 8 }],
      },
      {
        id: 8, background, title: 'Proton', icon: protonIcon,
        message: 'Wow, impressive! You managed to get under her skin so much she took a hit out on you and you’ve never even met. I’m not even going to ask how that happens. Not my circus, not my Mankeys.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 9 }],
      },
      {
        id: 9, background, title: 'Lass Kera', icon: lassIcon,
        message: 'Boss, you’re looking hungry. We’ve brought Slowpoke Tails, you should really eat.',
        buttons: [{ text: 'Continue', type: 'navigate', id: 10 }],
      },
      {
        id: 10, background, title: 'Proton', icon: protonIcon,
        message: 'I already told you I’m not your boss, but yeah, that sounds good. Hey, kid, you’re interesting. Fancy sticking around for some food? We can get a campfire going. I can share some stories, maybe it’ll help with whatever you’ve got going on. An enemy of Ariana is a friend of mine.',
        buttons: [{ text: 'Sounds Good', type: 'success' }],
      },
    ],
    exitModal: {
      title: 'The Boss Man', background, icon: protonIcon, closeButtonText: 'Continue',
      message: 'What are the odds… One minute you’re chasing Slowpoke around a well, the next minute you’re hanging out with the ex-colleague of the woman that’s trying to murder you. Funny how life goes. I think I’m going to stick around for the food and stories. Maybe he’ll share something useful. He’s still Ex-Rocket though, I should be careful not to mention anything about Shadow Pokémon, the poison, or the incident in Saffron.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_TALK_OF_THE_TOWN_TASK_ID,
    name: 'Talk of the Town',
    description: 'What’s with the getups in this town? Everyone’s dressed kinda funky.',
    icon: AZALEA_BUGSY_ICON,
    completeButtonText: 'Hello!',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SLOW_SUCCESS_TASK_ID }],
    rewards: [{ type: 'icon', targetId: AZALEA_SPINARAK_ICON_ID, quantity: 1, secret: true }],
    enterModal: [
      ['Hey, Trainer! Kurt told me all about your battle earlier and how you’d helped with our Slowpoke problem. I’m impressed! Are you doing the Gym Trial?', 'I sure am.'],
      ['Excellent! Then consider me your next opponent! I’m Bugsy, it’s a pleasure to meet you!', 'Hey, Bugsy!'],
      ['How many Badges do you have already?', 'Six!'],
      ['Oh wow, impressive! You’ll be facing the Elite Four in no time! I’m sure by now you’re used to unique trials…', 'Yup…'],
      ['Great! For our battle you’re restricted to Bug types only! You’ll also need this. See you in there!', 'Erm…'],
    ].map(([message, text], i, lines) => ({
      id: i + 1, background, title: 'Bugsy', icon: AZALEA_BUGSY_ICON, message,
      buttons: i === lines.length - 1
        ? [{ text, type: 'success' as const }]
        : [{ text, type: 'navigate' as const, id: i + 2 }],
    })),
    exitModal: {
      title: 'Talk of the Town', background, icon: { type: 'pokemon', id: '167' }, closeButtonText: 'Continue',
      message: 'Erm. Well, this is a first. I’ve just been handed a life-size Spinarak costume. What kind of Gym Trial is this going to be…',
    },
  },
  {
    ...storyTask,
    id: KURT_WORKSHOP_TASK_ID,
    name: 'Kurt’s Workshop',
    description: 'I can’t wait to get my reward!',
    background: KURT_WORKSHOP_BACKGROUND,
    icon: kurtIcon,
    completeButtonText: 'Hey Kurt!',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SLOW_SUCCESS_TASK_ID }],
    rewards: [],
    enterModal: workshopDialogue([
      ['Hey… Sorry, I never actually got your name.', '{Trainer}'],
      ['Well, {Trainer}, I suppose you’re here for your promised reward.', 'I sure am.'],
      ['And your reward is just that, a promise.', 'Excuse me?'],
      ['Have you heard of Apricorns?', 'Of course, I squash them into dye!'],
      ['You what?! Such a waste! No, no, no! I make Poké Balls in the ways of the old masters, hollowing out Apricorns and fine-tuning their performance for every specific encounter!', 'Huh?'],
      ['It’s simple, instead of crushing them to dust, shape them and perfect them. Obviously, we still use modern components from old spare balls for the actual workings…', 'Hmmm.'],
      ['It’s a shame, but my craft only goes so far. The actual techniques of how the ancient Poké Balls worked are lost to time. They say it has origins in Hisui, what’s known today as Sinnoh.', 'And my reward?'],
      ['Oh, apologies, yes, your reward: a promise. There are rumours of two legendary Apricorns, a Gold and a Silver. You bring them to me, and I’ll fashion you a ball capable of capturing Pokémon of myth. That is, of course, if they exist.', 'The Apricorns or the Pokémon?'],
      ['Both. That’s not to say we can’t help each other out now. Crafting in the old style takes a lot of time and even more Apricorns. I’ll do you a deal: if you can bring me a supply of Apricorns so I don’t need to traipse the forest myself, I’ll teach you some of my techniques.', 'Hmm, deal!'],
    ]),
    exitModal: {
      title: 'Kurt’s Workshop', background: KURT_WORKSHOP_BACKGROUND, icon: kurtIcon, closeButtonText: 'Continue',
      message: 'I’m not sure you could consider it a reward in the traditional sense, but honing my crafting skills from an actual master could be very useful.',
    },
  },
  {
    ...storyTask,
    id: AZALEA_FOREST_FIRES_TASK_ID,
    name: 'Only You Can Start Forest Fires',
    description: 'There sure is a lot of smoke coming from that building. It’s making me nervous given the amount of wood and trees around here!',
    icon: charcoalMakerIcon,
    completeButtonText: 'Check it out.',
    requirements: [{ type: 'task_completed', targetId: AZALEA_SLOW_SUCCESS_TASK_ID }],
    rewards: [],
    enterModal: [
      ['Welcome, Trainer, to Azalea’s most famous charcoal manufacturer!', 'Most famous?'],
      ['Well, technically the only charcoal manufacturer, but by proxy also the most famous!', 'Hmm.'],
      ['So, need some charcoal to keep yourself warm or just looking to power up your Fire types? Actually! You might be interested in our Unstable Charcoal!', 'Unstable?'],
      ['Oh, I wouldn’t worry about “unstable” too much. Besides, I’m sure you won’t be placing it in your house. It’s perfect for Fire-type Pokémon. It burns hot!… And unreliably!', 'Great?'],
      ['Best of all, we can’t sell it for legal reasons! But if you happen to have any wood, we’d be happy to trade so we can make some less unstable charcoal with it!', 'Sounds good?'],
    ].map(([message, text], i, lines) => ({
      id: i + 1, background: charcoalWorkshopBackground, title: 'Charcoal Maker', icon: charcoalMakerIcon, message,
      buttons: i === lines.length - 1
        ? [{ text, type: 'success' as const }]
        : [{ text, type: 'navigate' as const, id: i + 2 }],
    })),
    exitModal: {
      title: 'Only You Can Start Forest Fires', background: charcoalWorkshopBackground, icon: charcoalIcon, closeButtonText: 'Continue',
      message: 'Erm, do I want unstable charcoal? Is that a good thing? I’m actually not sure.',
    },
  },
  {
    ...azaleaStory,
    id: AZALEA_CHARCOAL_EXCHANGE_TASK_ID,
    name: 'Unstable Charcoal',
    description: 'I can trade 30 pieces of perfectly stable regular wood for 1 piece of unstable charcoal. Is this a good deal?',
    background: charcoalWorkshopBackground,
    icon: charcoalIcon,
    repeatable: true,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Exchange',
    requirements: [{ type: 'task_completed', targetId: AZALEA_FOREST_FIRES_TASK_ID }],
    criteria: [{ type: 'item_owned', targetId: 'wood-scraps-t1', count: 30, consume: true }],
    rewards: [{ type: 'item', targetId: 'unstable-charcoal', quantity: 1, dropChance: 100 }],
  },
  {
    ...storyTask,
    id: KURT_MYTHICAL_BALL_TASK_ID,
    name: 'The Mythical Ball',
    description: 'I can’t believe the Apricorns were real. Kurt is going to be so impressed.',
    background: KURT_WORKSHOP_BACKGROUND,
    icon: kurtIcon,
    completeButtonText: 'Kurt!',
    requirements: [
      { type: 'task_completed', targetId: KURT_WORKSHOP_TASK_ID },
      { type: 'item_owned', targetId: GOLDEN_APRICORN_ID, count: 1, secret: true },
      { type: 'item_owned', targetId: SILVER_APRICORN_ID, count: 1, secret: true },
    ],
    criteria: [
      { type: 'item_owned', targetId: GOLDEN_APRICORN_ID, count: 1, consume: true, secret: true },
      { type: 'item_owned', targetId: SILVER_APRICORN_ID, count: 1, consume: true, secret: true },
    ],
    rewards: [
      { type: 'item', targetId: GS_BALL_ITEM_ID, quantity: 1, dropChance: 100, secret: true },
      { type: 'xp', skill: 'artisan', quantity: 10000 },
    ],
    enterModal: [
      ...workshopDialogue([
        ['I don’t believe it! How did you even come across these? They’re beautiful! Stay here, please. I’ve been waiting for this moment my whole life.', 'Sure.'],
        ['Kurt disappears further into his workshop. Minutes turn into hours before he returns.', 'Wait.'],
        ['{Trainer}, I’ve done it, my magnum opus. The GS Ball. Please take it, you’ll know exactly when to use it.', 'Thank you!'],
      ]).map(step => step.id === 2 ? { ...step, title: 'The Mythical Ball' } : step),
    ],
    exitModal: {
      title: 'The Mythical Ball', background: KURT_WORKSHOP_BACKGROUND, icon: { type: 'item', id: GS_BALL_ITEM_ID }, closeButtonText: 'Continue',
      message: 'Wow, that is a nice Poké Ball. I’m going to have to trust Kurt on this one as I have absolutely no idea right now when I need to use it.',
    },
  },

  {
    ...storyTask,
    id: AZALEA_MYSTERIOUS_GIRL_TASK_ID,
    name: 'The Mysterious Girl… Again?',
    description: 'There’s a strange girl behind me. Wait a minute, that’s the same girl from Violet City! I swear she’s following me…',
    icon: kimonoGirlIcon,
    completeButtonText: 'It’s you!',
    requirements: [
      { type: 'expedition_result', targetId: PROTON_DEPARTURE_ID, expeditionStatus: 'completed', count: 1 },
      { type: 'item_owned', targetId: 'badge-johto-hive', count: 1 },
    ],
    rewards: [],
    enterModal: [
      ['You’ve seen it, haven’t you?', 'Seen it?'],
      ['No, something more. You’ve been blessed. I can tell by your aura.', 'My aura?'],
      ['The spirit of the forest. It lingers on you like a divine fragrance.', 'I smell?'],
      ['Come, stranger. I wish to show you something.', 'Wait!'],
    ].map(([message, text], i, lines) => ({
      id: i + 1, background, title: 'Mysterious Girl', icon: kimonoGirlIcon,
      message,
      buttons: i === lines.length - 1
        ? [{ text, type: 'success' as const }]
        : [{ text, type: 'navigate' as const, id: i + 2 }],
    })),
    exitModal: {
      title: 'The Mysterious Girl… Again?',
      message: 'The strange woman disappeared. Well, she walked off towards Ilex Forest. It’s not like she vanished. This time, I think I’m going to follow her.',
      background, icon: kimonoGirlIcon, closeButtonText: 'Continue',
    },
  },
]
