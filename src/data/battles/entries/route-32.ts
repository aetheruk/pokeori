import { route32Activity, route32Encounters, route32LevelRange } from '../../route-32'
import { route32TrainerDrops, route32Trainers, route32TrainerWin } from '../../route-32-trainers'
import type { BattleConfig } from '../../types'
import { trainerBattleIdentity, trainerPokeDollarReward } from '../trainer-payouts'

export const route32Battles: BattleConfig[] = [
  {
    ...route32Activity,
    id: 'route-32-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: route32Encounters.map((encounter) => ({ ...encounter, level: route32LevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: route32TrainerDrops,
  },
  ...route32Trainers.map((trainer): BattleConfig => {
    const size = trainer.team.length
    const birdKeeper = trainer.trainerClassId === 'bird-keeper'
    return {
      ...route32Activity,
      ...trainerBattleIdentity({ trainerClass: trainer.trainerClassId, trainerName: trainer.name }),
      ...(birdKeeper ? { title: 'Bird Keeper', name: 'Bird Keeper Peter' } : {}),
      id: trainer.battleId,
      description: trainer.description,
      requirements: [
        ...route32Activity.requirements,
        ...(trainer.previousWin ? [trainer.previousWin] : []),
        { type: 'task_completed', targetId: trainer.taskId },
        { ...route32TrainerWin(trainer.battleId), inverse: true },
      ],
      criteria: [{
        type: 'battle_team',
        label: `Bring ${size} Pokémon to this ${size}v${size} battle.`,
        battleTeamCheck: { position: 'any', qty: size },
      }],
      maxPokemon: size,
      enemyTeam: trainer.team,
      enemyAttackTelegraphChance: 2,
      rewards: [trainerPokeDollarReward(trainer.trainerClassId, trainer.team[size - 1]!.level)],
    }
  }),
]
