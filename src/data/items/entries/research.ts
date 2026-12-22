import { Item } from '../types'

export const researchItems: Item[] = [
  {
    id: 'innate-memory',
    name: 'Innate Memory',
    description: 'Use on a Pokémon to unlock its Research Level 1–3 TMs early, without gaining Research XP.',
    category: 'misc',
    spriteId: 'innate-memory',
    effects: { unlockResearchTmsThroughLevel: 3 },
  },
  {
    id: 'powerful-memory',
    name: 'Powerful Memory',
    description: 'Use on a Pokémon to unlock its Research Level 1–4 TMs early, without gaining Research XP.',
    category: 'misc',
    spriteId: 'powerful-memory',
    effects: { unlockResearchTmsThroughLevel: 4 },
  },
  {
    id: 'ancestral-memory',
    name: 'Ancestral Memory',
    description: 'Use on a Pokémon to unlock its Research Level 1–5 TMs early, without gaining Research XP.',
    category: 'misc',
    spriteId: 'ancestral-memory',
    effects: { unlockResearchTmsThroughLevel: 5 },
  },
  {
    id: 'pouch-of-nuts',
    name: 'Pouch of Apricorns',
    description:
      'Open for 3–5 Apricorns in colours unlocked by your Researching level. Colours may repeat.',
    category: 'misc',
    spriteId: 'pouch-of-materials',
    effects: {
      grantRandomDyeNuts: { min: 3, max: 5 },
    },
  },
  {
    id: 'pouch-of-berries',
    name: 'Pouch of Berries',
    description: 'Open for 3–5 random basic healing berries. Berries may repeat.',
    category: 'misc',
    spriteId: 'pouch-of-materials',
    effects: {
      grantRandomPoolItems: {
        min: 3,
        max: 5,
        itemIds: ['oran-berry', 'cheri-berry', 'chesto-berry', 'pecha-berry', 'rawst-berry', 'aspear-berry', 'persim-berry'],
      },
    },
  },
  {
    id: 'golden-scale',
    name: 'Golden Scale',
    description: 'A rare Golden scale found while fishing.',
    category: 'misc',
    spriteId: 'golden-scale',
  },
  {
    id: 'scrip',
    name: "Prof's Scrip",
    description: 'A voucher issued by Professor Oak for special trainer supplies.',
    category: 'misc',
    spriteId: 'spell-tag',
  },
  {
    id: 'research-kit',
    name: 'Research Kit',
    description:
      'A professional kit for field research. Grants 3 Research XP to a Pokémon of your choice. Requires Researcher Level 35.',
    category: 'misc',
    spriteId: 'eject-pack',
    skillRequirements: { researching: 35 },
    effects: {
      grantPokemonResearchXp: {
        amount: 3,
        minSkillLevel: 35,
      },
    },
  },
]
