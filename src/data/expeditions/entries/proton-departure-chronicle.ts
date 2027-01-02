import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { PROTON_DEPARTURE_ID, protonDepartureActivityId, protonDepartureBeats, protonDepartureRequirement } from '@/data/proton-departure-chronicle'
import type { ExpeditionActivityPool, ExpeditionConfig } from '../types'

const path = protonDepartureBeats.map(beat => ({
  type: 'activity' as const,
  id: protonDepartureActivityId('step-' + beat.id),
  activityType: beat.type === 'scene' ? 'task' as const : beat.type,
  activityId: protonDepartureActivityId(beat.id),
  secret: true,
  phase: beat.phase, phaseTitle: beat.phaseTitle,
}))
const activityPool = path.reduce<ExpeditionActivityPool>((pool, step) => {
  (pool[step.activityType] ??= []).push(step.activityId)
  return pool
}, {})

export const protonDepartureExpeditions: ExpeditionConfig[] = [{
  id: PROTON_DEPARTURE_ID,
  name: 'The Day I Walked Away',
  description: 'Listen to the final part of Proton’s story and learn why he left Team Rocket.',
  category: 'Johto', subCategory: 'Azalea Town',
  buttonText: 'Listen', icon: { type: 'trainer', id: 'proton' }, background: protonChronicleBackgrounds.town,
  maxLosses: 3, canFail: false,
  chronicle: {
    playerName: 'Proton', playerIcon: '/sprites/trainers/special/proton.avif', playerTitle: 'Team Rocket Executive',
    completionMessage: 'I think I understand why those trainers are still so loyal to Proton. I’m glad I stayed for his stories. I’ve learnt a lot about Rocket, but somehow I’ve got even more questions than I had before.',
    battleTeam: [], battleItems: {}, balls: {},
    activityLoadouts: {
      [protonDepartureActivityId('training-match')]: {
        battleTeam: [
          { speciesId: 169, formId: '169', name: 'Crobat', level: 46, assignedMoves: ['air-slash', 'cross-poison', 'bite', 'roost'], nature: 'jolly' },
          { speciesId: 110, formId: '110', name: 'Weezing', level: 44, assignedMoves: ['sludge-bomb', 'flamethrower', 'will-o-wisp', 'clear-smog'], nature: 'bold' },
        ],
        battleItems: { 'battle-potion': 2 }, balls: {},
      },
    },
  },
  requirements: [
    ...protonDepartureRequirement,
    { type: 'expedition_result', targetId: PROTON_DEPARTURE_ID, expeditionStatus: 'completed', count: 1, inverse: true },
  ],
  activityPool, path,
  rewards: [{ type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 }],
}]
