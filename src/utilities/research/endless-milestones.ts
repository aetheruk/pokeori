import type { Reward } from '@/utilities/rewards/reward-logic'
import type { EndlessScoreInterval, VerifiedScoreRewards } from '@/data/games/shared'
import { getResearchForageItemIds } from './berry-drops'

export interface EndlessMilestone {
  score: number
  rewards?: Reward[]
}

export interface EndlessRepeatingReward {
  everyScore: EndlessScoreInterval
  random?: boolean
  randomPool?: 'research-forage'
  rewards?: Reward[]
}

/** Snapshot eligible items and an exact spawn cadence into the arcade round. */
export function resolveArcadeRepeatingRewards(
  entries: EndlessRepeatingReward[],
  researchingLevel: number,
): EndlessRepeatingReward[] {
  return entries.map((entry) => {
    if (entry.randomPool !== 'research-forage' || !entry.random ||
      typeof entry.everyScore !== 'number') return entry
    return {
      ...entry,
      everyScore: { min: entry.everyScore, max: entry.everyScore },
      rewards: getResearchForageItemIds(researchingLevel).map((targetId) => ({
        type: 'item',
        targetId,
        quantity: 1,
      })),
    }
  })
}

export function getEndlessScoreIntervalMinimum(
  interval: EndlessScoreInterval,
): number | null {
  if (typeof interval === 'number') {
    return Number.isFinite(interval) && interval > 0 ? interval : null
  }

  return Number.isFinite(interval.min) &&
    Number.isFinite(interval.max) &&
    interval.min > 0 &&
    interval.max >= interval.min
    ? interval.min
    : null
}

export function getNextRandomRepeatingRewardScore(
  fromScore: number,
  interval: EndlessScoreInterval,
  random: () => number = Math.random,
): number {
  if (typeof interval === 'number') {
    const variance = 0.75 + random() * 0.5
    return fromScore + interval * variance
  }

  return fromScore + interval.min + random() * (interval.max - interval.min)
}

export function normalizeFinalScore(score: number | undefined): number | null {
  if (typeof score !== 'number' || !Number.isFinite(score)) return null
  return Math.max(0, Math.floor(score))
}

export function getLowestMilestoneScore(
  milestones: EndlessMilestone[],
): number | null {
  if (milestones.length === 0) return null
  return Math.min(...milestones.map((milestone) => milestone.score))
}

export function getLowestEndlessRewardScore(params: {
  milestones?: EndlessMilestone[]
  repeatingRewards?: EndlessRepeatingReward[]
}): number | null {
  const scores = [
    ...(params.milestones || []).map((milestone) => milestone.score),
    ...(params.repeatingRewards || []).map((reward) =>
      getEndlessScoreIntervalMinimum(reward.everyScore),
    ),
  ].filter(
    (score): score is number =>
      typeof score === 'number' && Number.isFinite(score) && score > 0,
  )

  if (scores.length === 0) return null
  return Math.min(...scores)
}

export function getAchievedUnclaimedMilestones(
  milestones: EndlessMilestone[],
  finalScore: number | undefined,
  claimedScores: number[] = [],
): EndlessMilestone[] {
  const normalizedScore = normalizeFinalScore(finalScore)
  if (normalizedScore === null) return []

  const claimed = new Set(claimedScores)
  return milestones
    .filter(
      (milestone) =>
        normalizedScore >= milestone.score && !claimed.has(milestone.score),
    )
    .sort((a, b) => a.score - b.score)
}

/** The caller supplies only the score produced by terminal server replay.
 * Fixed milestones and repetitions are independent of normal completion. */
export function getVerifiedScoreRewards(
  settings: VerifiedScoreRewards,
  score: number,
  completed: boolean,
  completionRewards: Reward[] = [],
  previousHighScore = 0,
): Reward[] {
  const eligible = (settings.milestones ?? []).filter(m => !settings.milestonesOnce || m.score > previousHighScore)
  const milestones = getAchievedUnclaimedMilestones(eligible, score)
  const repeating = (settings.repeatingRewards ?? []).flatMap(entry =>
    getEarnedRepeatingRewards([entry], Math.min(score, entry.everyScore * (entry.maxOccurrences ?? 1000))),
  )
  return [
    ...(completed ? completionRewards : []),
    ...milestones.flatMap(milestone => milestone.rewards ?? []),
    ...repeating,
  ]
}

function multiplyRewardQuantity(
  quantity: Reward['quantity'],
  multiplier: number,
): Reward['quantity'] {
  if (typeof quantity === 'number') return quantity * multiplier
  if (quantity && typeof quantity === 'object') {
    return {
      min: quantity.min * multiplier,
      max: quantity.max * multiplier,
    }
  }
  return multiplier
}

export function getEarnedRepeatingRewards(
  repeatingRewards: EndlessRepeatingReward[],
  finalScore: number | undefined,
  researchingLevel = 1,
  random: () => number = Math.random,
): Reward[] {
  const normalizedScore = normalizeFinalScore(finalScore)
  if (normalizedScore === null) return []

  return repeatingRewards.flatMap<Reward>((entry) => {
    if (entry.random) return []
    if (
      typeof entry.everyScore !== 'number' ||
      !Number.isFinite(entry.everyScore) ||
      entry.everyScore <= 0
    )
      return []
    const multiplier = Math.floor(normalizedScore / entry.everyScore)
    if (multiplier <= 0) return []

    if (entry.randomPool === 'research-forage') {
      // Old in-flight rounds still settle under the rules they started with.
      const itemIds = getResearchForageItemIds(researchingLevel)
      const quantities = new Map<string, number>()
      for (let i = 0; i < multiplier; i++) {
        const itemId = itemIds[Math.floor(random() * itemIds.length)]
        quantities.set(itemId, (quantities.get(itemId) || 0) + 1)
      }
      return [...quantities].map(([targetId, quantity]) => ({
        type: 'item' as const,
        targetId,
        quantity,
      }))
    }

    return (entry.rewards || []).map((reward) => ({
      ...reward,
      quantity: multiplyRewardQuantity(reward.quantity, multiplier),
    }))
  })
}

export function getEarnedRandomRepeatingRewards(params: {
  repeatingRewards: EndlessRepeatingReward[]
  finalScore: number | undefined
  collectedRewards?: Record<string, number>
}): Reward[] {
  const normalizedScore = normalizeFinalScore(params.finalScore)
  if (normalizedScore === null) return []

  const collectedRewards = params.collectedRewards || {}

  return params.repeatingRewards.flatMap((entry, entryIndex) => {
    const minimumInterval = getEndlessScoreIntervalMinimum(entry.everyScore)
    if (!entry.random || minimumInterval === null) {
      return []
    }

    const minimumPossibleInterval =
      typeof entry.everyScore === 'number'
        ? minimumInterval * 0.75
        : minimumInterval
    const maxCollectibleCount = Math.floor(
      normalizedScore / minimumPossibleInterval,
    )
    if (maxCollectibleCount <= 0) return []

    return (entry.rewards || []).flatMap((reward, rewardIndex) => {
      const key = `${entryIndex}:${rewardIndex}`
      const collectedCount = Math.min(
        Math.max(0, Math.floor(collectedRewards[key] || 0)),
        maxCollectibleCount,
      )
      if (collectedCount <= 0) return []

      return {
        ...reward,
        quantity: multiplyRewardQuantity(reward.quantity, collectedCount),
        dropChance: 100,
      }
    })
  })
}

export function getMaxAllowedEndlessScore(
  gameType: string,
  settings: Record<string, any>,
  elapsedSeconds: number,
): number | null {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return 0

  if (gameType === 'match3') {
    return null
  }

  if (gameType === 'rhythm') {
    const minSpawnRate = settings.spawnRate?.min || 1
    return (elapsedSeconds / minSpawnRate) * 30 * 1.5
  }

  if (gameType === 'snake') {
    const maximumMoveSpeed = Math.max(1, Number(settings.maxSpeed || 1))
    const minimumSpawnDistance = Math.max(
      1,
      Number(settings.minimumSpawnDistance || 1),
    )
    const pointsPerFood = Math.max(1, Number(settings.foodScore || 1))
    // Include the food that can be present at the start, then bound subsequent
    // pickups by maximum travel speed and the configured spawn separation.
    // The shared margin allows steering shortcuts, timer jitter, and completion
    // latency without permitting physically impossible reward claims.
    return (
      (1 + (elapsedSeconds * maximumMoveSpeed) / minimumSpawnDistance) *
      pointsPerFood *
      1.5
    )
  }

  if (gameType === 'brick-breaker') {
    const maximumBallSpeed = Math.max(1, Number(settings.ball?.maxSpeed || 1))
    const ballDiameter = Math.max(2, Number(settings.ball?.radius || 1) * 2)
    const pointsPerHit = Math.max(1, Number(settings.pointsPerHit || 1))
    // The client resolves at most one brick impact per substep; travelling one
    // ball diameter is therefore a deliberately generous physical hit bound.
    return (
      (elapsedSeconds * maximumBallSpeed * pointsPerHit * 1.5) / ballDiameter
    )
  }

  const scorePerSecond = (gameType === 'run' && settings.pointsPerSecond) || 10
  return elapsedSeconds * scorePerSecond * 1.5
}
