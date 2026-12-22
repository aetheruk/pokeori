import { Task } from '../../types'

export const mtMoonTasks: Task[] = [
  {
    id: 'mt-moon-pokemon-center',
    name: 'Mt Moon Pokemon Center',
    description: 'A place to rest and recover before continuing the journey through Mt. Moon.',
    category: 'Kanto',
    subCategory: 'Pewter City',
    icon: {
      type: 'local',
      id: '/sprites/center.avif',
    },
    background: '/backgrounds/pokemon-center.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Check In',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'route-3-trainer-8',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    enterModal: [
      {
        id: 1,
        title: 'Mt Moon Pokemon Center',
        message:
          'The lobby is busier than expected. Hikers are buying Escape Ropes, a few trainers are whispering about fossils, and two people in black uniforms go quiet as soon as the nurse looks their way.',
        background: '/backgrounds/pokemon-center.avif',
        icon: {
          type: 'local',
          id: '/sprites/center.avif',
        },
        buttons: [
          {
            text: 'Ask the Nurse',
            type: 'navigate',
            id: 2,
          },
        ],
      },
      {
        id: 2,
        title: 'The Nurse',
        message:
          'If you’re heading through Mt. Moon, please be careful. We’re at capacity at the moment; there’s been a huge surge of activity and a lot of suspicious characters in the area.',
        background: '/backgrounds/pokemon-center.avif',
        icon: {
          type: 'trainer',
          id: 'nurse',
        },
        buttons: [
          {
            text: 'Thanks',
            type: 'navigate',
            id: 3,
          },
        ],
      },
      {
        id: 3,
        title: 'The Nurse',
        message:
          'Team Rocket is nothing but trouble. They’ve practically taken over my Pokémon Center; they’re even selling Scratch Cards.',
        background: '/backgrounds/pokemon-center.avif',
        icon: {
          type: 'trainer',
          id: 'nurse',
        },
        buttons: [
          {
            text: 'Head for the Cave',
            type: 'success',
          },
        ],
      },
    ],
    exitModal: {
      background: '/backgrounds/pokemon-center.avif',
      title: 'Mt Moon Pokemon Center',
      icon: {
        type: 'local',
        id: '/sprites/center.avif',
      },
      message:
        'Well, this doesn’t sound promising. I should probably try to stay clear of those guys. Then again, I do enjoy gambling…',
      closeButtonText: 'Enter Mt. Moon',
    },
  },
  {
    id: 'magikarp-secret-deal',
    name: 'A Rare and Powerful Pokemon',
    description:
      'The mysterious gentleman claims he is raising money for a fossil expedition by selling a very rare and powerful Pokemon...',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'rocket-grunt-m',
    },
    background: '/backgrounds/pokemon-center.avif',
    repeatable: false,
    completionTrigger: 'manual',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-pokemon-center',
      },
    ],
    criteria: [
      {
        type: 'currency_owned',
        targetId: 'pokedollars',
        count: 5000,
        consume: true,
      },
    ],
    rewards: [
      {
        type: 'pokemon',
        targetId: 129,
        pokemonData: {
          level: 5,
          formId: '129',
          ballType: 'rocket-ball',
          background: '/backgrounds/pokemon-center.avif',
          isShadow: true,
          releaseLocked: true,
          ivs: {
            hp: 0,
            attack: 0,
            defense: 0,
            specialAttack: 0,
            specialDefense: 0,
            speed: 0,
          },
        },
        dropChance: 100,
        secret: true,
      },
    ],
    completeButtonText: 'Buy Pokemon',
    exitModal: {
      background: '/backgrounds/pokemon-center.avif',
      title: 'Mysterious Gentleman',
      icon: {
        type: 'pokemon',
        id: '129',
      },
      message:
        'Congratulations! This Magikarp is extremely rare and will become incredibly powerful one day... probably! The gentleman pockets the money and hurries toward the cave.',
      closeButtonText: 'Thanks...?',
    },
  },
  {
    id: 'mt-moon-ladder-a',
    name: 'A Ladder to the Next Floor',
    description:
      'Someone’s attempted to destroy this ladder but done a very poor job of it.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Ladder',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'bug-catcher-kent',
        battleStatus: 'win',
        count: 1,
      },
      {
        type: 'battle_result',
        targetId: 'lass-iris',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'local',
        id: '/sprites/ladder.avif',
      },
      message:
        'There’s piles of boxes at the bottom of the ladder, I should probably leave them be.',
      closeButtonText: 'Onwards',
    },
  },
  {
    id: 'mt-moon-ladder-b',
    name: 'A Ladder to the Next Floor',
    description: 'This ladder drops toward the sound of picks scraping stone below.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Ladder',
    chat: true,
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-ladder-a',
      },
    ],
    criteria: [
      {
        type: 'location_encounter_result',
        targetId: 'exp-mt-moon-b1f',
        count: 2,
      },
      {
        type: 'battle_result',
        targetId: 'mt-moon-b1f',
        battleStatus: 'win',
        count: 2,
      },
    ],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'trainer',
        id: 'rocket-grunt-m',
      },
      message:
        'A Rocket Grunt is standing guard beside a pile of stolen digging tools. Whatever they are after, it is not just Pokemon.',
      closeButtonText: 'Approach Grunt',
    },
  },
  {
    id: 'mt-moon-ladder-c',
    name: 'A Ladder to the Next Floor',
    description:
      "A notebook page near the ladder is covered in fossil sketches, with Miguel's name written on the front.",
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Ladder',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'lass-miriam',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'local',
        id: '/sprites/ladder.avif',
      },
      message:
        "Miguel's field notes warn that careless digging could destroy the fossil bed. The page is torn like someone grabbed it in a hurry.",
      closeButtonText: 'Onward',
    },
  },
  {
    id: 'mt-moon-ladder-d',
    name: 'A Ladder to the Next Floor',
    description: 'What a wonderful ladder, you can really tell someone took time crafting this steelwork.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Ladder',
    chat: true,
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-ladder-c',
      },
    ],
    criteria: [
      {
        type: 'battle_result',
        targetId: 'mt-moon-b1f',
        battleStatus: 'win',
        count: 5,
      },
      {
        type: 'location_encounter_result',
        targetId: 'exp-mt-moon-b1f',
        battleStatus: 'win',
        count: 5,
      },
    ],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'trainer',
        id: 'rocket-grunt-f',
      },
      message:
        'Another member of Team Rocket blocks the ladder. She’s muttering something under her breath.',
      closeButtonText: 'Challenge',
    },
  },
  {
    id: 'mt-moon-dead-end-1',
    name: 'Rocket Grunt',
    description: "Arghhh! There is an important job going on and I'm just as lost as you!",
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'rocket-grunt-m',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Talk to Grunt',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'mt-moon-grunt-1',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'trainer',
        id: 'rocket-grunt-m',
      },
      message:
        'Whatever these guys are up to, it seems important. They’re clearly under some pressure.',
      closeButtonText: 'Climb Back Up',
    },
  },
  {
    id: 'mt-moon-dead-end-2',
    name: 'Rocket Grunt',
    description: 'These guys don’t seem too tough at all.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'rocket-grunt-f',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Check on Grunt',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'mt-moon-grunt-2',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'trainer',
        id: 'rocket-grunt-f',
      },
      message:
        'You overhear the Grunt on the radio telling them to wrap up; they got what they needed.',
      closeButtonText: 'Climb Back Up',
    },
  },
  {
    id: 'mt-moon-zubat-trade',
    name: 'Blind as a Zubat',
    description:
      'Hey kid, I was tasked with gathering Zubat to scout the tunnels... you think you could help me out here?',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'rocket-grunt-f',
    },
    background: '/backgrounds/cave.avif',
    repeatable: true,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Hand Over Zubat',
    requirements: [
      {
        type: 'battle_result',
        targetId: 'mt-moon-grunt-2',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [
      {
        type: 'pokemon_owned',
        targetId: 41,
        count: 2,
        consume: true,
      },
    ],
    rewards: [
      {
        type: 'item',
        targetId: 'moon-scratch',
        quantity: 1,
      },
      {
        type: 'pokemon_research_xp',
        quantity: 5,
        targetId: '41',
        requirements: [],
      },
    ],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Rocket Grunt',
      icon: {
        type: 'trainer',
        id: 'rocket-grunt-f',
      },
      message: 'Perfect! The boss will be pleased.',
      closeButtonText: 'Leave Grunt',
    },
  },
  {
    id: 'mt-moon-hiker-block',
    name: 'Hiker Marcos',
    description:
      'Hey kid, Rocket blasting dropped half the tunnel onto this ladder. Bring a couple of Geodude and we can clear it before someone gets trapped.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'hiker',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Clear Path',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'youngster-josh',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [
      {
        type: 'battle_team',
        battleTeamCheck: {
          position: 'any',
          speciesId: 74,
          qty: 2,
        },
      },
    ],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Hiker Marcos',
      icon: {
        type: 'trainer',
        id: 'hiker',
      },
      message:
        "Nice work kid. That path leads toward the old fossil chamber. Before you go, let's make sure your team can handle the trouble waiting down there!",
      closeButtonText: 'Sigh',
    },
  },
  {
    id: 'mt-moon-ladder-e',
    name: 'A Ladder to the Next Floor',
    description: 'Voices echo up from B2F. Miguel is arguing with someone about fossils.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Ladder',
    chat: true,
    requirements: [
      {
        type: 'battle_result',
        targetId: 'hiker-marcos',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'local',
        id: '/sprites/ladder.avif',
      },
      message:
        'Two ladders lead back toward B2F, but only one has fresh Rocket footprints and scattered fossil dust. This has to be the right way.',
      closeButtonText: 'Return to B2F',
    },
  },
  {
    id: 'mt-moon-fossils',
    name: 'Researcher Miguel',
    description:
      'Hey, this guy doesn’t look like he’s part of Team Rocket. I wonder if he’s okay.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'researcher',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Choose Fossil',
    requirements: [
      {
        type: 'battle_result',
        targetId: 'mt-moon-grunt-4',
        battleStatus: 'win',
        count: 1,
      },
    ],
    criteria: [],
    rewards: [
      {
        type: 'item',
        targetId: 'binder-base3',
        quantity: 1,
      },
    ],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Mt. Moon',
      icon: {
        type: 'trainer',
        id: 'researcher',
      },
      message:
        'You dealt with those grunts single-handedly? Thank you so much! I’m here on behalf of the Pewter Museum to research the local fossils. Those guys were trashing the place, looking for who knows what.',
      closeButtonText: 'Take Binder',
    },
  },
  {
    id: 'mt-moon-strange-wall',
    name: 'A Strange Wall',
    description: 'Hmm this wall looks different from the others...',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'item',
      id: 'hard-stone',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    completeButtonText: 'Inspect Wall',
    requirements: [],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'A Strange Wall',
      icon: {
        type: 'item',
        id: 'hard-stone',
      },
      message: 'This wall looks like it could be broken through with enough force...',
      closeButtonText: 'Find Force',
    },
  },
  {
    id: 'mt-moon-wall-weakness',
    name: 'A Weakness in the Wall',
    description: 'Maybe a team of Geodude could help break through this wall...',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'pokemon',
      id: '74',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Break Wall',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-strange-wall',
      },
    ],
    criteria: [
      {
        type: 'battle_team',
        secret: true,
        battleTeamCheck: {
          position: 'any',
          speciesId: 74,
          qty: 6,
        },
      },
    ],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'A Weakness in the Wall',
      icon: {
        type: 'pokemon',
        id: '74',
      },
      message: 'Your Geodude work together to break down the wall!',
      closeButtonText: 'Enter Passage',
    },
  },
  {
    id: 'mt-moon-fossil-hunter',
    name: 'Researcher Miguel - Fossil Hunter',
    description:
      'Researcher Miguel says he will teach me where to look for fossils if I collect enough cards... and pay him a nominal fee. Not sure why he is so adamant on me collecting the cards though',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'researcher',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Pay Fee',
    requirements: [
      {
        type: 'item_owned',
        targetId: 'binder-base3',
      },
    ],
    criteria: [
      {
        type: 'card_collected_set',
        targetId: 'base3',
        count: 40,
        unique: true,
      },
      {
        type: 'currency_owned',
        targetId: 'pokedollars',
        count: 5000,
        consume: true,
      },
    ],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Researcher Miguel',
      icon: {
        type: 'trainer',
        id: 'researcher',
      },
      message:
        'Perfect!.. So pretty much right where Im standing is a good spot, youll need some Geodude to help with the digging.',
      closeButtonText: 'Thanks...',
    },
  },
  {
    id: 'mt-moon-expert-advice',
    name: 'Expert Advice',
    description:
      'Researcher Miguel is so impressed by my fervour for the TCG that he offers some practical advice for fossil hunting.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'researcher',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    completionTrigger: 'manual',
    completeButtonText: 'Listen to Advice',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-fossils',
      },
      {
        type: 'card_collected_set',
        targetId: 'base3',
        count: 62,
        unique: true,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Researcher Miguel',
      icon: {
        type: 'trainer',
        id: 'researcher',
      },
      message:
        "Hey {Trainer}, that's some really nice work on the fossil sets, really appreciate the crystals. They will be pleased indeed. Lemme give you a few tips and tricks when you're fossil hunting.",
      closeButtonText: 'Thanks, Miguel',
    },
  },
  {
    id: 'exp-mt-moon-lass-warning',
    name: 'A Mysterious Lass',
    description: 'A quiet lass blocks your path and watches every move you make.',
    category: 'Secret',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'trainer',
      id: 'lass',
    },
    background: '/backgrounds/cave.avif',
    repeatable: true,
    secret: true,
    completionTrigger: 'manual',
    completeButtonText: 'Move Past',
    chat: true,
    requirements: [],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/cave.avif',
      title: 'Agent Mira',
      icon: {
        type: 'trainer',
        id: 'lass',
      },
      message:
        'Hah! You actually made it all the way down here. You’re a thorn, that’s for sure, but not a particularly painful one. We got everything we needed. Better to be safe than sorry!',
      closeButtonText: 'Bring it on!',
    },
  },
  {
    id: 'mt-moon-exit',
    name: 'Mt. Moon Ladder',
    description: 'I can see light from above!!!!',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: {
      type: 'local',
      id: '/sprites/ladder.avif',
    },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: false,
    chat: true,
    completionTrigger: 'manual',
    completeButtonText: 'Climb Out',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'mt-moon-fossils',
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      background: '/backgrounds/grassy-route.avif',
      title: 'Route 4',
      icon: {
        type: 'local',
        id: '/sprites/sign.avif',
      },
      message: "I've finally made it out. I have a feeling Ill be seeing more of those creeps.",
      closeButtonText: 'Enter Route 4',
    },
  },
  {
    id: 'mt-moon-easier-mining-unlocked',
    name: 'Easier Mining',
    description:
      'Your Geodude have shifted so much rock it should be much easier to mine by yourself here now.',
    category: 'Kanto',
    subCategory: 'Mt. Moon',
    icon: { type: 'item', id: 'hard-stone' },
    background: '/backgrounds/cave.avif',
    repeatable: false,
    secret: true,
    completionTrigger: 'auto',
    requirements: [
      {
        type: 'game_result',
        targetId: 'mt-moon-mining',
        battleStatus: 'win',
        count: 5,
      },
    ],
    criteria: [],
    rewards: [],
    exitModal: {
      icon: { type: 'item', id: 'hard-stone' },
      title: 'Mining Mt. Moon',
      message:
        'Your Geodude have shifted so much rock it should be much easier to mine by yourself here now.',
      background: '/backgrounds/cave.avif',
      closeButtonText: 'Keep Mining',
    },
  },
]
