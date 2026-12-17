import { expect, test } from 'bun:test'
import { getOverworldSpriteSheet, getTrainerOverworldSpriteId } from '@/data/games/overworld-sprites'
import { getVsSeekerTrainerClasses } from '@/data/trainers'
import { newRootsGridAdventure } from '@/data/games/rock-push/entries/new-roots'
import { NEW_ROOTS_ENTRY_FEE, newRootsBattles, newRootsUnlocked } from '@/data/new-roots-challenge'
import { AN_APOLOGY_TASK_ID, LIS_PROPOSITION_TASK_ID } from '@/data/johto-sprout-tower'
import { tasks } from '@/data/tasks'
import { getRockPushPrizeReward, getRockPushScopedPrizeId } from '@/utilities/research/rock-push'
import {
  getOrderedBattleWaveProgress, getRockPushObjectProofTargets, verifyRockPushProof,
} from '@/utilities/research/rock-push-verification'
import { applyNewRootsOverworldSprites, generateNewRootsOpponents } from '@/utilities/research/new-roots'
import { buildVsSeekerStyleBattle } from '@/utilities/vs-seeker'

const { settings } = newRootsGridAdventure
const screens = settings.screens!
const targets = getRockPushObjectProofTargets(settings)
const enter = ['up', 'interact:up', 'up', 'up', 'up', 'up']
const verify = (moves: string[], wins: number) => verifyRockPushProof(
  settings, { kind: 'rock-push', moves }, Object.fromEntries(targets.slice(0, wins).map(({ key }) => [key, 1])),
)
const prize = (index: number) => getRockPushScopedPrizeId(screens[index].prizes![0], 0, screens[index].id)

test('Li’s proposal is optional, follows the apology, and opens repeatable paid entry', () => {
  const task = tasks.find(({ id }) => id === LIS_PROPOSITION_TASK_ID)!
  expect(task.requirements).toEqual([{ type: 'task_completed', targetId: AN_APOLOGY_TASK_ID }])
  expect(task.enterModal?.flatMap(({ buttons }) => buttons.map(({ text }) => text))).toEqual(['I’m shocked.', 'What is it?', 'Erm?', 'Continue'])
  expect(newRootsGridAdventure.requirements).toEqual([newRootsUnlocked])
  expect(newRootsGridAdventure.isEligibleForReplay).toBe(true)
  expect(newRootsGridAdventure.criteria).toEqual([{ type: 'currency_owned', targetId: 'pokedollars', count: NEW_ROOTS_ENTRY_FEE, consume: true }])
})

test('each generated opponent matches the shared VS Seeker generator and overworld class', () => {
  const pokedex = Object.fromEntries([1, 4, 7, 25, 16, 19, 41].map((id) => [id, { [id]: { seen: true } }]))
  const seed = () => {
    let x = 137
    return () => {
      x = (x * 16807) % 2147483647
      return (x - 1) / 2147483646
    }
  }
  const opponents = generateNewRootsOpponents({ pokedex, inventory: {}, rng: seed() })!
  const rng = seed()
  for (const room of newRootsBattles) {
    const expected = buildVsSeekerStyleBattle({ pokedex, inventory: {}, level: 50, difficulty: 3, rng })!
    const opponent = opponents[room.id]
    expect(opponent.trainerClassId).toBe(expected.trainerClassId)
    expect(opponent.trainerName).toBe(expected.trainerName)
    expect(opponent.enemyTeam).toEqual(expected.enemyTeam)
    expect(opponent.enemyTeam.map(({ level }) => level)).toEqual([50, 50, 50])
    expect(opponent).toMatchObject({ rewards: [], disableCandyRewards: true, disableLossPayout: true, gridAdventureOnly: true, enemyDifficulty: 3 })
  }
  const configured = applyNewRootsOverworldSprites(settings, opponents)
  expect(configured.screens?.map(({ objects }) => objects?.[0].overworldSpriteId)).toEqual(
    Object.values(opponents).map(({ trainerClassId }) => getTrainerOverworldSpriteId(trainerClassId)),
  )
  for (const trainer of getVsSeekerTrainerClasses()) {
    const sprite = getTrainerOverworldSpriteId(trainer.id)
    expect(sprite && getOverworldSpriteSheet(sprite)).toBeTruthy()
  }
  expect(generateNewRootsOpponents({ pokedex: {}, inventory: {} })).toBeNull()
})

test('the room exits bank only what was picked up and clearing all five banks ₽3,000', () => {
  expect(settings.lives).toBe(1)
  expect(verify(['down'], 0)).toEqual({ solved: true, prizeIds: [] })
  expect(verify([...enter.slice(0, 4), 'down', 'down', 'down', 'down'], 1)).toEqual({ solved: true, prizeIds: [prize(0)] })
  expect(verify([...enter, 'down', ...Array(5).fill('down')], 1)).toEqual({ solved: true, prizeIds: [prize(0)] })
  expect(verify([...enter, ...enter, 'down', ...Array(10).fill('down')], 2)).toEqual({ solved: true, prizeIds: [prize(0), prize(1)] })
  expect(verify(Array.from({ length: 5 }, () => enter).flat(), 5)).toEqual({ solved: true, prizeIds: screens.map((_, i) => prize(i)) })
  expect(verify(enter, 0)).toEqual({ solved: false, prizeIds: [] })
  expect(verify(enter, 1).solved).toBe(false)
  const payouts = screens.map(({ prizes }) => getRockPushPrizeReward(prizes![0]).quantity)
  expect(payouts).toEqual([300, 300, 600, 600, 1_200])
  expect(payouts.reduce<number>((sum, amount) => sum + Number(amount), 0)).toBe(3_000)
  expect(NEW_ROOTS_ENTRY_FEE).toBe(500)
})

test('a late loss or an out-of-order win invalidates the entire pot', () => {
  const baseline = Object.fromEntries(targets.map(({ key }) => [key, 0]))
  const stats = Object.fromEntries(targets.map(({ targetId }, index) => [targetId, { wins: index < 3 ? 1 : 0, losses: 0 }]))
  expect(getOrderedBattleWaveProgress(targets, stats, baseline, baseline)).toBe(3)
  stats[targets[3].targetId].losses = 1
  expect(getOrderedBattleWaveProgress(targets, stats, baseline, baseline)).toBeNull()
  stats[targets[3].targetId].losses = 0
  stats[targets[4].targetId].wins = 1
  expect(getOrderedBattleWaveProgress(targets, stats, baseline, baseline)).toBeNull()
})
