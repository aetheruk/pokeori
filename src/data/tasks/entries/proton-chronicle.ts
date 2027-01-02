import {
  protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleBeats,
  protonChronicleRequirement, protonSpeaker, type ProtonBeat,
} from '@/data/proton-chronicle'
import type { Task } from '../types'
import { protonDepartureActivityId, protonDepartureBeats, protonDepartureRequirement } from '@/data/proton-departure-chronicle'
import { protonMewtwoActivityId, protonMewtwoBeats, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'

function scenesToTasks(beats: ProtonBeat[], activityId: (id: string) => string, requirements: Task['requirements'], subCategory: string): Task[] {
  return beats.flatMap(beat => {
    if (beat.type !== 'scene') return []
    const background = protonChronicleBackgrounds[beat.background]
    return [{
      id: activityId(beat.id),
      name: beat.name,
      description: beat.description,
      category: 'Secret',
      subCategory,
      icon: { type: 'trainer', id: 'proton' },
      background,
      requirements,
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
        ...protonSpeaker(panel.speaker, beat.name, beat.narrationIcon),
        message: panel.message,
        background,
        buttons: [index < beat.panels.length - 1
          ? { text: 'Continue', type: 'navigate' as const, id: index + 2 }
          : { text: 'Continue', type: 'success' as const }],
      })),
    }]
  })
}

export const protonChronicleTasks: Task[] = [
  ...scenesToTasks(protonChronicleBeats, protonChronicleActivityId, protonChronicleRequirement, 'Proton Chronicle'),
  ...scenesToTasks(protonMewtwoBeats, protonMewtwoActivityId, protonMewtwoRequirement, 'Proton Chronicle II'),
  ...scenesToTasks(protonDepartureBeats, protonDepartureActivityId, protonDepartureRequirement, 'Proton Chronicle III'),
]
