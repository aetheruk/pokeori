import { NEW_ROOTS_CHALLENGE_ID, NEW_ROOTS_ENTRY_FEE, NEW_ROOTS_ROOM_PAYOUTS, NEW_ROOTS_ROOM_TRAINER_XP, NEW_ROOTS_SAGE_ENTRY_FEE, NEW_ROOTS_SAGE_ROOM_PAYOUTS, newRootsBattles, newRootsUnlocked } from '@/data/new-roots-challenge'
import { SPROUT_TOWER_BACKGROUND, SPROUT_TOWER_LI_ICON } from '@/data/johto-sprout-tower'
import type { RockPushGameConfig, RockPushScreenConfig } from '../types'

const center = 3
const size = 7
const room = (index: number) => `new-roots-room-${index + 1}`
const start = { x: center, y: 5 }

const buildScreens = (payouts: readonly number[]): RockPushScreenConfig[] => payouts.map((quantity, index) => {
  const first = index === 0
  const last = index === payouts.length - 1
  return {
    id: room(index),
    barriers: Array.from({ length: size }, (_, x) => ({ x, y: 3 })).filter(({ x }) => x !== center),
    objects: [{
      id: 'trainer',
      objectId: 'battle-trigger',
      x: center,
      y: 3,
      removeOnSuccess: true,
      interaction: { type: 'battle', targetId: newRootsBattles[index].id, victory: 'clear' },
    }],
    prizes: [{
      id: 'prize',
      x: center,
      y: 2,
      itemId: 'pokedollars',
      reward: { type: 'currency', targetId: 'pokedollars', quantity, dropChance: 100 },
      bonusRewards: [{ type: 'xp', skill: 'battling', quantity: NEW_ROOTS_ROOM_TRAINER_XP[index], dropChance: 100 }],
    }],
    winTiles: first ? [{ x: center, y: 6 }] : last ? [{ x: center, y: 0 }] : [],
    teleporters: [
      ...(!first ? [{ id: 'downstairs', x: center, y: 6, target: { screen: room(index - 1), x: center, y: 1 }, oneWay: true }] : []),
      ...(!last ? [{ id: 'upstairs', x: center, y: 0, target: { screen: room(index + 1), ...start }, oneWay: true }] : []),
    ],
  }
})

export const newRootsGridAdventure: RockPushGameConfig = {
  id: NEW_ROOTS_CHALLENGE_ID,
  name: 'New Roots Challenge',
  description: 'Face five tournament trainers. Return to the entrance or clear all five rooms to bank your collected Pokédollars and bonus Trainer XP. Lose a battle and you forfeit the pot.',
  category: 'Johto',
  subCategory: 'Sprout Tower',
  background: SPROUT_TOWER_BACKGROUND,
  icon: SPROUT_TOWER_LI_ICON,
  requirements: [newRootsUnlocked],
  criteria: [{ type: 'currency_owned', targetId: 'pokedollars', count: NEW_ROOTS_ENTRY_FEE, consume: true }],
  rewards: [],
  isEligibleForReplay: true,
  settings: {
    variant: 'rock-push',
    tilePaletteId: 'wooden-interior',
    grid_size: size,
    timeLimit: 1800,
    lives: 1,
    orderedBattleWaves: true,
    orderedBattleCashOut: true,
    playerStart: start,
    startScreen: room(0),
    screens: buildScreens(NEW_ROOTS_ROOM_PAYOUTS),
  },
}

const sagesNewRootsGridAdventure: RockPushGameConfig = {
  ...newRootsGridAdventure,
  criteria: [{ type: 'currency_owned', targetId: 'pokedollars', count: NEW_ROOTS_SAGE_ENTRY_FEE, consume: true }],
  settings: {
    ...newRootsGridAdventure.settings,
    screens: buildScreens(NEW_ROOTS_SAGE_ROOM_PAYOUTS),
  },
}

export function getNewRootsChallengeConfig(sagelySuccessClaimed: boolean): RockPushGameConfig {
  return sagelySuccessClaimed ? sagesNewRootsGridAdventure : newRootsGridAdventure
}
