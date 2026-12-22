import {
  JOHTO_TRACING_STEPS_GAME_ID,
  JOHTO_TRACING_STEPS_TASK_ID,
} from '@/data/johto-crystal-investigation'
import { route29Icon } from '@/data/route-29'
import type { ProcedureOrderGameConfig } from '../types'

const background = '/backgrounds/lab.avif'
const sign = { type: 'local', id: '/sprites/sign.avif' } as const

export const newBarkProcedureOrderEntries: ProcedureOrderGameConfig[] = [
  {
    id: JOHTO_TRACING_STEPS_GAME_ID,
    name: 'Tracing Our Steps',
    description: 'Put the stops we made in Johto in order, from the landing to finding Oak.',
    category: 'Johto',
    subCategory: 'New Bark Town',
    icon: { type: 'trainer', id: 'detective' },
    background,
    requirements: [
      { type: 'task_completed', targetId: JOHTO_TRACING_STEPS_TASK_ID },
      { type: 'game_result', targetId: JOHTO_TRACING_STEPS_GAME_ID, battleStatus: 'win', count: 1, inverse: true },
    ],
    criteria: [],
    rewards: [],
    isEligibleForReplay: false,
    settings: {
      cards: [
        { id: 'arrived-johto', label: 'Arrived in Johto', icon: sign },
        { id: 'got-directions', label: 'Got Directions to the Lab', icon: sign },
        { id: 'met-elm', label: 'Met Elm', icon: { type: 'trainer', id: 'elm' } },
        { id: 'route-29', label: 'Travelled Route 29', icon: route29Icon },
        { id: 'got-a-tour', label: 'Got a Tour', icon: { type: 'trainer', id: 'expert-m' } },
        { id: 'met-salesman', label: 'Met a Terrible Salesman', icon: { type: 'trainer', id: 'gamer' } },
        { id: 'route-30', label: 'Travelled Route 30', icon: route29Icon },
        { id: 'met-oak-and-john', label: 'Met Oak & Mr. Pokémon', icon: { type: 'trainer', id: 'oak' } },
      ],
      timeLimit: 90,
      maxSubmissions: 3,
      background,
    },
  },
]
