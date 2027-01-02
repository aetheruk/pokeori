import { AZALEA_HARVEST_CARD_ID } from '@/data/azalea-harvest'
import { ILEX_FAR_AND_FETCHD_TASK_ID, ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID, ilexForestActivity, ilexForestItemDiscoveries } from '@/data/ilex-forest'
import { FAR_ID, FETCHD_ID } from '@/data/named-pokemon'
import type { Task } from '../types'

const charcoalMaker = { type: 'trainer', id: 'firebreather' } as const
const story = {
  ...ilexForestActivity,
  icon: charcoalMaker,
  repeatable: false,
  secret: false,
  completionTrigger: 'manual' as const,
}

export const ilexForestTasks: Task[] = [
  ...ilexForestItemDiscoveries.tasks,
  {
    ...story,
    id: ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID,
    name: 'Searching Far and Wide',
    description: 'Hey, I think I saw that guy at the charcoal place.',
    completeButtonText: 'Say hello',
    chat: true,
    criteria: [],
    rewards: [],
    enterModal: [
      ['FAR!!!!! FETCHED!!!!!', 'Pretty sure it’s one word.'],
      ['Oh, sorry, didn’t see you there. My Pokémon ran off. Two Farfetch’d, Far and Fetchd.', 'Ooh, how original.'],
      ['Are you going to keep making fun of me, or could you maybe help look?', 'Hmmm.'],
    ].map(([message, text], index, panels) => ({
      id: index + 1,
      title: 'Charcoal Maker',
      icon: charcoalMaker,
      background: ilexForestActivity.background,
      message,
      buttons: index === panels.length - 1
        ? [{ text, type: 'success' as const }]
        : [{ text, type: 'navigate' as const, id: index + 2 }],
    })),
    exitModal: {
      title: 'Searching Far and Wide',
      icon: charcoalMaker,
      background: ilexForestActivity.background,
      message: 'I should let the trainer know if I find his Pokémon.',
      closeButtonText: 'Continue',
    },
  },
  {
    ...story,
    id: ILEX_FAR_AND_FETCHD_TASK_ID,
    name: 'Far & Fetch’d',
    description: 'Farfetch’d fetched!',
    requirements: [
      ...ilexForestActivity.requirements,
      { type: 'task_completed', targetId: ILEX_SEARCHING_FAR_AND_WIDE_TASK_ID },
    ],
    completeButtonText: 'Return Far & Fetchd',
    criteria: [
      { type: 'pokemon_owned', count: 1, consume: true, allowNamedPokemonHandover: true, pokemonCriteria: { speciesId: 83, namedPokemonId: FAR_ID }, label: 'Return Far' },
      { type: 'pokemon_owned', count: 1, consume: true, allowNamedPokemonHandover: true, pokemonCriteria: { speciesId: 83, namedPokemonId: FETCHD_ID }, label: 'Return Fetchd' },
    ],
    rewards: [
      { type: 'item', targetId: AZALEA_HARVEST_CARD_ID, quantity: 25, secret: true },
      { type: 'xp', skill: 'catching', quantity: 2500 },
    ],
    exitModal: {
      title: 'Charcoal Maker',
      icon: charcoalMaker,
      background: ilexForestActivity.background,
      message: 'Thank you so much for finding them! Sorry I don’t have much, but please take these as a thank you!',
      closeButtonText: 'Continue',
    },
  },
]
