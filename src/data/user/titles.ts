import {
  SKILL_TITLE_TIERS,
  getSkillTitleId,
  getSkillTitleName,
  type CoreSkillId,
} from '@/utilities/skills/unlocks'

export interface TitleConfig {
  id: string
  name: string // Name is also the displayed message
}

const skillTitleConfigs: TitleConfig[] = (
  ['battling', 'catching', 'researching', 'artisan'] as CoreSkillId[]
)
  .flatMap((skillId) =>
    SKILL_TITLE_TIERS.map((tier) => ({
      id: getSkillTitleId(skillId, tier.level),
      name: getSkillTitleName(skillId, tier.level),
    })),
  )

export const titles: TitleConfig[] = [
  // Default
  { id: 'new-beginnings', name: 'New Beginnings' },
  // Gen 1
  { id: 'starter-grass', name: 'New Leaf' },
  { id: 'starter-fire', name: 'Tiny Ember' },
  { id: 'starter-water', name: 'Bubble Blower' },
  // Unlocks
  { id: 'boulder-breaker', name: 'Boulder Breaker' },
  { id: 'cascade-caller', name: 'Wavebreaker' },
  { id: 'lightning-lieutenant', name: 'Lightning Rod' },
  { id: 'poison-pro', name: 'The Antidote' },
  { id: 'weedkiller', name: 'Weedkiller' },
  { id: 'joey-friend', name: "Joey's Best Friend" },
  { id: 'sky-high', name: 'Sky High' },
  { id: 'team-rocket-grunt', name: 'Team Rocket Grunt' },
  { id: 'gambler', name: 'Gambler' },
  { id: 'ufo-master', name: 'UFO Master' },
  { id: 'golden-child', name: 'Golden Child' },
  { id: 'the-captain', name: 'The Captain' },
  { id: 'the-nido-king', name: 'The Nido King' },
  { id: 'the-nido-queen', name: 'The Nido Queen' },
  { id: 'worst-customer', name: 'Worst Customer' },
  { id: 'the-warden', name: 'The Warden' },
  { id: 'public-nuisance', name: 'Public Nuisance' },
  { id: 'sage', name: 'Sage' },
  { id: 'slow-and-tasty', name: 'Slow & Tasty' },
  ...skillTitleConfigs,
]

export function getTitle(id: string): TitleConfig | undefined {
  const title = titles.find((entry) => entry.id === id)
  if (title) return title

  const legacySkillTitle = /^skill-(battling|catching|researching|artisan)-(\d+)$/.exec(
    id,
  )
  if (!legacySkillTitle) return undefined

  const [, skillId, rawLevel] = legacySkillTitle
  const level = Number(rawLevel)
  const retainedLevel = level >= 60 ? 60 : level >= 30 ? 30 : null
  if (!retainedLevel) return titles.find((entry) => entry.id === 'new-beginnings')

  return titles.find(
    (entry) => entry.id === getSkillTitleId(skillId as CoreSkillId, retainedLevel),
  )
}
