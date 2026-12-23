import { ALPH_RELIEVED_RESEARCHER_TASK_ID } from './ruins-of-alph'
import type { TrainerClassId } from './trainers'
import type { BattleConfig, Reward, TaskCondition } from './types'

type TrainerPokemon = BattleConfig['enemyTeam'][number] & { level: number }

type Trainer = {
  slug: string
  trainerClassId: TrainerClassId
  name: string
  description: string
  team: [TrainerPokemon, ...TrainerPokemon[]]
}

const trainers: Trainer[] = [
  {
    slug: 'youngster-albert', trainerClassId: 'youngster', name: 'Albert',
    description: 'I came out here with a Rattata and a Zubat. They’ve grown a bit since then.',
    team: [{ speciesId: 20, level: 44 }, { speciesId: 42, level: 45 }],
  },
  {
    slug: 'picnicker-liz', trainerClassId: 'picnicker', name: 'Liz',
    description: 'Nidorina and I were just about to stop for lunch. A quick battle first?',
    team: [{ speciesId: 30, level: 44 }],
  },
  {
    slug: 'camper-roland', trainerClassId: 'camper', name: 'Roland',
    description: 'Nidorino’s been eyeing your Poké Balls since you came around the bend.',
    team: [{ speciesId: 33, level: 45 }],
  },
  {
    slug: 'youngster-gordon', trainerClassId: 'youngster', name: 'Gordon',
    description: 'Everyone walks straight past Wooper. That’s their mistake.',
    team: [{ speciesId: 194, level: 45 }],
  },
  {
    slug: 'fisherman-ralph', trainerClassId: 'fisherman', name: 'Ralph',
    description: 'It took me all morning to reel in this Seaking. Let’s see how long it takes you to beat it.',
    team: [{ speciesId: 119, level: 46 }],
  },
  {
    slug: 'fisherman-justin', trainerClassId: 'fisherman', name: 'Justin',
    description: 'Four bites in a row! What are the odds they’d all be Magikarp?',
    team: [
      { speciesId: 129, level: 44 }, { speciesId: 129, level: 44 },
      { speciesId: 129, level: 45 }, { speciesId: 129, level: 46 },
    ],
  },
  {
    slug: 'fisherman-henry', trainerClassId: 'fisherman', name: 'Henry',
    description: 'These two started as Poliwag. Funny how differently they turned out.',
    team: [{ speciesId: 62, level: 46 }, { speciesId: 186, level: 47 }],
  },
  {
    slug: 'bird-keeper-peter', trainerClassId: 'bird-keeper', name: 'Peter',
    description: 'Past me, the cliffs are all yours. First, let’s see if you can keep up with my birds.',
    team: [{ speciesId: 227, level: 47 }, { speciesId: 22, level: 48 }],
  },
]

export function route32TrainerWin(battleId: string): TaskCondition {
  return { type: 'battle_result', targetId: battleId, battleStatus: 'win', count: 1 }
}

export const route32Trainers = trainers.map((trainer, index) => ({
  ...trainer,
  battleId: `route-32-${trainer.slug}`,
  taskId: `route-32-approach-${trainer.slug}`,
  progressionRequirements: [
    ...(index > 0 ? [route32TrainerWin(`route-32-${trainers[index - 1]!.slug}`)] : []),
    // Catching the vandal and reporting back bridges Roland and Gordon. Only
    // this trainer is newly gated, so existing wins still unlock later trainers.
    ...(trainer.slug === 'youngster-gordon'
      ? [{ type: 'task_completed', targetId: ALPH_RELIEVED_RESEARCHER_TASK_ID } satisfies TaskCondition]
      : []),
  ],
}))

export const route32TrainerDrops: Reward[] = route32Trainers.map(({ taskId, progressionRequirements }) => ({
  type: 'task_complete',
  targetId: taskId,
  dropChance: 80,
  secret: true,
  requirements: [
    ...progressionRequirements,
    { type: 'task_completed', targetId: taskId, inverse: true },
  ],
}))
