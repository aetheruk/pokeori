import { NEW_ROOTS_DIFFICULTY, NEW_ROOTS_LEVEL, newRootsBattles } from '@/data/new-roots-challenge'
import { getTrainerOverworldSpriteId } from '@/data/games/overworld-sprites'
import type { RockPushGameConfig } from '@/data/games/rock-push/types'
import type { BattleConfig } from '@/data/types'
import { buildVsSeekerStyleBattle } from '@/utilities/vs-seeker'
import { getRockPushScopedPrizeId } from './rock-push'
import type { RockPushProofResult } from './rock-push-verification'

export function isNewRootsFullClear(
  settings: RockPushGameConfig['settings'],
  wavesWon: number | null,
  proof: RockPushProofResult,
): boolean {
  const screens = settings.screens
  if (!screens?.length || !proof.solved || wavesWon !== screens.length ||
      proof.exitScreenId !== screens.at(-1)?.id) return false

  const collected = new Set(proof.prizeIds)
  return screens.every((screen) => (screen.prizes ?? []).every((prize, index) =>
    collected.has(getRockPushScopedPrizeId(prize, index, screen.id)),
  ))
}

type GeneratorInput = Parameters<typeof buildVsSeekerStyleBattle>[0]

export function generateNewRootsOpponents(
  options: Pick<GeneratorInput, 'pokedex' | 'inventory' | 'rng'>,
): Record<string, BattleConfig> | null {
  const opponents: Record<string, BattleConfig> = {}
  for (const room of newRootsBattles) {
    const generated = buildVsSeekerStyleBattle({ ...options, level: NEW_ROOTS_LEVEL, difficulty: NEW_ROOTS_DIFFICULTY })
    if (!generated) return null
    opponents[room.id] = {
      ...generated,
      id: room.id,
      title: undefined,
      description: room.description,
      category: room.category,
      subCategory: room.subCategory,
      background: room.background,
      requirements: room.requirements,
      gridAdventureOnly: true,
      rewards: [],
    }
  }
  return opponents
}

export function applyNewRootsOverworldSprites(
  settings: RockPushGameConfig['settings'],
  opponents: Record<string, BattleConfig>,
): RockPushGameConfig['settings'] {
  return {
    ...settings,
    screens: settings.screens?.map((screen) => ({
      ...screen,
      objects: screen.objects?.map((object) => {
        if (object.interaction?.type !== 'battle') return object
        const sprite = getTrainerOverworldSpriteId(opponents[object.interaction.targetId]?.trainerClassId)
        return sprite ? { ...object, overworldSpriteId: sprite } : object
      }),
    })),
  }
}
