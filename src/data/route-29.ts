import type { LocationEncounter, Reward, TaskCondition, TaskIcon } from './types'

export const roadToCherrygroveTaskId = 'the-road-to-cherrygrove'
export const exploreCherrygroveTaskId = 'explore-cherrygrove'
export const cherrygroveGuideTaskId = 'cherrygrove-showing-you-the-ropes'

export const route29MarillTaskId = 'route-29-not-my-pokemon'
export const lyraChallengeTaskId = 'new-bark-lyras-late-appearance'
export const noctowlPosterTaskId = 'cherrygrove-emperor-of-dark-nights'
export const noctowlSightingTaskId = 'route-29-the-emperor'
export const noctowlEmperorBattleId = 'new-bark-the-emperor'
export const noctowlEmperorBackground = '/backgrounds/moon-forest.avif'
export const noctowlCapturedTaskId = 'new-bark-emperor-captured'
export const chikoritaDiscoveryTaskId = 'route-29-out-of-the-hedgerow'
export const chikoritaDiscoveryRequirements: TaskCondition[] = [
  { type: 'task_completed', targetId: noctowlCapturedTaskId },
]
export const chikoritaDiscoveryReward: Reward = {
  type: 'task_complete',
  targetId: chikoritaDiscoveryTaskId,
  requirements: chikoritaDiscoveryRequirements,
  dropChance: 15,
  secret: true,
}
export const route29Night: TaskCondition = { type: 'time_range', timeRange: { start: '18:00', end: '05:59' } }
export const noctowlSightingReward: Reward = {
  type: 'task_complete',
  targetId: noctowlSightingTaskId,
  requirements: [{ type: 'task_completed', targetId: noctowlPosterTaskId }, route29Night],
  dropChance: 100 / 64,
  secret: true,
}

export const route29MarillReward = (dropChance: number): Reward => ({
  type: 'task_complete',
  targetId: route29MarillTaskId,
  dropChance,
  secret: true,
})

export const route29Background = '/backgrounds/grassy-route.avif'
export const route29Icon: TaskIcon = { type: 'local', id: '/sprites/tall_grass-v2.avif' }
export const route29Requirements: TaskCondition[] = [
  { type: 'task_completed', targetId: 'new-bark-the-pokemon-professor' },
]

export const route29Activity = {
  name: 'Route 29',
  description: 'Follow the grassy path west from New Bark Town towards Cherrygrove City.',
  category: 'Johto',
  subCategory: 'New Bark Town',
  icon: route29Icon,
  background: route29Background,
  requirements: route29Requirements,
  rewards: [],
}

// Authored time ranges include their end minute. Use :59 so only one of
// Sentret and Hoothoot is eligible at 06:00 and 18:00 on the Johto clock.
export const route29Encounters: LocationEncounter[] = [
  { speciesId: 16, formId: '16', chance: 35 },
  { speciesId: 19, formId: '19', chance: 35 },
  {
    speciesId: 161,
    formId: '161',
    chance: 30,
    requirements: [{ type: 'time_range', timeRange: { start: '06:00', end: '17:59' } }],
  },
  {
    speciesId: 163,
    formId: '163',
    chance: 30,
    requirements: [route29Night],
  },
  {
    speciesId: 152,
    formId: '152',
    chance: 5,
    requirements: [{ type: 'task_completed', targetId: chikoritaDiscoveryTaskId, secret: true }],
  },
]

export const route29LevelRange = { min: 25, max: 32 }
