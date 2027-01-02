import {
  BookOpen,
  Calendar,
  Clock,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  Cloudy,
  Compass,
  Fish,
  Flag,
  Hammer,
  Microscope,
  Search,
  ShoppingBag,
  Store,
  Star,
  Sun,
  Swords,
  ThermometerSun,
  Trophy,
  Users,
  Wind,
  Zap,
} from 'lucide-react'
import Image from 'next/image'
import type React from 'react'
import { MdCatchingPokemon } from 'react-icons/md'
import { RewardItem } from '@/components/game/reward-carousel'
import { SecretPokemonIcon } from '@/components/game/shared/SecretPokemonIcon'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { battles } from '@/data/battles'
import { getCurrency } from '@/data/currencies'
import { getGuild } from '@/data/guilds'
import { expeditions } from '@/data/expeditions'
import { fieldResearchGames, miniGames } from '@/data/games'
import { getItemById } from '@/data/items'
import { locations } from '@/data/locations'
import { getSkill } from '@/data/skills'
import { TaskCondition, tasks } from '@/data/tasks'
import type { TaskIcon } from '@/data/tasks/types'
import { getBanner, getIcon, getTitle } from '@/data/user'
import { isWeatherType, WEATHER_LABELS, type WeatherType } from '@/data/weather'
import {
  getPokemonForm,
  getPokemonSpecies,
} from '@/utilities/pokemon/pokedex'
import { getPokemonTypeIconUrlByName } from '@/utilities/pokemon/sprite-proxy'
import { getRegionTimeLabel } from '@/utilities/requirements'

const TASK_BY_ID = new Map(tasks.map((t) => [t.id, t]))
const BATTLE_BY_ID = new Map(battles.map((b) => [b.id, b]))
const LOCATION_BY_ID = new Map(locations.map((l) => [l.id, l]))
const MINI_GAME_BY_ID = new Map(miniGames.map((g) => [g.id, g]))
const FIELD_RESEARCH_BY_ID = new Map(fieldResearchGames.map((s) => [s.id, s]))
const EXPEDITION_BY_ID = new Map(expeditions.map((e) => [e.id, e]))

function countLabel(count: number): string {
  return count > 1 ? `${count}x ` : ''
}

function pluralize(word: string, count: number): string {
  return count === 1 ? word : `${word}s`
}

function pokemonNoun(count: number): string {
  return pluralize('Pokemon', count)
}

function getContentIcon(
  icon?: TaskIcon,
  fallback?: React.ReactNode,
): React.ReactNode {
  if (icon)
    return (
      <TaskIconDisplay
        icon={icon}
        className="w-7 h-7"
        normalizeVisibleBounds
      />
    )
  return fallback || <BookOpen className="w-5 h-5 text-game-moss-strong" />
}

function getLocationCatchTarget(location?: {
  encounters?: Array<{ speciesId: number }>
}) {
  const speciesIds = [
    ...new Set((location?.encounters || []).map((entry) => entry.speciesId)),
  ]
  if (speciesIds.length !== 1) return null
  return getPokemonSpecies(speciesIds[0])?.name || null
}

function getLocationPreposition(locationName?: string) {
  return locationName?.toLowerCase().startsWith('route ') ? 'on' : 'in'
}

function formatPowerName(powerType?: string) {
  const labels: Record<string, string> = {
    tera: 'Tera Power',
    mega: 'Mega Evolution',
    'z-move': 'Z-Move',
    dynamax: 'Dynamax',
    shout: 'Shout',
    victory: 'Victory Power',
    weather: 'Weather Control',
    circadian: 'Circadian Power',
  }
  return powerType ? labels[powerType] || powerType : 'Power'
}

function formatGameAction(gameType?: string): string {
  const labels: Record<string, string> = {
    silhouette: 'Identify',
    identify: 'Identify',
    snap: 'Photograph',
    cry: 'Complete',
    compare: 'Compare',
    'grid-puzzle': 'Solve',
    run: 'Run',
    flap: 'Score in',
    slots: 'Play',
    pachinko: 'Play',
    'prize-wheel': 'Spin',
    fishing: 'Fish',
    match3: 'Clear',
    spelling: 'Spell through',
    'sliding-puzzle': 'Solve',
    rhythm: 'Complete',
    'underground-mining': 'Mine in',
    'tcg-inspection': 'Inspect',
    'tcg-battle': 'Win',
    'field-observation': 'Study',
  }
  return gameType ? labels[gameType] || 'Complete' : 'Complete'
}

function getTcgSetCollectionLabel(setId?: string): string {
  if (!setId) return 'TCG Collection'

  const binder = getItemById(`binder-${setId}`)
  const binderSetName = binder?.name.match(/\((.+)\)$/)?.[1]
  return `${binderSetName || setId} Collection`
}

function getPokemonTraitLabel(criteria?: {
  shiny?: boolean
  isAlpha?: boolean
  isShadow?: boolean
  isRadiant?: boolean
}): string {
  if (!criteria) return ''
  const traits = []
  if (criteria.isAlpha) traits.push('Alpha')
  if (criteria.shiny) traits.push('Shiny')
  if (criteria.isShadow) traits.push('Shadow')
  if (criteria.isRadiant) traits.push('Radiant')
  return traits.length > 0 ? `${traits.join(' ')} ` : ''
}

function getPokemonOriginLabel(criteria?: {
  region?: string | string[]
  location?: string | string[]
  locationId?: string | string[]
}): string {
  if (!criteria) return ''
  const origins = []
  if (criteria.region) {
    const region = Array.isArray(criteria.region)
      ? criteria.region.join('/')
      : criteria.region
    origins.push(region)
  }
  if (criteria.location || criteria.locationId) {
    const location = criteria.location || criteria.locationId
    const locationLabel = Array.isArray(location)
      ? location.join('/')
      : location
    origins.push(locationLabel)
  }
  return origins.length > 0 ? ` from ${origins.join(' / ')}` : ''
}

function getWeatherIcon(weather: WeatherType): React.ReactNode {
  const className = 'w-5 h-5 text-game-moss-strong'
  switch (weather) {
    case 'harsh-sunlight':
      return <Sun className={className} />
    case 'extremely-harsh-sunlight':
      return <ThermometerSun className={className} />
    case 'rain':
      return <CloudRain className={className} />
    case 'heavy-rain':
      return <CloudRainWind className={className} />
    case 'thunderstorm':
      return <CloudLightning className={className} />
    case 'sandstorm':
      return <Wind className={className} />
    case 'hail':
      return <CloudHail className={className} />
    case 'snow':
    case 'snowstorm':
      return <CloudSnow className={className} />
    case 'fog':
      return <CloudFog className={className} />
    case 'strong-winds':
      return <Wind className={className} />
    case 'shadowy-aura':
      return <Cloudy className={className} />
    default:
      return <CloudSun className={className} />
  }
}

function getWeatherRequirementLabel(targetId: TaskCondition['targetId']): {
  icon: React.ReactNode
  label: string
} {
  const weatherIds = (Array.isArray(targetId) ? targetId : [targetId]).filter(
    isWeatherType,
  )
  const weather = weatherIds[0] || 'clear'
  return {
    icon: getWeatherIcon(weather),
    label:
      weatherIds.map((id) => WEATHER_LABELS[id]).join(' / ') ||
      WEATHER_LABELS.clear,
  }
}

export function mapCriteriaToDisplayItem(
  condition: TaskCondition,
  context: {
    category?: string
    subCategory?: string
    activeCompanion?: { formId?: string; speciesId: number } | null
  } = {},
): RewardItem {
  // Handle secret conditions
  if (condition.secret) {
    return {
      icon: <SecretPokemonIcon className="w-5 h-5" />,
      label: '???',
      subLabel: 'Secret Requirement',
    }
  }

  const count = condition.count || 1

  switch (condition.type) {
    case 'user_level':
    case 'skill_level': {
      const skillId = condition.targetId as string
      const skill = skillId ? getSkill(skillId) : undefined
      const skillName =
        skill?.name ||
        (skillId
          ? skillId.charAt(0).toUpperCase() + skillId.slice(1)
          : 'Trainer')

      return {
        icon: skill?.iconId ? (
          <Image
            src={`/fallback/skills/${skill.iconId}`}
            alt={skillName}
            width={20}
            height={20}
            className="w-5 h-5 object-contain"
          />
        ) : (
          <Star className="w-5 h-5 text-game-moss-strong" />
        ),
        label: skillId
          ? `Reach level ${count} as a ${skillName}`
          : `Reach Level ${count} ${skillName}`,
        subLabel: 'Skill Requirement',
      }
    }
    case 'guild_rank': {
      const guild = getGuild(String(condition.targetId || ''))
      return {
        icon: (
          <TaskIconDisplay
            icon={guild?.icon || { type: 'item', id: 'researchers-journal-page' }}
            className="h-5 w-5"
            normalizeVisibleBounds
          />
        ),
        label: `${guild?.name || 'Guild'} Rank ${count}`,
        subLabel: 'Guild rank requirement',
      }
    }
    case 'item_owned': {
      const itemId = Array.isArray(condition.targetId)
        ? condition.targetId[0]
        : condition.targetId?.toString() || ''
      const item = getItemById(itemId)
      const verb = condition.consume ? 'Hand Over' : 'Own'
      return {
        icon: itemId ? (
          <TaskIconDisplay
            icon={{ type: 'item', id: itemId }}
            className="w-6 h-6"
            normalizeVisibleBounds
          />
        ) : (
          <ShoppingBag className="w-5 h-5 text-game-moss-strong" />
        ),
        label: `${verb} ${countLabel(count)}${item?.name || 'Item'}`,
        subLabel: 'Item Required',
      }
    }
    case 'egg_owned':
      return {
        icon: <TaskIconDisplay icon={{ type: 'local', id: '/sprites/items/egg.avif' }} className="size-6" />,
        label: `${condition.consume ? 'Hand Over' : 'Own'} ${countLabel(count)}${pluralize('Egg', count)}`,
        subLabel: 'Egg Required',
      }
    case 'currency_owned': {
      const currencyId = condition.targetId?.toString() || ''
      const currency = getCurrency(currencyId)
      return {
        icon: currency?.iconId ? (
          <CurrencySprite
            currencyId={currencyId}
            alt={currency.name}
            className="w-6 h-6 object-contain"
            normalizeVisibleBounds
          />
        ) : (
          <div className="w-5 h-5 rounded-full bg-game-ochre" />
        ),
        label: `${condition.consume ? 'Hand Over' : 'Own'} ${countLabel(count)}${currency?.name || condition.targetId || 'Currency'}`,
        subLabel: 'Funds Required',
      }
    }
    case 'mom_bank_balance':
      return {
        icon: <CurrencySprite currencyId="pokedollars" className="size-6 object-contain" />,
        label: `Save at least ₽${count.toLocaleString()} at the Bank of M.O.M.`,
        subLabel: 'Savings Required',
      }
    case 'pokemon_owned': {
      const traitLabel = getPokemonTraitLabel(condition.pokemonCriteria)
      const originLabel = getPokemonOriginLabel(condition.pokemonCriteria)
      const verb = condition.consume ? 'Trade' : 'Own'
      // 1. Check for specific species requirement
      if (condition.pokemonCriteria?.speciesId || condition.targetId) {
        const speciesId =
          condition.pokemonCriteria?.speciesId || Number(condition.targetId)
        const species = getPokemonSpecies(speciesId)
        return {
          icon: (
            <TaskIconDisplay
              icon={{ type: 'pokemon', id: speciesId.toString() }}
              className="w-8 h-8"
              normalizeVisibleBounds
            />
          ),
          label: condition.label || `${verb} ${countLabel(count)}${traitLabel}${species?.name || 'Pokemon'}${originLabel}`,
          subLabel: 'Collection Requirement',
        }
      }

      // 2. Check for type requirement
      if (condition.pokemonCriteria?.type) {
        return {
          icon: <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
          label: `${verb} ${countLabel(count)}${traitLabel}${condition.pokemonCriteria.type}-type ${pokemonNoun(count)}${originLabel}`,
          subLabel: 'Collection Requirement',
        }
      }

      // 3. Fallback for generic Pokemon requirement
      return {
        icon: <MdCatchingPokemon className="w-5 h-5 text-game-muted" />,
        label: `${verb} ${countLabel(count)}${traitLabel}${pokemonNoun(count)}${originLabel}`,
        subLabel: 'Collection Requirement',
      }
    }
    case 'task_completed': {
      const task =
        typeof condition.targetId === 'string'
          ? TASK_BY_ID.get(condition.targetId)
          : undefined
      const verb = condition.inverse ? 'Do not complete' : 'Complete'
      return {
        icon: getContentIcon(task?.icon),
        label: `${verb} ${countLabel(count)}${task?.name || condition.targetId || 'Task'}`,
        subLabel: 'Task Requirement',
      }
    }
    case 'task_active': {
      const task =
        typeof condition.targetId === 'string'
          ? TASK_BY_ID.get(condition.targetId)
          : undefined
      return {
        icon: getContentIcon(task?.icon),
        label: `Start ${task?.name || condition.targetId || 'Task'}`,
        subLabel: 'Active Task',
      }
    }
    case 'time_range':
      return {
        icon: <Clock className="w-5 h-5 text-game-moss-strong" />,
        label: `${condition.timeRange?.start} - ${condition.timeRange?.end} ${getRegionTimeLabel(context.category)}`,
        subLabel: 'Available Time',
      }
    case 'weather': {
      const weatherRequirement = getWeatherRequirementLabel(condition.targetId)
      return {
        icon: weatherRequirement.icon,
        label: `${condition.inverse ? 'Not ' : ''}${weatherRequirement.label}`,
        subLabel: context.subCategory
          ? `${context.subCategory} Weather`
          : 'Weather',
      }
    }
    case 'date_range':
      return {
        icon: <Calendar className="w-5 h-5 text-game-moss-strong" />,
        label: `${condition.dateRange?.start} to ${condition.dateRange?.end}`,
        subLabel: 'Available Dates',
      }
    case 'battle_result': {
      const battle =
        typeof condition.targetId === 'string'
          ? BATTLE_BY_ID.get(condition.targetId)
          : undefined
      const isLoss = condition.battleStatus === 'loss'
      const action = isLoss ? 'Lose to' : 'Defeat'
      const target = battle?.isWildBattle
        ? `${count === 1 ? 'a Pokemon' : `${count} Pokemon`} on ${battle.name}`
        : `${battle?.name || 'Opponent'}${count > 1 ? ` ${count} times` : ''}`
      return {
        icon: getContentIcon(
          battle?.icon,
          <Swords className="w-5 h-5 text-game-moss-strong" />,
        ),
        label: isLoss ? `${action} ${target}` : `${action} ${target}`,
        subLabel: 'Battle Requirement',
      }
    }
    case 'location_catch_streak': {
      const location =
        typeof condition.targetId === 'string'
          ? LOCATION_BY_ID.get(condition.targetId)
          : undefined
      return {
        icon: getContentIcon(
          location?.icon,
          <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
        ),
        label: `Catch ${count} in a row ${getLocationPreposition(location?.name)} ${location?.name || 'this location'}`,
        subLabel: 'Catch Streak',
      }
    }
    case 'location_encounter_result': {
      const locationId = Array.isArray(condition.targetId)
        ? condition.targetId[0]
        : condition.targetId
      const location =
        typeof locationId === 'string'
          ? LOCATION_BY_ID.get(locationId)
          : undefined
      const catchTarget = getLocationCatchTarget(location)
      const target =
        catchTarget && count === 1
          ? catchTarget
          : catchTarget
            ? `${count} ${catchTarget}`
            : count === 1
              ? 'a Pokemon'
              : `${count} Pokemon`
      return {
        icon: getContentIcon(
          location?.icon,
          <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
        ),
        label:
          condition.battleStatus === 'loss'
            ? `Fail a catch ${getLocationPreposition(location?.name)} ${location?.name || 'Location'}`
            : `Catch ${target} ${getLocationPreposition(location?.name)} ${location?.name || 'Location'}`,
        subLabel: 'Catch Requirement',
      }
    }
    case 'game_result': {
      const game =
        typeof condition.targetId === 'string'
          ? MINI_GAME_BY_ID.get(condition.targetId)
          : undefined
      const action = formatGameAction((game as any)?.gameType)
      return {
        icon: getContentIcon(
          game?.icon,
          <Search className="w-5 h-5 text-game-moss-strong" />,
        ),
        label:
          condition.battleStatus === 'loss'
            ? `Fail ${countLabel(count)}${game?.name || 'Mini Game'}`
            : `${action} ${countLabel(count)}${game?.name || 'Mini Game'}`,
        subLabel: 'Mini Game Requirement',
      }
    }
    case 'field_research_result': {
      const study =
        typeof condition.targetId === 'string'
          ? FIELD_RESEARCH_BY_ID.get(condition.targetId)
          : undefined
      return {
        icon: getContentIcon(
          study?.icon,
          <Microscope className="w-5 h-5 text-game-moss-strong" />,
        ),
        label:
          condition.battleStatus === 'loss'
            ? `Fail ${countLabel(count)}${study?.name || 'Field Research'}`
            : `Research ${countLabel(count)}${study?.name || 'Field Research'}`,
        subLabel: 'Field Research Requirement',
      }
    }
    case 'expedition_result': {
      const expedition =
        typeof condition.targetId === 'string'
          ? EXPEDITION_BY_ID.get(condition.targetId)
          : undefined
      const statusLabel =
        condition.expeditionStatus === 'failed' ? 'Fail' : 'Complete'
      return {
        icon: getContentIcon(
          expedition?.icon,
          <Flag className="w-5 h-5 text-game-moss-strong" />,
        ),
        label: `${statusLabel} ${countLabel(count)}${expedition?.name || condition.targetId || 'Expedition'}`,
        subLabel: 'Expedition Requirement',
      }
    }
    case 'sketched_moves_total':
      return {
        icon: <TaskIconDisplay icon={{ type: 'pokemon', id: '235' }} className="w-8 h-8" normalizeVisibleBounds />,
        label: `Sketch ${count} different moves`,
        subLabel: 'Sketch Collection',
      }
    case 'pokedex_caught_total':
      return {
        icon: <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
        label: `Catch ${count} Pokemon`,
        subLabel: 'Pokedex Requirement',
      }
    case 'pokedex_seen_total':
      return {
        icon: <BookOpen className="w-5 h-5 text-game-moss-strong" />,
        label: `See ${count} Pokemon`,
        subLabel: 'Pokedex Requirement',
      }
    case 'pokedex_caught_specific': {
      const speciesId = Number(condition.targetId)
      const species = getPokemonSpecies(speciesId)
      return {
        icon: (
          <TaskIconDisplay
            icon={{ type: 'pokemon', id: speciesId.toString() }}
            className="w-8 h-8"
            normalizeVisibleBounds
          />
        ),
        label: `Catch ${countLabel(count)}${species?.name || 'Pokemon'}`,
        subLabel: 'Pokedex Requirement',
      }
    }
    case 'pokedex_seen_specific': {
      const speciesId = Number(condition.targetId)
      const species = getPokemonSpecies(speciesId)
      return {
        icon: (
          <TaskIconDisplay
            icon={{ type: 'pokemon', id: speciesId.toString() }}
            className="w-8 h-8 opacity-70"
            normalizeVisibleBounds
          />
        ),
        label: `See ${countLabel(count)}${species?.name || 'Pokemon'}`,
        subLabel: 'Pokedex Requirement',
      }
    }
    case 'card_collected_total':
      return {
        icon: (
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
        ),
        label: `Collect ${count} TCG Cards`,
        subLabel: 'Collection Requirement',
      }
    case 'card_collected_set':
      return {
        icon: (
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
        ),
        label: getTcgSetCollectionLabel(condition.targetId?.toString()),
        subLabel: 'Collection Requirement',
      }
    case 'card_collected_specific':
      return {
        icon: (
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
        ),
        label: `Collect ${countLabel(count)}${condition.targetId}`,
        subLabel: 'Collection Requirement',
      }
    case 'power_usage':
      return {
        icon: <Zap className="w-5 h-5 text-game-moss-strong" />,
        label: `Use ${formatPowerName(condition.powerType)} ${count} ${pluralize('time', count)}`,
        subLabel: 'Battle Requirement',
      }
    case 'total_evolutions':
      return {
        icon: <Zap className="w-5 h-5 text-game-moss-strong" />,
        label: `Evolve ${count} Pokemon`,
        subLabel: 'Evolution Requirement',
      }
    case 'voyage_completed':
      return {
        icon: <Flag className="w-5 h-5 text-game-moss-strong" />,
        label: condition.targetId
          ? `Complete ${countLabel(count)}${condition.targetId}`
          : `Complete ${count} ${pluralize('Voyage', count)}`,
        subLabel: 'Voyage Requirement',
      }
    case 'user_banner': {
      const bannerDef = getBanner(condition.targetId as string)
      return {
        icon: <ShoppingBag className="w-5 h-5 text-game-moss-strong" />,
        label: `Set Banner: ${bannerDef?.name || condition.targetId}`,
        subLabel: 'Profile Customization',
      }
    }
    case 'user_icon': {
      const iconDef = getIcon(condition.targetId as string)
      return {
        icon: <ShoppingBag className="w-5 h-5 text-game-moss-strong" />,
        label: `Set Icon: ${iconDef?.name || condition.targetId}`,
        subLabel: 'Profile Customization',
      }
    }
    case 'user_title': {
      const titleDef = getTitle(condition.targetId as string)
      return {
        icon: <Trophy className="w-5 h-5 text-game-moss-strong" />,
        label: `Set Title: ${titleDef?.name || condition.targetId}`,
        subLabel: 'Profile Customization',
      }
    }
    case 'title_owned': {
      const titleDef = getTitle(condition.targetId as string)
      return {
        icon: <Trophy className="w-5 h-5 text-game-moss-strong" />,
        label: `${condition.inverse ? 'Do not own' : 'Own'} Title: ${titleDef?.name || condition.targetId}`,
        subLabel: 'Profile Customization',
      }
    }
    case 'battle_team': {
      const check = condition.battleTeamCheck
      if (!check) {
        return {
          icon: <Users className="w-5 h-5 text-game-moss-strong" />,
          label: 'Battle Team Requirement',
          subLabel: 'Team Composition',
        }
      }

      const qty = check.qty || 1
      if (check.position === 'all') {
        const typeIcon = getPokemonTypeIconUrlByName(check.type)
        return {
          icon: typeIcon ? (
            <Image
              src={typeIcon}
              alt=""
              width={60}
              height={24}
              unoptimized
              className="h-5 w-auto object-contain"
            />
          ) : <Users className="w-5 h-5 text-game-moss-strong" />,
          label: condition.label || 'Every Pokémon on your Battle Team must qualify.',
          subLabel: 'Team Composition',
        }
      }
      const traitLabel = getPokemonTraitLabel(check)
      const originLabel = getPokemonOriginLabel(check)
      let description = `Put ${countLabel(qty)}${traitLabel}`

      // Add species/type info
      if (check.speciesId) {
        const species = getPokemonSpecies(check.speciesId)
        description += `${species?.name || 'Pokemon'}${originLabel}`
        return {
          icon: (
            <TaskIconDisplay
              icon={{ type: 'pokemon', id: check.speciesId.toString() }}
              className="w-8 h-8"
              normalizeVisibleBounds
            />
          ),
          label: `${description}${check.position !== 'any' ? ` in battle slot ${check.position}` : ' on your battle team'}`,
          subLabel: 'Team Composition',
        }
      } else if (check.type) {
        description += `${check.type}-type ${pokemonNoun(qty)}${originLabel}`
      } else {
        description += `${pokemonNoun(qty)}${originLabel}`
      }

      // Add position info if specific
      if (check.position !== 'any') {
        description += ` in battle slot ${check.position}`
      } else {
        description += ' on your battle team'
      }

      return {
        icon: <Users className="w-5 h-5 text-game-moss-strong" />,
        label: description,
        subLabel: 'Team Composition',
      }
    }
    case 'companion': {
      const check = condition.companionCheck
      const label = condition.label?.trim()
      const companionIcon = (
        <TaskIconDisplay
          icon={{
            type: 'pokemon',
            id: context.activeCompanion
              ? context.activeCompanion.formId ||
                String(context.activeCompanion.speciesId)
              : '201-question',
          }}
          className="w-8 h-8"
          normalizeVisibleBounds
        />
      )
      if (!check) {
        return {
          icon: companionIcon,
          label: label || 'Companion Requirement',
          subLabel: 'Active Companion',
        }
      }

      let description = 'Set'
      const traitLabel = getPokemonTraitLabel(check)
      const originLabel = getPokemonOriginLabel(check)

      // Add species/type info
      if (check.speciesId) {
        const species = getPokemonSpecies(check.speciesId)
        description += ` ${traitLabel}${species?.name || 'Pokemon'}${originLabel}`
        return {
          icon: (
            <TaskIconDisplay
              icon={{ type: 'pokemon', id: check.speciesId.toString() }}
              className="w-8 h-8"
              normalizeVisibleBounds
            />
          ),
          label: label || `${description} as your companion`,
          subLabel: 'Active Companion',
        }
      } else if (check.type) {
        description += ` ${check.isAlpha ? 'an' : 'a'} ${traitLabel}${check.type}-type Pokemon${originLabel}`
      } else {
        description += ` ${check.isAlpha ? 'an' : 'a'} ${traitLabel}Pokemon${originLabel}`
      }

      return {
        icon: companionIcon,
        label: label || `${description} as your companion`,
        subLabel: 'Active Companion',
      }
    }
    case 'research_level': {
      const formId = condition.targetId?.toString() || ''
      const formData = formId ? getPokemonForm(formId) : null
      return {
        icon: formId ? (
          <TaskIconDisplay
            icon={{ type: 'pokemon', id: formId }}
            className="w-8 h-8"
            normalizeVisibleBounds
          />
        ) : (
          <Search className="w-5 h-5 text-game-moss-strong" />
        ),
        label: `Reach Research Level ${count} with ${formData?.name || formId}`,
        subLabel: 'Research Requirement',
      }
    }
    case 'research_level_total': {
      const minLvl = condition.level || 1
      return {
        icon: <BookOpen className="w-5 h-5 text-game-moss-strong" />,
        label: `Research ${count} ${pluralize('form', count)} to level ${minLvl}+`,
        subLabel: 'Research Requirement',
      }
    }

    case 'total_battles_won': {
      return {
        icon: <Swords className="w-5 h-5 text-game-moss-strong" />,
        label: `Win ${count} total ${pluralize('battle', count)}`,
        subLabel: 'Battle Requirement',
      }
    }

    case 'daily_not_completed': {
      return {
        icon: <Calendar className="w-5 h-5 text-game-moss-strong" />,
        label: 'Daily Activity',
        subLabel: 'Once per day',
      }
    }

    // Explicit Daily Trackers
    case 'daily_catch': {
      let description = `Catch ${count}`
      if (condition.pokemonCriteria?.speciesId || condition.targetId) {
        const speciesId =
          condition.pokemonCriteria?.speciesId || Number(condition.targetId)
        const species = getPokemonSpecies(speciesId)
        description += ` ${species?.name || 'Pokemon'}`
      } else if (condition.pokemonCriteria?.type) {
        description += ` ${condition.pokemonCriteria.type} Type Pokemon`
      } else {
        description += ' Pokemon'
      }

      return {
        icon: <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
        label: description,
        subLabel: 'Target Practice',
      }
    }
    case 'daily_battle': {
      let label = `Win ${count}`
      if (condition.battleType === 'wild') {
        label = `Defeat ${count} wild ${pokemonNoun(count)}`
      } else if (condition.battleType === 'trainer') {
        label += ` trainer ${pluralize('battle', count)}`
      } else {
        label += ` ${pluralize('battle', count)}`
      }

      return {
        icon: <Swords className="w-5 h-5 text-game-moss-strong" />,
        label,
        subLabel: 'Combat Drill',
      }
    }
    case 'daily_card': {
      return {
        icon: (
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={24}
            height={24}
            className="w-6 h-6 object-contain"
          />
        ),
        label: `Collect ${count} Cards`,
        subLabel: 'TCG Discovery',
      }
    }
    case 'daily_crystalize': {
      return {
        icon: <Zap className="w-5 h-5 text-game-moss-strong" />,
        label: `Send ${count} duplicate ${pluralize('card', count)} to HQ`,
        subLabel: 'TCG Mastery',
      }
    }
    case 'daily_activity': {
      const kind = condition.dailyActivity?.kind
      const activityLabels: Record<
        string,
        { label: string; subLabel: string; icon: React.ReactNode }
      > = {
        catch: {
          label: `Catch ${count} ${pluralize('Pokemon', count)}`,
          subLabel: 'Field Research',
          icon: <MdCatchingPokemon className="w-5 h-5 text-game-moss-strong" />,
        },
        battle_win: {
          label: `Win ${count} ${pluralize('battle', count)}`,
          subLabel: 'Combat Drill',
          icon: <Swords className="w-5 h-5 text-game-moss-strong" />,
        },
        game_win: {
          label: `Complete ${count} mini-game ${pluralize('round', count)}`,
          subLabel: 'Mini Game Assignment',
          icon: <Trophy className="w-5 h-5 text-game-moss-strong" />,
        },
        field_research_win: {
          label: `Complete ${count} Field Research ${pluralize('study', count)}`,
          subLabel: 'Field Research Assignment',
          icon: <Microscope className="w-5 h-5 text-game-moss-strong" />,
        },
        fishing_catch: {
          label: `Catch ${count} ${pluralize('Pokemon', count)} while fishing`,
          subLabel: 'Fishing Assignment',
          icon: <Fish className="w-5 h-5 text-game-moss-strong" />,
        },
        craft_success: {
          label: `Complete ${count} successful ${pluralize('craft', count)}`,
          subLabel: 'Artisan Assignment',
          icon: <Hammer className="w-5 h-5 text-game-moss-strong" />,
        },
        shop_purchase: {
          label: `Make ${count} shop ${pluralize('purchase', count)}`,
          subLabel: 'Supply Run',
          icon: <Store className="w-5 h-5 text-game-moss-strong" />,
        },
        voyage_success: {
          label: `Complete ${count} successful ${pluralize('voyage', count)}`,
          subLabel: 'Expedition Assignment',
          icon: <Compass className="w-5 h-5 text-game-moss-strong" />,
        },
        card_collected: {
          label: `Collect ${count} ${pluralize('card', count)}`,
          subLabel: 'TCG Discovery',
          icon: (
            <Image
              src="/sprites/card.avif"
              alt="TCG Card"
              width={24}
              height={24}
              className="w-6 h-6 object-contain"
            />
          ),
        },
        card_crystalized: {
          label: `Send ${count} duplicate ${pluralize('card', count)} to HQ`,
          subLabel: 'TCG Mastery',
          icon: <Zap className="w-5 h-5 text-game-moss-strong" />,
        },
      }
      return (
        activityLabels[kind || ''] || {
          icon: <Calendar className="w-5 h-5 text-game-moss-strong" />,
          label: `Complete ${count} daily activities`,
          subLabel: 'Daily Challenge',
        }
      )
    }

    case 'kid_mode':
      return {
        icon: <Users className="w-5 h-5 text-game-moss-strong" />,
        label: condition.inverse ? 'Standard Mode' : 'Kid Mode',
        subLabel: 'Play Mode',
      }

    case 'rival_selected':
      return {
        icon: <Users className="w-5 h-5 text-game-moss-strong" />,
        label: 'Choose a rival',
        subLabel: 'Story Requirement',
      }

    case 'roll':
      return {
        icon: <Star className="w-5 h-5 text-game-ochre" />,
        label: 'Random event',
        subLabel: condition.count
          ? `1:${condition.count} chance`
          : 'Chance Encounter',
      }

    case 'any_of':
      return {
        icon: <BookOpen className="w-5 h-5 text-game-moss-strong" />,
        label: condition.label || 'Meet any listed requirement',
        subLabel: 'Alternative Requirement',
      }

    default:
      return {
        icon: <BookOpen className="w-5 h-5 text-game-moss-strong" />,
        label: 'Unknown Requirement',
        subLabel: 'Criteria',
      }
  }
}
