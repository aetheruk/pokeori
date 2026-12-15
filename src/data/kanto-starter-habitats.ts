import type { Location, LocationEncounter } from './types'

function habitatPool(starter: number, ...neighbours: number[]): LocationEncounter[] {
  return [starter, ...neighbours].map((speciesId, i) => ({
    speciesId,
    formId: String(speciesId),
    chance: i === 0 ? 10 : 30,
  }))
}

export const charmanderDen = {
  id: 'charmander-den-growlithe',
  overrides: 'charmander-den',
  name: '(Not) Cerulean Cave',
  description:
    "Growlithe has made the trip enough times to know the way by heart. No sticks needed.",
  category: 'Kanto',
  subCategory: 'Cerulean City',
  icon: {
    type: 'pokemon',
    id: '4',
  },
  background: '/backgrounds/cave.avif',
  requirements: [
    {
      type: 'task_completed',
      targetId: 'growlithe-knows-the-way',
    },
  ],
  encounters: habitatPool(4, 46, 27, 41),
  levelRange: {
    min: 5,
    max: 5,
  },
  rewards: [
    {
      type: 'task_complete',
      targetId: 'dusty-charcoal-recipe',
      dropChance: 12,
    },
  ],
  criteria: [],
} satisfies Location

export const secretGarden = {
  id: 'viridian-secret-garden-open',
  overrides: 'viridian-secret-garden',
  name: 'Secret Garden',
  description:
    'A hidden garden deep in Viridian Forest. The Bulbasaur are comfortable enough to appear whenever the garden is quiet.',
  category: 'Kanto',
  subCategory: 'Viridian Forest',
  icon: {
    type: 'pokemon',
    id: '1',
  },
  background: '/backgrounds/forest.avif',
  timer: 20,
  levelRange: {
    min: 5,
    max: 8,
  },
  requirements: [
    {
      type: 'task_completed',
      targetId: 'secret-garden-trust',
    },
  ],
  criteria: [],
  encounters: habitatPool(1, 25, 13, 10),
  rewards: [
    {
      type: 'task_complete',
      targetId: 'regular-seed-recipe',
      dropChance: 12,
    },
  ],
} satisfies Location

export const squirtleCove = {
  id: 'vermilion-squirtle-cove-open',
  overrides: 'vermilion-squirtle-cove',
  name: 'Vermilion Cove',
  description:
    'The Squad has decided you count as a regular. Snacks are still appreciated, but no longer inspected.',
  category: 'Kanto',
  subCategory: 'Vermilion City',
  icon: {
    type: 'pokemon',
    id: '7',
  },
  background: '/backgrounds/beach.avif',
  levelRange: {
    min: 8,
    max: 12,
  },
  requirements: [
    {
      type: 'task_completed',
      targetId: 'squirtle-cove-regular',
    },
  ],
  criteria: [],
  encounters: habitatPool(7, 54, 129, 60),
  rewards: [
    {
      type: 'task_complete',
      targetId: 'magic-water-recipe',
      dropChance: 12,
    },
  ],
  timer: 45,
} satisfies Location

export const kantoStarterHabitats = [charmanderDen, secretGarden, squirtleCove]

export function getStarterHabitatActivity(habitat: (typeof kantoStarterHabitats)[number]) {
  const { name, description, category, subCategory, icon, background, requirements } = habitat
  return { name, description, category, subCategory, icon, background, requirements }
}
