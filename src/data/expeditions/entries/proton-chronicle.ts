import {
  PROTON_GOOD_OLD_DAYS_ID, protonChronicleActivityId, protonChronicleBackgrounds,
  protonChronicleBeats, protonChronicleRequirement,
} from '@/data/proton-chronicle'
import type { ExpeditionActivityPool, ExpeditionConfig } from '../types'

const path = protonChronicleBeats.map(beat => ({
  type: 'activity' as const,
  id: protonChronicleActivityId('step-' + beat.id),
  activityType: beat.type === 'scene' ? 'task' as const : beat.type,
  activityId: protonChronicleActivityId(beat.id),
  secret: true,
  phase: beat.phase,
  phaseTitle: beat.phaseTitle,
}))
const activityPool = path.reduce<ExpeditionActivityPool>((pool, step) => {
  (pool[step.activityType] ??= []).push(step.activityId)
  return pool
}, {})

export const protonChronicleExpeditions: ExpeditionConfig[] = [{
  id: PROTON_GOOD_OLD_DAYS_ID,
  name: 'The Good Old Days',
  description: 'Sit by the campfire and hear how Proton first joined Team Rocket.',
  category: 'Johto', subCategory: 'Azalea Town',
  buttonText: 'Listen',
  icon: { type: 'trainer', id: 'proton' },
  background: protonChronicleBackgrounds.town,
  maxLosses: 3,
  canFail: false,
  chronicle: {
    playerName: 'Proton',
    playerIcon: '/sprites/trainers/special/proton.avif',
    playerTitle: 'Team Rocket Executive',
    completionMessage: 'I never expected to be hearing about Poké Mart deliveries and the creation of Porygon from an ex-Rocket Executive. Team Rocket was very different in those days.',
    // The only battle is a friendly test; the player uses the historical Porygon,
    // never a real party member, and keeps no Pokémon or activity-level rewards.
    battleTeam: [{ speciesId: 137, formId: '137', name: 'Porygon', level: 24, assignedMoves: ['psybeam', 'recover', 'swift', 'agility'] }],
    battleItems: { 'battle-potion': 2 },
    balls: {},
  },
  requirements: [
    ...protonChronicleRequirement,
    { type: 'expedition_result', targetId: PROTON_GOOD_OLD_DAYS_ID, expeditionStatus: 'completed', count: 1, inverse: true },
  ],
  activityPool,
  path,
  rewards: [{ type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 }],
}]
