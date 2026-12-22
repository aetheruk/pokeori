import {
  VIOLET_GYM_ABE_BATTLE_ID,
  VIOLET_GYM_BACKGROUND,
  VIOLET_GYM_CHALLENGE_ID,
  VIOLET_GYM_FALKNER_BATTLE_ID,
  VIOLET_GYM_FALKNER_ICON,
  VIOLET_GYM_ROD_BATTLE_ID,
  violetGymTeam,
  violetGymUnlocked,
  violetGymWin,
} from '@/data/johto-violet-gym'
import type { RockPushGameConfig, RockPushScreenConfig } from '../types'

const gymSize = 7
const center = 3
const entry = { x: center, y: 5 }
const waves = [
  ['violet-gym-room-abe', VIOLET_GYM_ABE_BATTLE_ID],
  ['violet-gym-room-rod', VIOLET_GYM_ROD_BATTLE_ID],
  ['violet-gym-room-falkner', VIOLET_GYM_FALKNER_BATTLE_ID],
] as const

const screens: RockPushScreenConfig[] = waves.map(([id, targetId], index) => {
  const next = waves[index + 1]
  return {
    id,
    // Each trainer blocks the only path to the next room.
    barriers: Array.from({ length: gymSize }, (_, x) => x)
      .filter((x) => x !== center)
      .map((x) => ({ x, y: 2 })),
    objects: [{
      id: 'trainer',
      objectId: next ? 'bird-keeper-trainer' : 'battle-trigger',
      ...(next ? {} : { overworldSpriteId: 'trainer-gym-johto-falkner' }),
      // The 64px frames have different amounts of transparent padding.
      overworldSpriteScale: next ? 1.5 : 1.15,
      x: center,
      y: 2,
      removeOnSuccess: true,
      interaction: { type: 'battle', targetId, victory: 'clear' },
    }],
    ...(next ? {
      teleporters: [{
        id: `${id}-door`,
        x: center,
        y: 0,
        target: { screen: next[0], ...entry },
        oneWay: true,
      }],
    } : {}),
  }
})

export const violetGymGridAdventure: RockPushGameConfig = {
  id: VIOLET_GYM_CHALLENGE_ID,
  name: 'Violet Gym Challenge',
  description: 'Flying types and Air Balloon holders can enter. Beat Abe, Rod and Falkner in order without losing a battle.',
  category: 'Johto',
  subCategory: 'Violet City',
  icon: VIOLET_GYM_FALKNER_ICON,
  background: VIOLET_GYM_BACKGROUND,
  requirements: [violetGymUnlocked, { ...violetGymWin, inverse: true }],
  criteria: [violetGymTeam],
  isEligibleForReplay: false,
  rewards: [
    { type: 'currency', targetId: 'pokedollars', quantity: 13800, dropChance: 100, secret: true },
    { type: 'item', targetId: 'tm-mirror-wing', quantity: 1, dropChance: 100, secret: true },
    { type: 'item', targetId: 'badge-johto-zephyr', quantity: 1, dropChance: 100, secret: true },
  ],
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'wooden-interior',
    grid_size: gymSize,
    timeLimit: 1800,
    lives: 1,
    orderedBattleWaves: true,
    winCondition: { type: 'activity-successes', count: waves.length },
    playerStart: entry,
    startScreen: waves[0][0],
    screens,
  },
}
