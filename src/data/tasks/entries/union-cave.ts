import { EXPLORE_UNION_CAVE_TASK_ID } from '../../route-32'
import { UNION_CAVE_SHADY_SELLER_TASK_ID, unionCave1FActivity, unionCave1FItemDiscoveries, UNION_CAVE_TRAVERSALS, UNION_CAVE_DISTANCE_TASK_ID, UNION_CAVE_EXIT_TASK_ID, unionCaveTraversalWin, unionCaveB1FActivity, UNION_CAVE_FIREBREATHER_TASK_ID, UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID, UNION_CAVE_TINY_FLICKER_TASK_ID, UNION_CAVE_CORRIDOR_GAME_ID, unionCaveXLOnix } from '../../union-cave'
import type { Task, TaskEnterModalStep, TaskIcon } from '../types'

export { UNION_CAVE_SHADY_SELLER_TASK_ID } from '../../union-cave'
export const UNION_CAVE_ROD_OF_LEGENDS_TASK_ID = 'union-cave-rod-of-legends'
export const UNION_CAVE_ROD_OF_LEGENDS_PT2_TASK_ID = 'union-cave-rod-of-legends-pt-2'

const background = '/backgrounds/pokemon-center.avif'
const seller = { type: 'trainer', id: 'rocket-grunt-m' } satisfies TaskIcon
const fisherman = { type: 'trainer', id: 'fisherman' } satisfies TaskIcon
const oldRod = { type: 'item', id: 'old-rod' } satisfies TaskIcon
const entered = { type: 'task_completed', targetId: EXPLORE_UNION_CAVE_TASK_ID } as const

const chatTask = {
  category: 'Johto',
  subCategory: 'Union Cave',
  background,
  repeatable: false,
  secret: false,
  completionTrigger: 'manual',
  chat: true,
  criteria: [],
  rewards: [],
} satisfies Partial<Task>

type ChatLine = [message: string, button: string, narrator?: { title: string; icon: TaskIcon }]

function dialogue(title: string, icon: TaskIcon, lines: ChatLine[]): TaskEnterModalStep[] {
  return lines.map(([message, text, narrator], index) => ({
    id: index + 1,
    title: narrator?.title ?? title,
    message,
    background,
    icon: narrator?.icon ?? icon,
    buttons: [index === lines.length - 1
      ? { text, type: 'success' }
      : { text, type: 'navigate', id: index + 2 }],
  }))
}

export const unionCaveTasks: Task[] = [
  {
    ...chatTask,
    id: UNION_CAVE_SHADY_SELLER_TASK_ID,
    name: 'Shady Seller',
    description: 'There’s a shady-looking guy trying to sell something in the Pokémon Center outside the cave… Wait a minute, didn’t we already do this?!',
    icon: seller,
    completeButtonText: 'Team Rocket?',
    requirements: [entered],
    enterModal: dialogue('Shady Seller', seller, [
      ['Hey, you take that back! I’m not one of those losers.', 'But your outfit…'],
      ['Never mind my outfit, times are hard since we left.', 'Left?'],
      ['Not that it’s any of your business, but yeah, I used to be in Team Rocket. Left though, didn’t like the direction, not after the boss man left.', 'Boss man?'],
      ['Look, as much as I love telling my life story to strangers, I don’t. That was a lie.', 'Sorry'],
    ]),
    exitModal: {
      title: 'Shady Seller',
      message: 'Hmm, that was interesting. He did start yammering on about Slowpoke tails or some nonsense, but honestly I wasn’t really paying attention. I wonder who the boss man is, Giovanni maybe? The Professor mentioned him before.',
      background,
      icon: seller,
      closeButtonText: 'Continue',
    },
  },
  {
    ...chatTask,
    id: UNION_CAVE_ROD_OF_LEGENDS_TASK_ID,
    name: 'A Rod of Legends',
    description: 'There’s a Fisherman in the Pokémon Center with some big talk.',
    icon: fisherman,
    completeButtonText: 'Hello',
    requirements: [
      entered,
      { type: 'item_owned', targetId: 'old-rod', count: 1 },
      { type: 'pokedex_caught_specific', targetId: 129, count: 1 },
      { type: 'pokedex_caught_specific', targetId: 130, count: 1 },
    ],
    enterModal: dialogue('Old Rod Man', fisherman, [
      ['Trainer, have you spoken to the right person at the right time! Take a look at this!', 'Old Rod? Got one.'],
      ['What do you mean you got one? I’m the Old Rod Man, I give out Old Rods!', 'Got one.'],
      ['You already said that! How do you have one? I’m the only person that gives out Old Rods, that’s my whole thing. My entire identity, why are you doing this? I never forget a face, but perhaps I did. Did I give you one before?', 'Nope'],
      ['You didn’t get your Old Rod from me, are you sure?! Where did you get it from?!', 'Old Rod Man.'],
      ['No! I’m the Old Rod Man! Stop it! I give out the Old Rod, and you catch Magikarp, then you’re all like oooh, this is super weak, then you spend a few days training it and boom, you have your own Dragon and you come back and are like oh my goodness Old Rod Man, this is the best thing that’s ever happened to me!', 'Already got Gyarados.'],
      ['What’s going on… who are you? How have you done this? Why are you doing this to me? You’ve taken everything from me.', 'Huh?'],
    ]),
    exitModal: {
      title: 'A Rod of Legends',
      message: 'Ohhh, that was really weird and uncomfortable… I feel bad now, he’s just wandered off. I think he was sobbing.',
      background,
      icon: fisherman,
      closeButtonText: 'Continue',
    },
  },
  {
    ...chatTask,
    id: UNION_CAVE_ROD_OF_LEGENDS_PT2_TASK_ID,
    name: 'Rod of Legends Pt 2',
    description: 'I can’t be responsible for this guy having an existential crisis, even if he is really weird.',
    icon: fisherman,
    completeButtonText: 'Help',
    requirements: [entered, { type: 'task_completed', targetId: UNION_CAVE_ROD_OF_LEGENDS_TASK_ID }],
    criteria: [{ type: 'item_owned', targetId: 'old-rod', count: 1, consume: true }],
    rewards: [{ type: 'item', targetId: 'old-rod', quantity: 1 }],
    enterModal: dialogue('Old Rod Man', fisherman, [
      ['You take your Old Rod out of your bag, snap it in half and throw it in the bin before approaching the Old Rod Man.', 'Just Kidding!', { title: 'Pokémon Center', icon: oldRod }],
      ['For real and true?! Oh, that’s a good one! You got me so good! *sniff sniff* Ahem! Howdy there, Trainer!', 'Howdy!'],
      ['I’ve got a special deal just for you, your very own Old Rod! No tricks, no payment needed, just the joy in knowing a trainer is going to discover fishing for the first time!', 'No way, thanks Old Rod Man.'],
      ['Whoa, hold your Ponyta there! Wanna know a little secret?', 'Sure'],
      ['Well, with that Rod I gave you, you might just end up catching yourself your very own Magikarp!', 'Whoa'],
      ['That’s not all, look after it right and you might just be in for a BIG surprise!', 'You’re the best Old Rod Man.'],
    ]),
    exitModal: {
      title: 'Rod of Legends Pt 2',
      message: 'Wow, crazy, he just completely cheered up immediately. I’ve done a good thing here today.',
      background,
      icon: fisherman,
      closeButtonText: 'Continue',
    },
  },
  ...unionCave1FItemDiscoveries.tasks,
  {
    ...unionCaveB1FActivity,
    id: UNION_CAVE_FIREBREATHER_TASK_ID,
    name: 'Furious Firebreather',
    description: 'A Firebreather is getting rather worked up about something.',
    icon: { type: 'trainer', id: 'firebreather' },
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'Furious Firebreather',
      message: 'I can’t believe I came all this way for rumours of a Fire-type Pokémon, only for there to be a cave-in…',
      background: unionCaveB1FActivity.background,
      icon: { type: 'trainer', id: 'firebreather' },
      closeButtonText: 'Continue',
    },
  },
  {
    ...unionCaveB1FActivity,
    id: UNION_CAVE_COLLAPSED_CORRIDOR_TASK_ID,
    name: 'The Collapsed Corridor',
    description: 'It looks like there used to be a way through here. I’d need a HUGE partner to be able to dig this out though.',
    icon: { type: 'local', id: '/games/rockpush/boulder.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Investigate',
    requirements: [...unionCaveB1FActivity.requirements, { type: 'task_completed', targetId: UNION_CAVE_FIREBREATHER_TASK_ID }],
    criteria: [unionCaveXLOnix],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
  },
  {
    ...unionCaveB1FActivity,
    id: UNION_CAVE_TINY_FLICKER_TASK_ID,
    name: 'Tiny Flicker',
    description: 'Continue exploring Union Cave.',
    icon: { type: 'pokemon', id: '155' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Explore',
    requirements: [...unionCaveB1FActivity.requirements, unionCaveTraversalWin(UNION_CAVE_CORRIDOR_GAME_ID)],
    criteria: [],
    rewards: [],
    exitModal: {
      title: 'Tiny Flicker',
      message: 'As you dive further in, you notice hundreds of tiny flickering lights. These must be the Fire-types that clown-looking guy was talking about!',
      background: unionCaveB1FActivity.background,
      icon: { type: 'pokemon', id: '155' },
      closeButtonText: 'Continue',
    },
  },

  {
    ...unionCave1FActivity,
    id: UNION_CAVE_DISTANCE_TASK_ID,
    name: 'Something in the Distance',
    description: 'It looks like there’s a way further down, but I’ve got no way across the water.',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'auto',
    requirements: [unionCaveTraversalWin(UNION_CAVE_TRAVERSALS[1])],
    criteria: [],
    rewards: [],
  },
  {
    ...unionCave1FActivity,
    id: UNION_CAVE_EXIT_TASK_ID,
    name: 'Exiting Union Cave',
    description: 'I can see daylight on the other side!',
    icon: { type: 'local', id: '/sprites/sign.avif' },
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Exit',
    requirements: [unionCaveTraversalWin(UNION_CAVE_TRAVERSALS[2])],
    criteria: [],
    rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }],
    exitModal: {
      title: 'Exiting Union Cave',
      message: 'Azalea Town should be just ahead and my 7th Gym Badge is waiting!',
      background: unionCave1FActivity.background,
      icon: { type: 'local', id: '/sprites/sign.avif' },
      closeButtonText: 'Continue',
    },
  },
]
