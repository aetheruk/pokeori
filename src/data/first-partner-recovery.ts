import type { Reward, Task } from './types'

export const CARELESS_TRAINER_TASK_ID = 'pallet-town-careless-trainer'

function getStarterGift(task: Task) {
  if (!task.id.startsWith('starter-')) return undefined
  return task.rewards.find((reward) => reward.type === 'pokemon' && reward.pokemonData?.partner === true)
}

export function buildCarelessTrainerTask(starterTasks: readonly Task[]): Task {
  const background = '/backgrounds/lab.avif'
  const icon = { type: 'trainer', id: 'oak' } as const
  return {
    id: CARELESS_TRAINER_TASK_ID,
    name: 'Careless Trainer',
    description: 'I’ve got some explaining to do…',
    category: 'Kanto',
    subCategory: 'Pallet Town',
    background,
    icon,
    repeatable: false,
    completionTrigger: 'manual',
    chat: true,
    showCompletionResults: true,
    completeButtonText: 'Talk to Oak',
    requirements: [
      {
        type: 'any_of',
        conditions: starterTasks.filter(getStarterGift).map(({ id }) => ({
          type: 'task_completed',
          targetId: id,
        })),
      },
      { type: 'pokemon_owned', pokemonCriteria: { firstPartner: true }, inverse: true },
    ],
    criteria: [],
    enterModal: [
      {
        id: 1, background, title: 'Professor Oak', icon,
        message: 'How could you be so careless, {Trainer}? The first Pokémon I gave you, of all things!',
        buttons: [{ text: 'I’m sorry.', type: 'navigate', id: 2 }],
      },
      {
        id: 2, background, title: 'Professor Oak', icon,
        message: 'I can’t bring your old partner back. But I do have another of the same species here at the lab. If you’re ready to start again, I’m willing to give you a second chance.',
        buttons: [{ text: 'Thank you, Professor.', type: 'success' }],
      },
    ],
    // The normal task reward flow grants the matching gift at claim time.
    rewards: [],
  }
}

export function getFirstPartnerReplacement(
  starterTasks: readonly Task[],
  completions: readonly { taskId: string; completedAt: string; count: number }[],
): Reward | undefined {
  const gifts = new Map(starterTasks.flatMap((task) => {
    const gift = getStarterGift(task)
    return gift ? [[task.id, gift] as const] : []
  }))
  const original = completions.filter((completion) =>
    completion.count > 0 && gifts.has(completion.taskId),
  ).sort((a, b) => a.completedAt.localeCompare(b.completedAt) || a.taskId.localeCompare(b.taskId))[0]
  if (!original) return undefined
  const gift = gifts.get(original.taskId)!
  return {
    type: 'pokemon',
    targetId: gift.targetId,
    quantity: 1,
    pokemonData: {
      level: 5,
      formId: gift.pokemonData?.formId,
      ballType: gift.pokemonData?.ballType,
      background: gift.pokemonData?.background,
      obtainedMethod: 'starter',
      obtainedSourceId: original.taskId,
    },
  }
}
