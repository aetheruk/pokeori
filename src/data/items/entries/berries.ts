import type { BattleEffect, BerryFlavorProfile, Item, PokemonTypeName } from '../types'
import { getBerryFlavor, getBerryZaFlavor, HYPER_BERRY_IDS } from '../berry-flavours'

const existingBerries: Item[] = [
  // Healing Berries
  {
    id: 'oran-berry',
    name: 'Oran Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can heal its own HP by 10 points during battle.',
    category: 'berry',
    spriteId: 'berries/oran',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'hp-at-or-below', thresholdPercent: 25 },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        healAmount: 10,
      },
    },
  },
  {
    id: 'sitrus-berry',
    name: 'Sitrus Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can heal its own HP by a small amount during battle.',
    category: 'berry',
    spriteId: 'berries/sitrus',
    berryPower: 30,
    heldConfig: {
      trigger: { type: 'hp-at-or-below', thresholdPercent: 25 },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        healAmount: 30,
      },
    },
  },
  {
    id: 'wiki-berry',
    name: 'Wiki Berry',
    description:
      'If held, this Berry restores one-third of its holder’s maximum HP when its HP gets low. Pokémon that dislike dry flavors become confused when they eat it.',
    category: 'berry',
    spriteId: 'berries/wiki',
    berryPower: 30,
    heldConfig: {
      trigger: { type: 'hp-at-or-below', thresholdPercent: 25 },
      consumeOnUse: true,
      confuseIfNatureDislikes: 'dry',
      effect: {
        type: 'heal',
        healPercent: 100 / 3,
      },
    },
  },

  // Status Berries
  {
    id: 'cheri-berry',
    name: 'Cheri Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from paralysis on its own in battle.',
    category: 'berry',
    spriteId: 'berries/cheri',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: 'paralysis' },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: 'paralysis',
      },
    },
  },
  {
    id: 'chesto-berry',
    name: 'Chesto Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from sleep on its own in battle.',
    category: 'berry',
    spriteId: 'berries/chesto',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: 'sleep' },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: 'sleep',
      },
    },
  },
  {
    id: 'pecha-berry',
    name: 'Pecha Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from poisoning on its own in battle.',
    category: 'berry',
    spriteId: 'berries/pecha',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: ['poison', 'bad-poison'] },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: ['poison', 'bad-poison'],
      },
    },
  },
  {
    id: 'rawst-berry',
    name: 'Rawst Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from a burn on its own in battle.',
    category: 'berry',
    spriteId: 'berries/rawst',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: 'burn' },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: 'burn',
      },
    },
  },
  {
    id: 'aspear-berry',
    name: 'Aspear Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from being frozen on its own in battle.',
    category: 'berry',
    spriteId: 'berries/aspear',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: ['freeze', 'frostbite'] },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: ['freeze', 'frostbite'],
      },
    },
  },
  {
    id: 'leppa-berry',
    name: 'Leppa Berry',
    description: 'When the holder runs out of move uses, restores one move use.',
    category: 'berry',
    spriteId: 'berries/leppa',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'move-uses-depleted' },
      consumeOnUse: true,
      effect: { type: 'berry-move-use' },
    },
  },
  {
    id: 'persim-berry',
    name: 'Persim Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from confusion on its own in battle.',
    category: 'berry',
    spriteId: 'berries/persim',
    berryPower: 10,
    heldConfig: {
      trigger: { type: 'status', status: 'confusion' },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: 'confusion',
      },
    },
  },
  {
    id: 'lum-berry',
    name: 'Lum Berry',
    description:
      'A Berry to be consumed by Pokémon. If a Pokémon holds one, it can recover from any status condition in battle.',
    category: 'berry',
    spriteId: 'berries/lum',
    berryPower: 30,
    heldConfig: {
      trigger: { type: 'status', status: 'all' },
      consumeOnUse: true,
      effect: {
        type: 'heal',
        clearStatus: 'all',
      },
    },
  },

  // EV Reducing Berries
  {
    id: 'pomeg-berry',
    name: 'Pomeg Berry',
    description: 'Lowers a Pokémon’s HP EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/pomeg',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'hp', amount: 10 } },
  },
  {
    id: 'kelpsy-berry',
    name: 'Kelpsy Berry',
    description: 'Lowers a Pokémon’s Attack EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/kelpsy',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'attack', amount: 10 } },
  },
  {
    id: 'qualot-berry',
    name: 'Qualot Berry',
    description: 'Lowers a Pokémon’s Defense EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/qualot',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'defense', amount: 10 } },
  },
  {
    id: 'hondew-berry',
    name: 'Hondew Berry',
    description: 'Lowers a Pokémon’s Sp. Atk EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/hondew',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'specialAttack', amount: 10 } },
  },
  {
    id: 'grepa-berry',
    name: 'Grepa Berry',
    description: 'Lowers a Pokémon’s Sp. Def EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/grepa',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'specialDefense', amount: 10 } },
  },
  {
    id: 'tamato-berry',
    name: 'Tamato Berry',
    description: 'Lowers a Pokémon’s Speed EVs by 10. It can also be used as a crafting ingredient.',
    category: 'berry',
    spriteId: 'berries/tamato',
    berryPower: 10,
    effects: { decreaseEv: { stat: 'speed', amount: 10 } },
  },

  // Other Berries
  {
    id: 'razz-berry',
    name: 'Razz Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/razz',
    berryPower: 20,
  },
  {
    id: 'bluk-berry',
    name: 'Bluk Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/bluk',
    berryPower: 20,
  },
  {
    id: 'nanab-berry',
    name: 'Nanab Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/nanab',
    berryPower: 20,
  },
  {
    id: 'wepear-berry',
    name: 'Wepear Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/wepear',
    berryPower: 20,
  },
  {
    id: 'pinap-berry',
    name: 'Pinap Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/pinap',
    berryPower: 20,
  },
  {
    id: 'spelon-berry',
    name: 'Spelon Berry',
    description: 'A Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/spelon',
    berryPower: 20,
  },
  {
    id: 'enigma-berry',
    name: 'Enigma Berry',
    description: 'When hit by a super-effective attack, restores 25% of the holder’s maximum HP.',
    category: 'berry',
    spriteId: 'berries/enigma',
    berryPower: 20,
    heldConfig: {
      trigger: { type: 'permanent' },
      consumeOnUse: true,
      effect: { type: 'berry-reactive', berryHitSuperEffective: true, healPercent: 25 },
    },
  },
  {
    id: 'pamtre-berry',
    name: 'Pamtre Berry',
    description: 'A dark Berry used for berry powder.',
    category: 'berry',
    spriteId: 'berries/pamtre',
    berryPower: 20,
  },
]


function berry(slug: string, description: string, berryPower = 20): Item {
  const name = slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ')
  return { id: `${slug}-berry`, name: `${name} Berry`, description, category: 'berry', spriteId: `berries/${slug}`, berryPower }
}

function pinchBerry(slug: string, description: string, effect: BattleEffect, flavor?: keyof BerryFlavorProfile): Item {
  return {
    ...berry(slug, description, 30),
    heldConfig: {
      trigger: { type: 'hp-at-or-below', thresholdPercent: 25 },
      consumeOnUse: true,
      ...(flavor ? { confuseIfNatureDislikes: flavor } : {}),
      effect,
    },
  }
}

const pinchHealing = (['figy', 'mago', 'aguav', 'iapapa'] as const).map((slug, index) => {
  const flavors = ['spicy', 'sweet', 'bitter', 'sour'] as const
  const flavor = flavors[index]
  return pinchBerry(
    slug,
    `Restores one-third of the holder’s maximum HP at 25% HP or less. Pokémon that dislike ${flavor} flavors become confused.`,
    { type: 'heal', healPercent: 100 / 3 },
    flavor,
  )
})

const resistBerryTypes: readonly [string, PokemonTypeName][] = [
  ['occa', 'fire'], ['passho', 'water'], ['wacan', 'electric'], ['rindo', 'grass'],
  ['yache', 'ice'], ['chople', 'fighting'], ['kebia', 'poison'], ['shuca', 'ground'],
  ['coba', 'flying'], ['payapa', 'psychic'], ['tanga', 'bug'], ['charti', 'rock'],
  ['kasib', 'ghost'], ['haban', 'dragon'], ['colbur', 'dark'], ['babiri', 'steel'],
  ['chilan', 'normal'], ['roseli', 'fairy'],
]
const resistBerries = resistBerryTypes.map(([slug, type]): Item => ({
  ...berry(slug, `Halves damage from the next ${type === 'normal' ? '' : 'super-effective '}${type}-type attack that hits the holder.`),
  heldConfig: {
    trigger: { type: 'permanent' }, consumeOnUse: true,
    effect: { type: 'berry-resist', attackType: type, berryHitSuperEffective: type !== 'normal' },
  },
}))

const pinchStats = ([
  ['liechi', 'attack', 'Attack'], ['ganlon', 'defense', 'Defense'],
  ['salac', 'speed', 'Speed'], ['petaya', 'specialAttack', 'Special Attack'],
  ['apicot', 'specialDefense', 'Special Defense'], ['lansat', 'crit', 'critical-hit ratio'],
] as const).map(([slug, stat, label]) =>
  pinchBerry(slug, `Raises the holder’s ${label} by ${stat === 'crit' ? 'two stages' : 'one stage'} at 25% HP or less.`,
    { type: 'buff', buffStat: stat, buffStages: stat === 'crit' ? 2 : 1 }))

const reactiveBerries = ([
  ['kee', 'power', 'defense', 'Defense'],
  ['maranga', 'tech', 'specialDefense', 'Special Defense'],
] as const).map(([slug, stance, stat, label]): Item => ({
  ...berry(slug, `Raises ${label} by one stage after the holder survives a damaging ${stance} attack.`),
  heldConfig: {
    trigger: { type: 'permanent' }, consumeOnUse: true,
    effect: { type: 'berry-reactive', berryHitStance: stance, buffStat: stat, buffStages: 1 },
  },
}))

const retaliationBerries = ([
  ['jaboca', 'power'], ['rowap', 'tech'],
] as const).map(([slug, stance]): Item => ({
  ...berry(slug, `After surviving a damaging ${stance} attack, the holder damages its attacker for one eighth of the attacker’s maximum HP.`),
  heldConfig: {
    trigger: { type: 'permanent' }, consumeOnUse: true,
    effect: { type: 'berry-reactive', berryHitStance: stance, berryCounterDamagePercent: 12.5 },
  },
}))

const newBerries: Item[] = [
  ...pinchHealing,
  ...['cornn', 'magost', 'rabuta', 'nomel', 'watmel', 'durin', 'belue'].map(slug =>
    berry(slug, 'A Berry used as an ingredient. It has no direct held-item effect.')),
  ...resistBerries,
  ...pinchStats,
  pinchBerry('starf', 'Sharply raises a random battle stat by two stages when the holder reaches 25% HP or less.', { type: 'berry-random-stat', buffStages: 2 }),
  pinchBerry('micle', 'Boosts the accuracy of the holder’s next move by 20% when it reaches 25% HP or less.', { type: 'berry-next-accuracy', berryAccuracyMultiplier: 1.2 }),
  berry('custap', 'A rare Berry associated with acting first. Its main-series priority effect is not available in Pokeori.'),
  ...reactiveBerries,
  ...retaliationBerries,
  berry('hopo', 'A Berry from Hisui that restores PP there. Its original PP and wild Pokémon distraction effects are not available in Pokeori.'),
  ...HYPER_BERRY_IDS.map(slug => ({ ...berry(slug, 'A Hyperspace Berry reserved for future donut-making. It has no direct held-item effect.'), berryIngredientOnly: true })),
]

export const berryItems: Item[] = [...existingBerries, ...newBerries].map(item => {
  const slug = item.id.replace(/-berry$/, '')
  const zaFlavor = getBerryZaFlavor(slug)
  return {
    ...item,
    berryFlavor: getBerryFlavor(slug),
    ...(zaFlavor ? { berryZaFlavor: zaFlavor } : {}),
  }
})

/** Match the pre-audit random trainer equipment pool; do not silently rebalance
 * VS Seeker, New Roots or the betting simulations when registering berries. */
export const EXISTING_RANDOM_HELD_BERRY_IDS = [
  'oran-berry', 'sitrus-berry', 'wiki-berry', 'cheri-berry', 'chesto-berry',
  'pecha-berry', 'rawst-berry', 'aspear-berry', 'persim-berry', 'lum-berry',
] as const
