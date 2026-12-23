import { getTrainerSprite } from '@/data/trainers'
import { getIcon } from '@/data/user/icons'

export const TRAINER_GENDERS = ['male', 'female', 'neither'] as const
export type TrainerGender = (typeof TRAINER_GENDERS)[number]
export type GridPlayerDirection = 'down' | 'left' | 'right' | 'up'

export const GRID_TRAINER_SPRITES = {
  male: '/games/trainers/lucas.png',
  female: '/games/trainers/dawn.png',
  neither: '/games/overworld/ditto.png',
} as const

export interface GridPlayerAppearance {
  src: string
  frameAspect: number
  backgroundSize: string
  backgroundPosition: string
  isStatic?: boolean
}

export function getTrainerGender(value: unknown): TrainerGender {
  return value === 'male' || value === 'female' ? value : 'neither'
}

/**
 * Lightweight trainer sprite preview without pulling the 750 KB Pokémon
 * overworld follower manifest into initial route bundles.
 */
export function getBasicTrainerAppearance(
  gender: unknown,
  iconId?: string | null,
): GridPlayerAppearance {
  const selection = getTrainerGender(gender)
  const profileIcon = iconId ? getIcon(iconId) : undefined
  const trainerId =
    profileIcon?.icon.type === 'trainer' ? profileIcon.icon.id : iconId
  const trainerSprite = trainerId
    ? getTrainerSprite(trainerId as Parameters<typeof getTrainerSprite>[0])
    : undefined
  if (trainerSprite) {
    return {
      src: trainerSprite.spriteId,
      frameAspect: 1,
      backgroundSize: 'contain',
      backgroundPosition: 'center',
      isStatic: true,
    }
  }
  return {
    src: GRID_TRAINER_SPRITES[selection],
    frameAspect: 1,
    backgroundSize: '400% 400%',
    backgroundPosition: '0% 0%',
  }
}
