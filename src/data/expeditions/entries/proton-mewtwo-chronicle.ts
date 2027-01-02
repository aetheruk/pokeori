import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { PROTON_MOST_POWERFUL_ID, protonMewtwoActivityId, protonMewtwoBeats, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import type { ExpeditionActivityPool, ExpeditionConfig } from '../types'

const path = protonMewtwoBeats.map(beat => ({
  type: 'activity' as const,
  id: protonMewtwoActivityId('step-' + beat.id),
  activityType: beat.type === 'scene' ? 'task' as const : beat.type,
  activityId: protonMewtwoActivityId(beat.id),
  secret: true,
  phase: beat.phase, phaseTitle: beat.phaseTitle,
}))
const activityPool = path.reduce<ExpeditionActivityPool>((pool, step) => {
  (pool[step.activityType] ??= []).push(step.activityId)
  return pool
}, {})

export const protonMewtwoExpeditions: ExpeditionConfig[] = [{
  id: PROTON_MOST_POWERFUL_ID,
  name: 'The Most Powerful Pokémon',
  description: 'Listen to Proton describe how Rocket went from mythical Pokémon research to the birth of Mewtwo.',
  category: 'Johto', subCategory: 'Azalea Town',
  buttonText: 'Listen', icon: { type: 'trainer', id: 'proton' }, background: protonChronicleBackgrounds.town,
  maxLosses: 3, canFail: false,
  chronicle: {
    playerName: 'Proton', playerIcon: '/sprites/trainers/special/proton.avif', playerTitle: 'Team Rocket Executive',
    completionMessage: 'Mewtwo was the result of years of secret research, and Giovanni became world-famous because of it. But what did Proton mean about not stopping at one?',
    battleTeam: [], battleItems: {}, balls: {},
    activityLoadouts: {
      [protonMewtwoActivityId('trace-the-ruins')]: {
        playerName: 'Expedition Leader', playerIcon: '/sprites/trainers/ruin-maniac-crisp.avif',
        playerIconId: 'trainer-ruin-maniac', playerTitle: 'Field Researcher',
      },
      [protonMewtwoActivityId('world-tour-exhibition')]: {
        playerName: 'Giovanni', playerIcon: '/sprites/trainers/gym/kanto/giovanni.avif', playerTitle: 'Team Rocket Founder',
        battleTeam: [{ speciesId: 150, formId: '150', name: 'Mewtwo', level: 85, assignedMoves: ['psystrike', 'ice-beam', 'thunderbolt', 'recover'], ivs: { hp: 31, attack: 31, defense: 31, specialAttack: 31, specialDefense: 31, speed: 31 }, nature: 'modest' }],
        battleItems: {}, balls: {},
      },
    },
  },
  requirements: [
    ...protonMewtwoRequirement,
    { type: 'expedition_result', targetId: PROTON_MOST_POWERFUL_ID, expeditionStatus: 'completed', count: 1, inverse: true },
  ],
  activityPool, path,
  rewards: [
    { type: 'xp', skill: 'catching', quantity: 1000, dropChance: 100 },
    { type: 'pokemon_research_xp', targetId: '151', quantity: 1, dropChance: 100 },
  ],
}]
