import {
  protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleBeats,
  protonChronicleRequirement, protonSpeaker,
} from '@/data/proton-chronicle'
import type { Task } from '../types'

export const protonChronicleTasks: Task[] = protonChronicleBeats.flatMap(beat => {
  if (beat.type !== 'scene') return []
  const background = protonChronicleBackgrounds[beat.background]
  return [{
    id: protonChronicleActivityId(beat.id),
    name: beat.name,
    description: beat.description,
    category: 'Secret',
    subCategory: 'Proton Chronicle',
    icon: { type: 'trainer', id: 'proton' },
    background,
    requirements: protonChronicleRequirement,
    criteria: [],
    rewards: [],
    repeatable: true,
    secret: true,
    expeditionOnly: true,
    completionTrigger: 'manual',
    chat: true,
    completeButtonText: 'Continue',
    enterModal: beat.panels.map((panel, index) => ({
      id: index + 1,
      ...protonSpeaker(panel.speaker, beat.name),
      message: panel.message,
      background,
      buttons: [index < beat.panels.length - 1
        ? { text: 'Continue', type: 'navigate' as const, id: index + 2 }
        : { text: 'Continue', type: 'success' as const }],
    })),
  }]
})
