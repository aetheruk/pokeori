import 'server-only'
import {
  validateTcgBattleDeck,
  type TcgBattleEnergyType,
  type TcgBattleState,
  type TcgBattleTrainerCard,
} from '@/utilities/tcg/tcg-battle'
import { type GameActivityCompletionResult } from '@/app/(frontend)/game/_shared/activity-actions'

export type TcgBattleActionResult =
  | {
      success: true
      state: TcgBattleState
      completion?: GameActivityCompletionResult
    }
  | { success: false; error: string }

export type WithoutId<T> = T extends { id: string } ? Omit<T, 'id'> : never

export const BATTLE_TTL_SECONDS = 60 * 60

export const GAME_TTL_SECONDS = 60 * 60

export const PVP_QUEUE_TTL_SECONDS = 5 * 60

export const PVP_ACTION_TIMEOUT_MS = 2 * 60 * 1000

export const PVP_RESULT_TTL_SECONDS = 60 * 60

export type TcgPvpLobby = {
  code: string
  encounterId: string
  hostUserId: string
  createdAt: number
}

export type TcgPvpMatch = {
  matchId: string
  encounterId: string
  participantIds: [string, string]
  createdAt: number
}

export type ValidatedTcgPvpDeck = {
  cards: Awaited<ReturnType<typeof validateTcgBattleDeck>>['cards']
  energy?: TcgBattleEnergyType
  trainer: TcgBattleTrainerCard
}

export type StoredGenerationDeckEntry = { cards: string[]; energy?: TcgBattleEnergyType }
