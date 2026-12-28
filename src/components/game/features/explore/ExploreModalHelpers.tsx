'use client'

import {
  AlertCircle,
  BarChart,
  Check,
  CheckCircle,
  CircleDot,
  CreditCard,
  DoorOpen,
  Heart,
  HelpCircle,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Trophy,
  Users,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { mapCriteriaToDisplayItem } from '@/components/game/shared/criteria-mapping'
import { SecretPokemonIcon } from '@/components/game/shared/SecretPokemonIcon'
import type { TaskProgressData } from '@/components/game/shared/GameInfoModal'
import { ownedRumbleFigures, quickRumbleTeam } from '@/data/items/entries/rumble-figures'
import { RumbleFigureSprite } from '@/components/game/shared/RumbleFigureSprite'
import { isRingRosterEligible } from '@/utilities/research/ring-battle-roster'
import { isDefencePokemonEligible, getDefenceDefender } from '@/utilities/research/tower-defence'
import { PokemonSelectionList } from '@/components/game/shared/PokemonSelectionList'
import { DefenceEnergyIcon } from '@/components/game/shared/DefenceEnergyIcon'
import { PokemonRosterCarousel } from '@/components/game/shared/PokemonRosterCarousel'
import { isFirstPartnerPokemon } from '@/utilities/pokemon/first-partner'
import { isPokemonReleaseLocked } from '@/utilities/pokemon/release-lock'
import { mapRewardToDisplayItem } from '@/components/game/shared/reward-mapping'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { SectionDivider } from '@/components/ui/section-divider'
import type { FieldObservationSettings } from '@/data/games/field-observation/types'
import type {
  FishingGameConfig,
  FishingItemEntry,
} from '@/data/games/fishing/types'
import type { UndergroundMiningSettings } from '@/data/games/underground-mining/types'
import { getItemById, items } from '@/data/items'
import { getTaskById } from '@/data/tasks'
import { isCatchEncounterSpawnItem, isEncounterSpawnItem, isRepelItemId } from '@/data/items/types'
import { SPECIAL_POKEMON_DROPS } from '@/data/pokemon/special-drops'
import { calculateContentSkillXp, resolveSkillXpConfig } from '@/data/skills/xp'
import { cn } from '@/lib/utils'
import { TYPE_MATERIAL_CONFIG } from '@/utilities/artisan/material-drops'
import {
  getPokemonForm,
  getPokemonImageUrl,
  getPokemonSpecies,
} from '@/utilities/pokemon/pokedex'
import {
  checkRequirement,
  getRequirementProgress,
  type RequirementData,
} from '@/utilities/requirements'
import { canUseItemWithSkillRequirements } from '@/utilities/skills/unlocks'
import {
  getTaskProgress,
  isPokemonEligible,
} from '@/utilities/tasks/task-logic'
import {
  getExpeditionDisplayName,
  getTypeIcon,
  isChronicleExploreItem,
} from './utils'
import { getVsSeekerDifficultySettings } from '@/utilities/vs-seeker-difficulty'
import { isExpeditionActivity } from '@/utilities/expeditions/activity-catalog'
import { getEligibleUndergroundMiningSettings } from '@/utilities/research/underground-mining'
import { EncounterItemPicker, type EncounterItemChoice } from './EncounterItemPicker'

// Types for props
interface ModalHelperProps {
  item: any
  userData: RequirementData
  loadingId?: string | null
}

const rodLabels: Record<string, string> = {
  old: 'Old Rod',
  good: 'Good Rod',
  super: 'Super Rod',
}

function formatPercent(value: number) {
  return Number.isInteger(value) ? `${value}%` : `${Number(value.toFixed(2))}%`
}

function prizeRewardKey(reward: any) {
  return JSON.stringify({
    type: reward.type,
    targetId: reward.targetId,
    currencyType: reward.currencyType,
    quantity: reward.quantity,
    label: reward.label,
  })
}

const pokemonMaterialFamilies = Array.from(
  new Set(Object.values(TYPE_MATERIAL_CONFIG).map((config) => config.family)),
)

const specialPokemonDropItemIds = new Set(
  Object.values(SPECIAL_POKEMON_DROPS).flatMap((drops) =>
    drops.map((drop) => drop.itemId),
  ),
)

interface EncounterPreview {
  key: string
  formId: string
  requirements: any[]
  isLocked: boolean
  isSecret: boolean
  isCaught?: boolean
  isSeen?: boolean
}

function getEncounterFormId(encounter: {
  formId?: string
  speciesId?: number | string
}) {
  return encounter.formId || encounter.speciesId?.toString()
}

function isEncounterRequirementLocked(
  requirements: any[] | undefined,
  userData: RequirementData,
  category?: string,
  subCategory?: string,
) {
  return (
    !!requirements?.length &&
    !requirements.every((requirement) =>
      checkRequirement(userData, requirement, { category, subCategory }),
    )
  )
}

function hasSecretEncounterRequirement(encounter: {
  secret?: boolean
  requirements?: any[]
}) {
  return (
    !!encounter.secret ||
    !!encounter.requirements?.some((requirement) => requirement.secret)
  )
}

interface LevelRange {
  min: number
  max: number
}

function collectLevelRange(...values: unknown[]): LevelRange | null {
  const levels: number[] = []

  const visit = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      levels.push(value)
      return
    }

    if (!value || typeof value !== 'object') return

    const range = value as {
      min?: unknown
      max?: unknown
      level?: unknown
    }
    if (
      typeof range.min === 'number' &&
      Number.isFinite(range.min) &&
      typeof range.max === 'number' &&
      Number.isFinite(range.max)
    ) {
      levels.push(range.min, range.max)
      return
    }

    if (range.level !== undefined) visit(range.level)
  }

  values.forEach(visit)
  if (levels.length === 0) return null

  return {
    min: Math.min(...levels),
    max: Math.max(...levels),
  }
}

function formatLevelRange(range: LevelRange): string {
  return range.min === range.max
    ? String(range.min)
    : `${range.min}-${range.max}`
}

function PokemonSpritePreview({
  formId,
  isCaught,
  isSeen,
  alt = 'Pokemon',
  size = 80,
}: {
  formId: string
  isCaught?: boolean
  isSeen?: boolean
  alt?: string
  size?: number
}) {
  const hasSeen = Boolean(isSeen || isCaught)

  if (!hasSeen) {
    return (
      <span aria-hidden="true" className="text-2xl font-bold text-game-muted">
        ?
      </span>
    )
  }

  return (
    <Image
      src={getPokemonImageUrl(formId, 'sprite')}
      alt={alt}
      width={size}
      height={size}
      className="pixelated object-contain"
      style={{ filter: isCaught ? undefined : 'brightness(0)' }}
    />
  )
}

function formatSeconds(value: unknown): string | null {
  if (typeof value === 'number') return `${value}s`
  if (
    value &&
    typeof value === 'object' &&
    'min' in value &&
    'max' in value &&
    typeof value.min === 'number' &&
    typeof value.max === 'number'
  ) {
    return value.min === value.max
      ? `${value.min}s`
      : `${value.min}-${value.max}s`
  }

  return null
}

function pokemonRewardSprite(
  formId: string | number | null | undefined,
  alt: string,
) {
  if (!formId) return null

  return (
    <div className="relative w-10 h-10">
      <Image
        src={getPokemonImageUrl(String(formId), 'sprite')}
        alt={alt}
        fill
        className="object-contain pixelated"
      />
    </div>
  )
}

function getAuthoredFishingItemRewards(rodConfig: any): FishingItemEntry[] {
  return rodConfig.items?.entries || []
}

function getSortedEndlessMilestones(settings: any) {
  const milestones = settings?.scoreRewards
    ? settings.scoreRewards.milestones || []
    : settings?.endless?.enabled
    ? settings.endless.milestones || []
    : []
  return [...milestones].sort(
    (a: any, b: any) => (a.score || 0) - (b.score || 0),
  )
}

function getSortedEndlessRepeatingRewards(settings: any) {
  const repeatingRewards = settings?.scoreRewards
    ? settings.scoreRewards.repeatingRewards || []
    : settings?.endless?.enabled
    ? settings.endless.repeatingRewards || []
    : []
  return [...repeatingRewards].sort(
    (a: any, b: any) =>
      getRepeatingRewardMinimumScore(a.everyScore) -
      getRepeatingRewardMinimumScore(b.everyScore),
  )
}

function getRepeatingRewardMinimumScore(everyScore: unknown): number {
  if (typeof everyScore === 'number' && Number.isFinite(everyScore)) {
    return everyScore
  }
  if (
    everyScore &&
    typeof everyScore === 'object' &&
    'min' in everyScore &&
    typeof everyScore.min === 'number' &&
    Number.isFinite(everyScore.min)
  ) {
    return everyScore.min
  }
  return 0
}

function formatMilestoneRange(milestones: any[], repeatingRewards: any[] = []) {
  const scores = [
    ...milestones.map((milestone) => milestone.score),
    ...repeatingRewards.map((reward) =>
      getRepeatingRewardMinimumScore(reward.everyScore),
    ),
  ]
    .filter(
      (score): score is number =>
        typeof score === 'number' && Number.isFinite(score),
    )
    .sort((a, b) => a - b)

  if (scores.length === 0) return null

  const firstScore = scores[0]
  const lastScore = scores[scores.length - 1]
  return firstScore === lastScore
    ? `${firstScore} pts`
    : `${firstScore}-${lastScore} pts`
}

function formatPointMilestoneSubLabel(score: unknown, subLabel?: string) {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return subLabel
  }

  const milestoneLabel = `Score ${score}+ pts`
  return subLabel ? `${milestoneLabel} | ${subLabel}` : milestoneLabel
}

function formatRepeatingRewardSubLabel(everyScore: unknown, subLabel?: string) {
  let milestoneLabel: string
  if (typeof everyScore === 'number' && Number.isFinite(everyScore)) {
    milestoneLabel = `Every ${everyScore} pts`
  } else if (
    everyScore &&
    typeof everyScore === 'object' &&
    'min' in everyScore &&
    'max' in everyScore &&
    typeof everyScore.min === 'number' &&
    typeof everyScore.max === 'number' &&
    Number.isFinite(everyScore.min) &&
    Number.isFinite(everyScore.max)
  ) {
    milestoneLabel = `Every ${everyScore.min}-${everyScore.max} pts`
  } else {
    return subLabel
  }

  return subLabel ? `${milestoneLabel} | ${subLabel}` : milestoneLabel
}

function formatEndlessRepeatingRewardSubLabel(entry: any, subLabel?: string) {
  if (entry?.random) return undefined
  const label = formatRepeatingRewardSubLabel(entry?.everyScore, subLabel)
  return entry?.maxOccurrences ? `${label} · Max ${entry.maxOccurrences} per run` : label
}

function getRewardTargetId(reward: any): string {
  const targetId = reward?.targetId ?? reward?.itemId
  return targetId === undefined || targetId === null ? '' : String(targetId)
}

function getRewardSkillId(reward: any): string {
  const skillId = reward?.skill ?? reward?.targetId
  return skillId === undefined || skillId === null ? '' : String(skillId)
}

function getRewardItem(reward: any) {
  const targetId = getRewardTargetId(reward)
  if (!targetId) return undefined
  return getItemById(targetId)
}

function isPokemonMaterialReward(reward: any): boolean {
  const targetId = getRewardTargetId(reward)
  if (!targetId) return false
  if (specialPokemonDropItemIds.has(targetId)) return true

  return pokemonMaterialFamilies.some((family) =>
    new RegExp(`^${family}-t[1-3]$`).test(targetId),
  )
}

function isBrokenBallReward(reward: any): boolean {
  return /^broken-ball(?:-t[1-3])?$/.test(getRewardTargetId(reward))
}

function isGemReward(reward: any): boolean {
  return getRewardTargetId(reward).endsWith('-gem')
}

function isCandyReward(reward: any): boolean {
  return getRewardItem(reward)?.category === 'candy'
}

function isBerryReward(reward: any): boolean {
  return getRewardItem(reward)?.category === 'berry'
}

function shouldHideExploreRewardPreview(selectedItem: any, reward: any) {
  const isFieldObservation = selectedItem.type === 'field-research'

  if (reward?.type === 'xp') {
    const skillId = getRewardSkillId(reward)
    if (selectedItem.type === 'location' && skillId === 'catching') return true
    if (selectedItem.type === 'battle' && skillId === 'battling') return true
    if (isFieldObservation && skillId === 'researching') return true
  }

  if (
    reward?.type === 'pokemon_research_xp' &&
    (selectedItem.type === 'battle' || isFieldObservation)
  ) {
    return true
  }

  if (reward?.type !== 'item') return false

  if (selectedItem.type === 'location') {
    return isPokemonMaterialReward(reward)
  }

  if (selectedItem.type === 'battle') {
    return (
      isGemReward(reward) || isCandyReward(reward) || isBrokenBallReward(reward)
    )
  }

  if (isFieldObservation) {
    return (
      isPokemonMaterialReward(reward) ||
      isBerryReward(reward) ||
      isBrokenBallReward(reward)
    )
  }

  return false
}

function getGeneratedSkillXpRewardPreview(selectedItem: any) {
  const skillXp = selectedItem.originalData.skillXp
  if (!skillXp || selectedItem.originalData.gameType === 'field-observation')
    return null

  const xpConfig = resolveSkillXpConfig(
    'researching',
    skillXp.level || 1,
    skillXp,
  )
  return mapRewardToDisplayItem({
    type: 'xp',
    skill: xpConfig.skill,
    quantity: calculateContentSkillXp(xpConfig.skill, xpConfig.level),
    dropChance: 100,
  })
}

export function getFormattedProperties(selectedItem: any) {
  if (!selectedItem) return undefined
  const props = []
  if (selectedItem.type === 'location') {
    const loc = selectedItem.originalData
    const levelRange = collectLevelRange(
      loc.levelRange,
      ...(loc.encounters || []).map((encounter: any) => encounter.level),
    )
    if (loc.timer) {
      props.push({
        icon: <Timer className="w-4 h-4" />,
        label: 'Time Limit',
        value: `${loc.timer}s`,
      })
    }
    if (levelRange) {
      props.push({
        icon: <BarChart className="w-4 h-4" />,
        label: 'Level Range',
        value: formatLevelRange(levelRange),
      })
    }
  } else if (
    selectedItem.type === 'battle' ||
    selectedItem.type === 'vs-seeker'
  ) {
    const bat = selectedItem.originalData
    const levelRange = collectLevelRange(
      ...(bat.enemyTeam || []).map((member: any) => member.level),
    )
    if (bat.settings?.timeLimit) {
      props.push({
        icon: <Timer className="w-4 h-4" />,
        label: 'Time Limit',
        value: `${bat.settings.timeLimit}s`,
      })
    }
    if (bat.maxPokemon) {
      props.push({
        icon: <Users className="w-4 h-4" />,
        label: 'Max Pokemon',
        value: bat.maxPokemon,
      })
    }
    const rules: Array<[string, string]> = []
    if (bat.allowedPlayerTypes?.length) rules.push(['Allowed types', bat.allowedPlayerTypes.join(' or ')])
    if (bat.playerTeamInitialStatus) rules.push(['Starting status', bat.playerTeamInitialStatus])
    if (bat.format === 'double') rules.push(['Battle format', 'Doubles — bring at least two Pokémon'])
    if (bat.allowSwapping === false) rules.push(['Switching', 'No voluntary switches'])
    if (typeof bat.itemsPerBattle === 'number') rules.push(['Battle items', `Up to ${bat.itemsPerBattle} uses; held items still work`])
    if (typeof bat.movesPerBattle === 'number') rules.push(['Manual moves', `Up to ${bat.movesPerBattle} uses per Pokémon`])
    for (const [label, value] of rules) props.push({ icon: <AlertCircle className="w-4 h-4" />, label, value })
    if (levelRange) {
      props.push({
        icon: <BarChart className="w-4 h-4" />,
        label: 'Level Range',
        value: formatLevelRange(levelRange),
      })
    }
    if (bat.levelCap) {
      props.push({
        icon: <BarChart className="w-4 h-4" />,
        label: 'Level Cap',
        value: bat.levelCap,
      })
    }
  } else if (
    selectedItem.type === 'game' ||
    selectedItem.type === 'field-research'
  ) {
    const res = selectedItem.originalData
    const milestones = getSortedEndlessMilestones(res.settings)
    const repeatingRewards = getSortedEndlessRepeatingRewards(res.settings)
    const milestoneRange = formatMilestoneRange(
      milestones,
      repeatingRewards.filter((reward: any) => !reward.random || reward.randomPool === 'research-forage'),
    )

    const timeLimit = res.gameType === 'ring-battle' || res.gameType === 'auto-chess' || res.settings?.survival?.endless || res.settings?.mazeChase?.objective === 'endless'
      ? null : formatSeconds(res.settings?.timeLimit)
    if (timeLimit) {
      props.push({
        icon: <Timer className="w-4 h-4" />,
        label: 'Time Limit',
        value: timeLimit,
      })
    }
    if(res.gameType==='auto-chess')props.push({icon:<CircleDot className="w-4 h-4"/>,label:'Rounds',value:8})
    if(res.gameType==='ring-battle'&&res.settings?.ringBattle)props.push({
      icon:<CircleDot className="w-4 h-4"/>,label:'Maximum Rounds',value:res.settings.ringBattle.maxTurns,
    })
    const answerTimeLimit = formatSeconds(res.settings?.answerTimeLimit)
    if (answerTimeLimit) {
      props.push({
        icon: <Timer className="w-4 h-4" />,
        label: 'Answer Time',
        value: answerTimeLimit,
      })
    }
    const levelRange = collectLevelRange(
      res.settings?.levelRange,
      ...Object.values(res.settings?.rods || {}).map(
        (rod: any) => rod?.levelRange,
      ),
      ...(res.gameType === 'surf' && res.settings?.mode === 'catch'
        ? (res.settings?.pokemonPool || []).map((entry: any) => entry.level)
        : []),
    )
    const surfEncounters =
      res.gameType === 'surf' && res.settings?.mode === 'catch'
        ? (res.settings?.pokemonPool || [])
        : []
    const surfEncounterCount = new Set(
      surfEncounters
        .map((entry: any) => getEncounterFormId(entry))
        .filter(Boolean),
    ).size
    if (surfEncounterCount > 0) {
      props.push({
        icon: <Users className="w-4 h-4" />,
        label: 'Possible Encounters',
        value: surfEncounterCount,
      })
    }
    if (levelRange) {
      props.push({
        icon: <BarChart className="w-4 h-4" />,
        label: 'Level Range',
        value: formatLevelRange(levelRange),
      })
    }
    if (milestoneRange) {
      props.push({
        icon: <Trophy className="w-4 h-4" />,
        label: 'Score Rewards',
        value: milestoneRange,
        title: 'Rewards unlock at score milestones',
      })
    }
  } else if (selectedItem.type === 'voyage') {
    const voy = selectedItem.originalData
    if (voy.maxPokemon) {
      props.push({
        icon: <Users className="w-4 h-4" />,
        label: 'Max Pokemon',
        value: voy.maxPokemon,
      })
    }
    if (voy.durationMinutes) {
      props.push({
        icon: <Timer className="w-4 h-4" />,
        label: 'Duration',
        value: `${voy.durationMinutes}m`,
      })
    }
  } else if (selectedItem.type === 'expedition') {
    const expedition = selectedItem.originalData
    const activeRun =
      selectedItem.activeExpeditionRun || (selectedItem as any).activeExpedition
    const maxLives = expedition?.maxLosses ?? 0
    const mapItemName = expedition?.mapItemId
      ? getItemById(expedition.mapItemId)?.name ||
        expedition.mapItemId
      : undefined

    if (expedition?.mapItemId) {
      props.push({
        icon: (
          <ItemSprite
            itemId={expedition.mapItemId}
            alt="Map"
            width={16}
            height={16}
          />
        ),
        label: 'Map Item',
        value: mapItemName,
      })
    }

    if (expedition?.maxLosses !== undefined) {
      props.push({
        icon: <Heart className="w-4 h-4" />,
        label: 'Max Lives',
        value: maxLives,
      })
    }

    if (activeRun) {
      const activeMaxLives = activeRun.maxLosses || maxLives
      const livesLeft = Math.max(0, activeMaxLives - (activeRun.losses || 0))

      props.push({
        icon: <BarChart className="w-4 h-4" />,
        label: 'Progress',
        value: `${Math.min((activeRun.currentStepIndex || 0) + 1, activeRun.totalSteps || 1)}/${activeRun.totalSteps || 1}`,
      })
      props.push({
        icon: <Heart className="w-4 h-4" />,
        label: 'Lives',
        value: `${livesLeft}/${activeMaxLives}`,
      })
    }
  }
  return props.length > 0 ? props : undefined
}

export function getFormattedStats(
  selectedItem: any,
  userData: RequirementData,
) {
  if (!selectedItem) return undefined
  const stats = []

  if (selectedItem.type === 'battle') {
    const battleRes = (userData as any).battleResults?.find(
      (r: any) => r.battleId === selectedItem.id,
    )
    if (battleRes) {
      stats.push({
        label: 'Wins',
        value: battleRes.wins || 0,
        icon: <ThumbsUp />,
      })
      stats.push({
        label: 'Losses',
        value: battleRes.losses || 0,
        icon: <ThumbsDown />,
      })
    }
  } else if (
    selectedItem.type === 'game' ||
    selectedItem.type === 'field-research'
  ) {
    const isTcgBattle =
      selectedItem.type === 'game' &&
      selectedItem.originalData?.gameType === 'tcg-battle'
    const activityResult =
      selectedItem.type === 'game'
        ? (userData as any).gameResults?.find(
            (result: any) => result.gameId === selectedItem.id,
          )
        : (userData as any).fieldResearchResults?.find(
            (result: any) => result.fieldResearchId === selectedItem.id,
          )
    if (activityResult || isTcgBattle) {
      stats.push({
        label: isTcgBattle ? 'Wins' : 'Success',
        value: activityResult?.wins || 0,
        icon: <ThumbsUp />,
      })
      stats.push({
        label: isTcgBattle ? 'Losses' : 'Fail',
        value: activityResult?.losses || 0,
        icon: <ThumbsDown />,
      })
      if (isTcgBattle) {
        const settings = selectedItem.originalData?.settings
        if (settings?.requiredSeries) {
          stats.push({
            label: 'Format',
            value: settings.requiredSeries,
            icon: <CreditCard />,
          })
        }
      }
      if (activityResult?.highScore) {
        stats.push({
          label: 'High Score',
          value: activityResult.highScore,
          icon: <Trophy />,
        })
      }
    }
  } else if (selectedItem.type === 'location') {
    const locRes = userData.locationEncounterResults?.find(
      (result) => result.locationId === selectedItem.id,
    )
    if (locRes) {
      stats.push({
        label: 'Caught',
        value: locRes.wins || 0,
        icon: <CircleDot />,
      })
      stats.push({
        label: 'Ran Away',
        value: locRes.losses || 0,
        icon: <DoorOpen />,
      })
      if (locRes.highScore !== undefined) {
        stats.push({
          label: 'Best Streak',
          value: locRes.highScore,
          icon: <Trophy />,
        })
      }
    }
  } else if (selectedItem.type === 'expedition') {
    const expeditionRes = (userData as any).expeditionResults?.find(
      (r: any) => r.expeditionId === selectedItem.id,
    )
    if (expeditionRes) {
      stats.push({
        label: 'Success',
        value: expeditionRes.wins || 0,
        icon: <ThumbsUp />,
      })
      stats.push({
        label: 'Fail',
        value: expeditionRes.losses || 0,
        icon: <ThumbsDown />,
      })
    }
  }
  return stats.length > 0 ? stats : undefined
}

export function getFormattedRewards(
  selectedItem: any,
  userData: RequirementData,
  completedTasks: any[],
) {
  if (!selectedItem?.originalData) return undefined

  if (selectedItem.type === 'task') {
    const task = selectedItem.originalData
    const { isCompleted } = getTaskProgress(userData, task)
    const existingCompletion = completedTasks.find(
      (t: any) => t.taskId === task.id,
    )
    const isDone = !!existingCompletion

    // For Daily tasks, isCompleted represents if it's done for the current day.
    // For normal tasks, isDone represents if it's ever been done.
    if (
      (task.daily && isCompleted) ||
      (!task.daily && isDone && !task.repeatable)
    ) {
      return []
    }
  }

  const settings = (selectedItem.originalData as any).settings
  const milestonesOnce = settings?.scoreRewards?.milestonesOnce === true
  const previousHighScore = milestonesOnce
    ? userData.gameResults?.find(result => result.gameId === selectedItem.id)?.highScore ?? 0
    : 0
  const milestones = getSortedEndlessMilestones(settings)
    .filter(milestone => !milestonesOnce || milestone.score > previousHighScore)
  const repeatingRewards = getSortedEndlessRepeatingRewards(
    (selectedItem.originalData as any).settings,
  )
  const isEndlessMode = milestones.length > 0 || repeatingRewards.length > 0
  const userInventory = (userData as any).inventory
    ? (userData as any).inventory.reduce(
        (acc: Record<string, number>, item: any) => {
          acc[item.itemId] = item.quantity
          return acc
        },
        {},
      )
    : {}
  const activeCompanionFormId = (userData.pokemon || []).find(
    (pokemon) => pokemon.isCompanion,
  )?.formId

  const rewardItems =
    selectedItem.originalData.rewards
      ?.filter((r: any) => !shouldHideExploreRewardPreview(selectedItem, r))
      ?.map((r: any) =>
        mapRewardToDisplayItem(r, {
          completedTasks: completedTasks.map((t) => t.taskId),
          getTaskDef: getTaskById,
          checkRequirements: (reqs: any) =>
            !reqs ||
            reqs.length === 0 ||
            reqs.every((req: any) =>
              checkRequirement(userData, req, {
                category: selectedItem.category,
                subCategory: selectedItem.subCategory,
              }),
            ),
          contentId: selectedItem.id,
          victoryLabel: selectedItem.originalData.gameType === 'rock-smash'
            ? { singular: 'catch', plural: 'catches' }
            : undefined,
          getRequirementProgress: (requirement: any) =>
            getRequirementProgress(userData, requirement, {
              category: selectedItem.category,
              subCategory: selectedItem.subCategory,
            }),
          userInventory,
          user: userData.user,
          activeCompanionFormId,
          showLockedSecretReward: selectedItem.type === 'field-research',
        }),
      )
      .filter((r: any) => r !== null) || []

  if ((selectedItem.originalData as any).settings?.scoreRewards)
    for (const reward of rewardItems)
      reward.subLabel = [reward.subLabel, 'On completion'].filter(Boolean).join(' · ')

  if (selectedItem.type === 'game' && selectedItem.originalData.gameType === 'underground-mining') {
    const settings = selectedItem.originalData.settings as UndergroundMiningSettings
    for (const reward of rewardItems)
      reward.subLabel = [reward.subLabel, 'On clearing the wall'].filter(Boolean).join(' · ')
    if (settings.awardLoot !== false) {
      const eligible = getEligibleUndergroundMiningSettings(settings, (requirement) =>
        checkRequirement(userData, requirement, {
          category: selectedItem.category,
          subCategory: selectedItem.subCategory,
        }),
      )
      const totalWeight = eligible.lootPool.reduce((total, entry) => total + entry.weight, 0)
      const buriedLoot = eligible.lootPool.map((entry) => ({
        entry,
        subLabel: `${formatPercent(entry.weight / totalWeight * 100)} chance - Buried`,
      }))
      for (const { entry, subLabel } of buriedLoot) {
        const mapped = mapRewardToDisplayItem({
          type: 'item', targetId: entry.itemId, quantity: entry.quantity ?? 1,
        }, { userInventory, user: userData.user })
        if (mapped) rewardItems.push({ ...mapped, subLabel })
      }
    }
  }

  if (isEndlessMode && repeatingRewards.length > 0) {
    repeatingRewards.forEach((entry: any) => {
      if (entry.randomPool === 'research-forage') {
        const forage = mapRewardToDisplayItem(
          { type: 'item', targetId: 'nut-red', quantity: 1 },
          { userInventory, user: userData.user },
        )
        if (forage) rewardItems.push({
          ...forage,
          label: 'Random Berry or Apricorn',
          subLabel: formatRepeatingRewardSubLabel(entry.everyScore, 'Collect during the run'),
        })
        return
      }
      entry.rewards?.forEach((reward: any) => {
        const mappedReward = mapRewardToDisplayItem(reward, {
          completedTasks: completedTasks.map((t) => t.taskId),
          getTaskDef: getTaskById,
          checkRequirements: (reqs: any) =>
            !reqs ||
            reqs.length === 0 ||
            reqs.every((req: any) =>
              checkRequirement(userData, req, {
                category: selectedItem.category,
                subCategory: selectedItem.subCategory,
              }),
            ),
          userInventory,
          user: userData.user,
          activeCompanionFormId,
        })
        if (mappedReward) {
          rewardItems.push({
            ...mappedReward,
            subLabel: formatEndlessRepeatingRewardSubLabel(
              entry,
              mappedReward.subLabel,
            ),
          })
        }
      })
    })
  }

  if (isEndlessMode && milestones.length > 0) {
    milestones.forEach((milestone: any) => {
      milestone.rewards?.forEach((reward: any) => {
        const mappedReward = mapRewardToDisplayItem(reward, {
          completedTasks: completedTasks.map((t) => t.taskId),
          getTaskDef: getTaskById,
          checkRequirements: (reqs: any) =>
            !reqs ||
            reqs.length === 0 ||
            reqs.every((req: any) =>
              checkRequirement(userData, req, {
                category: selectedItem.category,
                subCategory: selectedItem.subCategory,
              }),
            ),
          userInventory,
          user: userData.user,
          activeCompanionFormId,
        })
        if (mappedReward) {
          rewardItems.push({
            ...mappedReward,
            subLabel: formatPointMilestoneSubLabel(
              milestone.score,
              [mappedReward.subLabel, milestonesOnce ? 'One-time' : undefined].filter(Boolean).join(' · '),
            ),
          })
        }
      })
    })
  }

  if (selectedItem.type === 'game' || selectedItem.type === 'field-research') {
    const generatedSkillXpReward =
      getGeneratedSkillXpRewardPreview(selectedItem)
    if (generatedSkillXpReward) {
      rewardItems.push({
        ...generatedSkillXpReward,
        subLabel: isEndlessMode && !(selectedItem.originalData as any).settings?.scoreRewards
          ? 'Score milestone reached'
          : 'Completion reward',
      })
    }
  }

  if (selectedItem.type === 'field-research') {
    const fieldObservationItemDrops =
      selectedItem.originalData.settings?.itemDrops || []
    fieldObservationItemDrops.forEach((drop: any) => {
      const reward = drop.reward || {
        type: 'item',
        targetId: drop.itemId,
        quantity: drop.quantity || 1,
        dropChance: drop.dropChance,
        secret: drop.secret,
        requirements: drop.requirements,
      }

      if (shouldHideExploreRewardPreview(selectedItem, reward)) return

      const mappedReward = mapRewardToDisplayItem(reward, {
        completedTasks: completedTasks.map((t) => t.taskId),
        getTaskDef: getTaskById,
        checkRequirements: (reqs: any) =>
          !reqs ||
          reqs.length === 0 ||
          reqs.every((req: any) =>
            checkRequirement(userData, req, {
              category: selectedItem.category,
              subCategory: selectedItem.subCategory,
            }),
          ),
        contentId: selectedItem.id,
        getRequirementProgress: (requirement: any) =>
          getRequirementProgress(userData, requirement, {
            category: selectedItem.category,
            subCategory: selectedItem.subCategory,
          }),
        userInventory,
        user: userData.user,
        activeCompanionFormId,
        showLockedSecretReward: true,
      })

      if (mappedReward) {
        rewardItems.push({
          ...mappedReward,
          subLabel:
            mappedReward.subLabel ||
            (drop.secret ? 'Secret Reward' : `${drop.dropChance}%`),
        })
      }
    })
  }

  if (
    selectedItem.type === 'game' &&
    selectedItem.originalData.gameType === 'prize-wheel'
  ) {
    const prizeChances = new Map<string, { reward: any; percentage: number }>()

    for (const slot of selectedItem.originalData.settings?.slots || []) {
      for (const reward of slot.rewards || []) {
        const key = prizeRewardKey(reward)
        const existing = prizeChances.get(key)
        prizeChances.set(key, {
          reward,
          percentage: (existing?.percentage || 0) + (slot.percentage || 0),
        })
      }
    }

    for (const { reward, percentage } of prizeChances.values()) {
      const mappedReward = mapRewardToDisplayItem(
        {
          ...reward,
          dropChance: undefined,
        },
        {
          completedTasks: completedTasks.map((t) => t.taskId),
          getTaskDef: getTaskById,
          checkRequirements: (reqs: any) =>
            !reqs ||
            reqs.length === 0 ||
            reqs.every((req: any) =>
              checkRequirement(userData, req, {
                category: selectedItem.category,
                subCategory: selectedItem.subCategory,
              }),
            ),
          userInventory,
          user: userData.user,
          activeCompanionFormId,
        },
      )

      if (mappedReward) {
        rewardItems.push({
          ...mappedReward,
          subLabel: `${formatPercent(percentage)} Prize Chance`,
        })
      }
    }
  }

  if (
    selectedItem.type === 'game' &&
    selectedItem.originalData.gameType === 'fishing'
  ) {
    const fishingGame = selectedItem.originalData as FishingGameConfig

    for (const [rodType, rodConfig] of Object.entries(
      fishingGame.settings.rods,
    )) {
      if (!rodConfig) continue
      const activityLabel = fishingGame.settings.gatheringMode === 'headbutt'
        ? 'Headbutt'
        : rodLabels[rodType] || rodType

      const itemPool = getAuthoredFishingItemRewards(rodConfig)
      let secretRewardAdded = false

      for (const entry of itemPool) {
        if (!entry.itemId) continue
        const item = getItemById(entry.itemId)
        const isUnclaimedUnique =
          !!item?.unique && (userInventory[item.id] || 0) <= 0

        if (entry.secret) {
          if (!isUnclaimedUnique) continue
          if (secretRewardAdded) continue
          secretRewardAdded = true
          rewardItems.push({
            icon: <SecretPokemonIcon className="h-8 w-8" />,
            label: '???',
            subLabel: `${activityLabel} Secret Reward`,
          })
          continue
        }

        if (!isUnclaimedUnique) continue

        rewardItems.push({
          icon: (
            <ItemSprite
              itemId={entry.itemId}
              alt={item?.name || 'Item'}
              width={32}
              height={32}
              className="w-10 h-10 object-contain"
              normalizeVisibleBounds
            />
          ),
          label: item?.name || entry.itemId,
          subLabel: `${activityLabel} Item Drop`,
        })
      }
    }
  }

  return rewardItems
}

export function getTaskProgressForModal(
  selectedItem: any,
  userData: RequirementData,
): TaskProgressData | undefined {
  if (selectedItem?.type !== 'task') return undefined

  // Identify generated daily tasks
  const isGeneratedDaily = (userData.user as any).activeDailyTasks?.some(
    (t: any) => t.id === selectedItem.id,
  )

  if (!isGeneratedDaily) return undefined

  const { criteriaProgress } = getTaskProgress(
    userData,
    selectedItem.originalData,
  )

  if (criteriaProgress.length === 0) return undefined

  // Map the first criteria to the progress bar
  const mainCrit = criteriaProgress[0]
  const mapped = mapCriteriaToDisplayItem(mainCrit, {
    category: selectedItem.category,
    subCategory: selectedItem.subCategory,
    activeCompanion: userData.pokemon.find(
      (pokemon) => pokemon.isCompanion,
    ),
  })

  return {
    current: mainCrit.current || 0,
    max: mainCrit.count || 1,
    label: (mapped.label as string) || 'Task Progress',
  }
}

export function ActionButton({
  item,
  userData,
  loadingId,
  handleAction,
  handleCompleteVoyage,
  handleClaimExpeditionRewards,
  selectedActiveVoyage,
  isSelectedVoyageFinished,
  selectedActiveExpedition,
  completingTaskId,
}: any) {
  if (!item?.originalData) return null

  if (item.type === 'task') {
    const task = item.originalData
    const { isCompleted, criteriaMet } = getTaskProgress(userData, task)
    const requirementsMet =
      !task.requirements ||
      task.requirements.length === 0 ||
      task.requirements.every((requirement: any) =>
        checkRequirement(userData, requirement, {
          category: task.category,
          subCategory: task.subCategory,
        }),
      )
    const existingCompletion = (userData.completedTasks || []).find(
      (t: any) => t.taskId === task.id,
    )
    const isDone = !!existingCompletion

    const canReadBeforeMeetingCriteria =
      !!task.enterModalUnmetCriteriaText && !!task.enterModal?.length
    const canStart = requirementsMet && (criteriaMet || canReadBeforeMeetingCriteria)
    let canComplete = false
    if (task.category === 'Daily') {
      canComplete = canStart && !isCompleted
    } else if (task.repeatable) {
      canComplete = canStart
    } else {
      canComplete = canStart && !isDone
    }

    if (task.completionTrigger === 'auto') canComplete = false

    const consumePokemonCriteria = task.criteria?.filter(
      (c: any) => c.type === 'pokemon_owned' && c.consume,
    )
    const needsSelection =
      consumePokemonCriteria && consumePokemonCriteria.length > 0
    const totalRequired = consumePokemonCriteria?.reduce(
      (sum: number, c: any) => sum + (c.count || 1),
      0,
    )

    if (!canComplete) return null

    if (needsSelection) {
      const isSelectionComplete =
        (item.selectedPokemonIds?.length || 0) === totalRequired
      return (
        <Button
          onClick={() =>
            item.handleConfirmTaskWithSelection(task, totalRequired)
          }
          disabled={!isSelectionComplete || completingTaskId === task.id}
          aria-busy={completingTaskId === task.id}
          aria-label={`Confirm selection for ${task.title || task.name || 'task'} (${item.selectedPokemonIds?.length || 0} of ${totalRequired})`}
          className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
        >
          {completingTaskId === task.id ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
          ) : (
            <Check className="mr-2 h-4 w-4 text-game-cream" />
          )}
          Confirm Selection ({item.selectedPokemonIds?.length || 0} /{' '}
          {totalRequired})
        </Button>
      )
    }

    return (
      <Button
        onClick={() => handleAction(item)}
        disabled={completingTaskId === task.id}
        aria-busy={completingTaskId === task.id}
        aria-label={task.completeButtonText || 'Complete task'}
        className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong [&_svg]:!text-game-cream"
      >
        {completingTaskId === task.id ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
        ) : (
          <Check className="mr-2 h-4 w-4 text-game-cream" />
        )}
        {task.completeButtonText || 'Complete Task'}
      </Button>
    )
  }

  const criteriaMet =
    !item.criteria ||
    item.criteria.length === 0 ||
    item.criteria.every((c: any) =>
      checkRequirement(userData, c, {
        category: item.category,
        subCategory: item.subCategory,
      }),
    )

  const tcgBattleCost =
    item.type === 'game' && item.originalData.gameType === 'tcg-battle'
      ? item.originalData.settings?.cost
      : undefined
  const tcgBattleBalance = tcgBattleCost
    ? ((userData.currency as Record<string, number | null | undefined> | undefined)?.[
        tcgBattleCost.currencyType
      ] ??
      (userData.user as any).currency?.[tcgBattleCost.currencyType] ??
      0)
    : 0
  const canAffordTcgBattle =
    !tcgBattleCost || tcgBattleBalance >= tcgBattleCost.amount

  if (item.type === 'voyage') {
    if (selectedActiveVoyage) {
      if (isSelectedVoyageFinished) {
        return (
          <Button
            onClick={() => handleCompleteVoyage(item.id)}
            disabled={loadingId === item.id}
            aria-busy={loadingId === item.id}
            aria-label={`Check results for ${item.name || 'voyage'}`}
            className="min-h-11 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
          >
            {loadingId === item.id ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="w-4 h-4 mr-2" />
            )}
            Check Results
          </Button>
        )
      }
      return (
        <div className="flex w-full items-center justify-center gap-2 rounded border border-game-moss/35 bg-game-moss/10 p-2 font-mono text-game-moss-strong">
          {/* VoyageCountdown component is not imported here, assumes rendered elsewhere or simple text */}
          <span>Voyage in Progress</span>
        </div>
      )
    }
    return (
      <Button
        onClick={() => handleAction(item)}
        disabled={loadingId === item.id || !criteriaMet}
        aria-busy={loadingId === item.id}
        aria-label={`Begin ${item.name || 'voyage'}`}
        className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
      >
        Begin Voyage
      </Button>
    )
  }

  if (item.type === 'expedition') {
    const activeExpedition =
      selectedActiveExpedition || (userData as any).activeExpedition
    const expeditionLabel = getExpeditionDisplayName(item)
    const hasOtherExpedition =
      activeExpedition &&
      activeExpedition.expeditionId !== item.id &&
      (activeExpedition.status === 'active' ||
        activeExpedition.status === 'ready_to_claim')

    if (activeExpedition && activeExpedition.expeditionId === item.id) {
      if (activeExpedition.status === 'ready_to_claim') {
        return (
          <Button
            onClick={() => handleClaimExpeditionRewards(item.id)}
            disabled={loadingId === item.id}
            aria-busy={loadingId === item.id}
            aria-label={`Claim ${expeditionLabel} rewards`}
            className="min-h-11 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
          >
            {loadingId === item.id ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="w-4 h-4 mr-2" />
            )}
            Claim {expeditionLabel} Rewards
          </Button>
        )
      }

      const currentStep =
        activeExpedition.steps?.[activeExpedition.currentStepIndex]
      const currentStepType = currentStep?.type || 'activity'

      return (
        <Button
          onClick={() => handleAction(item)}
          disabled={
            loadingId === item.id ||
            currentStepType === 'branch_choice' ||
            currentStepType === 'result_branch'
          }
          aria-busy={loadingId === item.id}
          aria-label={`Continue ${expeditionLabel}`}
          className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
        >
          {loadingId === item.id ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
          ) : (
            <Check className="mr-2 h-4 w-4 text-game-cream" />
          )}
          Continue {expeditionLabel}
        </Button>
      )
    }

    return (
      <Button
        onClick={() => handleAction(item)}
        disabled={loadingId === item.id || !criteriaMet || hasOtherExpedition}
        aria-busy={loadingId === item.id}
        aria-label={
          hasOtherExpedition
            ? `Another ${expeditionLabel} is active`
            : `Begin ${expeditionLabel}`
        }
        className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
      >
        {loadingId === item.id && (
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
        )}
        {!loadingId && <Check className="mr-2 h-4 w-4 text-game-cream" />}
        {hasOtherExpedition
          ? `Another ${expeditionLabel} Is Active`
          : (item.originalData as any)?.buttonText ||
            `Begin ${expeditionLabel}`}
      </Button>
    )
  }

  if (item.type === 'vs-seeker') {
    const selectedLevel = item.vsSeekerLevel || item.originalData.levelCap || 20
    const selectedDifficulty = item.vsSeekerDifficulty || 1

    return (
      <Button
        onClick={() =>
          handleAction({
            ...item,
            vsSeekerLevel: selectedLevel,
            vsSeekerDifficulty: selectedDifficulty,
          })
        }
        disabled={loadingId === item.id}
        aria-busy={loadingId === item.id}
        aria-label={`Start level ${selectedLevel}, difficulty ${selectedDifficulty} VS Seeker rematch`}
        className="min-h-11 w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong [&_svg]:!text-game-cream"
      >
        {loadingId === item.id ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
        ) : (
          getTypeIcon(item)
        )}
        Start Level {selectedLevel} Rematch
      </Button>
    )
  }

  const ringSelection = item.originalData?.gameType === 'ring-battle' ? item.originalData.settings?.ringBattle?.rosterSelection : undefined
  const isBoxFull = item.originalData?.gameType !== 'tower-defence' && item.originalData?.gameType !== 'ring-battle' && item.originalData?.gameType !== 'auto-chess' && userData.pokemon.length >= (userData.user.maxPokemon || 50)
  const isEncounterType =
    item.type === 'location' ||
    item.type === 'game' ||
    item.type === 'field-research'
  const isDisabled =
    loadingId === item.id ||
    !criteriaMet ||
    !canAffordTcgBattle ||
    (isBoxFull && isEncounterType)

  const consumePokemonCriteria = item.originalData.criteria?.filter(
    (c: any) => c.type === 'pokemon_owned' && c.consume,
  )
  const needsSelection = Boolean(ringSelection || consumePokemonCriteria?.length)
  const totalRequired = ringSelection?.count ?? consumePokemonCriteria?.reduce(
    (sum: number, c: any) => sum + (c.count || 1),
    0,
  )

  if (needsSelection) {
    const isSelectionComplete =
      (item.selectedPokemonIds?.length || 0) === totalRequired
    return (
      <Button
        onClick={() =>
          item.handleConfirmEncounterWithSelection(
            {
              ...item.originalData,
              selectedEncounterItemId: item.selectedEncounterItemId,
            },
            totalRequired,
            item.type,
          )
        }
        disabled={!isSelectionComplete || loadingId === item.id || (Boolean(ringSelection) && !criteriaMet)}
        className="w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
      >
        {loadingId === item.id ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
        ) : (
          ringSelection?.figures ? null : getTypeIcon(item)
        )}
        {ringSelection?.consume ? 'Consume & Start' : ringSelection?.figures ? 'Start Rumble' : 'Confirm & Start'} ({item.selectedPokemonIds?.length || 0} /{' '}
        {totalRequired})
      </Button>
    )
  }

  return (
    <Button
      onClick={() => handleAction(item)}
      disabled={isDisabled}
      className="w-full border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong [&_svg]:!text-game-cream"
    >
      {loadingId === item.id && (
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-game-cream" />
      )}
      {!loadingId && getTypeIcon(item)}
      <span className="ml-2">
        {isBoxFull && isEncounterType
          ? 'Box Full'
          : item.type === 'shop'
            ? 'Visit Shop'
            : item.type === 'battle'
              ? 'Start Battle'
              : item.type === 'location'
                ? 'Explore'
                : item.type === 'field-research'
                  ? 'Study'
                  : item.type === 'game'
                    ? 'Start Game'
                    : 'Start'}
      </span>
    </Button>
  )
}

export function ExploreModalContent({ item, userData, loadingId }: ModalHelperProps) {
  const pokedexByFormId = useMemo(
    () =>
      new Map(
        (userData.pokedex || []).map((entry: any) => [entry.formId, entry]),
      ),
    [userData.pokedex],
  )
  const inventoryByItemId = useMemo(
    () =>
      new Map(
        (
          ((userData as any).inventory || []) as {
            itemId: string
            quantity: number
          }[]
        ).map((entry) => [entry.itemId, entry.quantity]),
      ),
    [userData],
  )
  const [expandedLockedEncounterKey, setExpandedLockedEncounterKey] = useState<
    string | null
  >(null)

  const getAvailableEncounterItemChoices = (forCatch: boolean): EncounterItemChoice[] =>
    items
      .filter(forCatch ? isCatchEncounterSpawnItem : isEncounterSpawnItem)
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        description: entry.description,
        quantity: inventoryByItemId.get(entry.id) || 0,
        item: entry,
      }))
      .filter(
        (entry) =>
          entry.quantity > 0 &&
          canUseItemWithSkillRequirements(
            entry.item,
            (userData.user as any).skills,
          ),
      )
      .map(({ item, ...choice }) => ({
        ...choice,
        category: item.effects?.encounterNature ? 'Herbs' : isRepelItemId(item.id) ? 'Repels' : 'Lures',
      }))

  if (!item) return null

  if (item.type === 'expedition') {
    const activeRun =
      item.activeExpeditionRun || (userData as any).activeExpedition
    const steps = activeRun?.steps || []
    const expeditionLabel = getExpeditionDisplayName(item)
    const expeditionLabelLower = expeditionLabel.toLowerCase()

    return (
      <div className="space-y-4 mt-6">
        <SectionDivider>
          {isChronicleExploreItem(item) ? 'Chronicle Path' : 'Expedition Path'}
        </SectionDivider>

        {steps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-game-border bg-game-surface-raised p-4 text-sm text-game-muted">
            Path will be generated when the {expeditionLabelLower} starts.
          </div>
        ) : (
          <div className="space-y-2">
            {steps.map((step: any, index: number) => {
              const isCurrent =
                activeRun?.status === 'active' &&
                index === activeRun.currentStepIndex
              const isDone = step.status === 'completed'
              const isSecret = !!step.secret && !isDone && !isCurrent

              return (
                <div
                  key={`${step.stepId}-${index}`}
                  className={cn(
                    'rounded-xl border px-3 py-2 flex items-center justify-between',
                    isDone
                      ? 'border-game-moss/40 bg-game-moss/10'
                      : isCurrent
                        ? 'border-game-ochre/40 bg-game-ochre/10'
                        : 'border-game-border bg-game-surface-raised',
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-wider text-game-muted">
                      {step.activityType || 'activity'}
                    </div>
                    <div className="truncate font-semibold text-game-ink">
                      {step.activityName}
                    </div>
                  </div>

                  {isDone ? (
                    <CheckCircle className="h-4 w-4 shrink-0 text-game-moss" />
                  ) : isCurrent ? (
                    <CircleDot className="w-4 h-4 text-game-ochre shrink-0" />
                  ) : isSecret ? (
                    <SecretPokemonIcon className="h-4 w-4" />
                  ) : (
                    <HelpCircle className="h-4 w-4 shrink-0 text-game-muted" />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  if (item.type === 'vs-seeker') {
    const levels = item.vsSeekerLevelOptions || [item.originalData.levelCap || 20]
    const difficulties = item.vsSeekerDifficultyOptions || [1, 2, 3, 4, 5]
    const selectedLevel = item.vsSeekerLevel || levels[levels.length - 1]
    const selectedDifficulty = item.vsSeekerDifficulty || difficulties[0]
    const difficultySettings =
      getVsSeekerDifficultySettings(selectedDifficulty)
    const ivRange = `${Math.max(0, difficultySettings.ivTarget - 3)}–${Math.min(31, difficultySettings.ivTarget + 3)}`

    return (
      <div className="mt-6 space-y-5">
        <SectionDivider>Rematch Setup</SectionDivider>

        <div className="space-y-3 rounded-md border border-game-border bg-game-surface-raised p-4">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="vs-seeker-level"
              className="text-sm font-bold text-game-ink"
            >
              Trainer level
            </label>
            <span className="font-mono text-sm font-bold text-game-clay-strong">
              {selectedLevel}
            </span>
          </div>
          <input
            id="vs-seeker-level"
            type="range"
            min={levels[0]}
            max={levels[levels.length - 1]}
            step={5}
            value={selectedLevel}
            onChange={(event) =>
              item.setVsSeekerLevel(Number(event.target.value))
            }
            aria-label="VS Seeker trainer level"
            aria-valuetext={`Level ${selectedLevel}`}
            className="w-full accent-game-charcoal"
          />
          <div className="flex justify-between text-xs text-game-muted">
            <span>Level {levels[0]}</span>
            <span>Level {levels[levels.length - 1]}</span>
          </div>
        </div>

        <div className="space-y-3 rounded-md border border-game-border bg-game-surface-raised p-4">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="vs-seeker-difficulty"
              className="text-sm font-bold text-game-ink"
            >
              Difficulty
            </label>
            <span className="text-right text-sm font-bold text-game-clay-strong">
              {difficultySettings.label}
              <span className="ml-2 font-mono text-xs text-game-muted">
                ×{difficultySettings.payoutMultiplier.toFixed(1)} payout
              </span>
            </span>
          </div>
          <input
            id="vs-seeker-difficulty"
            type="range"
            min={difficulties[0]}
            max={difficulties[difficulties.length - 1]}
            step={1}
            value={selectedDifficulty}
            onChange={(event) =>
              item.setVsSeekerDifficulty(Number(event.target.value))
            }
            aria-label="VS Seeker difficulty"
            aria-valuetext={`${difficultySettings.label}, IV range ${ivRange}, ${difficultySettings.evBudget} EV budget, ${difficultySettings.aiProfile} AI`}
            className="w-full accent-game-charcoal"
          />
          <div className="flex justify-between text-xs text-game-muted">
            <span>{getVsSeekerDifficultySettings(difficulties[0]).label}</span>
            <span>
              {getVsSeekerDifficultySettings(
                difficulties[difficulties.length - 1],
              ).label}
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (item.type === 'game' && item.originalData.gameType === 'fishing') {
    const fishingGame = item.originalData as FishingGameConfig
    const rodEntries = Object.entries(fishingGame.settings.rods).filter(
      ([, rodConfig]) => Boolean(rodConfig?.encounters?.entries?.length),
    )
    if (rodEntries.length === 0) return null

    return (
      <div className="space-y-6 mt-6">
        {rodEntries.map(([rodType, rodConfig]) => (
          <div key={rodType} className="space-y-4">
            <SectionDivider>
              {fishingGame.settings.gatheringMode === 'headbutt'
                ? 'Tree Pokémon'
                : rodLabels[rodType] || rodType}
            </SectionDivider>
            <div className="flex gap-3 overflow-x-auto pb-6 pt-2 custom-scrollbar px-1">
              {rodConfig!.encounters.entries.map((enc: any, i: number) => {
                const formId = getEncounterFormId(enc)
                if (!formId) return null

                const pokedexEntry = pokedexByFormId.get(formId)
                const isCaught = pokedexEntry?.caught
                const isSeen = pokedexEntry?.seen

                return (
                  <div
                    key={`${rodType}-${formId}-${i}`}
                    className="flex h-20 w-20 shrink-0 items-center justify-center"
                    title={
                      isCaught
                        ? 'Caught Pokemon'
                        : isSeen
                          ? 'Seen Pokemon'
                          : 'Unseen Pokemon'
                    }
                  >
                    <PokemonSpritePreview
                      formId={formId}
                      isCaught={isCaught}
                      isSeen={isSeen}
                      alt="Fishing encounter"
                    />
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (
    item.type === 'game' &&
    item.originalData.gameType === 'surf' &&
    item.originalData.settings?.mode === 'catch'
  ) {
    const encounters = item.originalData.settings.pokemonPool || []
    const uniqueEncounters = Array.from(
      new Map(
        encounters
          .map((encounter: any) => {
            const formId = getEncounterFormId(encounter)
            return formId ? [formId, encounter] : null
          })
          .filter((entry: any): entry is [string, any] => entry !== null),
      ).values(),
    )

    if (uniqueEncounters.length === 0) return null

    return (
      <div className="mt-6 space-y-4">
        <SectionDivider>Possible Encounters</SectionDivider>
        <div
          className="flex gap-3 overflow-x-auto px-1 pb-6 pt-2 custom-scrollbar"
        >
          {uniqueEncounters.map((encounter: any, index) => {
            const formId = getEncounterFormId(encounter)!
            const pokedexEntry = pokedexByFormId.get(formId)
            const pokemon =
              getPokemonForm(formId) || getPokemonSpecies(encounter.speciesId)
            const isCaught = pokedexEntry?.caught
            const isSeen = pokedexEntry?.seen

            return (
              <div
                key={`${formId}-${index}`}
                className="flex h-20 w-20 shrink-0 items-center justify-center"
                title={
                  isCaught
                    ? `${pokemon?.name || 'Pokémon'} caught`
                    : isSeen
                      ? `${pokemon?.name || 'Pokémon'} seen`
                      : 'Unseen Pokémon'
                }
              >
                <PokemonSpritePreview
                  formId={formId}
                  isCaught={isCaught}
                  isSeen={isSeen}
                  alt={pokemon?.name || 'Surf encounter'}
                />
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Share the encounter strip and locked previews across catching, wild battles and Study.
  const isWildBattle = item.type === 'battle' && item.originalData.isWildBattle
  const isObservation = item.type === 'field-research' && item.originalData.gameType === 'field-observation'
  if (item.type === 'location' || isWildBattle || isObservation) {
    const encounters = isWildBattle ? item.originalData.enemyTeam
      : isObservation ? (item.originalData.settings as FieldObservationSettings).pokemonPool.filter(({ weight }) => weight > 0)
      : item.originalData.encounters
    if (!encounters || encounters.length === 0) return null

    const activity = item.originalData
    const supportsEncounterItems = !isObservation && !activity.isRandomEvent && !activity.expeditionOnly &&
      (isWildBattle
        ? !item.isChallenge && !isChronicleExploreItem(item) && !isExpeditionActivity('battle', activity.id)
        : activity.encounterMode !== 'safari' && !activity.specialEncounter && !isExpeditionActivity('location', activity.id))
    const availableEncounterItems = supportsEncounterItems
      ? getAvailableEncounterItemChoices(item.type === 'location')
      : []
    const previewSlots: EncounterPreview[] = encounters
      .map((enc: any, index: number) => {
        const formId = getEncounterFormId(enc)
        if (!formId) return null

        const requirements = enc.requirements || []
        const isLocked = isEncounterRequirementLocked(
          requirements,
          userData,
          item.category,
          item.subCategory,
        )
        const isSecret = isLocked && hasSecretEncounterRequirement(enc)
        const pokedexEntry = pokedexByFormId.get(formId)
        const isCaught = !isLocked && pokedexEntry?.caught
        const isSeen = !isLocked && pokedexEntry?.seen

        return {
          key: `${item.id}-${index}`,
          formId,
          requirements,
          isLocked,
          isSecret,
          isCaught,
          isSeen,
        }
      })
      .filter(
        (preview: EncounterPreview | null): preview is EncounterPreview =>
          preview !== null,
      )
      .sort((a: EncounterPreview, b: EncounterPreview) => Number(a.isLocked) - Number(b.isLocked))
    // A form can use mutually exclusive slots to change its odds after a
    // milestone. Don't show the inactive slot as a second, locked Pokémon.
    const availableForms = new Set(previewSlots.filter((slot) => !slot.isLocked).map((slot) => slot.formId))
    const encounterPreviews = previewSlots.filter((slot) => !slot.isLocked || !availableForms.has(slot.formId))
    const selectedLockedEncounter = encounterPreviews.find(
      (preview: EncounterPreview) =>
        preview.key === expandedLockedEncounterKey && preview.isLocked,
    )
    const selectedLockedRequirements =
      selectedLockedEncounter && !selectedLockedEncounter.isSecret
        ? selectedLockedEncounter.requirements.map((requirement: any) => {
            const progress = getRequirementProgress(userData, requirement, {
              category: item.category,
              subCategory: item.subCategory,
            })

            return {
              ...mapCriteriaToDisplayItem(requirement, {
                category: item.category,
                subCategory: item.subCategory,
                activeCompanion: userData.pokemon.find(
                  (pokemon) => pokemon.isCompanion,
                ),
              }),
              completed: progress.completed,
              progress:
                progress.target > 1
                  ? {
                      current: progress.current,
                      max: progress.target,
                    }
                  : undefined,
            }
          })
        : []

    return (
      <div className="space-y-6 mt-6">
        {availableEncounterItems.length > 0 && (
          <div className="space-y-3">
            <SectionDivider>Encounter Item</SectionDivider>
            <EncounterItemPicker
              choices={availableEncounterItems}
              selectedItemId={item.selectedEncounterItemId}
              onSelect={item.setSelectedEncounterItemId}
            />
          </div>
        )}

        <div className="space-y-4">
          <SectionDivider>{item.type === 'location' ? 'Inhabitants' : 'Encounters'}</SectionDivider>
          <div className="flex gap-3 overflow-x-auto pb-6 pt-2 custom-scrollbar px-1">
            {encounterPreviews.map((encounter: EncounterPreview) => {
              const canShowRequirements =
                encounter.isLocked && !encounter.isSecret
              const isExpanded = expandedLockedEncounterKey === encounter.key

              const sprite = encounter.isSecret ? (
                <SecretPokemonIcon className="h-8 w-8" />
              ) : (
                <PokemonSpritePreview
                  formId={encounter.formId}
                  isCaught={encounter.isCaught}
                  isSeen={encounter.isSeen}
                  alt="Inhabitant"
                />
              )

              if (encounter.isLocked) {
                return (
                  <button
                    key={encounter.key}
                    type="button"
                    data-haptic-disabled="true"
                    aria-label={`${isExpanded ? 'Hide' : 'Show'} ${canShowRequirements ? 'requirements' : 'hidden requirements'} for inhabitant`}
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedLockedEncounterKey(
                        isExpanded ? null : encounter.key,
                      )
                    }
                    className="game-focus-ring flex h-20 w-20 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-75"
                  >
                    {sprite}
                  </button>
                )
              }

              return (
                <div
                  key={encounter.key}
                  className="flex h-20 w-20 shrink-0 items-center justify-center"
                  title={
                    encounter.isCaught
                      ? 'Caught Pokemon'
                      : encounter.isSeen
                        ? 'Seen Pokemon'
                        : 'Unseen Pokemon'
                  }
                >
                  {sprite}
                </div>
              )
            })}
          </div>

          {selectedLockedEncounter && (
            <div className="rounded-md border border-game-clay/35 bg-game-clay/10 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-game-clay-strong">
                <AlertCircle className="w-4 h-4" />
                Locked Encounter
              </div>

              {selectedLockedEncounter.isSecret ? (
                <div className="flex items-center gap-3 rounded-xl border border-game-clay/25 bg-game-surface-raised p-3 text-sm text-game-muted">
                  <SecretPokemonIcon className="h-5 w-5" />
                  Requirements are hidden.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedLockedRequirements.map(
                    (requirement: any, index: number) => (
                      <div
                        key={index}
                        className={cn(
                          'flex items-center gap-3 rounded-xl border bg-game-surface-raised p-3',
                          requirement.completed
                            ? 'border-game-moss/35 text-game-ink'
                            : 'border-game-clay/25 text-game-muted',
                        )}
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center text-game-clay-strong">
                          {requirement.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold">
                            {requirement.label}
                          </div>
                          {requirement.subLabel && (
                            <div className="truncate text-[10px] uppercase tracking-wider text-game-muted">
                              {requirement.subLabel}
                            </div>
                          )}
                        </div>
                        {requirement.completed && (
                          <Check className="h-4 w-4 text-game-moss" />
                        )}
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Show enemy team for battles
  if (item.type === 'battle' && item.originalData.enemyTeam) {
    const enemyTeam = item.originalData.enemyTeam
    if (!enemyTeam || enemyTeam.length === 0) return null

    return (
      <div className="space-y-6 mt-6">
        <SectionDivider>Enemy Team</SectionDivider>
        <div className="flex gap-3 overflow-x-auto pb-6 pt-2 custom-scrollbar px-1">
          {enemyTeam.map((member: any, i: number) => {
            const formId = getEncounterFormId(member)
            if (!formId) return null

            const pokedexEntry = pokedexByFormId.get(formId)
            const isCaught = pokedexEntry?.caught
            const isSeen = pokedexEntry?.seen
            const pokemon =
              getPokemonForm(formId) || getPokemonSpecies(member.speciesId)
            const hasSeen = Boolean(isSeen || isCaught)
            const displayName = hasSeen
              ? member.name || pokemon?.name || 'Pokemon'
              : '???'

            return (
              <div
                key={i}
                className={cn(
                  'group relative flex min-w-[100px] flex-shrink-0 flex-col items-center rounded-md border p-3 transition-colors',
                  hasSeen
                    ? 'border-game-border bg-game-surface-raised'
                    : 'border-game-border/70 bg-game-canvas opacity-80',
                )}
              >
                {/* Pokemon Sprite Container */}
                <div className="relative mb-1 flex h-16 w-16 items-center justify-center">
                  <PokemonSpritePreview
                    formId={formId}
                    isCaught={isCaught}
                    isSeen={isSeen}
                    alt="Pokemon"
                    size={64}
                  />
                </div>

                {/* Details */}
                <div className="w-full text-center">
                  <span
                    className={cn(
                      'text-[10px] font-black uppercase tracking-[0.08em] transition-colors truncate',
                      isSeen ? 'text-game-ink' : 'text-game-muted',
                    )}
                  >
                    {displayName}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Show pokemon selection for anything that consumes them
  const encounterData = item.originalData
  if (encounterData) {
    const ringSelection=encounterData.gameType==='ring-battle'?encounterData.settings?.ringBattle?.rosterSelection:undefined
    if (ringSelection?.figures) return <RumbleTeamPicker inventory={userData.inventory??[]} disabled={loadingId===encounterData.id || !(encounterData.criteria??[]).every((req:any)=>checkRequirement(userData,req,{category:encounterData.category,subCategory:encounterData.subCategory}))} selected={item.selectedPokemonIds||[]} count={ringSelection.count}
      onToggle={id=>item.togglePokemonSelection(id,ringSelection.count)}
      onQuick={ids=>item.handleConfirmEncounterWithSelection(encounterData,ringSelection.count,item.type,true,ids)}/>
    if (ringSelection) {
      const eligiblePokemon=userData.pokemon.filter(p=>isRingRosterEligible(p,ringSelection.consume))
      return <div className="space-y-4">
        <SectionDivider>ASSEMBLE TEAM</SectionDivider>
        {ringSelection.consume&&<div className="flex items-start gap-3 rounded-md border border-game-clay/35 bg-game-clay/10 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-game-clay-strong"/>
          <p className="text-[11px] font-medium leading-relaxed text-game-clay-strong">Selected Pokémon are permanently consumed when Ring Battle starts, even if you lose or leave.</p>
        </div>}
        <PokemonRosterCarousel eligiblePokemon={eligiblePokemon} selectedPokemonIds={item.selectedPokemonIds||[]}
          onToggle={id=>item.togglePokemonSelection(id,ringSelection.count)} renderDetails={p=>{const form=getPokemonForm(p.formId)||getPokemonSpecies(p.speciesId);return form?`${(form.weight/10).toFixed(1)} kg`:null}}/>
        {ringSelection.consume&&<Link className="text-xs font-bold underline text-game-moss-strong" href="/game/games/ring-battle">Resume an existing Ring Battle</Link>}
      </div>
    }
    const consumePokemonCriteria = encounterData.criteria?.filter(
      (c: any) => c.type === 'pokemon_owned' && c.consume,
    )

    if (consumePokemonCriteria && consumePokemonCriteria.length > 0) {
      const totalRequired = consumePokemonCriteria.reduce(
        (sum: number, c: any) => sum + (c.count || 1),
        0,
      )
      const eligiblePokemon = userData.pokemon.filter((p) => {
        if (encounterData.gameType === 'tower-defence') return isDefencePokemonEligible(p)
        if (p.locked || isFirstPartnerPokemon(p) || isPokemonReleaseLocked(p)) return false
        return consumePokemonCriteria.some((c: any) => {
          if (c.pokemonCriteria) return isPokemonEligible(p, c.pokemonCriteria)
          if (c.targetId) return p.speciesId === Number(c.targetId)
          return true
        })
      })

      if (encounterData.gameType === 'tower-defence') {
        return (
          <div className="space-y-4">
            <SectionDivider>ASSEMBLE TEAM</SectionDivider>
            <div className="flex items-start gap-3 rounded-md border border-game-clay/35 bg-game-clay/10 p-4">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-game-clay-strong" />
              <p className="text-[11px] font-medium leading-relaxed text-game-clay-strong">
                Caution: Selected Pokémon are permanently consumed when Defence starts.
                Make sure you want to part with them.
              </p>
            </div>
            <PokemonRosterCarousel
              eligiblePokemon={eligiblePokemon}
              selectedPokemonIds={item.selectedPokemonIds || []}
              onToggle={(id) => item.togglePokemonSelection(id, totalRequired)}
              renderDetails={(pokemon) => {
                const defender = getDefenceDefender(pokemon)
                if (!defender) return null
                return (
                  <span role="img" className="flex items-center justify-center gap-0.5" aria-label={`${defender.cost} energy`}>
                    <DefenceEnergyIcon size={12} />
                    {defender.cost}
                  </span>
                )
              }}
            />
            <Link className="text-xs font-bold underline text-game-moss-strong" href="/game/games/tower-defence">Resume an existing Defence run</Link>
          </div>
        )
      }

      return (
        <div className="space-y-6 mt-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SectionDivider>Selection Required</SectionDivider>

          <div className="flex items-start gap-3 rounded-md border border-game-danger/25 bg-game-danger/10 p-4">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-game-danger" />
            <p className="text-xs font-medium leading-relaxed text-game-danger">
              CAUTION: Pokemon handed over for this requirement are permanently
              consumed. Ensure you want to part with them.
            </p>
          </div>

          <PokemonSelectionList
            eligiblePokemon={eligiblePokemon}
            selectedPokemonIds={item.selectedPokemonIds || []}
            onToggle={(id) => item.togglePokemonSelection(id, totalRequired)}
            totalRequired={totalRequired}
          />
        </div>
      )
    }
  }

  return null
}

function RumbleTeamPicker({inventory,selected,onToggle,onQuick,count,disabled}:{inventory:RequirementData['inventory'];selected:string[];onToggle:(id:string)=>void;onQuick:(ids:string[])=>void;count:number;disabled:boolean}) {
  const [query,setQuery]=useState('')
  const owned=useMemo(()=>ownedRumbleFigures(inventory).sort((a,b)=>b.stars-a.stars||a.name.localeCompare(b.name)),[inventory])
  const filtered=owned.filter(f=>f.name.toLowerCase().includes(query.toLowerCase()))
  return <div className="space-y-3">
    <SectionDivider>RUMBLE TEAM</SectionDivider>
    <div className="grid gap-2" style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`}}>
      {Array.from({length:count},(_,i)=>{
        const f=owned.find(f=>f.id===selected[i])
        return <button key={i} type="button" disabled={!f} onClick={()=>f&&onToggle(f.id)} aria-label={f?`Remove ${f.name}`:`Empty slot ${i+1}`} className="flex h-24 flex-col items-center justify-center rounded-lg border border-dashed border-game-border bg-game-surface">
          {f?<><RumbleFigureSprite formId={f.formId} stars={f.stars} size={66} alt={f.name}/><span className="max-w-full truncate text-[10px] font-semibold">{f.name}</span></>:<span className="text-2xl text-game-muted">+</span>}
        </button>
      })}
    </div>
    {owned.length>=count?<Button type="button" variant="outline" disabled={disabled} className="w-full" onClick={()=>onQuick(quickRumbleTeam(owned,count))}>Quick Play</Button>:<p className="text-sm text-center text-game-muted">Collect {count} different Rumble Figures to play. Your Pokémon are never consumed.</p>}
    {owned.length===0?<Link href="/game/inventory" className="block text-center text-xs underline">Open your Rumble Packs in Inventory</Link>:<>
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a figure" aria-label="Find a figure" className="w-full rounded-lg border border-game-border bg-game-surface p-2 text-sm"/>
      <fieldset className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto p-1 min-w-0" aria-label="Owned Rumble Figures">
        {filtered.map(f=><button key={f.id} type="button" aria-pressed={selected.includes(f.id)} aria-label={`${selected.includes(f.id)?'Remove':'Select'} ${f.name}, ${f.stars} stars`} disabled={disabled||(selected.length>=count&&!selected.includes(f.id))} onClick={()=>onToggle(f.id)} className={cn('flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border p-1 text-center',selected.includes(f.id)?'border-game-moss bg-game-moss/15':'border-game-border bg-game-surface disabled:opacity-50')}>
          <RumbleFigureSprite formId={f.formId} stars={f.stars} size={64} alt={f.name}/>
          <span className="w-full truncate text-[10px] font-semibold">{f.name}</span>
        </button>)}
      </fieldset>
    </>}
  </div>
}
