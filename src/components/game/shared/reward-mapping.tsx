import { isPokemonEvStat, POKEMON_EV_LABELS } from '@/utilities/pokemon/evs'
import {
  AlertCircle,
  Box,
  Coins,
  Heart,
  HelpCircle,
  Lock,
  Scroll,
  Star,
} from 'lucide-react'
import Image from 'next/image'
import React from 'react'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { SecretPokemonIcon } from '@/components/game/shared/SecretPokemonIcon'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Badge } from '@/components/ui/badge'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { ItemSprite } from '@/components/ui/item-sprite'
import { getCurrency } from '@/data/currencies'
import { getGuild } from '@/data/guilds'
import { getItemById } from '@/data/items'
import { getSkill } from '@/data/skills'
import type { Task } from '@/data/tasks/types'
import { getBanner, getIcon, getTitle } from '@/data/user'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { PokemonRaritySprite } from './PokemonRaritySprite'
import { resolvePokemonRarity } from '@/utilities/pokemon/rarity-effects'

const BACKGROUND_REWARD_SPRITE = '/sprites/items/forest-photo.avif'
const TITLE_REWARD_SPRITE = '/sprites/items/certificate.avif'

// Define a compatible Reward interface if the strict Payload type isn't easily available or too complex
// Based on usage in LocationList/TaskList: { type: string, targetId?: string, quantity?: number | {min, max}, label?: string, dropChance?: number }
export interface DisplayableReward {
  type: string
  targetId?: string | number
  quantity?: number | { min: number; max: number }
  label?: string
  dropChance?: number
  shiny?: boolean
  secret?: boolean
  requirements?: Array<{ type: string; [key: string]: unknown }>
  // Additional properties used in specific reward types
  pokemonData?: { shiny?: boolean; [key: string]: unknown }
  eggData?: { rarity?: string; [key: string]: unknown }
  skill?: string
  currencyType?: string
}

export interface RewardDisplayItem {
  label: string | React.ReactNode
  subLabel?: string
  icon: React.ReactNode
}

export interface RewardMappingContext {
  completedTasks?: string[] // IDs of completed tasks
  checkRequirements?: (requirements?: any[]) => boolean
  getTaskDef?: (taskId: string) => Task | undefined
  contentId?: string
  victoryLabel?: { singular: string; plural: string }
  getRequirementProgress?: (requirement: any) => {
    current: number
    target: number
    completed: boolean
  }
  showLockedSecretReward?: boolean
  userInventory?: Record<string, number>
  user?: any
  activeCompanionFormId?: string
}

export function mapRewardToDisplayItem(
  reward: DisplayableReward,
  context?: RewardMappingContext,
): RewardDisplayItem | null {
  const requirementsMet =
    !reward.requirements?.length ||
    !context?.checkRequirements ||
    context.checkRequirements(reward.requirements)

  if (
    reward.type !== 'task_complete' &&
    reward.requirements &&
    reward.requirements.length > 0 &&
    context?.checkRequirements &&
    !requirementsMet
  ) {
    if (reward.secret && context.showLockedSecretReward) {
      const itemDef =
        reward.type === 'item' && typeof reward.targetId === 'string'
          ? getItemById(reward.targetId)
          : undefined
      if (
        itemDef?.unique &&
        context.userInventory?.[itemDef.id] &&
        context.userInventory[itemDef.id] > 0
      ) {
        return null
      }

      return {
        icon: <SecretPokemonIcon className="w-6 h-6" />,
        label: 'Secret to Unlock',
        subLabel: 'Requirements not met',
      }
    }

    return null
  }

  let label: string | React.ReactNode = reward.label || reward.type
  let icon: React.ReactNode = <Box className="w-8 h-8 text-game-muted" />

  // By default show percentage, but some types might override this
  let subLabel = reward.dropChance ? `${reward.dropChance}%` : ''

  const formatQuantity = (q?: number | { min: number; max: number }) => {
    if (!q) return ''
    if (typeof q === 'number') return `x${q}`
    return `x${q.min}-${q.max}`
  }

  const quantityStr = formatQuantity(reward.quantity)

  switch (reward.type) {
    case 'egg': {
      label = reward.label || 'Pokemon Egg'
      if (quantityStr) label += ` ${quantityStr}`
      icon = (
        <PokemonRarityEggSprite
          rarity={reward.eggData?.rarity}
          alt={typeof label === 'string' ? label : 'Pokemon Egg'}
          className="h-8 w-8"
          sizes="32px"
        />
      )
      break
    }
    case 'item': {
      const itemDef =
        typeof reward.targetId === 'string'
          ? getItemById(reward.targetId)
          : undefined

      // Filter unique items if owned
      if (
        itemDef?.unique &&
        context?.userInventory?.[itemDef.id] &&
        context.userInventory[itemDef.id] > 0
      ) {
        return null
      }

      label = itemDef ? itemDef.name : (reward.targetId as string)
      if (quantityStr) label += ` ${quantityStr}`

      if (itemDef) {
        icon = (
          <div className="relative w-8 h-8">
            <ItemSprite
              itemId={itemDef.id}
              alt={label as string}
              className="object-contain pixelated"
              width={32}
              height={32}
              normalizeVisibleBounds
            />
          </div>
        )
      } else {
        icon = <Box className="w-6 h-6 text-game-moss-strong" />
      }
      break
    }
    case 'expedition_safari_balls': {
      label = 'Safari Ball'
      if (quantityStr) label += ` ${quantityStr}`
      icon = (
        <div className="relative w-8 h-8">
          <ItemSprite
            itemId="safari-ball"
            alt="Safari Ball"
            className="object-contain pixelated"
            width={32}
            height={32}
            normalizeVisibleBounds
          />
        </div>
      )
      subLabel = 'Added to this expedition'
      break
    }
    case 'expedition_lives': {
      label = 'Expedition lives restored'
      if (quantityStr) label += ` ${quantityStr}`
      icon = (
        <div className="relative w-8 h-8">
          <ItemSprite
            itemId="revive"
            alt="Expedition lives"
            className="object-contain pixelated"
            width={32}
            height={32}
            normalizeVisibleBounds
          />
        </div>
      )
      subLabel = 'Restores lost lives during this expedition'
      break
    }
    case 'pokemon': {
      // Look up pokemon data
      const targetId = reward.targetId || '1'
      const pokemon = getPokemonForm(targetId)
      const pokemonData = reward.pokemonData as
        | {
            rarity?: string
            shiny?: boolean
            isShadow?: boolean
            isRadiant?: boolean
          }
        | undefined

      const rarity = resolvePokemonRarity({
        rarity: pokemonData?.rarity,
        shiny: reward.shiny || pokemonData?.shiny,
        isShadow: pokemonData?.isShadow,
        isRadiant: pokemonData?.isRadiant,
      })
      const isShiny = rarity === 'shiny'

      if (pokemon) {
        label = pokemon.name
      } else {
        label = `Pokemon`
      }

      if (isShiny) {
        label = (
          <span className="flex items-center gap-1">
            <span>{label}</span>
            <Star className="w-3 h-3 text-game-ochre fill-game-ochre" />
          </span>
        )
      }

      icon = (
        <div className="relative w-8 h-8">
          <PokemonRaritySprite
            formId={targetId.toString()}
            view="front"
            rarity={rarity}
            alt="Pokemon"
            className="h-full w-full"
            normalizeVisibleBounds
          />
        </div>
      )
      break
    }
    case 'xp': {
      // Format: "50x Researcher XP"
      const lookupId = reward.targetId || reward.skill
      const skill = getSkill(lookupId as string)
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 0

      if (skill?.iconId) {
        label = `${qty}x ${skill.name} XP`
        if (skill.iconId.match(/\.(?:avif|png|webp|jpe?g)$/)) {
          icon = (
            <div className="relative w-8 h-8">
              <Image
                src={`/fallback/skills/${skill.iconId}`}
                alt={skill.name}
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
          )
        } else {
          icon = (
            <div className="relative w-8 h-8">
              <ItemSprite
                itemId={skill.iconId}
                alt={skill.name}
                className="object-contain pixelated"
                width={32}
                height={32}
                normalizeVisibleBounds
              />
            </div>
          )
        }
      } else {
        label = `${qty}x XP`
        icon = <Star className="w-6 h-6 text-game-ochre" />
      }
      break
    }
    case 'currency': {
      // Use targetId if present, otherwise try currencyType (common in older configs)
      const lookupId = reward.targetId || reward.currencyType
      const currency = getCurrency(lookupId as string)

      if (!currency) {
        if (process.env.NODE_ENV === 'development')
          console.warn('Currency not found for targetId:', reward.targetId)
      }

      label = currency ? `${currency.name}` : `Coins`
      if (quantityStr) label += ` ${quantityStr}`

      // Use local sprite for currency if iconId is available
      if (currency?.iconId) {
        icon = (
          <div className="relative w-8 h-8">
            <CurrencySprite
              currencyId={lookupId as string}
              alt={currency.name}
              className="object-contain pixelated"
              width={32}
              height={32}
              normalizeVisibleBounds
            />
          </div>
        )
      } else {
        icon = <Coins className="w-6 h-6 text-game-ochre" />
      }
      break
    }
    case 'guild_xp': {
      const guild = reward.targetId ? getGuild(String(reward.targetId)) : undefined
      label = `${guild?.name || 'Guild'} XP${quantityStr ? ` ${quantityStr}` : ''}`
      icon = (
        <div className="relative h-8 w-8">
          <ItemSprite
            itemId="researchers-journal-page"
            alt="Guild XP"
            className="object-contain pixelated"
            width={32}
            height={32}
            normalizeVisibleBounds
          />
        </div>
      )
      break
    }
    case 'guild_membership': {
      const guild = reward.targetId ? getGuild(String(reward.targetId)) : undefined
      label = `${guild?.name || 'Guild'} Membership`
      if (guild?.icon) {
        icon = (
          <TaskIconDisplay
            icon={guild.icon}
            className="h-8 w-8"
            normalizeVisibleBounds
          />
        )
      }
      break
    }
    case 'card': {
      label = `TCG Card${(typeof reward.quantity === 'number' && reward.quantity > 1) || typeof reward.quantity === 'object' ? '(s)' : ''}`
      if (quantityStr) label += ` ${quantityStr}`
      icon = (
        <div className="relative w-8 h-8">
          <Image
            src="/sprites/card.avif"
            alt="TCG Card"
            width={32}
            height={32}
            className="object-contain pixelated"
          />
        </div>
      )
      break
    }
    case 'task_complete': {
      // Logic: If task is completed, show name. Else "Secret to Unlock"
      // requires passing completed tasks to this function context
      const taskId = reward.targetId as string
      const taskDef = context?.getTaskDef?.(taskId)
      const isCompleted = context?.completedTasks?.includes(taskId)

      // Determine requirements status
      const requirementsToCheck = reward.requirements || taskDef?.requirements
      const isSecretUnlock = Boolean(reward.secret || taskDef?.secret)

      // If no checker provided, default to true
      const requirementsMet = context?.checkRequirements
        ? context.checkRequirements(requirementsToCheck)
        : true
      const unmetRequirements = requirementsToCheck?.filter(
        (requirement: any) =>
          context?.checkRequirements?.([requirement]) === false,
      )
      const unmetVictoryRequirements = unmetRequirements?.filter(
        (requirement: any) =>
          (requirement.type === 'game_result' ||
            requirement.type === 'field_research_result') &&
          String(requirement.targetId) === context?.contentId &&
          requirement.battleStatus !== 'loss' &&
          !requirement.inverse,
      )
      const remainingVictories =
        unmetRequirements?.length &&
        unmetVictoryRequirements?.length === unmetRequirements.length &&
        context?.getRequirementProgress
          ? Math.max(
              ...unmetVictoryRequirements.map((requirement: any) => {
                const progress = context.getRequirementProgress?.(requirement)
                return progress
                  ? Math.max(0, progress.target - progress.current)
                  : 0
              }),
            )
          : undefined

      if (isCompleted && taskDef && !taskDef.repeatable) {
        return null // Don't show rewards for completed tasks
      } else {
        // If not completed:
        if (requirementsMet) {
          // Met requirements but not found yet -> ?
          if (isSecretUnlock) {
            label = 'Secret to Unlock'
            icon = <SecretPokemonIcon className="w-6 h-6" />
          } else {
            label = `Unlock: ${taskDef?.name || taskId}`
            icon = taskDef?.icon ? (
              <TaskIconDisplay
                icon={taskDef.icon}
                className="w-8 h-8"
                normalizeVisibleBounds
              />
            ) : (
              <HelpCircle className="w-6 h-6 text-game-ochre" />
            )
          }
        } else {
          // Requirements NOT met -> Lock
          label =
            typeof remainingVictories === 'number' && remainingVictories > 0
              ? `Available after ${remainingVictories} more ${remainingVictories === 1 ? context?.victoryLabel?.singular ?? 'victory' : context?.victoryLabel?.plural ?? 'victories'}`
              : 'Requirements not met'
          icon = <Lock className="w-6 h-6 text-game-muted" />
        }
      }

      // Hide percentage for task rewards
      subLabel = ''

      break
    }
    case 'banner': {
      if (context?.user?.unlockedBanners?.includes(reward.targetId as string)) {
        return null
      }
      const bannerDef = getBanner(reward.targetId as string)
      label = `Banner: ${bannerDef?.name || 'Unknown'}`
      icon = (
        <Image
          src={BACKGROUND_REWARD_SPRITE}
          alt="Background award"
          width={32}
          height={32}
          className="h-8 w-8 object-contain pixelated"
        />
      )
      subLabel = ''
      break
    }
    case 'icon': {
      if (context?.user?.unlockedIcons?.includes(reward.targetId as string)) {
        return null
      }
      const iconDef = getIcon(reward.targetId as string)
      label = `Icon: ${iconDef?.name || 'Unknown'}`
      icon = iconDef ? (
        <TaskIconDisplay
          icon={iconDef.icon}
          className="h-8 w-8"
          normalizeVisibleBounds
        />
      ) : (
        <Box className="w-8 h-8 text-game-muted" />
      )
      subLabel = ''
      break
    }
    case 'title': {
      if (context?.user?.unlockedTitles?.includes(reward.targetId as string)) {
        return null
      }
      const titleDef = getTitle(reward.targetId as string)
      label = `Title: ${titleDef?.name || 'Unknown'}`
      icon = (
        <Image
          src={TITLE_REWARD_SPRITE}
          alt="Title certificate"
          width={32}
          height={32}
          className="h-8 w-8 object-contain pixelated"
        />
      )
      subLabel = ''
      break
    }
    case 'increase_max_pokemon': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 1
      label = `+${qty} Pokemon Storage`
      icon = (
        <div className="relative w-8 h-8">
          <ItemSprite
            itemId="poke-ball"
            alt="Poké Ball"
            className="object-contain pixelated"
            width={32}
            height={32}
            normalizeVisibleBounds
          />
        </div>
      )
      subLabel = 'Storage Upgrade'
      break
    }
    case 'increase_max_boxes': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 1
      label = `+${qty} PC Box${qty > 1 ? 'es' : ''}`
      icon = (
        <div className="relative w-8 h-8">
          <ItemSprite
            itemId="poke-ball"
            alt="Poké Ball"
            className="object-contain pixelated"
            width={32}
            height={32}
            normalizeVisibleBounds
          />
        </div>
      )
      subLabel = 'Storage Upgrade'
      break
    }
    case 'pokemon_research_xp': {
      const formData = reward.targetId ? getPokemonForm(reward.targetId) : null
      label = formData ? `${formData.name} Research XP` : 'Research XP'
      if (quantityStr) label += ` ${quantityStr}`
      if (formData && reward.targetId) {
        icon = (
          <TaskIconDisplay
            icon={{ type: 'pokemon', id: reward.targetId.toString() }}
            className="h-8 w-8"
            normalizeVisibleBounds
          />
        )
      } else {
        icon = <Scroll className="w-6 h-6 text-game-moss-strong" />
      }
      break
    }
    case 'pokemon_experience': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 1
      label = `Pokémon Experience +${qty}`
      icon = <Star className="h-6 w-6 text-game-moss-strong" />
      subLabel = 'PvE battle reward'
      break
    }
    case 'active_companion_ev': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : reward.quantity ? `${reward.quantity.min}–${reward.quantity.max}` : 1
      const stat = isPokemonEvStat(reward.targetId) ? POKEMON_EV_LABELS[reward.targetId] : 'EV'
      label = `+${qty} ${stat} EV`
      icon = context?.activeCompanionFormId ? (
        <TaskIconDisplay icon={{type:'pokemon',id:context.activeCompanionFormId}} className="h-8 w-8" normalizeVisibleBounds />
      ) : <Star className="h-6 w-6 text-game-moss-strong" />
      subLabel = 'Active Companion'
      break
    }
    case 'active_companion_friendship': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 1
      label = `Companion Friendship +${qty}`
      icon = context?.activeCompanionFormId ? (
        <TaskIconDisplay
          icon={{ type: 'pokemon', id: context.activeCompanionFormId }}
          className="h-8 w-8"
          normalizeVisibleBounds
        />
      ) : (
        <Heart className="h-6 w-6 text-game-danger" />
      )
      subLabel = 'Active Companion'
      break
    }
    case 'active_companion_research_xp': {
      const qty = typeof reward.quantity === 'number' ? reward.quantity : 1
      label = `Companion Research XP +${qty}`
      icon = context?.activeCompanionFormId ? (
        <TaskIconDisplay
          icon={{ type: 'pokemon', id: context.activeCompanionFormId }}
          className="h-8 w-8"
          normalizeVisibleBounds
        />
      ) : (
        <Scroll className="h-6 w-6 text-game-moss-strong" />
      )
      subLabel = 'Active Companion'
      break
    }
    default: {
      label =
        reward.type.charAt(0).toUpperCase() +
        reward.type.slice(1).replace(/_/g, ' ')
      icon = (
        <Badge variant="outline" className="text-[10px] h-6">
          {reward.type}
        </Badge>
      )
    }
  }

  if (reward.secret && reward.type !== 'task_complete') {
    return {
      icon: <SecretPokemonIcon className="w-8 h-8" />,
      label: '???',
      subLabel: 'Secret Reward',
    }
  }

  return {
    label,
    subLabel,
    icon,
  }
}
