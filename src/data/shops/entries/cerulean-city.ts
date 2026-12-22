import { ShopConfig } from '../types'

export const ceruleanCityShops: ShopConfig[] = [
  {
    id: 'cerulean-city-mart',
    name: 'Cerulean City Poké Mart',
    description: 'A convenient shop in the heart of Cerulean City.',
    category: 'Kanto',
    subCategory: 'Cerulean City',
    icon: {
      type: 'item',
      id: 'poke-ball',
    },
    background: '/backgrounds/shop.avif',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'explore-cerulean-city',
      },
    ],
    items: [
      {
        id: 'gym-heroes-booster-pack',
        name: 'Gym Heroes Booster Pack',
        description: 'A Booster Pack of 5 Gym Heroes cards.',
        icon: {
          type: 'item',
          id: 'pack-gym1',
        },
        cost: [
          {
            type: 'currency',
            id: 'crystals',
            amount: 300,
          },
        ],
        rewards: [
          {
            type: 'item',
            targetId: 'pack-gym1',
            quantity: 1,
            dropChance: 100,
          },
        ],
        requirements: [
          {
            type: 'task_completed',
            targetId: 'underground-tcg-misty-madness',
          },
        ],
      },
      {
        id: 'poke-ball',
        name: 'Poké Ball',
        description: 'A device for catching wild Pokémon.',
        icon: {
          type: 'item',
          id: 'poke-ball',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 350,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'poke-ball',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'poke-ball-bundle',
        name: 'Ball Bundle',
        description: 'A bundle of 10 Poké Balls.',
        icon: {
          type: 'item',
          id: 'poke-ball',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 3500,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 10,
            targetId: 'poke-ball',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'potion',
        name: 'Potion',
        description: 'Restores HP to an injured Pokémon.',
        icon: {
          type: 'item',
          id: 'potion',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 500,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'battle-potion',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'antidote',
        name: 'Antidote',
        description:
          'A spray-type medicine for treating poisoning. It can be used to lift the effects of being poisoned.',
        icon: {
          type: 'item',
          id: 'antidote',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 550,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'antidote',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'escape-rope-sale',
        name: 'Escape Rope Bundle',
        description: 'A long, durable rope. Use it to escape instantly from a cave or dungeon.',
        stock: 1,
        daily: true,
        icon: {
          type: 'item',
          id: 'escape-rope',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 2000,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 5,
            targetId: 'escape-rope',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'burn-heal',
        name: 'Burn Heal',
        description:
          'A spray-type medicine. It can be used to heal a Pokémon suffering from a burn.',
        icon: {
          type: 'item',
          id: 'burn-heal',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 550,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'burn-heal',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'awakening',
        name: 'Awakening',
        description: 'A spray-type medicine. It can be used to wake up a sleeping Pokémon.',
        icon: {
          type: 'item',
          id: 'awakening',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 550,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'awakening',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'paralyze-heal',
        name: 'Paralyze Heal',
        description: 'A spray-type medicine. It can be used to lift the effects of paralysis.',
        icon: {
          type: 'item',
          id: 'paralyze-heal',
        },
        cost: [
          {
            type: 'currency',
            id: 'pokedollars',
            amount: 550,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'paralyze-heal',
            dropChance: 100,
          },
        ],
      },
    ],
  },
  {
    id: 'cerulean-berry-shop',
    name: 'Cerulean Berry Trade',
    description: 'Trade Berry Powder for useful items.',
    category: 'Kanto',
    subCategory: 'Cerulean City',
    icon: {
      type: 'item',
      id: 'razz-berry',
    },
    background: '/backgrounds/shop.avif',
    requirements: [
      {
        type: 'task_completed',
        targetId: 'a-berry-good-invention',
      },
    ],
    items: [
      {
        id: 'poke-ball-bundle-bp',
        name: 'Ball Bag',
        description: 'An openable bag of Poké Balls with a chance of bonus Great, Ultra, and Master Balls.',
        icon: {
          type: 'item',
          id: 'ball-bag',
        },
        cost: [
          {
            type: 'currency',
            id: 'berry-powder',
            amount: 75,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'ball-bag',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'pouch-of-materials-bp',
        name: 'Pouch of Materials',
        description: 'Open for random crafting materials and gems.',
        icon: { type: 'item', id: 'pouch-of-materials' },
        cost: [{ type: 'currency', id: 'berry-powder', amount: 75 }],
        rewards: [{ type: 'item', targetId: 'pouch-of-materials', quantity: 1, dropChance: 100 }],
      },
      {
        id: 'pouch-of-nuts-bp',
        name: 'Pouch of Apricorns',
        description:
          'Open for 3–5 Apricorns in colours unlocked by your Researching level. Colours may repeat.',
        icon: { type: 'item', id: 'pouch-of-nuts' },
        cost: [{ type: 'currency', id: 'berry-powder', amount: 75 }],
        rewards: [{ type: 'item', targetId: 'pouch-of-nuts', quantity: 1, dropChance: 100 }],
      },
      {
        id: 'researchers-journal-bp',
        name: "Researcher's Journal",
        description: 'A journal full of research notes.',
        icon: {
          type: 'item',
          id: 'researchers-journal',
        },
        cost: [
          {
            type: 'currency',
            id: 'berry-powder',
            amount: 150,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'researchers-journal',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'explorers-journal-bp',
        name: "Explorer's Journal",
        description: 'A log of exploration logs.',
        icon: {
          type: 'item',
          id: 'explorers-journal',
        },
        cost: [
          {
            type: 'currency',
            id: 'berry-powder',
            amount: 150,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'explorers-journal',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'champions-journal-bp',
        name: "Champion's Journal",
        description: 'A record of great battles.',
        icon: {
          type: 'item',
          id: 'champions-journal',
        },
        cost: [
          {
            type: 'currency',
            id: 'berry-powder',
            amount: 150,
          },
        ],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'champions-journal',
            dropChance: 100,
          },
        ],
      },
      {
        id: 'artisans-journal-bp',
        name: "Artisan's Journal",
        description: 'A journal of clever recipes and careful handiwork.',
        icon: {
          type: 'item',
          id: 'artisans-journal',
        },
        cost: [{ type: 'currency', id: 'berry-powder', amount: 150 }],
        rewards: [
          {
            type: 'item',
            quantity: 1,
            targetId: 'artisans-journal',
            dropChance: 100,
          },
        ],
      },
    ],
  },
]
