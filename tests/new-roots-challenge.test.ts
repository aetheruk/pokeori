import { expect, test } from 'bun:test'
import { getOverworldSpriteSheet, getTrainerOverworldSpriteId } from '@/data/games/overworld-sprites'
import { getVsSeekerTrainerClasses } from '@/data/trainers'
import { getNewRootsChallengeConfig, newRootsGridAdventure } from '@/data/games/rock-push/entries/new-roots'
import { NEW_ROOTS_ENTRY_FEE, SAGELY_SUCCESS_TASK_ID, newRootsBattles, newRootsUnlocked, sagelySuccessCompleted } from '@/data/new-roots-challenge'
import { AN_APOLOGY_TASK_ID, LIS_PROPOSITION_TASK_ID } from '@/data/johto-sprout-tower'
import { tasks } from '@/data/tasks'
import { getCollectedRockPushPrizeRewards, getRockPushPrizeReward, getRockPushScopedPrizeId } from '@/utilities/research/rock-push'
import {
  getOrderedBattleWaveProgress, getRockPushObjectProofTargets, verifyRockPushProof,
} from '@/utilities/research/rock-push-verification'
import { applyNewRootsOverworldSprites, generateNewRootsOpponents, isNewRootsFullClear } from '@/utilities/research/new-roots'
import { getIcon, getTitle } from '@/data/user'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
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
  const firstExit = { solved: true, exitScreenId: screens[0].id }
  expect(verify(['down'], 0)).toEqual({ ...firstExit, prizeIds: [] })
  expect(verify([...enter.slice(0, 4), 'down', 'down', 'down', 'down'], 1)).toEqual({ ...firstExit, prizeIds: [prize(0)] })
  expect(verify([...enter, 'down', ...Array(5).fill('down')], 1)).toEqual({ ...firstExit, prizeIds: [prize(0)] })
  expect(verify([...enter, ...enter, 'down', ...Array(10).fill('down')], 2)).toEqual({ ...firstExit, prizeIds: [prize(0), prize(1)] })
  const clear = verify(Array.from({ length: 5 }, () => enter).flat(), 5)
  expect(clear).toEqual({ solved: true, exitScreenId: screens[4].id, prizeIds: screens.map((_, i) => prize(i)) })
  expect(isNewRootsFullClear(settings, 5, clear)).toBe(true)
  const cashOut = verify([...enter, ...enter, ...enter, ...enter, ...enter.slice(0, -1), ...Array(25).fill('down')], 5)
  expect(cashOut).toEqual({ ...firstExit, prizeIds: clear.prizeIds })
  expect(isNewRootsFullClear(settings, 5, cashOut)).toBe(false)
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

test('the same verified room pickup banks its coins and Trainer XP together', () => {
  const trainerXp = (config: typeof settings, prizeIds: string[]) =>
    getCollectedRockPushPrizeRewards(config, prizeIds)
      .filter(({ type, skill }) => type === 'xp' && skill === 'battling')
      .map(({ quantity }) => quantity)

  const leaveWithoutPlaying = verify(['down'], 0)
  expect(trainerXp(settings, leaveWithoutPlaying.prizeIds)).toEqual([])
  const unearned = verify(enter, 0)
  expect(trainerXp(settings, unearned.prizeIds)).toEqual([])
  const cashOut = verify([...enter, ...enter, 'down', ...Array(10).fill('down')], 2)
  expect(getCollectedRockPushPrizeRewards(settings, cashOut.prizeIds)).toEqual([
    { type: 'currency', targetId: 'pokedollars', quantity: 300, dropChance: 100 },
    { type: 'xp', skill: 'battling', quantity: 150, dropChance: 100 },
    { type: 'currency', targetId: 'pokedollars', quantity: 300, dropChance: 100 },
    { type: 'xp', skill: 'battling', quantity: 150, dropChance: 100 },
  ])
  const clear = verify(Array.from({ length: 5 }, () => enter).flat(), 5)
  expect(trainerXp(settings, clear.prizeIds)).toEqual([150, 150, 250, 250, 500])
  expect(trainerXp(getNewRootsChallengeConfig(true).settings, clear.prizeIds)).toEqual([150, 150, 250, 250, 500])
})

test('Sagely Success unlocks at 100 recorded full wins and gives three secret cosmetics', () => {
  const task = tasks.find(({ id }) => id === SAGELY_SUCCESS_TASK_ID)!
  const available = (wins: number, metLi = true) => task.requirements.every((req) =>
    checkRequirement({
      completedTasks: metLi ? [{ taskId: LIS_PROPOSITION_TASK_ID, count: 1 }] : [],
      gameResults: [{ gameId: newRootsGridAdventure.id, wins, losses: 100 }],
    } as RequirementData, req),
  )
  expect(task.repeatable).toBe(false)
  expect(available(99)).toBe(false)
  expect(available(100, false)).toBe(false)
  expect(available(100)).toBe(true)
  expect(available(101)).toBe(true)
  expect(task.rewards.map(({ type, targetId, secret }) => [type, targetId, secret])).toEqual([
    ['icon', 'trainer-sage', true],
    ['icon', 'pokemon-69', true],
    ['title', 'sage', true],
  ])
  expect(getIcon('trainer-sage')?.icon).toEqual({ type: 'trainer', id: 'sage' })
  expect(getIcon('pokemon-69')?.icon).toEqual({ type: 'pokemon', id: '69' })
  expect(getTitle('sage')?.name).toBe('Sage')
})

test('only claiming Sagely Success changes the same challenge to ₽100 and ₽1,500 in pickups', () => {
  const getConfig = (claimed: boolean) => getNewRootsChallengeConfig(checkRequirement({
    completedTasks: claimed ? [{ taskId: SAGELY_SUCCESS_TASK_ID, count: 1 }] : [],
    gameResults: [{ gameId: newRootsGridAdventure.id, wins: 100, losses: 0 }],
  } as RequirementData, sagelySuccessCompleted))
  const original = getConfig(false)
  const discounted = getConfig(true)
  expect(original).toBe(newRootsGridAdventure)
  expect(discounted.id).toBe(original.id)
  expect(discounted.requirements).toEqual(original.requirements)
  expect(discounted.criteria).toEqual([{ type: 'currency_owned', targetId: 'pokedollars', count: 100, consume: true }])
  expect(discounted.settings.screens?.map(({ prizes }) => getRockPushPrizeReward(prizes![0]).quantity)).toEqual([150, 150, 300, 300, 600])
  expect(getRockPushObjectProofTargets(discounted.settings)).toEqual(targets)
  expect(original.criteria?.[0].count).toBe(500)
})
