import { getOverworldSpriteIdForProfileIcon, getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import { getIcon } from '@/data/user/icons'
import { getTrainerSprite } from '@/data/trainers'
import {
  GRID_TRAINER_SPRITES,
  getTrainerGender,
  type GridPlayerAppearance,
  type GridPlayerDirection,
} from './trainer-gender'

export {
  GRID_TRAINER_SPRITES,
  TRAINER_GENDERS,
  getBasicTrainerAppearance,
  getTrainerGender,
  type GridPlayerAppearance,
  type GridPlayerDirection,
  type TrainerGender,
} from './trainer-gender'

export function getGridPlayerAppearance(
  gender: unknown,
  direction: GridPlayerDirection = 'down',
  step = 0,
  iconId?: string | null,
): GridPlayerAppearance {
  const selection = getTrainerGender(gender)
  const row = { down: 0, left: 1, right: 2, up: 3 }[direction]
  const frame = ((Math.trunc(step) % 4) + 4) % 4
  const iconSpriteId = getOverworldSpriteIdForProfileIcon(iconId)
  const iconSheet = iconSpriteId ? getOverworldSpriteSheet(iconSpriteId) : null

  // Trainer portraits are registered alongside their battle trainer records.
  // When a matching directional sheet is not in the overworld pack, keep the
  // chosen trainer recognizable instead of silently replacing them with Lucas.
  const profileIcon = iconId ? getIcon(iconId) : undefined
  const trainerId = profileIcon?.icon.type === 'trainer'
    ? profileIcon.icon.id
    : iconId
  const trainerSprite = trainerId
    ? getTrainerSprite(trainerId as Parameters<typeof getTrainerSprite>[0])
    : undefined
  if (!iconSheet && trainerSprite) {
    return {
      src: trainerSprite.spriteId,
      frameAspect: 1,
      backgroundSize: 'contain',
      backgroundPosition: 'center',
      isStatic: true,
    }
  }

  const sprite = iconSheet || {
    src: GRID_TRAINER_SPRITES[selection],
    frameWidth: 64,
    frameHeight: 64,
    columns: 4,
    rows: 4,
  }
  const spriteFrame = frame % sprite.columns
  const spriteRow = Math.min(row, sprite.rows - 1)
  return {
    src: sprite.src,
    frameAspect: sprite.frameWidth / sprite.frameHeight,
    backgroundSize: `${sprite.columns * 100}% ${sprite.rows * 100}%`,
    backgroundPosition: `${(spriteFrame * 100) / (sprite.columns - 1)}% ${(spriteRow * 100) / (sprite.rows - 1)}%`,
  }
}
