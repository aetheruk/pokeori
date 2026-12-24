import { unionCave1FActivity, unionCave1FEncounters, unionCave1FItemDiscoveries, unionCave1FLevelRange, unionCaveB1FActivity, unionCaveB1FEncounters, unionCaveB1FLevelRange, unionCaveTraversalRequirements, unionCaveFuriousFirebreatherDrop, UNION_CAVE_DIG_GAME_ID, UNION_CAVE_CORRIDOR_GAME_ID, UNION_CAVE_TYPHLOSION_BATTLE_ID, unionCaveTraversalWin } from '../../union-cave'
import type { BattleConfig } from '../../types'
import type { TrainerClassId } from '../../trainers'
import { trainerBattleIdentity } from '../trainer-payouts'

function caveTrainer(stage: number, slug: string, trainerClass: TrainerClassId, trainerName: string, team: [number, number][]): BattleConfig {
  return {
    ...unionCave1FActivity,
    ...trainerBattleIdentity({ trainerClass, trainerName }),
    id: `union-cave-${slug}`,
    description: `A Trainer challenges you in the rocky passage.`,
    requirements: unionCaveTraversalRequirements(stage),
    gridAdventureOnly: true,
    maxPokemon: team.length,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: team.map(([speciesId, level]) => ({ speciesId, formId: String(speciesId), level })),
    rewards: [],
    disableLossPayout: true,
  }
}

function caveAlpha(stage: number, speciesId: number, name: string, level: number): BattleConfig {
  return {
    ...unionCave1FActivity,
    id: `union-cave-alpha-${name.toLowerCase()}`,
    name: `Alpha ${name}`,
    description: `An enormous ${name} blocks the rocky passage.`,
    icon: { type: 'pokemon', id: String(speciesId) },
    requirements: unionCaveTraversalRequirements(stage),
    gridAdventureOnly: true,
    isWildBattle: true,
    allowAlpha: false,
    maxPokemon: 2,
    aiProfile: 'advanced',
    enemyAttackTelegraphChance: 2,
    enemyTeam: [{ speciesId, formId: String(speciesId), level, isAlpha: true }],
    rewards: [],
    disableLossPayout: true,
    firstWinRewardsOnly: true,
  }
}

export const unionCaveTraversalBattles = [
  [
    caveTrainer(0, 'firebreather-ray', 'firebreather', 'Ray', [[37, 48]]),
    caveTrainer(0, 'hiker-daniel', 'hiker', 'Daniel', [[95, 49]]),
    caveAlpha(0, 42, 'Golbat', 50),
  ],
  [
    caveTrainer(1, 'hiker-russel', 'hiker', 'Russel', [[74, 46], [74, 48], [74, 50]]),
    caveTrainer(1, 'firebreather-bill', 'firebreather', 'Bill', [[109, 49], [109, 50]]),
    caveAlpha(1, 75, 'Graveler', 52),
  ],
  [
    caveTrainer(2, 'pokemaniac-larry', 'pokemaniac', 'Larry', [[79, 51]]),
    caveAlpha(2, 28, 'Sandslash', 54),
  ],
]

export const unionCaveCorridorTyphlosion: BattleConfig = {
  ...unionCaveB1FActivity,
  id: UNION_CAVE_TYPHLOSION_BATTLE_ID,
  name: 'Typhlosion',
  description: 'An imposing Typhlosion blocks the passage ahead.',
  icon: { type: 'pokemon', id: '157' },
  requirements: [
    ...unionCaveB1FActivity.requirements,
    unionCaveTraversalWin(UNION_CAVE_DIG_GAME_ID),
    { ...unionCaveTraversalWin(UNION_CAVE_CORRIDOR_GAME_ID), inverse: true },
  ],
  gridAdventureOnly: true,
  isWildBattle: true,
  allowAlpha: false,
  allowVariantCatches: false,
  maxPokemon: 2,
  aiProfile: 'advanced',
  enemyAttackTelegraphChance: 2,
  enemyTeam: [{
    speciesId: 157, formId: '157', level: 60, rarity: 'normal', nature: 'timid',
    ivs: { hp: 28, attack: 16, defense: 26, specialAttack: 31, specialDefense: 26, speed: 31 },
    evs: { hp: 4, specialAttack: 252, speed: 252 },
  }],
  rewards: [],
  disableLossPayout: true,
  firstWinRewardsOnly: true,
}

export const unionCaveBattles: BattleConfig[] = [
  {
    ...unionCave1FActivity,
    id: 'union-cave-1f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: unionCave1FEncounters.map((encounter) => ({ ...encounter, level: unionCave1FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: unionCave1FItemDiscoveries.drops,
  },
  {
    ...unionCaveB1FActivity,
    id: 'union-cave-b1f-battle',
    isWildBattle: true,
    allowVariantCatches: true,
    maxPokemon: 1,
    enemyTeam: unionCaveB1FEncounters.map((encounter) => ({ ...encounter, level: unionCaveB1FLevelRange })),
    enemyAttackTelegraphChance: 2,
    rewards: [unionCaveFuriousFirebreatherDrop],
  },
  ...unionCaveTraversalBattles.flat(),
  unionCaveCorridorTyphlosion,
]
